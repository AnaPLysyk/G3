import { buildApp } from './aplicacao.js'
import { config } from './configuracao.js'

const start = async () => {
  const app = await buildApp()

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

void start()
