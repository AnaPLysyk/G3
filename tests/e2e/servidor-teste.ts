import { buildApp } from '../../backend/compartilhado/aplicacao.js'
import { RepositorioPlataformaEmMemoria } from '../../backend/compartilhado/banco/repositorio-plataforma.js'
import { config } from '../../backend/compartilhado/configuracao.js'

// Nos E2E cada teste cadastra a própria conta. O limite real de envios de e-mail (40 por hora no total) protege o
// custo em produção e é coberto pelos testes unitários; aqui ele só derrubaria a suíte em cascata. Por isso este
// repositório não registra os envios, e o limite nunca é atingido.
class RepositorioDosTestes extends RepositorioPlataformaEmMemoria {
  async registrarEventoEnvioEmail() {}
}

// Os testes que não tratam de planos publicam livremente; com E2E_COM_ASSINATURA=1 vale a regra real
// (publicar exige assinatura ou cortesia), usada pelos testes de assinatura.
const app = await buildApp({
  repositorioPlataforma: new RepositorioDosTestes(),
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
