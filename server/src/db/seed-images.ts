import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type { DB } from './database.js'
import { nowIso } from './database.js'
import { uuid } from '../lib/ids.js'
import { deleteImageFiles, processProductImage } from '../lib/storage.js'

const here = path.dirname(fileURLToPath(import.meta.url))
// src/db at dev time, dist/db after build -> both resolve to server/assets.
const photoDir = path.resolve(here, '../../assets/product-photos')

const EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp'])

/**
 * Copies the bundled menu photos into the app's image store. Existing product
 * images are never replaced, so owner uploads survive server restarts.
 */
export async function seedProductPhotos(
  db: DB,
  options: { force?: boolean } = {},
): Promise<number> {
  let entries: string[]
  try {
    entries = await fs.readdir(photoDir)
  } catch {
    return 0
  }

  const files = entries.filter((file) =>
    EXTENSIONS.has(path.extname(file).toLowerCase()),
  )
  const productExists = db.prepare(
    'SELECT id FROM products WHERE id = ? AND deleted_at IS NULL',
  )
  const existing = db.prepare(
    'SELECT id, path_full, path_thumb FROM product_images WHERE product_id = ?',
  )
  const insert = db.prepare(
    `INSERT INTO product_images
      (id, product_id, path_full, path_thumb, mime, width, height, bytes, sha256, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  )
  const replace = db.prepare(
    `UPDATE product_images
     SET id = ?, path_full = ?, path_thumb = ?, mime = ?, width = ?, height = ?, bytes = ?, sha256 = ?, created_at = ?
     WHERE product_id = ?`,
  )

  let imported = 0
  for (const file of files) {
    const productId = path.basename(file, path.extname(file))
    if (!productExists.get(productId)) continue

    const current = existing.get(productId) as
      | { id: string; path_full: string; path_thumb: string }
      | undefined
    if (current && !options.force) continue

    try {
      const buffer = await fs.readFile(path.join(photoDir, file))
      const stored = await processProductImage(uuid(), buffer)
      const at = nowIso()
      db.transaction(() => {
        if (current) {
          replace.run(
            stored.id,
            stored.keyFull,
            stored.keyThumb,
            stored.mime,
            stored.width,
            stored.height,
            stored.bytes,
            stored.sha256,
            at,
            productId,
          )
        } else {
          insert.run(
            stored.id,
            productId,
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
      })()
      if (current) {
        await deleteImageFiles([current.path_full, current.path_thumb])
      }
      imported += 1
    } catch (error) {
      console.warn(
        `Foto contoh ${productId} gagal dimuat:`,
        error instanceof Error ? error.message : error,
      )
    }
  }
  return imported
}
