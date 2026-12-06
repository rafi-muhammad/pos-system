import crypto from 'node:crypto'

export function uuid(): string {
  return crypto.randomUUID()
}

export function randomToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString('base64url')
}

export function sha256(value: string | Buffer): string {
  return crypto.createHash('sha256').update(value).digest('hex')
}
