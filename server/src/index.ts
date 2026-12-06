import { buildApp } from './app.js'
import { config } from './config.js'
import { openDatabase } from './db/database.js'
import { ensureSeeded } from './db/seed-demo.js'

async function main(): Promise<void> {
  const db = openDatabase()
  await ensureSeeded(db)

  const app = await buildApp(db)
  try {
    await app.listen({ port: config.port, host: config.host })
    app.log.info(
      { dataDir: config.dataDir, port: config.port, host: config.host },
      'Warung POS API siap',
    )
  } catch (error) {
    app.log.error(error)
    db.close()
    process.exit(1)
  }

  let closing = false
  const shutdown = async (signal: string) => {
    if (closing) return
    closing = true
    app.log.info({ signal }, 'menutup server')
    try {
      await app.close()
      db.pragma('wal_checkpoint(TRUNCATE)')
      db.close()
    } finally {
      process.exit(0)
    }
  }

  process.on('SIGINT', () => void shutdown('SIGINT'))
  process.on('SIGTERM', () => void shutdown('SIGTERM'))
}

void main()
