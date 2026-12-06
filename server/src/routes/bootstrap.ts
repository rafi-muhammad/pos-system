import type { FastifyInstance } from 'fastify'
import type { DB } from '../db/database.js'
import { listAudit } from '../lib/audit.js'
import { permissionsFor } from '../lib/permissions.js'
import {
  getSettings,
  rowToAudit,
  rowToCategory,
  rowToMovement,
  rowToOrder,
  rowToProduct,
  rowToSettings,
  rowToShift,
  rowToUser,
} from '../lib/serializers.js'
import type {
  CashMovementRow,
  CategoryRow,
  OrderRow,
  ProductRow,
  ShiftRow,
  UserRow,
} from '../lib/rows.js'

export async function bootstrapRoutes(app: FastifyInstance, db: DB): Promise<void> {
  app.get('/bootstrap', async (request) => {
    const settings = rowToSettings(getSettings(db))
    const categories = (
      db
        .prepare(
          `SELECT c.*, i.id AS image_id
           FROM categories c
           LEFT JOIN category_images i ON i.category_id = c.id
           ORDER BY c.sort_order, c.name COLLATE NOCASE`,
        )
        .all() as CategoryRow[]
    ).map(rowToCategory)

    if (!request.auth) {
      return {
        user: null,
        permissions: [],
        settings,
        categories,
        products: [],
        orders: [],
        users: [],
        shifts: [],
        cashMovements: [],
        audit: [],
        openShift: null,
      }
    }

    const auth = request.auth
    const isOwner = auth.role === 'owner'

    const products = db
      .prepare(
        `SELECT p.*, i.id AS image_id
         FROM products p
         LEFT JOIN product_images i ON i.product_id = p.id
         WHERE p.deleted_at IS NULL
         ORDER BY p.name COLLATE NOCASE`,
      )
      .all() as ProductRow[]

    const shifts = (
      isOwner
        ? db.prepare('SELECT * FROM shifts ORDER BY opened_at DESC').all()
        : db
            .prepare(
              'SELECT * FROM shifts WHERE cashier_id = ? ORDER BY opened_at DESC',
            )
            .all(auth.id)
    ) as ShiftRow[]

    const orders = (
      isOwner
        ? db
            .prepare('SELECT * FROM orders ORDER BY created_at DESC LIMIT 500')
            .all()
        : db
            .prepare(
              'SELECT * FROM orders WHERE cashier_id = ? ORDER BY created_at DESC LIMIT 300',
            )
            .all(auth.id)
    ) as OrderRow[]

    const shiftIds = new Set(shifts.map((shift) => shift.id))
    const movements = (
      db
        .prepare('SELECT * FROM cash_movements ORDER BY at DESC LIMIT 1000')
        .all() as CashMovementRow[]
    ).filter((movement) => shiftIds.has(movement.shift_id))

    const users = (
      isOwner
        ? db.prepare('SELECT * FROM users ORDER BY role, name').all()
        : db.prepare('SELECT * FROM users WHERE id = ?').all(auth.id)
    ) as UserRow[]

    const audit = isOwner ? listAudit(db, { limit: 400 }).map(rowToAudit) : []
    const openShift = shifts.find((shift) => shift.status === 'open') ?? null

    return {
      user: auth,
      permissions: permissionsFor(auth.role),
      settings,
      categories,
      products: products.map(rowToProduct),
      orders: orders.map((order) => rowToOrder(db, order)),
      users: users.map(rowToUser),
      shifts: shifts.map((shift) => rowToShift(db, shift)),
      cashMovements: movements.map(rowToMovement),
      audit,
      openShift: openShift ? rowToShift(db, openShift) : null,
    }
  })
}
