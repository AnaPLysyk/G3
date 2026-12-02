import { buildApp } from '../../backend/compartilhado/aplicacao.js'
import { config } from '../../backend/compartilhado/configuracao.js'

const app = await buildApp({
  autenticacao: {
    enviadorEmail: {
      estaConfigurado: () => true,
      enviar: async () => ({}),
    },
    gerarCodigo: () => '123456',
  },
})

await app.listen({ host: config.host, port: config.port })
