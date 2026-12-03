import { buildApp } from '../../backend/compartilhado/aplicacao.js'
import { config } from '../../backend/compartilhado/configuracao.js'

// Os testes que não tratam de planos publicam livremente; com E2E_COM_ASSINATURA=1 vale a regra real
// (publicar exige assinatura ou cortesia), usada pelos testes de assinatura.
const app = await buildApp({
  publicacaoSemAssinatura: process.env.E2E_COM_ASSINATURA !== '1',
  autenticacao: {
    enviadorEmail: {
      estaConfigurado: () => true,
      enviar: async () => ({}),
    },
    gerarCodigo: () => '123456',
  },
})

await app.listen({ host: config.host, port: config.port })
