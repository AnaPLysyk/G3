import { buildApp } from './aplicacao.js'
import { config } from './configuracao.js'

const start = async () => {
  const app = await buildApp()

  // Encerramento gracioso: o Render envia SIGTERM em cada deploy. Parar de aceitar conexões, deixar as
  // requisições em andamento terminarem e fechar o pool do banco evita gravação cortada no meio.
  // Se algo travar, o prazo abaixo derruba o processo para não ficar preso para sempre.
  let encerrando = false
  const encerrar = (sinal: string) => {
    if (encerrando) return
    encerrando = true
    app.log.info({ sinal }, 'Encerrando a API: aguardando as requisições em andamento.')
    const prazo = setTimeout(() => {
      app.log.error('Encerramento passou de 25 segundos; forçando a saída.')
      process.exit(1)
    }, 25_000)
    prazo.unref()
    app.close().then(
      () => process.exit(0),
      (erro) => {
        app.log.error(erro, 'Falha ao encerrar a API.')
        process.exit(1)
      },
    )
  }
  process.on('SIGTERM', () => encerrar('SIGTERM'))
  process.on('SIGINT', () => encerrar('SIGINT'))

  try {
    await app.listen({
      host: config.host,
      port: config.port,
    })
  } catch (error) {
    app.log.error(error)
    process.exit(1)
  }
}

void start().catch((erro) => {
  console.error('Falha ao iniciar a API:', erro instanceof Error ? erro.message : erro)
  process.exit(1)
})
