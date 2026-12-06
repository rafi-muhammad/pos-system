import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import type { DB } from '../db/database.js'
import { nowIso } from '../db/database.js'
import { writeAudit } from '../lib/audit.js'
import { badRequest, conflict, notFound } from '../lib/errors.js'
import { requireAuth, requirePermission } from '../lib/guard.js'
import { uuid } from '../lib/ids.js'
import { rowToCategory } from '../lib/serializers.js'
import type { CategoryRow } from '../lib/rows.js'
import { deleteImageFiles, processCategoryImage } from '../lib/storage.js'

const createSchema = z
  .object({
    name: z.string().trim().min(1).max(60),
    icon: z.string().trim().min(1).max(8),
    active: z.boolean().optional(),
  })
  .strict()

const updateSchema = z
  .object({
    name: z.string().trim().min(1).max(60).optional(),
    icon: z.string().trim().min(1).max(8).optional(),
    active: z.boolean().optional(),
  })
  .strict()

const moveSchema = z
  .object({ direction: z.enum(['up', 'down']) })
  .strict()

function getCategory(db: DB, id: string): CategoryRow {
  const row = db
    .prepare(
      `SELECT c.*, i.id AS image_id
       FROM categories c
       LEFT JOIN category_images i ON i.category_id = c.id
       WHERE c.id = ?`,
    )
    .get(id) as CategoryRow | undefined
  if (!row) throw notFound('Kategori tidak ditemukan.')
  return row
}

function listCategories(db: DB): CategoryRow[] {
  return db
    .prepare(
      `SELECT c.*, i.id AS image_id
       FROM categories c
       LEFT JOIN category_images i ON i.category_id = c.id
       ORDER BY c.sort_order, c.name COLLATE NOCASE`,
    )
    .all() as CategoryRow[]
}

function ensureNameUnique(db: DB, name: string, exceptId?: string): void {
  const existing = db
    .prepare('SELECT id FROM categories WHERE name = ? COLLATE NOCASE AND id <> ?')
    .get(name, exceptId ?? '') as { id: string } | undefined
  if (existing) {
    throw conflict('CATEGORY_EXISTS', `Kategori "${name}" sudah ada.`)
  }
}

function countActive(db: DB): number {
  const row = db
    .prepare('SELECT COUNT(*) AS c FROM categories WHERE active = 1')
    .get() as { c: number }
  return row.c
}

export async function categoryRoutes(app: FastifyInstance, db: DB): Promise<void> {
  app.get('/categories', async (request) => {
    requireAuth(request)
    return { categories: listCategories(db).map(rowToCategory) }
  })

  app.post('/categories', async (request, reply) => {
    const auth = requirePermission(request, 'category:write')
    const body = createSchema.parse(request.body)
    ensureNameUnique(db, body.name)

    const next = db
      .prepare('SELECT COALESCE(MAX(sort_order), -1) + 1 AS next FROM categories')
      .get() as { next: number }
    const id = `cat-${uuid()}`
    const active = body.active === false ? 0 : 1

    db.transaction(() => {
      db.prepare(
        'INSERT INTO categories (id, name, icon, sort_order, active) VALUES (?, ?, ?, ?, ?)',
      ).run(id, body.name, body.icon, next.next, active)
      writeAudit(db, {
        actor: { id: auth.id, name: auth.name, role: auth.role },
        category: 'product',
        action: 'Kategori ditambahkan',
        summary: `${body.name} (${body.icon})`,
        entityType: 'category',
        entityId: id,
        requestId: request.id,
      })
    })()

    reply.code(201)
    return { category: rowToCategory(getCategory(db, id)) }
  })

  app.patch('/categories/:id', async (request) => {
    const auth = requirePermission(request, 'category:write')
    const { id } = request.params as { id: string }
    const existing = getCategory(db, id)
    const body = updateSchema.parse(request.body)

    if (body.name) ensureNameUnique(db, body.name, id)

    const nextActive =
      body.active === undefined ? existing.active : body.active ? 1 : 0
    if (existing.active === 1 && nextActive === 0 && countActive(db) <= 1) {
      throw conflict(
        'LAST_ACTIVE_CATEGORY',
        'Minimal harus ada satu kategori aktif. Aktifkan kategori lain terlebih dahulu.',
      )
    }

    db.transaction(() => {
      db.prepare(
        'UPDATE categories SET name = ?, icon = ?, active = ? WHERE id = ?',
      ).run(
        body.name ?? existing.name,
        body.icon ?? existing.icon,
        nextActive,
        id,
      )
      writeAudit(db, {
        actor: { id: auth.id, name: auth.name, role: auth.role },
        category: 'product',
        action: 'Kategori diubah',
        summary: `${existing.name} → ${body.name ?? existing.name}${
          nextActive === existing.active ? '' : nextActive ? ' (aktif)' : ' (nonaktif)'
        }`,
        entityType: 'category',
        entityId: id,
        requestId: request.id,
      })
    })()

    return { category: rowToCategory(getCategory(db, id)) }
  })

  app.post('/categories/:id/move', async (request) => {
    const auth = requirePermission(request, 'category:write')
    const { id } = request.params as { id: string }
    const body = moveSchema.parse(request.body)
    const existing = getCategory(db, id)

    const ordered = listCategories(db)
    const index = ordered.findIndex((row) => row.id === id)
    const swapWith = body.direction === 'up' ? index - 1 : index + 1
    if (index < 0 || swapWith < 0 || swapWith >= ordered.length) {
      return { categories: ordered.map(rowToCategory) }
    }

    const neighbour = ordered[swapWith]
    db.transaction(() => {
      const update = db.prepare('UPDATE categories SET sort_order = ? WHERE id = ?')
      // Normalize first so duplicate sort_order values cannot prevent a swap.
      ordered.forEach((row, position) => update.run(position, row.id))
      update.run(swapWith, id)
      update.run(index, neighbour.id)
      writeAudit(db, {
        actor: { id: auth.id, name: auth.name, role: auth.role },
        category: 'product',
        action: 'Urutan kategori diubah',
        summary: `${existing.name} dipindah ${body.direction === 'up' ? 'ke atas' : 'ke bawah'}`,
        entityType: 'category',
        entityId: id,
        requestId: request.id,
      })
    })()

    return { categories: listCategories(db).map(rowToCategory) }
  })

  app.post('/categories/:id/image', async (request) => {
    const auth = requirePermission(request, 'category:write')
    const { id } = request.params as { id: string }
    const category = getCategory(db, id)

    const part = await request.file({
      limits: { fileSize: 5 * 1024 * 1024, files: 1 },
    })
    if (!part) throw badRequest('Pilih file gambar terlebih dahulu.')
    const buffer = await part.toBuffer()

    const imageId = uuid()
    const stored = await processCategoryImage(imageId, buffer)
    const previous = db
      .prepare('SELECT * FROM category_images WHERE category_id = ?')
      .get(id) as
      | { id: string; path_full: string; path_thumb: string }
      | undefined
    const at = nowIso()

    try {
      db.transaction(() => {
        if (previous) {
          db.prepare(
            `UPDATE category_images
             SET id = ?, path_full = ?, path_thumb = ?, mime = ?, width = ?, height = ?, bytes = ?, sha256 = ?, created_at = ?
             WHERE category_id = ?`,
          ).run(
            imageId,
            stored.keyFull,
            stored.keyThumb,
            stored.mime,
            stored.width,
            stored.height,
            stored.bytes,
            stored.sha256,
            at,
            id,
          )
        } else {
          db.prepare(
            `INSERT INTO category_images
              (id, category_id, path_full, path_thumb, mime, width, height, bytes, sha256, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          ).run(
            imageId,
            id,
            stored.keyFull,
            stored.keyThumb,
            stored.mime,
            stored.width,
            stored.height,
            stored.bytes,
            stored.sha256,
            at,
          )
        }
        writeAudit(db, {
          actor: { id: auth.id, name: auth.name, role: auth.role },
          category: 'product',
          action: 'Foto kategori diperbarui',
          summary: `${category.name} · ${stored.width}×${stored.height} WebP`,
          entityType: 'category',
          entityId: id,
          requestId: request.id,
        })
      })()
    } catch (error) {
      await deleteImageFiles([stored.keyFull, stored.keyThumb])
      throw error
    }

    if (previous) {
      await deleteImageFiles([previous.path_full, previous.path_thumb])
    }

    return { category: rowToCategory(getCategory(db, id)) }
  })

  app.delete('/categories/:id/image', async (request) => {
    const auth = requirePermission(request, 'category:write')
    const { id } = request.params as { id: string }
    const category = getCategory(db, id)
    const image = db
      .prepare('SELECT * FROM category_images WHERE category_id = ?')
      .get(id) as
      | { id: string; path_full: string; path_thumb: string }
      | undefined
    if (!image) return { ok: true }

    db.transaction(() => {
      db.prepare('DELETE FROM category_images WHERE category_id = ?').run(id)
      writeAudit(db, {
        actor: { id: auth.id, name: auth.name, role: auth.role },
        category: 'product',
        action: 'Foto kategori dihapus',
        summary: category.name,
        entityType: 'category',
        entityId: id,
        requestId: request.id,
      })
    })()

    await deleteImageFiles([image.path_full, image.path_thumb])
    return { ok: true }
  })

  app.delete('/categories/:id', async (request) => {
    const auth = requirePermission(request, 'category:write')
    const { id } = request.params as { id: string }
    const existing = getCategory(db, id)
    const image = db
      .prepare('SELECT * FROM category_images WHERE category_id = ?')
      .get(id) as
      | { id: string; path_full: string; path_thumb: string }
      | undefined

    const used = db
      .prepare('SELECT COUNT(*) AS c FROM products WHERE category_id = ?')
      .get(id) as { c: number }
    if (used.c > 0) {
      throw conflict(
        'CATEGORY_IN_USE',
        `Kategori "${existing.name}" masih dipakai ${used.c} produk. Nonaktifkan atau pindahkan produk terlebih dahulu.`,
      )
    }
    if (existing.active === 1 && countActive(db) <= 1) {
      throw conflict(
        'LAST_ACTIVE_CATEGORY',
        'Minimal harus ada satu kategori aktif. Aktifkan kategori lain terlebih dahulu.',
      )
    }

    db.transaction(() => {
      db.prepare('DELETE FROM categories WHERE id = ?').run(id)
      writeAudit(db, {
        actor: { id: auth.id, name: auth.name, role: auth.role },
        category: 'product',
        action: 'Kategori dihapus',
        summary: existing.name,
        entityType: 'category',
        entityId: id,
        requestId: request.id,
      })
    })()

    if (image) {
      await deleteImageFiles([image.path_full, image.path_thumb])
    }
    return { ok: true }
  })
}
