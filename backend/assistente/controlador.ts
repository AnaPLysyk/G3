import type { FastifyInstance, FastifyRequest } from 'fastify'
import type {
  AssistantConfig,
  AssistantFlow,
  AssistantIdentity,
  AssistantMessageRequest,
  AssistantTestCase,
  RevisionWrite,
} from '../compartilhado/tipos.js'
import type { DadosSessao } from '../compartilhado/contratos.js'
import type { RepositorioPlataforma } from '../compartilhado/banco/repositorio-plataforma.js'
import { ErroPortfolioUsuario, PortfolioUsuarioService } from '../site-publico/servico-usuario.js'
import type { ServicoAssinaturas } from '../assinaturas/servico-assinaturas.js'
import { portfolioService } from '../site-publico/servico-portfolio.js'
import {
  normalizarFluxosAssistente,
  prepararRascunhoAssistente,
  validarFluxosAssistente,
} from './migracao-legada.js'
import { answerFromPortfolio, executarLaboratorio } from './motor-de-respostas.js'
import { adicionarFluxosDoPortfolio } from './fluxos-do-portfolio.js'
import { prepararAssistentePublicado, publicarAssistente } from './servico-assistente.js'
import {
  consultaDoSite,
  err400,
  err401,
  err409Revision,
  privateDoc,
  publicDoc,
  revisionHint,
  savedResponse,
  secured,
  snapshotOf as snapshotDoc,
} from '../compartilhado/documentos/documentos-openapi.js'

const enderecoDaConsulta = (request: FastifyRequest) => (request.query as { endereco?: string }).endereco

interface RascunhoAssistenteBody {
  revisaoEsperada: number
  identidade: AssistantIdentity
  conhecimentos: AssistantConfig['contexts']
  fluxos: AssistantFlow[]
  testes: AssistantTestCase[]
  enabled?: boolean
  usePortfolioKnowledge?: boolean
}

// Limite simples por visitante: no máximo N perguntas por minuto para cada par (IP, site). Fica só em memória e não exige
// dependência nova; protege o motor de respostas de abuso sem atrapalhar uma conversa normal.
const JANELA_DO_LIMITE_MS = 60_000
const limiteDePerguntasPorMinuto = () => Number(process.env.ASSISTENTE_LIMITE_POR_MINUTO) || 30
const contagemDePerguntas = new Map<string, { inicio: number; total: number }>()

export const excedeuLimiteDePerguntas = (chave: string, agora = Date.now()) => {
  if (contagemDePerguntas.size > 5000) {
    for (const [antiga, janela] of contagemDePerguntas) if (agora - janela.inicio > JANELA_DO_LIMITE_MS) contagemDePerguntas.delete(antiga)
  }
  const atual = contagemDePerguntas.get(chave)
  if (!atual || agora - atual.inicio > JANELA_DO_LIMITE_MS) {
    contagemDePerguntas.set(chave, { inicio: agora, total: 1 })
    return false
  }
  atual.total += 1
  return atual.total > limiteDePerguntasPorMinuto()
}

const RESPOSTA_DE_LIMITE = { code: 'MUITAS_PERGUNTAS', message: 'Muitas perguntas em pouco tempo. Aguarde um minuto e tente de novo.' }

export const registerAssistantRoutes = async (
  app: FastifyInstance,
  repositorioPlataforma: RepositorioPlataforma,
  // Com ele, o assistente público respeita a suspensão do site (trial vencido ou suspensão manual).
  assinaturas?: ServicoAssinaturas,
) => {
  const portfolios = new PortfolioUsuarioService(repositorioPlataforma, assinaturas)
  app.get(
    '/api/v1/assistant/config',
    {
      schema: {
        tags: ['Assistant'],
        summary: 'Mostra a configuração do assistente',
        description: privateDoc(
          'Retorna a identidade, os fluxos e os conhecimentos preservados usados na migração do assistente.',
        ),
        security: secured,
        response: {
          200: snapshotDoc('Configuração atual do assistente.', {
            $ref: 'AssistantConfig#',
          }),
          401: err401,
          403: { $ref: 'ErrorResponse#' },
        },
      },
    },
    async (request, reply) => {
      const sessao = await request.jwtVerify<DadosSessao>()
      if (sessao.papel !== 'administradora') {
        return reply.code(403).send({ code: 'FORBIDDEN', message: 'Esta operação é exclusiva da administradora.' })
      }
      const snapshot = portfolioService.get()
      const rascunho = prepararRascunhoAssistente(snapshot.data)
      const publicado = prepararAssistentePublicado(snapshot.data)
      return {
        revision: snapshot.revision,
        updatedAt: snapshot.updatedAt,
        data: {
          ...snapshot.data.assistant,
          identity: rascunho.identity,
          contexts: rascunho.contexts,
          flows: rascunho.flows,
          testCases: rascunho.testCases,
          enabled: rascunho.enabled,
          usePortfolioKnowledge: rascunho.usePortfolioKnowledge,
          ...(publicado ? { published: publicado } : {}),
        },
      }
    },
  )

  app.put<{ Body: RevisionWrite<AssistantConfig> }>(
    '/api/v1/assistant/config',
    {
      schema: {
        tags: ['Assistant'],
        summary: 'Atualiza o assistente',
        description: privateDoc(
          `Troca identidade, fluxos e conhecimentos preservados. A lista \`contexts\` enviada **substitui** a atual. ${revisionHint}`,
        ),
        security: secured,
        body: { $ref: 'AssistantWrite#' },
        response: {
          200: savedResponse(),
          400: err400,
          401: err401,
          409: err409Revision,
        },
      },
    },
    async (request, reply) => {
      await request.jwtVerify()
      const fluxos = Array.isArray(request.body.data.flows)
        ? normalizarFluxosAssistente(request.body.data.flows, request.body.data.contexts)
        : request.body.data.flows
      const erros = fluxos ? validarFluxosAssistente(fluxos, request.body.data.contexts) : []
      if (erros.length) return reply.code(400).send({ code: 'FLUXO_INVALIDO', message: erros.join(' ') })
      return portfolioService.updateAssistant(
        request.body.expectedRevision,
        { ...request.body.data, ...(fluxos ? { flows: fluxos } : {}) },
      )
    },
  )

  app.post<{ Body: AssistantMessageRequest }>(
    '/api/v1/assistant/messages',
    {
      schema: {
        tags: ['Assistant'],
        summary: 'Faz uma pergunta ao assistente',
        description: publicDoc(
          'Envie uma pergunta e receba uma resposta determinística baseada nos fluxos publicados e, quando liberado, no conteúdo público do portfólio. Não usa IA externa.',
        ),
        body: {
          type: 'object',
          required: ['message'],
          additionalProperties: false,
          properties: {
            message: {
              type: 'string',
              minLength: 1,
              maxLength: 1000,
              description: 'Sua pergunta (até 1000 caracteres).',
              examples: ['Quais são os projetos?'],
            },
            recentContextId: { type: 'string', maxLength: 120 },
            recentBlockId: { type: 'string', maxLength: 120 },
            flowId: { type: 'string', maxLength: 120 },
          },
          examples: [{ message: 'Quais são os projetos?' }],
        },
        response: {
          200: {
            description: 'Resposta do assistente.',
            type: 'object',
            required: ['reply', 'source'],
            properties: {
              reply: {
                type: 'string',
                description: 'Texto da resposta.',
                examples: ['O portfólio tem o Projeto Exemplo, feito com React e Fastify.'],
              },
              source: {
                type: 'string',
                const: 'portfolio',
                description: 'De onde veio a resposta (sempre "portfolio").',
                examples: ['portfolio'],
              },
            },
          },
          400: err400,
          429: { $ref: 'ErrorResponse#' },
        },
      },
    },
    async (request, reply) => {
      if (excedeuLimiteDePerguntas(`${request.ip}|principal`)) return reply.code(429).send(RESPOSTA_DE_LIMITE)
      const snapshot = portfolioService.get()
      return answerFromPortfolio(request.body.message, snapshot.data, {
        recentContextId: request.body.recentContextId,
        recentBlockId: request.body.recentBlockId,
        flowId: request.body.flowId,
      })
    },
  )

  app.get(
    '/api/v1/me/assistant',
    {
      schema: {
        tags: ['Assistant'],
        summary: 'Retorna o rascunho do assistente da conta',
        description: privateDoc('A identidade vem da sessão. Testes e rascunhos nunca são expostos ao visitante.'),
        security: secured,
        querystring: consultaDoSite,
        response: { 200: { type: 'object', additionalProperties: true }, 401: err401 },
      },
    },
    async (request) => {
      const sessao = await request.jwtVerify<DadosSessao>()
      const portfolio = await portfolios.buscarProprio(sessao.usuarioId, enderecoDaConsulta(request))
      return {
        revisao: portfolio.revisao,
        rascunho: prepararRascunhoAssistente(portfolio.conteudo),
        publicadoEm: portfolio.conteudo.assistant.published?.publishedAt ?? null,
      }
    },
  )

  app.put<{ Body: RascunhoAssistenteBody }>(
    '/api/v1/me/assistant',
    {
      schema: {
        tags: ['Assistant'],
        summary: 'Salva o rascunho do assistente',
        description: privateDoc('Salva identidade, conhecimentos, fluxos e testes sem alterar a versão pública.'),
        security: secured,
        querystring: consultaDoSite,
        body: {
          type: 'object',
          required: ['revisaoEsperada', 'identidade', 'conhecimentos', 'fluxos', 'testes'],
          additionalProperties: false,
          properties: {
            revisaoEsperada: { type: 'integer', minimum: 1 },
            identidade: { $ref: 'AssistantIdentity#' },
            conhecimentos: { type: 'array', items: { $ref: 'AssistantContext#' } },
            fluxos: { type: 'array', items: { $ref: 'AssistantFlow#' } },
            testes: { type: 'array', items: { $ref: 'AssistantTestCase#' } },
            enabled: { type: 'boolean', description: 'Liga ou desliga o assistente.' },
            usePortfolioKnowledge: { type: 'boolean', description: 'Permite usar o conteúdo público do portfólio além dos fluxos.' },
          },
        },
        response: { 200: { type: 'object', additionalProperties: true }, 400: err400, 401: err401, 409: err409Revision },
      },
    },
    async (request, reply) => {
      const sessao = await request.jwtVerify<DadosSessao>()
      const portfolio = await portfolios.buscarProprio(sessao.usuarioId, enderecoDaConsulta(request))
      const fluxos = normalizarFluxosAssistente(request.body.fluxos, request.body.conhecimentos)
      const erros = validarFluxosAssistente(fluxos, request.body.conhecimentos)
      if (erros.length) return reply.code(400).send({ code: 'FLUXO_INVALIDO', message: erros.join(' ') })
      const conteudo = structuredClone(portfolio.conteudo)
      conteudo.assistant = {
        ...conteudo.assistant,
        greeting: request.body.identidade.welcomeMessage,
        suggestions: request.body.identidade.suggestions,
        contexts: request.body.conhecimentos,
        identity: request.body.identidade,
        flows: fluxos,
        testCases: request.body.testes,
        enabled: request.body.enabled ?? portfolio.conteudo.assistant.enabled ?? true,
        usePortfolioKnowledge:
          request.body.usePortfolioKnowledge ?? portfolio.conteudo.assistant.usePortfolioKnowledge ?? true,
      }
      // Rascunho do assistente: nunca muda a versão pública do site.
      return portfolios.salvar(sessao.usuarioId, request.body.revisaoEsperada, conteudo, false, enderecoDaConsulta(request))
    },
  )

  app.post<{ Body: { revisaoEsperada: number } }>(
    '/api/v1/me/assistant/gerar-fluxos',
    {
      schema: {
        tags: ['Assistant'],
        summary: 'Adiciona conversas a partir do portfólio',
        description: privateDoc(
          'Cria somente os fluxos que ainda faltam usando perfil, experiência, competências, projetos, formação, destaques e contato. Fluxos existentes e editados são preservados.',
        ),
        security: secured,
        querystring: consultaDoSite,
        body: {
          type: 'object', required: ['revisaoEsperada'], additionalProperties: false,
          properties: { revisaoEsperada: { type: 'integer', minimum: 1 } },
        },
        response: { 200: { type: 'object', additionalProperties: true }, 401: err401, 409: err409Revision },
      },
    },
    async (request) => {
      const sessao = await request.jwtVerify<DadosSessao>()
      const portfolio = await portfolios.buscarProprio(sessao.usuarioId, enderecoDaConsulta(request))
      const rascunhoAtual = prepararRascunhoAssistente(portfolio.conteudo)
      const resultado = adicionarFluxosDoPortfolio(portfolio.conteudo, rascunhoAtual.flows)
      if (!resultado.adicionados) {
        return { revisao: portfolio.revisao, rascunho: rascunhoAtual, adicionados: 0 }
      }
      const conteudo = structuredClone(portfolio.conteudo)
      conteudo.assistant.flows = resultado.fluxos
      const salvo = await portfolios.salvar(
        sessao.usuarioId,
        request.body.revisaoEsperada,
        conteudo,
        false,
        enderecoDaConsulta(request),
      )
      return {
        ...salvo,
        rascunho: prepararRascunhoAssistente(salvo.conteudo),
        adicionados: resultado.adicionados,
      }
    },
  )

  app.post<{ Body: { revisaoEsperada: number } }>(
    '/api/v1/me/assistant/publish',
    {
      schema: {
        tags: ['Assistant'],
        summary: 'Publica o rascunho do assistente',
        description: privateDoc('Valida os fluxos e cria uma cópia pública. O rascunho continua editável.'),
        security: secured,
        querystring: consultaDoSite,
        body: {
          type: 'object', required: ['revisaoEsperada'], additionalProperties: false,
          properties: { revisaoEsperada: { type: 'integer', minimum: 1 } },
        },
        response: { 200: { type: 'object', additionalProperties: true }, 400: err400, 401: err401, 409: err409Revision },
      },
    },
    async (request, reply) => {
      const sessao = await request.jwtVerify<DadosSessao>()
      const portfolio = await portfolios.buscarProprio(sessao.usuarioId, enderecoDaConsulta(request))
      try {
        const conteudo = structuredClone(portfolio.conteudo)
        conteudo.assistant.published = publicarAssistente(conteudo)
        return portfolios.salvarAssistentePublicado(sessao.usuarioId, request.body.revisaoEsperada, conteudo, enderecoDaConsulta(request))
      } catch (erro: any) {
        if (erro.message?.startsWith('FLUXO_INVALIDO:')) {
          return reply.code(400).send({ code: 'FLUXO_INVALIDO', message: erro.message.slice(15).replaceAll('|', ' ') })
        }
        throw erro
      }
    },
  )

  app.post<{ Body: AssistantMessageRequest }>(
    '/api/v1/me/assistant/lab/message',
    {
      schema: {
        tags: ['Assistant'], summary: 'Testa uma mensagem no rascunho',
        description: privateDoc('Retorna intenção, contexto, caminho e motivo da resposta alternativa.'),
        security: secured,
        querystring: consultaDoSite,
        body: {
          type: 'object', required: ['message'], additionalProperties: false,
          properties: {
            message: { type: 'string', minLength: 1, maxLength: 1000 },
            recentContextId: { type: 'string', maxLength: 120 },
            recentBlockId: { type: 'string', maxLength: 120 },
            flowId: { type: 'string', maxLength: 120 },
          },
        },
        response: { 200: { type: 'object', additionalProperties: true }, 400: err400, 401: err401 },
      },
    },
    async (request) => {
      const sessao = await request.jwtVerify<DadosSessao>()
      const portfolio = await portfolios.buscarProprio(sessao.usuarioId, enderecoDaConsulta(request))
      return answerFromPortfolio(request.body.message, portfolio.conteudo, {
        useDraft: true,
        ignorarAtivacao: true,
        recentContextId: request.body.recentContextId,
        recentBlockId: request.body.recentBlockId,
        flowId: request.body.flowId,
      })
    },
  )

  app.post(
    '/api/v1/me/assistant/lab/tests',
    {
      schema: {
        tags: ['Assistant'], summary: 'Executa os cenários do laboratório',
        description: privateDoc('Compara respostas normalizadas e informa PASS ou FAIL para cada cenário.'),
        security: secured,
        querystring: consultaDoSite,
        response: { 200: { type: 'object', additionalProperties: true }, 401: err401 },
      },
    },
    async (request) => {
      const sessao = await request.jwtVerify<DadosSessao>()
      const portfolio = await portfolios.buscarProprio(sessao.usuarioId, enderecoDaConsulta(request))
      const resultados = executarLaboratorio(portfolio.conteudo)
      return {
        total: resultados.length,
        passou: resultados.filter((item) => item.passou).length,
        falhou: resultados.filter((item) => !item.passou).length,
        resultados,
      }
    },
  )

  app.post<{ Params: { endereco: string }; Body: AssistantMessageRequest }>(
    '/api/v1/portfolios/:endereco/assistant/messages',
    {
      schema: {
        tags: ['Assistant'], summary: 'Conversa com o assistente publicado de um portfólio',
        description: publicDoc('Usa somente a versão publicada e os dados públicos do portfólio indicado.'),
        params: {
          type: 'object', required: ['endereco'],
          properties: { endereco: { type: 'string', minLength: 1, maxLength: 80 } },
        },
        body: {
          type: 'object', required: ['message'], additionalProperties: false,
          properties: {
            message: { type: 'string', minLength: 1, maxLength: 1000 },
            recentContextId: { type: 'string', maxLength: 120 },
            recentBlockId: { type: 'string', maxLength: 120 },
            flowId: { type: 'string', maxLength: 120 },
          },
        },
        response: { 200: { type: 'object', additionalProperties: true }, 400: err400, 403: { $ref: 'ErrorResponse#' }, 404: { $ref: 'ErrorResponse#' }, 429: { $ref: 'ErrorResponse#' } },
      },
    },
    async (request, reply) => {
      if (excedeuLimiteDePerguntas(`${request.ip}|${request.params.endereco}`)) return reply.code(429).send(RESPOSTA_DE_LIMITE)
      try {
        const portfolio = await portfolios.buscarPublicado(request.params.endereco)
        return answerFromPortfolio(request.body.message, portfolio.conteudo, {
          recentContextId: request.body.recentContextId,
          recentBlockId: request.body.recentBlockId,
          flowId: request.body.flowId,
        })
      } catch (erro) {
        if (erro instanceof ErroPortfolioUsuario && erro.codigo === 'SITE_SUSPENSO') {
          return reply.code(403).send({ code: 'SITE_SUSPENSO', message: 'Este site está temporariamente indisponível.' })
        }
        if (erro instanceof ErroPortfolioUsuario) {
          return reply.code(404).send({ code: erro.codigo, message: 'Portfólio não encontrado.' })
        }
        throw erro
      }
    },
  )
}
