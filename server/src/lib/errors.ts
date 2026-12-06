export class AppError extends Error {
  status: number
  code: string
  details?: unknown

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message)
    this.status = status
    this.code = code
    this.details = details
  }
}

export function badRequest(message: string, details?: unknown) {
  return new AppError(400, 'VALIDATION_ERROR', message, details)
}

export function unauthorized(message = 'Sesi tidak valid. Silakan login.') {
  return new AppError(401, 'UNAUTHORIZED', message)
}

export function forbidden(message = 'Anda tidak memiliki akses untuk aksi ini.') {
  return new AppError(403, 'FORBIDDEN', message)
}

export function notFound(message = 'Data tidak ditemukan.') {
  return new AppError(404, 'NOT_FOUND', message)
}

export function conflict(code: string, message: string) {
  return new AppError(409, code, message)
}
