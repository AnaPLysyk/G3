import { randomUUID } from 'node:crypto'
import type { FastifyInstance } from 'fastify'
import type { DadosSessao } from '../compartilhado/contratos.js'
import type { RepositorioPlataforma } from '../compartilhado/banco/repositorio-plataforma.js'
import { AutenticacaoService, ErroAutenticacao } from './servico-autenticacao.js'
import { err400, err401, privateDoc, publicDoc, secured } from '../compartilhado/documentos/documentos-openapi.js'

interface CadastroBody {
  nome: string
  email: string
  password: string
}

interface LoginBody {
  email: string
  password: string
}

interface AlterarSenhaBody {
  senhaAtual: string
  senhaNova: string
}

const schemaSenha = {
  type: 'string',
  minLength: 8,
  maxLength: 128,
  description: 'Senha com pelo menos 8 caracteres.',
}

const erroAutenticacao = (erro: unknown) => {
  if (!(erro instanceof ErroAutenticacao)) throw erro
  const status = erro.codigo === 'MUITAS_TENTATIVAS' ? 429 : erro.codigo === 'EMAIL_EM_USO' ? 409 : 401
  const mensagens: Record<string, string> = {
    MUITAS_TENTATIVAS: 'Muitas tentativas. Aguarde antes de tentar novamente.',
    EMAIL_EM_USO: 'Este e-mail já está cadastrado.',
    CREDENCIAIS_INVALIDAS: 'E-mail ou senha inválidos.',
    USUARIO_BLOQUEADO: 'Esta conta está bloqueada.',
  }
  return { status, body: { code: erro.codigo, message: mensagens[erro.codigo] ?? 'Acesso negado.' } }
}

export const registerAuthRoutes = async (
  app: FastifyInstance,
  repositorio: RepositorioPlataforma,
) => {
  const autenticacao = new AutenticacaoService(repositorio)

  app.post<{ Body: CadastroBody }>(
    '/api/v1/auth/register',
    {
      schema: {
        tags: ['Auth'],
        summary: 'Cria uma conta e um portfólio inicial',
        description: publicDoc('Cria uma conta comum. Não envia e-mail e nunca cria permissão administrativa.'),
        body: {
          type: 'object',
          required: ['nome', 'email', 'password'],
          additionalProperties: false,
          properties: {
            nome: { type: 'string', minLength: 2, maxLength: 120 },
            email: { type: 'string', format: 'email', maxLength: 254 },
            password: schemaSenha,
          },
        },
        response: {
          201: { type: 'object', additionalProperties: true },
          400: err400,
          409: { $ref: 'ErrorResponse#' },
          429: { $ref: 'ErrorResponse#' },
        },
      },
    },
    async (request, reply) => {
      try {
        const cadastro = await autenticacao.cadastrar(
          request.body.nome,
          request.body.email,
          request.body.password,
          request.ip,
        )
        return reply.code(201).send(cadastro)
      } catch (erro) {
        const resposta = erroAutenticacao(erro)
        return reply.code(resposta.status).send(resposta.body)
      }
    },
  )

  app.post<{ Body: LoginBody }>(
    '/api/v1/auth/login',
    {
      schema: {
        tags: ['Auth'],
        summary: 'Autentica uma conta',
        description: publicDoc('Valida e-mail e senha no backend e cria uma sessão revogável.'),
        body: {
          type: 'object',
          required: ['email', 'password'],
          additionalProperties: false,
          properties: {
            email: { type: 'string', format: 'email', maxLength: 254 },
            password: { type: 'string', minLength: 1, maxLength: 128 },
          },
        },
        response: {
          200: { type: 'object', additionalProperties: true },
          400: err400,
          401: err401,
          429: { $ref: 'ErrorResponse#' },
        },
      },
    },
    async (request, reply) => {
      try {
        const usuario = await autenticacao.autenticar(
          request.body.email,
          request.body.password,
          request.ip,
        )
        const sessaoId = randomUUID()
        const expiraEm = new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString()
        const accessToken = await reply.jwtSign(
          { usuarioId: usuario.id, papel: usuario.papel, sessaoId, email: usuario.email },
          { sign: { sub: usuario.id, jti: sessaoId, expiresIn: '2h' } },
        )
        await autenticacao.registrarSessaoAssinada(sessaoId, usuario.id, accessToken, expiraEm)
        return { accessToken, tokenType: 'Bearer', expiresAt: expiraEm, usuario }
      } catch (erro) {
        const resposta = erroAutenticacao(erro)
        return reply.code(resposta.status).send(resposta.body)
      }
    },
  )

  app.get(
    '/api/v1/auth/me',
    {
      schema: {
        tags: ['Auth'],
        summary: 'Retorna a conta autenticada',
        description: privateDoc('Confirma a sessão e retorna somente dados públicos da conta.'),
        security: secured,
        response: { 200: { type: 'object', additionalProperties: true }, 401: err401 },
      },
    },
    async (request) => {
      const sessao = await request.jwtVerify<DadosSessao>()
      const usuario = await repositorio.buscarUsuarioPorId(sessao.usuarioId)
      return usuario
        ? { id: usuario.id, nome: usuario.nome, email: usuario.email, papel: usuario.papel, status: usuario.status }
        : null
    },
  )

  app.post(
    '/api/v1/auth/logout',
    {
      schema: {
        tags: ['Auth'],
        summary: 'Encerra a sessão atual',
        description: privateDoc('Revoga a sessão no servidor; o mesmo token deixa de ser aceito.'),
        security: secured,
        response: { 204: { type: 'null' }, 401: err401 },
      },
    },
    async (request, reply) => {
      const sessao = await request.jwtVerify<DadosSessao>()
      await repositorio.encerrarSessao(sessao.sessaoId, sessao.usuarioId)
      return reply.code(204).send()
    },
  )

  app.put<{ Body: AlterarSenhaBody }>(
    '/api/v1/auth/password',
    {
      schema: {
        tags: ['Auth'],
        summary: 'Altera a senha da conta',
        description: privateDoc('Exige a senha atual e encerra todas as sessões após a alteração.'),
        security: secured,
        body: {
          type: 'object',
          required: ['senhaAtual', 'senhaNova'],
          additionalProperties: false,
          properties: {
            senhaAtual: { type: 'string', minLength: 1, maxLength: 128 },
            senhaNova: schemaSenha,
          },
        },
        response: { 204: { type: 'null' }, 400: err400, 401: err401 },
      },
    },
    async (request, reply) => {
      const sessao = await request.jwtVerify<DadosSessao>()
      try {
        await autenticacao.alterarSenha(sessao.usuarioId, request.body.senhaAtual, request.body.senhaNova)
        return reply.code(204).send()
      } catch (erro) {
        const resposta = erroAutenticacao(erro)
        return reply.code(resposta.status).send(resposta.body)
      }
    },
  )
}
