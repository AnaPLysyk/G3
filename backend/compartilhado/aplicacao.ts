import 'dotenv/config'
import { randomBytes } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import Fastify from 'fastify'
import cors from '@fastify/cors'
import jwt from '@fastify/jwt'
import fastifyStatic from '@fastify/static'
import swagger from '@fastify/swagger'
import swaggerUi from '@fastify/swagger-ui'
import { adminEmail, config, editorPassword, isLocalDevelopment, plataformaAuthConfigurada } from './configuracao.js'
import type { DadosSessao } from './contratos.js'
import { criarRepositorioPlataforma, type RepositorioPlataforma } from './banco/repositorio-plataforma.js'
import { registerOpenApiSchemas } from './documentos/schemas.js'
import { RevisionConflictError } from '../site-publico/banco/repositorio-portfolio.js'
import { registerAppearanceRoutes } from '../editor/controlador-aparencia.js'
import { registerAssistantRoutes } from '../assistente/controlador.js'
import { registerAuthRoutes } from '../autenticacao/controlador.js'
import { registerContentRoutes } from '../editor/controlador-conteudo.js'
import { registerEditorRoutes } from '../editor/controlador-editor.js'
import { registerExperienceRoutes } from '../editor/controlador-experiencia.js'
import { registerHealthRoutes } from './controlador-saude.js'
import { registerPortfolioRoutes } from '../site-publico/controlador-publico.js'
import { registerPortfolioUsuarioRoutes } from '../site-publico/controlador-usuario.js'
import { registerContatoRoutes } from '../site-publico/controlador-contato.js'
import { registerProfileRoutes } from '../editor/controlador-perfil.js'
import { registerProjectRoutes } from '../editor/controlador-projetos.js'
import { registerUsuarioRoutes } from '../administracao/controlador-usuarios.js'
import { AutenticacaoService } from '../autenticacao/servico-autenticacao.js'
import { BrevoEmailSender } from '../autenticacao/servico-email.js'
import type { DependenciasRotasAutenticacao } from '../autenticacao/controlador.js'
import { ErroPortfolioUsuario } from '../site-publico/servico-usuario.js'
import { aplicarMetadadosNoHtml, metadadosDoSite } from '../site-publico/metadados-da-pagina.js'
import {
  InvalidOrderError,
  InvalidResourceIdError,
  ResourceAlreadyExistsError,
  ResourceNotFoundError,
} from '../site-publico/servico-portfolio.js'

function caminhoDecodificado(url: string) {
  const semQuery = url.split('?')[0]
  try {
    return decodeURIComponent(semQuery)
  } catch {
    return semQuery
  }
}

export const buildApp = async (options: {
  repositorioPlataforma?: RepositorioPlataforma
  autenticacao?: DependenciasRotasAutenticacao
} = {}) => {
  const repositorioPlataforma = options.repositorioPlataforma ?? criarRepositorioPlataforma()
  const app = Fastify({
    // O token nunca deve aparecer em log, mesmo que um dia os cabeçalhos passem a ser registrados.
    // O IP do visitante também fica fora: os limites de envio guardam apenas o hash dele.
    logger: { redact: ['req.headers.authorization', 'req.headers.cookie', 'req.remoteAddress'] },
    trustProxy: process.env.RENDER === 'true',
  })

  // Cabeçalhos de segurança básicos. Não há CSP ainda: o protótipo usa scripts e estilos
  // inline e uma CSP rígida precisa ser medida antes (primeiro em modo de relatório).
  app.addHook('onSend', async (_request, reply) => {
    reply.header('X-Content-Type-Options', 'nosniff')
    reply.header('Referrer-Policy', 'strict-origin-when-cross-origin')
    reply.header('Permissions-Policy', 'camera=(), microphone=(), geolocation=()')
    // O site publicado é carregado em iframe da mesma origem, então SAMEORIGIN e não DENY.
    reply.header('X-Frame-Options', 'SAMEORIGIN')
    if (!isLocalDevelopment) reply.header('Strict-Transport-Security', 'max-age=15552000')
  })

  await app.register(cors, {
    origin: config.frontendOrigin,
    credentials: true,
  })

  await app.register(jwt, {
    secret:
      config.jwtSecret ??
      (isLocalDevelopment
        ? 'local-development-jwt-secret-only'
        : randomBytes(32).toString('hex')),
    trusted: async (_request, token) => {
      const usuarioId = token.usuarioId as string | undefined
      const sessaoId = token.sessaoId as string | undefined
      return Boolean(
        usuarioId &&
          sessaoId &&
          (await repositorioPlataforma.sessaoAtiva(sessaoId, usuarioId)),
      )
    },
  })

  await app.register(swagger, {
    openapi: {
      info: {
        title: 'Ana Portfolio API',
        description: [
          '### O que é esta API?',
          'Esta API é a forma de consultar e alterar os dados usados pelo portfólio. Pelo Swagger você pode testar essas operações manualmente, sem precisar usar o frontend.',
          '',
          '### Como testar um endpoint?',
          '1. Abra o endpoint.',
          '2. Clique em **Try it out**.',
          '3. Preencha os campos mostrados.',
          '4. Clique em **Execute**.',
          '5. Confira o código e a resposta retornada.',
          '',
          '### O que significam GET, POST, PUT e DELETE?',
          '- **GET** = consultar dados.',
          '- **POST** = criar algo novo.',
          '- **PUT** = alterar dados existentes.',
          '- **DELETE** = remover.',
          '',
          '### Login e token',
          'Algumas operações podem ser executadas por qualquer pessoa e outras exigem login. Depois do login, a API devolve um `accessToken`. Esse token funciona como uma identificação temporária para permitir alterações. Copie o valor e informe no botão **Authorize**.',
          '',
          '### revision e expectedRevision',
          '`revision` é o número da versão atual dos dados.',
          '',
          'Antes de alterar alguma informação, faça o GET correspondente e veja o valor de `revision`.',
          '',
          'Ao salvar, envie esse mesmo número em `expectedRevision`.',
          '',
          'Isso evita que uma alteração sobrescreva outra feita depois.',
          '',
          'Exemplo curto:',
          '',
          'GET retornou: `revision: 4`',
          '',
          'Então no PUT, POST ou DELETE use: `expectedRevision: 4`',
          '',
          'Se retornar **409**, faça um novo GET porque os dados mudaram.',
          '',
          '### Códigos de resposta',
          '- **200** = operação realizada.',
          '- **201** = item criado.',
          '- **204** = operação realizada sem conteúdo na resposta.',
          '- **400** = algum dado enviado está incorreto ou faltando.',
          '- **401** = precisa fazer login ou o token não é mais válido.',
          '- **404** = o item procurado não existe.',
          '- **409** = os dados mudaram desde o último GET ou, em criação, o ID já existe.',
          '- **503** = autenticação ainda não foi configurada no ambiente.',
        ].join('\n'),
        version: '1.0.0',
      },
      servers: [
        {
          url: 'http://localhost:3333',
          description: 'Desenvolvimento local',
        },
      ],
      components: {
        securitySchemes: {
          bearerAuth: {
            type: 'http',
            scheme: 'bearer',
            bearerFormat: 'JWT',
          },
        },
      },
      tags: [
        { name: 'Health', description: '🔓 Teste se a API está no ar' },
        { name: 'Auth', description: 'Login e sessão. O token vai no botão Authorize' },
        { name: 'Users', description: 'Contas e administração da plataforma' },
        { name: 'Portfolio', description: 'Documento completo do portfólio' },
        { name: 'Profile', description: 'Identidade, contato e foto' },
        { name: 'Content', description: 'Home, Sobre, competências, formação e textos' },
        { name: 'Projects', description: 'Projetos e ordenação' },
        { name: 'Experience', description: 'Trajetória profissional e ordenação' },
        { name: 'Appearance', description: 'Tema, cor, espaçamento e formato' },
        { name: 'Editor', description: 'Layouts, ícones, estilos e elementos livres' },
        { name: 'Assistant', description: 'Configuração, contextos e chat' },
        { name: 'Contact', description: 'Formulário de contato dos sites e mensagens recebidas' },
      ],
    },
  })

  await app.register(swaggerUi, {
    routePrefix: '/docs',
    uiConfig: {
      docExpansion: 'list',
      deepLinking: true,
      defaultModelRendering: 'model',
      defaultModelsExpandDepth: -1,
    },
  })

  registerOpenApiSchemas(app)

  await registerHealthRoutes(app)
  const emailAdministradora = adminEmail()
  const senhaAdministradora = editorPassword()
  if (emailAdministradora && senhaAdministradora) {
    await new AutenticacaoService(repositorioPlataforma).garantirAdministradora(
      config.adminName,
      emailAdministradora,
      senhaAdministradora,
    )
  }

  app.addHook('onRequest', async (request, reply) => {
    // O roteador decodifica a URL (ex.: /%61pi/v1 vira /api/v1), então a checagem precisa
    // olhar o mesmo caminho decodificado e sem query string, senão a rota passa sem proteção.
    const caminho = caminhoDecodificado(request.url)

    if (!plataformaAuthConfigurada() && caminho.startsWith('/api/v1/auth/')) {
      return reply.code(503).send({
        code: 'AUTH_NOT_CONFIGURED',
        message: 'A autenticação ainda não foi configurada neste ambiente.',
      })
    }

    const escrita = ['POST', 'PUT', 'DELETE'].includes(request.method)
    const rotaNova =
      caminho.startsWith('/api/v1/auth/') ||
      caminho.startsWith('/api/v1/me/') ||
      caminho.startsWith('/api/v1/admin/') ||
      caminho === '/api/v1/assistant/messages' ||
      /^\/api\/v1\/portfolios\/[^/]+\/(assistant\/messages|contato)$/.test(caminho)
    if (!escrita || rotaNova || !caminho.startsWith('/api/v1/')) return

    const sessao = await request.jwtVerify<DadosSessao>()
    if (sessao.papel !== 'administradora') {
      return reply.code(403).send({
        code: 'FORBIDDEN',
        message: 'Esta operação é exclusiva da administradora.',
      })
    }
  })

  await registerAuthRoutes(app, repositorioPlataforma, options.autenticacao)
  await registerUsuarioRoutes(app, repositorioPlataforma)
  await registerPortfolioUsuarioRoutes(app, repositorioPlataforma)
  await registerContatoRoutes(app, repositorioPlataforma, options.autenticacao?.enviadorEmail ?? new BrevoEmailSender())
  await registerPortfolioRoutes(app)
  await registerProfileRoutes(app)
  await registerContentRoutes(app)
  await registerProjectRoutes(app)
  await registerExperienceRoutes(app)
  await registerAppearanceRoutes(app)
  await registerEditorRoutes(app)
  await registerAssistantRoutes(app, repositorioPlataforma)

  app.setErrorHandler((error: any, request, reply) => {
    if (error.validation) {
      return reply.code(400).send({
        code: 'VALIDATION_ERROR',
        message: 'A requisição não atende ao contrato da API.',
        details: {
          validation: error.validation,
        },
      })
    }

    if (error instanceof RevisionConflictError) {
      return reply.code(409).send({
        code: 'REVISION_CONFLICT',
        message:
          'O portfólio foi alterado depois que esta edição começou. Recarregue a revisão atual antes de salvar.',
        details: {
          expectedRevision: error.expectedRevision,
          currentRevision: error.currentRevision,
        },
      })
    }

    if (error instanceof ResourceNotFoundError) {
      return reply.code(404).send({
        code: 'RESOURCE_NOT_FOUND',
        message: `${error.resource} não encontrado.`,
        details: { id: error.id },
      })
    }

    if (error instanceof ResourceAlreadyExistsError) {
      return reply.code(409).send({
        code: 'RESOURCE_ALREADY_EXISTS',
        message: `${error.resource} já existe.`,
        details: { id: error.id },
      })
    }

    if (error instanceof InvalidOrderError) {
      return reply.code(400).send({
        code: 'INVALID_ORDER',
        message:
          'A ordenação precisa conter exatamente os IDs atuais, sem duplicidade.',
        details: { resource: error.resource },
      })
    }

    if (error instanceof InvalidResourceIdError) {
      return reply.code(400).send({
        code: 'RESOURCE_ID_MISMATCH',
        message: 'O ID da URL deve ser o mesmo ID enviado no corpo.',
        details: {
          resource: error.resource,
          pathId: error.pathId,
          bodyId: error.bodyId,
        },
      })
    }

    if (error instanceof ErroPortfolioUsuario) {
      const conflito = error.codigo === 'CONFLITO_REVISAO'
      return reply.code(conflito ? 409 : 404).send({
        code: error.codigo,
        message: conflito
          ? 'O portfólio mudou. Recarregue antes de salvar.'
          : 'Portfólio não encontrado.',
      })
    }

    if (error.code === 'FST_ERR_CTP_BODY_TOO_LARGE') {
      return reply.code(413).send({
        code: 'PAYLOAD_TOO_LARGE',
        message: 'O conteúdo enviado é grande demais. Use uma imagem menor e tente de novo.',
      })
    }

    if (error.statusCode === 401) {
      return reply.code(401).send({
        code: 'UNAUTHORIZED',
        message: 'Autenticação obrigatória ou token inválido.',
      })
    }

    request.log.error(error)

    return reply.code(error.statusCode ?? 500).send({
      code: 'INTERNAL_ERROR',
      message: 'Não foi possível concluir a operação.',
    })
  })

  const distPath = fileURLToPath(new URL('../../dist', import.meta.url))
  if (existsSync(join(distPath, 'index.html'))) {
    await app.register(fastifyStatic, {
      root: distPath,
      wildcard: false,
      // Arquivos de /assets têm o conteúdo no nome (hash do Vite): o navegador pode guardar por um ano.
      // O resto (HTML e protótipo) sempre revalida, para uma publicação nova aparecer na hora.
      cacheControl: false,
      setHeaders: (resposta, caminho) => {
        const ehAssetComHash = /[\\/]assets[\\/].+-[A-Za-z0-9_-]{8}\.(js|css|woff2?|png|webp|svg)$/.test(caminho)
        resposta.header('Cache-Control', ehAssetComHash ? 'public, max-age=31536000, immutable' : 'no-cache')
      },
    })

    // Cada site publicado sai com o próprio título, descrição e Open Graph no HTML.
    // O portfólio da Ana ('ana') mantém o HTML original.
    const htmlBase = readFileSync(join(distPath, 'index.html'), 'utf-8')
    app.get<{ Params: { endereco: string } }>('/p/:endereco', {
      schema: {
        tags: ['Portfolio'],
        summary: 'Página HTML de um site publicado',
        description:
          '🔓 Não exige login. Devolve a página do site com título, descrição, Open Graph e URL canônica do próprio site, para buscadores e prévias de compartilhamento. Endereço inexistente ou não publicado recebe metadados neutros com `noindex`. O conteúdo do site é carregado depois por `GET /api/v1/portfolios/{endereco}`.',
        params: {
          type: 'object',
          required: ['endereco'],
          properties: { endereco: { type: 'string', minLength: 1, maxLength: 80, description: 'Endereço público do site, por exemplo `ana`.' } },
        },
        response: { 200: { description: 'Página HTML.', type: 'string' } },
      },
    }, async (request, reply) => {
      const endereco = request.params.endereco
      if (endereco === 'ana') return reply.type('text/html; charset=utf-8').send(htmlBase)
      const portfolio = await repositorioPlataforma.buscarPortfolioPublicado(endereco)
      const origem = `${request.protocol}://${request.hostname}`
      const metadados = metadadosDoSite(portfolio?.conteudo, endereco, origem)
      return reply.type('text/html; charset=utf-8').send(aplicarMetadadosNoHtml(htmlBase, metadados))
    })
    app.setNotFoundHandler((request, reply) => {
      if (request.url.startsWith('/api/')) {
        return reply.code(404).send({ code: 'NOT_FOUND', message: 'Endpoint não encontrado.' })
      }
      return reply.sendFile('index.html')
    })
  }

  app.addHook('onClose', async () => {
    await repositorioPlataforma.fechar()
  })

  return app
}
