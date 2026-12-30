// Aplica, em ordem, as migrations de db/migrations que ainda não rodaram.
// Cada arquivo roda numa transação própria; uma falha desfaz só aquele arquivo.
// Uso: npm run db:migrate
import { createHash } from 'node:crypto'
import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import pg from 'pg'

const dir = join(import.meta.dirname, 'migrations')
const lockId = 72027 // qualquer inteiro fixo: impede duas execuções simultâneas

const client = new pg.Client({
  host: process.env.POSTGRES_HOST ?? 'localhost',
  port: Number(process.env.POSTGRES_PORT ?? 5432),
  user: process.env.POSTGRES_USER,
  password: process.env.POSTGRES_PASSWORD,
  database: process.env.POSTGRES_DB,
})

await client.connect()
try {
  await client.query('SELECT pg_advisory_lock($1)', [lockId])
  await client.query(`CREATE TABLE IF NOT EXISTS public.schema_migrations (
    arquivo text PRIMARY KEY,
    checksum char(64) NOT NULL,
    aplicada_em timestamptz NOT NULL DEFAULT now()
  )`)
  const { rows } = await client.query('SELECT arquivo, checksum FROM public.schema_migrations')
  const aplicadas = new Map(rows.map((r) => [r.arquivo, r.checksum]))

  const arquivos = (await readdir(dir)).filter((f) => f.endsWith('.sql')).sort()
  let novas = 0
  for (const arquivo of arquivos) {
    const sql = await readFile(join(dir, arquivo), 'utf8')
    const checksum = createHash('sha256').update(sql).digest('hex')

    if (aplicadas.has(arquivo)) {
      // Migration aplicada não se edita: crie um arquivo novo com a correção
      if (aplicadas.get(arquivo) !== checksum) {
        throw new Error(`${arquivo} foi alterada depois de aplicada`)
      }
      continue
    }

    await client.query('BEGIN')
    try {
      await client.query(sql)
      await client.query(
        'INSERT INTO public.schema_migrations (arquivo, checksum) VALUES ($1, $2)',
        [arquivo, checksum],
      )
      await client.query('COMMIT')
    } catch (err) {
      await client.query('ROLLBACK')
      throw new Error(`${arquivo}: ${err.message}`, { cause: err })
    }
    console.log(`aplicada: ${arquivo}`)
    novas++
  }
  console.log(novas ? `${novas} migration(s) aplicada(s)` : 'banco já está atualizado')
} finally {
  await client.end()
}
