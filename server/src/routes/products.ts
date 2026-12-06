import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import type { DB } from '../db/database.js'
import { nowIso } from '../db/database.js'
import { writeAudit } from '../lib/audit.js'
import { badRequest, conflict, notFound } from '../lib/errors.js'
import { requireAuth, requirePermission } from '../lib/guard.js'
import { uuid } from '../lib/ids.js'
import { rowToProduct } from '../lib/serializers.js'
import type { ProductRow } from '../lib/rows.js'
import {
  deleteImageFiles,
  processProductImage,
} from '../lib/storage.js'

const productSchema = z
  .object({
    name: z.string().trim().min(1).max(120),
    sku: z.string().trim().max(40).optional(),
    categoryId: z.string().trim().min(1).max(80),
    emoji: z.string().trim().min(1).max(8).optional(),
    price: z.number().int().min(0).max(1_000_000_000),
    cost: z.number().int().min(0).max(1_000_000_000).optional(),
    stock: z.number().int().min(0).max(1_000_000).optional(),
    active: z.boolean().optional(),
    description: z.string().trim().max(500).optional(),
  })
  .strict()

const productPatchSchema = productSchema.partial().strict()

function productWithImage(db: DB, id: string): ProductRow {
  const row = db
    .prepare(
      `SELECT p.*, i.id AS image_id
       FROM products p LEFT JOIN product_images i ON i.product_id = p.id
       WHERE p.id = ? AND p.deleted_at IS NULL`,
    )
    .get(id) as ProductRow | undefined
  if (!row) throw notFound('Produk tidak ditemukan.')
  return row
}

function ensureSkuUnique(db: DB, sku: string, exceptId?: string): void {
  const existing = db
    .prepare('SELECT id FROM products WHERE sku = ? AND id <> ?')
    .get(sku, exceptId ?? '') as { id: string } | undefined
  if (existing) {
    throw conflict('SKU_EXISTS', `SKU ${sku} sudah dipakai produk lain.`)
  }
}

function generateSku(db: DB, category: string): string {
  const prefix = category.replace(/[^a-z]/gi, '').slice(0, 3).toUpperCase() || 'SKU'
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const candidate = `${prefix}-${String(Date.now()).slice(-4)}${attempt || ''}`
    const exists = db
      .prepare('SELECT 1 FROM products WHERE sku = ?')
      .get(candidate)
    if (!exists) return candidate
  }
  return `SKU-${uuid().slice(0, 8)}`
}

function ensureCategory(db: DB, categoryId: string, requireActive = true): void {
  const row = db
    .prepare('SELECT id, active FROM categories WHERE id = ?')
    .get(categoryId) as { id: string; active: number } | undefined
  if (!row) throw badRequest('Kategori tidak ditemukan.')
  if (requireActive && row.active !== 1) {
    throw badRequest('Kategori yang dipilih sudah nonaktif.')
  }
}

export async function productRoutes(app: FastifyInstance, db: DB): Promise<void> {
  app.get('/products', async (request) => {
    requireAuth(request)
    const query = request.query as { includeInactive?: string }
    const includeInactive = query.includeInactive === '1'
    const rows = db
      .prepare(
        `SELECT p.*, i.id AS image_id
         FROM products p LEFT JOIN product_images i ON i.product_id = p.id
         WHERE p.deleted_at IS NULL ${includeInactive ? '' : ''}
         ORDER BY p.name COLLATE NOCASE`,
      )
      .all() as ProductRow[]
    return { products: rows.map(rowToProduct) }
  })

  app.post('/products', async (request, reply) => {
    const auth = requirePermission(request, 'product:write')
    const body = productSchema.parse(request.body)
    ensureCategory(db, body.categoryId)
    const sku = body.sku || generateSku(db, body.categoryId)
    ensureSkuUnique(db, sku)

    const id = uuid()
    const at = nowIso()
    const stock = body.stock ?? 0

    db.transaction(() => {
      db.prepare(
        `INSERT INTO products
          (id, sku, name, category_id, price, cost, stock, emoji, description, active, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(
        id,
        sku,
        body.name,
        body.categoryId,
        body.price,
        body.cost ?? 0,
        stock,
        body.emoji || '🍽️',
        body.description ?? null,
        body.active === false ? 0 : 1,
        at,
        at,
      )
      if (stock > 0) {
        db.prepare(
          `INSERT INTO stock_movements
            (id, product_id, at, type, qty_delta, reference_type, reference_id, note, actor_id, actor_name)
           VALUES (?, ?, ?, 'initial', ?, 'product', ?, 'Stok awal produk', ?, ?)`,
        ).run(uuid(), id, at, stock, id, auth.id, auth.name)
      }
      writeAudit(db, {
        actor: { id: auth.id, name: auth.name, role: auth.role },
        category: 'product',
        action: 'Produk ditambahkan',
        summary: `${body.name} · Rp ${body.price.toLocaleString('id-ID')}`,
        entityType: 'product',
        entityId: id,
        metadata: { sku, stock },
        requestId: request.id,
      })
    })()

    reply.code(201)
    return { product: rowToProduct(productWithImage(db, id)) }
  })

  app.patch('/products/:id', async (request) => {
    const auth = requirePermission(request, 'product:write')
    const { id } = request.params as { id: string }
    const existing = productWithImage(db, id)
    const body = productPatchSchema.parse(request.body)
    const at = nowIso()

    if (body.categoryId) {
      ensureCategory(db, body.categoryId, body.categoryId !== existing.category_id)
    }
    if (body.sku) ensureSkuUnique(db, body.sku, id)

    db.transaction(() => {
      const nextStock = body.stock ?? existing.stock
      db.prepare(
        `UPDATE products SET
           sku = ?, name = ?, category_id = ?, price = ?, cost = ?, stock = ?,
           emoji = ?, description = ?, active = ?, updated_at = ?
         WHERE id = ?`,
      ).run(
        body.sku ?? existing.sku,
        body.name ?? existing.name,
        body.categoryId ?? existing.category_id,
        body.price ?? existing.price,
        body.cost ?? existing.cost,
        nextStock,
        body.emoji ?? existing.emoji,
        body.description ?? existing.description,
        body.active === undefined ? existing.active : body.active ? 1 : 0,
        at,
        id,
      )

      const delta = nextStock - existing.stock
      if (delta !== 0) {
        db.prepare(
          `INSERT INTO stock_movements
            (id, product_id, at, type, qty_delta, reference_type, reference_id, note, actor_id, actor_name)
           VALUES (?, ?, ?, 'adjustment', ?, 'product', ?, ?, ?, ?)`,
        ).run(
          uuid(),
          id,
          at,
          delta,
          id,
          'Penyesuaian stok dari form produk',
          auth.id,
          auth.name,
        )
      }

      writeAudit(db, {
        actor: { id: auth.id, name: auth.name, role: auth.role },
        category: 'product',
        action: 'Produk diubah',
        summary: `${existing.name} · Rp ${existing.price.toLocaleString(
          'id-ID',
        )} → Rp ${(body.price ?? existing.price).toLocaleString('id-ID')}`,
        entityType: 'product',
        entityId: id,
        metadata: { before: { stock: existing.stock }, after: { stock: nextStock } },
        requestId: request.id,
      })
    })()

    return { product: rowToProduct(productWithImage(db, id)) }
  })

  app.delete('/products/:id', async (request) => {
    const auth = requirePermission(request, 'product:write')
    const { id } = request.params as { id: string }
    const existing = productWithImage(db, id)
    const image = db
      .prepare('SELECT * FROM product_images WHERE product_id = ?')
      .get(id) as
      | { id: string; path_full: string; path_thumb: string }
      | undefined

    const at = nowIso()
    db.transaction(() => {
      db.prepare(
        'UPDATE products SET deleted_at = ?, active = 0, updated_at = ? WHERE id = ?',
      ).run(at, at, id)
      db.prepare('DELETE FROM product_images WHERE product_id = ?').run(id)
      writeAudit(db, {
        actor: { id: auth.id, name: auth.name, role: auth.role },
        category: 'product',
        action: 'Produk dihapus',
        summary: `${existing.name} (${existing.sku})`,
        entityType: 'product',
        entityId: id,
        requestId: request.id,
      })
    })()

    if (image) {
      await deleteImageFiles([image.path_full, image.path_thumb])
    }
    return { ok: true }
  })

  app.post('/products/:id/image', async (request) => {
    const auth = requirePermission(request, 'product:write')
    const { id } = request.params as { id: string }
    const product = productWithImage(db, id)

    const part = await request.file({
      limits: { fileSize: 5 * 1024 * 1024, files: 1 },
    })
    if (!part) throw badRequest('Pilih file gambar terlebih dahulu.')
    const buffer = await part.toBuffer()

    const imageId = uuid()
    const stored = await processProductImage(imageId, buffer)
    const previous = db
      .prepare('SELECT * FROM product_images WHERE product_id = ?')
      .get(id) as
      | { id: string; path_full: string; path_thumb: string }
      | undefined
    const at = nowIso()

    try {
      db.transaction(() => {
        if (previous) {
          db.prepare(
            `UPDATE product_images
             SET id = ?, path_full = ?, path_thumb = ?, mime = ?, width = ?, height = ?, bytes = ?, sha256 = ?, created_at = ?
             WHERE product_id = ?`,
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
            `INSERT INTO product_images
              (id, product_id, path_full, path_thumb, mime, width, height, bytes, sha256, created_at)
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
          action: 'Foto produk diperbarui',
          summary: `${product.name} · ${stored.width}×${stored.height} WebP`,
          entityType: 'product',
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

    return { product: rowToProduct(productWithImage(db, id)) }
  })

  app.delete('/products/:id/image', async (request) => {
    const auth = requirePermission(request, 'product:write')
    const { id } = request.params as { id: string }
    const product = productWithImage(db, id)
    const image = db
      .prepare('SELECT * FROM product_images WHERE product_id = ?')
      .get(id) as
      | { id: string; path_full: string; path_thumb: string }
      | undefined
    if (!image) return { ok: true }

    db.transaction(() => {
      db.prepare('DELETE FROM product_images WHERE product_id = ?').run(id)
      writeAudit(db, {
        actor: { id: auth.id, name: auth.name, role: auth.role },
        category: 'product',
        action: 'Foto produk dihapus',
        summary: product.name,
        entityType: 'product',
        entityId: id,
        requestId: request.id,
      })
    })()

    await deleteImageFiles([image.path_full, image.path_thumb])
    return { ok: true }
  })
}
