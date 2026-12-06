import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
// src/ at dev time, dist/ after build -> both resolve to the repo root.
const repoRoot = path.resolve(here, '../..')

function bool(value: string | undefined, fallback: boolean): boolean {
  if (value === undefined) return fallback
  return value === '1' || value.toLowerCase() === 'true'
}

export const config = {
  port: Number(process.env.PORT ?? 3001),
  host: process.env.HOST ?? '127.0.0.1',
  dataDir: process.env.DATA_DIR ?? path.join(repoRoot, 'data'),
  webDist: process.env.WEB_DIST ?? path.join(repoRoot, 'dist'),
  pinPepper: process.env.PIN_PEPPER ?? 'warung-pos-dev-pepper',
  cookieSecure: bool(process.env.COOKIE_SECURE, false),
  sessionHours: Number(process.env.SESSION_HOURS ?? 12),
  allowReset: bool(process.env.ALLOW_RESET, true),
  timeZone: process.env.APP_TIME_ZONE ?? 'Asia/Jakarta',
  allowedOrigins: (process.env.ALLOWED_ORIGINS ??
    'http://localhost:5173,http://127.0.0.1:5173,http://localhost:3001,http://127.0.0.1:3001')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
}

export const paths = {
  db: path.join(config.dataDir, 'pos.sqlite'),
  uploads: path.join(config.dataDir, 'uploads'),
  productUploads: path.join(config.dataDir, 'uploads', 'products'),
  categoryUploads: path.join(config.dataDir, 'uploads', 'categories'),
}
