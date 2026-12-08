import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import type { DB } from '../db/database.js'
import { nowIso } from '../db/database.js'
import { writeAudit } from '../lib/audit.js'
import { badRequest, conflict, notFound } from '../lib/errors.js'
import { requireAuth, requirePermission } from '../lib/guard.js'
import { uuid } from '../lib/ids.js'
import { rowToProduct } from '../lib/serializers.js'
import type { ProductRow, StockMovementRow } from '../lib/rows.js'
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

const stockSchema = z.discriminatedUnion('type', [
  z
    .object({
      type: z.literal('restock'),
      qty: z.number().int().min(1).max(1_000_000),
      unitCost: z.number().int().min(0).max(1_000_000_000).optional(),
      supplier: z.string().trim().max(120).optional(),
      note: z.string().trim().max(300).optional(),
    })
    .strict(),
  z
    .object({
      type: z.literal('opname'),
      countedStock: z.number().int().min(0).max(1_000_000),
      note: z.string().trim().min(1).max(300),
    })
    .strict(),
])

function movementToJson(row: StockMovementRow) {
  return {
    id: row.id,
    at: row.at,
    type: row.type,
    qtyDelta: row.qty_delta,
    note: row.note ?? undefined,
    actorName: row.actor_name,
    referenceType: row.reference_type ?? undefined,
    referenceId: row.reference_id ?? undefined,
  }
}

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

  app.get('/products/:id/stock-movements', async (request) => {
    requireAuth(request)
    const { id } = request.params as { id: string }
    productWithImage(db, id)
    const query = request.query as { limit?: string }
    const limit = Math.min(Math.max(Number(query.limit ?? 50), 1), 200)
    const rows = db
      .prepare(
        `SELECT * FROM stock_movements
         WHERE product_id = ?
         ORDER BY at DESC, rowid DESC
         LIMIT ?`,
      )
      .all(id, limit) as StockMovementRow[]
    return { movements: rows.map(movementToJson) }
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

  app.post('/products/:id/stock', async (request, reply) => {
    const auth = requirePermission(request, 'product:write')
    const { id } = request.params as { id: string }
    productWithImage(db, id)
    const body = stockSchema.parse(request.body)
    const at = nowIso()

    const result = db.transaction(() => {
      const fresh = productWithImage(db, id)
      const movementId = uuid()
      let movement: StockMovementRow

      if (body.type === 'restock') {
        const nextStock = fresh.stock + body.qty
        const nextCost =
          body.unitCost === undefined
            ? fresh.cost
            : Math.round(
                (fresh.stock * fresh.cost + body.qty * body.unitCost) /
                  nextStock,
              )
        db.prepare(
          'UPDATE products SET stock = ?, cost = ?, updated_at = ? WHERE id = ?',
        ).run(nextStock, nextCost, at, id)

        const note =
          [body.supplier ? `Supplier: ${body.supplier}` : '', body.note ?? '']
            .filter(Boolean)
            .join(' · ') || null
        movement = {
          id: movementId,
          product_id: id,
          at,
          type: 'restock',
          qty_delta: body.qty,
          reference_type: 'restock',
          reference_id: movementId,
          note,
          actor_id: auth.id,
          actor_name: auth.name,
        }
        db.prepare(
          `INSERT INTO stock_movements
            (id, product_id, at, type, qty_delta, reference_type, reference_id, note, actor_id, actor_name)
           VALUES (?, ?, ?, 'restock', ?, 'restock', ?, ?, ?, ?)`,
        ).run(
          movement.id,
          id,
          at,
          body.qty,
          movementId,
          note,
          auth.id,
          auth.name,
        )
        writeAudit(db, {
          actor: { id: auth.id, name: auth.name, role: auth.role },
          category: 'product',
          action: 'Stok masuk',
          summary: `${fresh.name} · +${body.qty} · stok ${fresh.stock} → ${nextStock}`,
          entityType: 'product',
          entityId: id,
          metadata: {
            qty: body.qty,
            unitCost: body.unitCost ?? null,
            nextCost,
            supplier: body.supplier ?? null,
          },
          requestId: request.id,
        })
      } else {
        const delta = body.countedStock - fresh.stock
        if (delta === 0) {
          throw badRequest('Stok fisik sudah sama dengan stok sistem.')
        }
        db.prepare(
          'UPDATE products SET stock = ?, updated_at = ? WHERE id = ?',
        ).run(body.countedStock, at, id)
        movement = {
          id: movementId,
          product_id: id,
          at,
          type: 'adjustment',
          qty_delta: delta,
          reference_type: 'opname',
          reference_id: movementId,
          note: body.note,
          actor_id: auth.id,
          actor_name: auth.name,
        }
        db.prepare(
          `INSERT INTO stock_movements
            (id, product_id, at, type, qty_delta, reference_type, reference_id, note, actor_id, actor_name)
           VALUES (?, ?, ?, 'adjustment', ?, 'opname', ?, ?, ?, ?)`,
        ).run(
          movement.id,
          id,
          at,
          delta,
          movementId,
          body.note,
          auth.id,
          auth.name,
        )
        writeAudit(db, {
          actor: { id: auth.id, name: auth.name, role: auth.role },
          category: 'product',
          action: 'Stok opname',
          summary: `${fresh.name} · ${fresh.stock} → ${body.countedStock} (${delta > 0 ? '+' : ''}${delta})`,
          entityType: 'product',
          entityId: id,
          metadata: { countedStock: body.countedStock, delta, note: body.note },
          requestId: request.id,
        })
      }

      return {
        product: rowToProduct(productWithImage(db, id)),
        movement: movementToJson(movement),
      }
    })()

    reply.code(201)
    return result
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
