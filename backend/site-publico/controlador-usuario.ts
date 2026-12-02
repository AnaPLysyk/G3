import type { FastifyInstance } from 'fastify'
import type { DadosSessao } from '../compartilhado/contratos.js'
import type { PortfolioDocument } from '../compartilhado/tipos.js'
import type { RepositorioPlataforma } from '../compartilhado/banco/repositorio-plataforma.js'
import { ErroPortfolioUsuario, PortfolioUsuarioService } from './servico-usuario.js'
import { assistenteParaVisitante } from '../assistente/servico-assistente.js'
import { err400, err401, privateDoc, publicDoc, secured } from '../compartilhado/documentos/documentos-openapi.js'

interface SalvarPortfolioBody {
  revisaoEsperada: number
  conteudo: PortfolioDocument
  publicado: boolean
}

export const registerPortfolioUsuarioRoutes = async (
  app: FastifyInstance,
  repositorio: RepositorioPlataforma,
) => {
  const portfolios = new PortfolioUsuarioService(repositorio)

  app.get<{ Params: { endereco: string } }>(
    '/api/v1/portfolios/:endereco',
    {
      schema: {
        tags: ['Portfolio'],
        summary: 'Exibe um portfólio publicado',
        description: publicDoc('Visitantes recebem somente portfólios marcados como publicados.'),
        params: {
          type: 'object',
          required: ['endereco'],
          properties: { endereco: { type: 'string', minLength: 1, maxLength: 80 } },
        },
        response: { 200: { type: 'object', additionalProperties: true }, 404: { $ref: 'ErrorResponse#' } },
      },
    },
    async (request, reply) => {
      try {
        const portfolio = await portfolios.buscarPublicado(request.params.endereco)
        const publico = structuredClone(portfolio)
        publico.conteudo.assistant = assistenteParaVisitante(publico.conteudo)
        if (publico.conteudo.prototypeState) {
          Object.keys(publico.conteudo.prototypeState).forEach((chave) => {
            if (chave.startsWith('ana_portfolio_ai_')) delete publico.conteudo.prototypeState![chave]
          })
        }
        return publico
      } catch (erro) {
        if (erro instanceof ErroPortfolioUsuario) {
          return reply.code(404).send({ code: erro.codigo, message: 'Portfólio não encontrado.' })
        }
        throw erro
      }
    },
  )

  app.get(
    '/api/v1/exemplos',
    {
      schema: {
        tags: ['Portfolio'],
        summary: 'Lista os sites de exemplo',
        description: publicDoc(
          'Galeria curada: mostra apenas o portfólio da administradora e os sites-modelo oficiais publicados (contas @exemplos.g3.invalid), exceto os que a dona ocultou. Sites de outras contas continuam acessíveis pelo próprio endereço, mas não aparecem aqui. O site da administradora fica primeiro. Cada item traz apenas o endereço, o título e o tipo.',
        ),
        response: {
          200: {
            type: 'array',
            items: {
              type: 'object',
              required: ['endereco', 'titulo', 'tipo', 'destaque', 'atualizadoEm'],
              properties: {
                endereco: { type: 'string', examples: ['ana'] },
                titulo: { type: 'string', examples: ['Café Grão de Ouro'] },
                tipo: {
                  type: ['string', 'null'],
                  enum: ['portfolio', 'produto', 'cardapio', 'loja', 'software', 'apresentacao', 'projeto', 'servicos', 'institucional', 'branco', null],
                },
                destaque: { type: 'boolean', description: 'Verdadeiro para o site da administradora.' },
                atualizadoEm: { type: 'string', format: 'date-time' },
              },
            },
          },
        },
      },
    },
    async () => portfolios.listarExemplos(),
  )

  app.put<{ Body: { mostrar: boolean } }>(
    '/api/v1/me/exemplo',
    {
      schema: {
        tags: ['Portfolio'],
        summary: 'Escolhe se o próprio site aparece na página de exemplos',
        description: privateDoc(
          'A opção começa ligada para contas novas e existentes. Sites publicados aparecem automaticamente; desmarque para ocultar o seu. Não altera o conteúdo nem a revisão do site.',
        ),
        security: secured,
        body: {
          type: 'object',
          required: ['mostrar'],
          additionalProperties: false,
          properties: {
            mostrar: { type: 'boolean', description: 'Verdadeiro para aparecer em exemplos.', examples: [true] },
          },
        },
        response: {
          200: {
            type: 'object',
            required: ['mostrar'],
            properties: { mostrar: { type: 'boolean' } },
          },
          400: err400,
          401: err401,
          404: { $ref: 'ErrorResponse#' },
        },
      },
    },
    async (request, reply) => {
      const sessao = await request.jwtVerify<DadosSessao>()
      try {
        return await portfolios.definirEmExemplos(sessao.usuarioId, request.body.mostrar)
      } catch (erro) {
        if (erro instanceof ErroPortfolioUsuario) {
          return reply.code(404).send({ code: erro.codigo, message: 'Portfólio não encontrado.' })
        }
        throw erro
      }
    },
  )

  app.get(
    '/api/v1/me/portfolio',
    {
      schema: {
        tags: ['Portfolio'],
        summary: 'Retorna o rascunho do portfólio da conta autenticada',
        description: privateDoc('O usuário sempre recebe o próprio portfólio (o rascunho, que só ele vê); não há ID de terceiro na URL. O campo "publicado" diz se existe versão no ar e "alteracoesNaoPublicadas" diz se o rascunho já difere dela.'),
        security: secured,
        response: { 200: { type: 'object', additionalProperties: true }, 401: err401 },
      },
    },
    async (request) => {
      const sessao = await request.jwtVerify<DadosSessao>()
      return portfolios.buscarProprio(sessao.usuarioId)
    },
  )

  app.put<{ Body: SalvarPortfolioBody }>(
    '/api/v1/me/portfolio',
    {
      // O site pode levar imagens importadas (já reduzidas pelo editor); só esta rota aceita corpo maior que 1 MB.
      bodyLimit: 8 * 1024 * 1024,
      schema: {
        tags: ['Portfolio'],
        summary: 'Salva o rascunho e, se pedido, publica o próprio portfólio',
        description: privateDoc('A identidade vem da sessão; o body não aceita usuarioId nem portfolioId. Com "publicado": false só o rascunho é gravado e a versão pública não muda (inclusive em quem já está publicado). Com "publicado": true o rascunho vira a versão pública, mantendo o mesmo endereço. Para tirar o site do ar use POST /me/portfolio/despublicar.'),
        security: secured,
        body: {
          type: 'object',
          required: ['revisaoEsperada', 'conteudo', 'publicado'],
          additionalProperties: false,
          properties: {
            revisaoEsperada: { type: 'integer', minimum: 1 },
            conteudo: { $ref: 'PortfolioDocument#' },
            publicado: {
              type: 'boolean',
              description: 'false: só salva o rascunho. true: salva e publica (a versão pública passa a ser este conteúdo).',
              examples: [false],
            },
          },
        },
        response: {
          200: { type: 'object', additionalProperties: true },
          400: err400,
          401: err401,
          409: { $ref: 'ErrorResponse#' },
        },
      },
    },
    async (request, reply) => {
      const sessao = await request.jwtVerify<DadosSessao>()
      try {
        return await portfolios.salvar(
          sessao.usuarioId,
          request.body.revisaoEsperada,
          request.body.conteudo,
          request.body.publicado,
        )
      } catch (erro) {
        if (erro instanceof ErroPortfolioUsuario && erro.codigo === 'CONFLITO_REVISAO') {
          return reply.code(409).send({ code: erro.codigo, message: 'O portfólio mudou. Recarregue antes de salvar.' })
        }
        throw erro
      }
    },
  )

  app.post<{ Body: { revisaoEsperada: number } }>(
    '/api/v1/me/portfolio/despublicar',
    {
      schema: {
        tags: ['Portfolio'],
        summary: 'Tira o próprio site do ar',
        description: privateDoc('Visitantes passam a receber 404. O rascunho não é apagado e, ao publicar de novo, o endereço é o mesmo.'),
        security: secured,
        body: {
          type: 'object',
          required: ['revisaoEsperada'],
          additionalProperties: false,
          properties: { revisaoEsperada: { type: 'integer', minimum: 1, examples: [3] } },
        },
        response: {
          200: { type: 'object', additionalProperties: true },
          400: err400,
          401: err401,
          409: { $ref: 'ErrorResponse#' },
        },
      },
    },
    async (request, reply) => {
      const sessao = await request.jwtVerify<DadosSessao>()
      try {
        return await portfolios.despublicar(sessao.usuarioId, request.body.revisaoEsperada)
      } catch (erro) {
        if (erro instanceof ErroPortfolioUsuario && erro.codigo === 'CONFLITO_REVISAO') {
          return reply.code(409).send({ code: erro.codigo, message: 'O portfólio mudou. Recarregue antes de continuar.' })
        }
        throw erro
      }
    },
  )
}
