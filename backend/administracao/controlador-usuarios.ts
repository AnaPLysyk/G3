import type { FastifyInstance } from 'fastify'
import type { DadosSessao, StatusUsuario } from '../compartilhado/contratos.js'
import type { RepositorioPlataforma } from '../compartilhado/banco/repositorio-plataforma.js'
import { AutenticacaoService, ErroAutenticacao } from '../autenticacao/servico-autenticacao.js'
import { err400, err401, privateDoc, secured } from '../compartilhado/documentos/documentos-openapi.js'

export const registerUsuarioRoutes = async (
  app: FastifyInstance,
  repositorio: RepositorioPlataforma,
) => {
  const autenticacao = new AutenticacaoService(repositorio)

  app.get(
    '/api/v1/admin/users',
    {
      schema: {
        tags: ['Users'],
        summary: 'Lista contas da plataforma',
        description: privateDoc('Disponível somente para a administradora.'),
        security: secured,
        response: {
          200: { type: 'array', items: { type: 'object', additionalProperties: true } },
          401: err401,
          403: { $ref: 'ErrorResponse#' },
        },
      },
    },
    async (request, reply) => {
      const sessao = await request.jwtVerify<DadosSessao>()
      if (sessao.papel !== 'administradora') {
        return reply.code(403).send({ code: 'FORBIDDEN', message: 'Acesso exclusivo da administradora.' })
      }
      return autenticacao.listarUsuarios()
    },
  )

  app.put<{ Params: { id: string }; Body: { status: StatusUsuario } }>(
    '/api/v1/admin/users/:id/status',
    {
      schema: {
        tags: ['Users'],
        summary: 'Bloqueia ou desbloqueia uma conta',
        description: privateDoc('A administradora pode alterar apenas contas comuns.'),
        security: secured,
        params: {
          type: 'object',
          required: ['id'],
          properties: { id: { type: 'string', format: 'uuid' } },
        },
        body: {
          type: 'object',
          required: ['status'],
          additionalProperties: false,
          properties: { status: { type: 'string', enum: ['ativo', 'bloqueado'] } },
        },
        response: {
          204: { type: 'null' },
          400: err400,
          401: err401,
          403: { $ref: 'ErrorResponse#' },
        },
      },
    },
    async (request, reply) => {
      const sessao = await request.jwtVerify<DadosSessao>()
      if (sessao.papel !== 'administradora') {
        return reply.code(403).send({ code: 'FORBIDDEN', message: 'Acesso exclusivo da administradora.' })
      }
      try {
        await autenticacao.alterarStatus(request.params.id, request.body.status)
        return reply.code(204).send()
      } catch (erro) {
        if (erro instanceof ErroAutenticacao) {
          return reply.code(400).send({ code: erro.codigo, message: 'Não foi possível alterar esta conta.' })
        }
        throw erro
      }
    },
  )
}
