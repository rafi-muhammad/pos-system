import fs from 'node:fs'
import path from 'node:path'
import Fastify from 'fastify'
import type { FastifyInstance } from 'fastify'
import cookie from '@fastify/cookie'
import multipart from '@fastify/multipart'
import rateLimit from '@fastify/rate-limit'
import { ZodError } from 'zod'
import type { DB } from './db/database.js'
import { config } from './config.js'
import { AppError } from './lib/errors.js'
import { resolveSession, SESSION_COOKIE } from './lib/session.js'
import { authRoutes } from './routes/auth.js'
import { bootstrapRoutes } from './routes/bootstrap.js'
import { productRoutes } from './routes/products.js'
import { categoryRoutes } from './routes/categories.js'
import { imageRoutes } from './routes/images.js'
import { shiftRoutes } from './routes/shifts.js'
import { orderRoutes } from './routes/orders.js'
import { settingsRoutes } from './routes/settings.js'
import { reportRoutes } from './routes/reports.js'
import { adminRoutes } from './routes/admin.js'

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
}

function serveStatic(app: FastifyInstance): void {
  app.setNotFoundHandler((request, reply) => {
    if (request.url.startsWith('/api/')) {
      return reply.code(404).send({
        error: { code: 'NOT_FOUND', message: 'Endpoint tidak ditemukan.' },
      })
    }
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return reply.code(404).send({ error: { code: 'NOT_FOUND', message: 'Tidak ditemukan.' } })
    }

    const dist = config.webDist
    if (!fs.existsSync(dist)) {
      return reply
        .code(404)
        .type('text/plain; charset=utf-8')
        .send('Frontend belum dibangun. Jalankan `npm run build` di root proyek.')
    }

    const urlPath = decodeURIComponent(request.url.split('?')[0])
    const target = path.resolve(dist, `.${urlPath}`)
    if (!target.startsWith(path.resolve(dist))) {
      return reply.code(403).send({ error: { code: 'FORBIDDEN', message: 'Akses ditolak.' } })
    }

    const file = fs.existsSync(target) && fs.statSync(target).isFile() ? target : null
    const resolved = file ?? path.join(dist, 'index.html')
    if (!fs.existsSync(resolved)) {
      return reply.code(404).send({ error: { code: 'NOT_FOUND', message: 'Tidak ditemukan.' } })
    }

    const ext = path.extname(resolved).toLowerCase()
    const cache = file
      ? ext === '.html'
        ? 'no-cache'
        : 'public, max-age=31536000, immutable'
      : 'no-cache'
    reply.header('Cache-Control', cache).type(MIME[ext] ?? 'application/octet-stream')
    return reply.send(fs.createReadStream(resolved))
  })
}

export async function buildApp(db: DB): Promise<FastifyInstance> {
  const app = Fastify({
    logger: {
      level: process.env.LOG_LEVEL ?? 'info',
      redact: ['req.headers.cookie', 'req.headers.authorization', 'req.headers["set-cookie"]'],
    },
    bodyLimit: 1_048_576,
    trustProxy: false,
  })

  await app.register(cookie)
  await app.register(multipart, {
    limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 10 },
  })
  await app.register(rateLimit, {
    max: 600,
    timeWindow: '1 minute',
    allowList: [],
  })

  app.decorateRequest('auth', null)
  app.decorateRequest('sessionTokenHash', null)

  app.addHook('onRequest', async (request) => {
    const token = request.cookies[SESSION_COOKIE]
    request.auth = resolveSession(db, token)
    request.sessionTokenHash = token ?? null
  })

  app.addHook('onRequest', async (request) => {
    const unsafe = ['POST', 'PUT', 'PATCH', 'DELETE']
    if (!unsafe.includes(request.method)) return
    const origin = request.headers.origin
    if (!origin) return
    if (!config.allowedOrigins.includes(origin)) {
      throw new AppError(403, 'ORIGIN_NOT_ALLOWED', 'Origin permintaan tidak diizinkan.')
    }
  })

  app.setErrorHandler((error, request, reply) => {
    if (error instanceof AppError) {
      return reply.code(error.status).send({
        error: {
          code: error.code,
          message: error.message,
          details: error.details,
        },
      })
    }

    if (error instanceof ZodError) {
      return reply.code(400).send({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Data permintaan tidak valid.',
          details: error.issues.map((issue) => ({
            path: issue.path.join('.'),
            message: issue.message,
          })),
        },
      })
    }

    const status = (error as { statusCode?: number }).statusCode
    if (status && status >= 400 && status < 500) {
      const known = error as { code?: string; message: string }
      return reply.code(status).send({
        error: {
          code: known.code ?? 'REQUEST_ERROR',
          message: known.message,
        },
      })
    }

    request.log.error({ err: error }, 'unhandled error')
    return reply.code(500).send({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Terjadi kesalahan pada server.',
      },
    })
  })

  app.get('/healthz', async () => ({ ok: true, uptime: process.uptime() }))
  app.get('/readyz', async () => {
    db.prepare('SELECT 1').get()
    return { ok: true, database: 'ready' }
  })

  await app.register(
    async (api) => {
      await authRoutes(api, db)
      await bootstrapRoutes(api, db)
      await productRoutes(api, db)
      await categoryRoutes(api, db)
      await imageRoutes(api, db)
      await shiftRoutes(api, db)
      await orderRoutes(api, db)
      await settingsRoutes(api, db)
      await reportRoutes(api, db)
      await adminRoutes(api, db)
    },
    { prefix: '/api/v1' },
  )

  serveStatic(app)

  return app
}
