import 'dotenv/config'
import { randomBytes } from 'node:crypto'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import Fastify from 'fastify'
import cors from '@fastify/cors'
import jwt from '@fastify/jwt'
import fastifyStatic from '@fastify/static'
import swagger from '@fastify/swagger'
import swaggerUi from '@fastify/swagger-ui'
import { adminEmail, config, editorPassword, isLocalDevelopment, plataformaAuthConfigurada } from './configuracao.js'
import type { DadosSessao } from '../plataforma/contratos.js'
import { criarRepositorioPlataforma, type RepositorioPlataforma } from '../plataforma/banco/repositorio-plataforma.js'
import { registerOpenApiSchemas } from './documentos/schemas.js'
import { RevisionConflictError } from '../portfolio/banco/repositorio-portfolio.js'
import { registerAppearanceRoutes } from '../conteudo/controlador-aparencia.js'
import { registerAssistantRoutes } from '../assistente/controlador.js'
import { registerAuthRoutes } from '../autenticacao/controlador.js'
import { registerContentRoutes } from '../conteudo/controlador-conteudo.js'
import { registerEditorRoutes } from '../conteudo/controlador-editor.js'
import { registerExperienceRoutes } from '../conteudo/controlador-experiencia.js'
import { registerHealthRoutes } from './controlador-saude.js'
import { registerPortfolioRoutes } from '../portfolio/controlador-publico.js'
import { registerPortfolioUsuarioRoutes } from '../portfolio/controlador-usuario.js'
import { registerProfileRoutes } from '../conteudo/controlador-perfil.js'
import { registerProjectRoutes } from '../conteudo/controlador-projetos.js'
import { registerUsuarioRoutes } from '../administracao/controlador-usuarios.js'
import { AutenticacaoService } from '../autenticacao/servico-autenticacao.js'
import { ErroPortfolioUsuario } from '../portfolio/servico-usuario.js'
import {
  InvalidOrderError,
  InvalidResourceIdError,
  ResourceAlreadyExistsError,
  ResourceNotFoundError,
} from '../portfolio/servico-portfolio.js'

export const buildApp = async (options: { repositorioPlataforma?: RepositorioPlataforma } = {}) => {
  const repositorioPlataforma = options.repositorioPlataforma ?? criarRepositorioPlataforma()
  const app = Fastify({
    logger: true,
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
    if (
      !plataformaAuthConfigurada() &&
      (request.url === '/api/v1/auth/register' || request.url === '/api/v1/auth/login')
    ) {
      return reply.code(503).send({
        code: 'AUTH_NOT_CONFIGURED',
        message: 'A autenticação ainda não foi configurada neste ambiente.',
      })
    }

    const escrita = ['POST', 'PUT', 'DELETE'].includes(request.method)
    const rotaNova =
      request.url.startsWith('/api/v1/auth/') ||
      request.url.startsWith('/api/v1/me/') ||
      request.url.startsWith('/api/v1/admin/') ||
      request.url === '/api/v1/assistant/messages' ||
      /^\/api\/v1\/portfolios\/[^/]+\/assistant\/messages$/.test(request.url)
    if (!escrita || rotaNova || !request.url.startsWith('/api/v1/')) return

    const sessao = await request.jwtVerify<DadosSessao>()
    if (sessao.papel !== 'administradora') {
      return reply.code(403).send({
        code: 'FORBIDDEN',
        message: 'Esta operação é exclusiva da administradora.',
      })
    }
  })

  await registerAuthRoutes(app, repositorioPlataforma)
  await registerUsuarioRoutes(app, repositorioPlataforma)
  await registerPortfolioUsuarioRoutes(app, repositorioPlataforma)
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
    await app.register(fastifyStatic, { root: distPath, wildcard: false })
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
