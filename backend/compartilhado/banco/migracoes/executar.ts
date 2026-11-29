import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { Pool } from 'pg'

const databaseUrl = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL

if (!databaseUrl) {
  throw new Error('Defina DATABASE_URL_UNPOOLED ou DATABASE_URL para executar as migrations.')
}

const pool = new Pool({ connectionString: databaseUrl, max: 1 })
const migrationPath = fileURLToPath(new URL('./001-plataforma.sql', import.meta.url))

try {
  await pool.query(await readFile(migrationPath, 'utf8'))
  console.log('MIGRATION_OK | 001-plataforma.sql')
} finally {
  await pool.end()
}
