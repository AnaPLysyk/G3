import { readdir, readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { Pool } from 'pg'

const databaseUrl = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL

if (!databaseUrl) {
  throw new Error('Defina DATABASE_URL_UNPOOLED ou DATABASE_URL para executar as migrations.')
}

const pasta = fileURLToPath(new URL('./', import.meta.url))
const pool = new Pool({ connectionString: databaseUrl, max: 1 })

try {
  await pool.query(`CREATE TABLE IF NOT EXISTS migracoes_aplicadas (
    nome TEXT PRIMARY KEY,
    aplicada_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`)

  const jaAplicadas = new Set(
    (await pool.query('SELECT nome FROM migracoes_aplicadas')).rows.map((linha) => linha.nome),
  )
  // Ordem pelo nome: 001-..., 002-... Cada arquivo roda uma vez, dentro de uma transação.
  const arquivos = (await readdir(pasta)).filter((nome) => nome.endsWith('.sql')).sort()

  for (const arquivo of arquivos) {
    if (jaAplicadas.has(arquivo)) {
      console.log(`MIGRATION_JA_APLICADA | ${arquivo}`)
      continue
    }
    const client = await pool.connect()
    try {
      await client.query('BEGIN')
      await client.query(await readFile(pasta + arquivo, 'utf8'))
      await client.query('INSERT INTO migracoes_aplicadas (nome) VALUES ($1)', [arquivo])
      await client.query('COMMIT')
      console.log(`MIGRATION_OK | ${arquivo}`)
    } catch (erro) {
      await client.query('ROLLBACK')
      throw erro
    } finally {
      client.release()
    }
  }
} finally {
  await pool.end()
}
