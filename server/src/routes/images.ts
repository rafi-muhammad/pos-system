import type { FastifyInstance } from 'fastify'
import type { DB } from '../db/database.js'
import { requireAuth } from '../lib/guard.js'
import { notFound } from '../lib/errors.js'
import { readImage } from '../lib/storage.js'

interface ImageRow {
  id: string
  path_full: string
  path_thumb: string
  mime: string
  sha256: string
}

export async function imageRoutes(app: FastifyInstance, db: DB): Promise<void> {
  app.get('/images/:id', async (request, reply) => {
    requireAuth(request)
    const { id } = request.params as { id: string }
    const query = request.query as { variant?: string }
    const variant = query.variant === 'full' ? 'full' : 'thumb'

    const row =
      (db.prepare('SELECT * FROM product_images WHERE id = ?').get(id) as
        | ImageRow
        | undefined) ??
      (db.prepare('SELECT * FROM category_images WHERE id = ?').get(id) as
        | ImageRow
        | undefined)
    if (!row) throw notFound('Gambar tidak ditemukan.')

    const etag = `"${row.sha256}-${variant}"`
    if (request.headers['if-none-match'] === etag) {
      return reply.code(304).send()
    }

    const buffer = await readImage(
      variant === 'full' ? row.path_full : row.path_thumb,
    )

    return reply
      .header('ETag', etag)
      .header('Cache-Control', 'private, max-age=31536000, immutable')
      .header('X-Content-Type-Options', 'nosniff')
      .type('image/webp')
      .send(buffer)
  })
}
