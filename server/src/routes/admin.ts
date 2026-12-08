import type { FastifyInstance } from 'fastify'
import type { DB } from '../db/database.js'
import { config } from '../config.js'
import { writeAudit } from '../lib/audit.js'
import { forbidden } from '../lib/errors.js'
import { requireOwner } from '../lib/guard.js'
import { clearCategoryImageFiles, clearProductImageFiles } from '../lib/storage.js'
import { resetDemoData } from '../db/seed-demo.js'
import { seedProductPhotos } from '../db/seed-images.js'

export async function adminRoutes(app: FastifyInstance, db: DB): Promise<void> {
  app.post('/admin/reset', async (request) => {
    const auth = requireOwner(request)
    if (!config.allowReset) {
      throw forbidden('Reset data dinonaktifkan pada instalasi ini.')
    }

    resetDemoData(db)
    await Promise.all([clearProductImageFiles(), clearCategoryImageFiles()])
    await seedProductPhotos(db)
    writeAudit(db, {
      actor: { id: auth.id, name: auth.name, role: auth.role },
      category: 'settings',
      action: 'Data demo direset',
      summary:
        'Produk, transaksi, shift, dan pengaturan kembali ke data contoh (pengguna & sesi dipertahankan)',
      requestId: request.id,
    })
    return { ok: true }
  })
}
