import fs from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'
import { fileTypeFromBuffer } from 'file-type'
import { paths } from '../config.js'
import { AppError, badRequest } from './errors.js'
import { sha256 } from './ids.js'

const MAX_BYTES = 5 * 1024 * 1024
const ALLOWED = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif'])

export interface StoredImage {
  id: string
  keyFull: string
  keyThumb: string
  mime: string
  width: number
  height: number
  bytes: number
  sha256: string
}

export function imageUrl(id: string, variant: 'full' | 'thumb' = 'thumb'): string {
  return `/api/v1/images/${id}?variant=${variant}`
}

function absolute(key: string): string {
  return path.join(paths.uploads, key)
}

async function writeAtomic(filePath: string, data: Buffer): Promise<void> {
  await fs.mkdir(path.dirname(filePath), { recursive: true })
  const temp = `${filePath}.${process.pid}.${Date.now()}.tmp`
  const handle = await fs.open(temp, 'w')
  try {
    await handle.writeFile(data)
    await handle.sync()
  } finally {
    await handle.close()
  }
  await fs.rename(temp, filePath)
}

async function processImage(
  id: string,
  buffer: Buffer,
  kind: 'products' | 'categories',
): Promise<StoredImage> {
  if (buffer.byteLength > MAX_BYTES) {
    throw badRequest('Ukuran gambar maksimal 5 MB.')
  }
  const detected = await fileTypeFromBuffer(buffer)
  if (!detected || !ALLOWED.has(detected.mime)) {
    throw badRequest('File harus berupa gambar JPG, PNG, WebP, GIF, atau AVIF.')
  }

  let full: { data: Buffer; info: sharp.OutputInfo }
  let thumb: { data: Buffer; info: sharp.OutputInfo }
  try {
    const image = sharp(buffer, {
      limitInputPixels: 40_000_000,
      animated: false,
    }).rotate()
    full = await image
      .clone()
      .resize({
        width: 1200,
        height: 1200,
        fit: 'inside',
        withoutEnlargement: true,
      })
      .webp({ quality: 80 })
      .toBuffer({ resolveWithObject: true })
    thumb = await image
      .clone()
      .resize({ width: 320, height: 320, fit: 'cover' })
      .webp({ quality: 78 })
      .toBuffer({ resolveWithObject: true })
  } catch {
    throw badRequest('Gambar tidak dapat diproses. Coba file lain.')
  }

  const now = new Date()
  const folder = `${kind}/${now.getUTCFullYear()}/${String(
    now.getUTCMonth() + 1,
  ).padStart(2, '0')}`
  const keyFull = `${folder}/${id}-full.webp`
  const keyThumb = `${folder}/${id}-thumb.webp`

  await writeAtomic(absolute(keyFull), full.data)
  try {
    await writeAtomic(absolute(keyThumb), thumb.data)
  } catch (error) {
    await fs.unlink(absolute(keyFull)).catch(() => undefined)
    throw error
  }

  return {
    id,
    keyFull,
    keyThumb,
    mime: 'image/webp',
    width: full.info.width,
    height: full.info.height,
    bytes: full.data.byteLength + thumb.data.byteLength,
    sha256: sha256(full.data),
  }
}

export function processProductImage(id: string, buffer: Buffer): Promise<StoredImage> {
  return processImage(id, buffer, 'products')
}

export function processCategoryImage(id: string, buffer: Buffer): Promise<StoredImage> {
  return processImage(id, buffer, 'categories')
}

export async function readImage(
  key: string,
): Promise<Buffer> {
  try {
    return await fs.readFile(absolute(key))
  } catch {
    throw new AppError(404, 'NOT_FOUND', 'Gambar tidak ditemukan.')
  }
}

export async function deleteImageFiles(keys: string[]): Promise<void> {
  await Promise.all(
    keys.map((key) => fs.unlink(absolute(key)).catch(() => undefined)),
  )
}

/** Removes every stored product image; used by the demo reset. */
export async function clearProductImageFiles(): Promise<void> {
  await fs.rm(paths.productUploads, { recursive: true, force: true })
}

/** Removes every stored category image; used by the demo reset. */
export async function clearCategoryImageFiles(): Promise<void> {
  await fs.rm(paths.categoryUploads, { recursive: true, force: true })
}
