import { randomUUID } from 'node:crypto'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { config } from '../config.js'
import type { DB } from './database.js'
import { nowIso, openDatabase } from './database.js'
import { calcTotals, businessDate, orderNumberFor, shiftCodeFor } from '../lib/money.js'
import { hashPin } from '../lib/pin.js'
import { seedProductPhotos } from './seed-images.js'

export const categories = [
  { id: 'coffee', name: 'Kopi', icon: '☕' },
  { id: 'non-coffee', name: 'Non-Kopi', icon: '🥤' },
  { id: 'main', name: 'Makanan Utama', icon: '🍛' },
  { id: 'noodle', name: 'Mie & Bakso', icon: '🍜' },
  { id: 'snack', name: 'Camilan', icon: '🍟' },
  { id: 'dessert', name: 'Dessert', icon: '🍰' },
  { id: 'drink', name: 'Teh & Jus', icon: '🧃' },
  { id: 'package', name: 'Paket Hemat', icon: '🍱' },
]

interface ProductSeed {
  id: string
  sku: string
  name: string
  categoryId: string
  price: number
  cost: number
  stock: number
  emoji: string
}

export const seedProducts: ProductSeed[] = [
  { id: 'p01', sku: 'KOP-001', name: 'Kopi Susu Gula Aren', categoryId: 'coffee', price: 22000, cost: 9000, stock: 48, emoji: '☕' },
  { id: 'p02', sku: 'KOP-002', name: 'Americano', categoryId: 'coffee', price: 18000, cost: 7000, stock: 40, emoji: '☕' },
  { id: 'p03', sku: 'KOP-003', name: 'Cappuccino', categoryId: 'coffee', price: 25000, cost: 10000, stock: 36, emoji: '☕' },
  { id: 'p04', sku: 'KOP-004', name: 'Caffè Latte', categoryId: 'coffee', price: 26000, cost: 10500, stock: 30, emoji: '🥛' },
  { id: 'p05', sku: 'KOP-005', name: 'Espresso', categoryId: 'coffee', price: 16000, cost: 6000, stock: 50, emoji: '☕' },
  { id: 'p06', sku: 'KOP-006', name: 'Kopi Tubruk', categoryId: 'coffee', price: 14000, cost: 5000, stock: 42, emoji: '☕' },
  { id: 'p07', sku: 'NKP-001', name: 'Matcha Latte', categoryId: 'non-coffee', price: 28000, cost: 12000, stock: 24, emoji: '🍵' },
  { id: 'p08', sku: 'NKP-002', name: 'Chocolate Ice', categoryId: 'non-coffee', price: 24000, cost: 9500, stock: 28, emoji: '🍫' },
  { id: 'p09', sku: 'NKP-003', name: 'Red Velvet Latte', categoryId: 'non-coffee', price: 26000, cost: 11000, stock: 18, emoji: '🥤' },
  { id: 'p10', sku: 'MKN-001', name: 'Nasi Goreng Spesial', categoryId: 'main', price: 35000, cost: 15000, stock: 30, emoji: '🍳' },
  { id: 'p11', sku: 'MKN-002', name: 'Ayam Bakar Madu', categoryId: 'main', price: 42000, cost: 19000, stock: 22, emoji: '🍗' },
  { id: 'p12', sku: 'MKN-003', name: 'Ayam Geprek Sambal Ijo', categoryId: 'main', price: 32000, cost: 14000, stock: 26, emoji: '🌶️' },
  { id: 'p13', sku: 'MKN-004', name: 'Nasi Ayam Sambal Matah', categoryId: 'main', price: 38000, cost: 16000, stock: 20, emoji: '🍛' },
  { id: 'p14', sku: 'MKN-005', name: 'Beef Steak Lokal', categoryId: 'main', price: 65000, cost: 32000, stock: 12, emoji: '🥩' },
  { id: 'p15', sku: 'MKN-006', name: 'Rendang Daging', categoryId: 'main', price: 45000, cost: 20000, stock: 16, emoji: '🍖' },
  { id: 'p16', sku: 'MIE-001', name: 'Mie Goreng Jawa', categoryId: 'noodle', price: 30000, cost: 12000, stock: 25, emoji: '🍜' },
  { id: 'p17', sku: 'MIE-002', name: 'Bakso Urat Spesial', categoryId: 'noodle', price: 28000, cost: 11000, stock: 24, emoji: '🍲' },
  { id: 'p18', sku: 'MIE-003', name: 'Mie Ayam Pangsit', categoryId: 'noodle', price: 27000, cost: 10000, stock: 22, emoji: '🍜' },
  { id: 'p19', sku: 'CML-001', name: 'Kentang Goreng', categoryId: 'snack', price: 22000, cost: 8000, stock: 40, emoji: '🍟' },
  { id: 'p20', sku: 'CML-002', name: 'Pisang Goreng Keju', categoryId: 'snack', price: 25000, cost: 9000, stock: 18, emoji: '🍌' },
  { id: 'p21', sku: 'CML-003', name: 'Tahu Crispy', categoryId: 'snack', price: 18000, cost: 6500, stock: 35, emoji: '🧆' },
  { id: 'p22', sku: 'CML-004', name: 'Roti Bakar Cokelat', categoryId: 'snack', price: 20000, cost: 7000, stock: 20, emoji: '🍞' },
  { id: 'p23', sku: 'CML-005', name: 'Onion Ring', categoryId: 'snack', price: 21000, cost: 7500, stock: 3, emoji: '🧅' },
  { id: 'p24', sku: 'DSR-001', name: 'Es Krim Vanila', categoryId: 'dessert', price: 18000, cost: 6000, stock: 0, emoji: '🍨' },
  { id: 'p25', sku: 'DSR-002', name: 'Brownies Fudge', categoryId: 'dessert', price: 26000, cost: 9500, stock: 14, emoji: '🍰' },
  { id: 'p26', sku: 'DSR-003', name: 'Pancake Madu', categoryId: 'dessert', price: 28000, cost: 10000, stock: 10, emoji: '🥞' },
  { id: 'p27', sku: 'MNM-001', name: 'Es Teh Manis', categoryId: 'drink', price: 8000, cost: 2000, stock: 80, emoji: '🧊' },
  { id: 'p28', sku: 'MNM-002', name: 'Lemon Tea', categoryId: 'drink', price: 15000, cost: 5000, stock: 45, emoji: '🍋' },
  { id: 'p29', sku: 'MNM-003', name: 'Jus Alpukat', categoryId: 'drink', price: 24000, cost: 10000, stock: 20, emoji: '🥑' },
  { id: 'p30', sku: 'MNM-004', name: 'Es Jeruk', categoryId: 'drink', price: 14000, cost: 4500, stock: 50, emoji: '🍊' },
  { id: 'p31', sku: 'PKT-001', name: 'Paket Nasi + Es Teh', categoryId: 'package', price: 40000, cost: 17000, stock: 25, emoji: '🍱' },
  { id: 'p32', sku: 'PKT-002', name: 'Paket Kopi + Croissant', categoryId: 'package', price: 38000, cost: 14000, stock: 20, emoji: '🥐' },
  { id: 'p33', sku: 'PKT-003', name: 'Paket Hemat Keluarga', categoryId: 'package', price: 125000, cost: 55000, stock: 8, emoji: '🍲' },
]

const defaultSettings = {
  storeName: 'Warung Nusantara',
  tagline: 'Dapur Nusantara & Kopi',
  address: 'Jl. Melati Raya No. 24, Bandung',
  phone: '0812-3456-7890',
  cashier: 'Rina',
  taxPct: 11,
  servicePct: 5,
  cashierDiscountLimitPct: 10,
  monthlyTarget: 3_000_000,
}

function insertSettings(db: DB): void {
  const exists = db.prepare('SELECT COUNT(*) AS c FROM settings').get() as { c: number }
  if (exists.c > 0) return
  db.prepare(
    `INSERT INTO settings
      (id, store_name, tagline, address, phone, cashier, tax_pct, service_pct, cashier_discount_limit_pct, monthly_target, updated_at)
     VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    defaultSettings.storeName,
    defaultSettings.tagline,
    defaultSettings.address,
    defaultSettings.phone,
    defaultSettings.cashier,
    defaultSettings.taxPct,
    defaultSettings.servicePct,
    defaultSettings.cashierDiscountLimitPct,
    defaultSettings.monthlyTarget,
    nowIso(),
  )
}

function insertCategories(db: DB): void {
  const statement = db.prepare(
    'INSERT OR IGNORE INTO categories (id, name, icon, sort_order) VALUES (?, ?, ?, ?)',
  )
  categories.forEach((category, index) =>
    statement.run(category.id, category.name, category.icon, index),
  )
}

function insertProducts(db: DB): void {
  const count = db.prepare('SELECT COUNT(*) AS c FROM products').get() as { c: number }
  if (count.c > 0) return
  const insert = db.prepare(
    `INSERT INTO products
      (id, sku, name, category_id, price, cost, stock, emoji, active, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
  )
  const at = nowIso()
  db.transaction(() => {
    for (const product of seedProducts) {
      insert.run(
        product.id,
        product.sku,
        product.name,
        product.categoryId,
        product.price,
        product.cost,
        product.stock,
        product.emoji,
        at,
        at,
      )
    }
  })()
}

interface PlannedLine {
  product: ProductSeed
  qty: number
}

/**
 * Generates seven closed demo shifts with three orders each. The data is
 * deterministic so screenshots and tests stay stable between resets.
 */
function insertDemoHistory(db: DB): void {
  const existing = db.prepare('SELECT COUNT(*) AS c FROM orders').get() as { c: number }
  if (existing.c > 0) return

  const owner = db.prepare("SELECT id, name FROM users WHERE role = 'owner' LIMIT 1").get() as
    | { id: string; name: string }
    | undefined
  const kasir = db.prepare("SELECT id, name FROM users WHERE role = 'kasir' LIMIT 1").get() as
    | { id: string; name: string }
    | undefined
  if (!owner || !kasir) return

  const methods: Array<'cash' | 'card' | 'qris'> = ['cash', 'qris', 'card']
  const insertShift = db.prepare(
    `INSERT INTO shifts
      (id, code, cashier_id, cashier_name, business_date, opened_at, closed_at, opening_cash,
       counted_cash, expected_cash, difference, note, status, closed_by, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'closed', ?, ?)`,
  )
  const updateShift = db.prepare(
    `UPDATE shifts SET counted_cash = ?, expected_cash = ?, difference = ?, note = ? WHERE id = ?`,
  )
  const insertSnapshot = db.prepare(    `INSERT INTO shift_snapshots
      (shift_id, order_count, gross_sales, cash_sales, card_sales, qris_sales, refunds, cash_refunds, cash_in, cash_out, computed_at)
     VALUES (?, ?, ?, ?, ?, ?, 0, 0, ?, ?, ?)`,
  )
  const insertOrder = db.prepare(
    `INSERT INTO orders
      (id, client_id, number, shift_id, cashier_id, cashier, business_date, created_at, status, method,
       subtotal, discount_pct, discount, tax_pct, tax, service_pct, service, rounding, total, tendered, change, refunded_total)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'paid', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
  )
  const insertLine = db.prepare(
    `INSERT INTO order_lines
      (id, order_id, product_id, name, emoji, unit_price, unit_cost, qty, note, line_total)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL, ?)`,
  )
  const insertMovement = db.prepare(
    `INSERT INTO cash_movements (id, shift_id, at, type, amount, reason, actor_id, actor_name)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  )
  const insertStock = db.prepare(
    `INSERT INTO stock_movements (id, product_id, at, type, qty_delta, reference_type, reference_id, note, actor_id, actor_name)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  )
  const sold = new Map<string, number>()
  const now = new Date()

  db.transaction(() => {
    for (let offset = 7; offset >= 1; offset -= 1) {
      const day = new Date(now)
      day.setHours(0, 0, 0, 0)
      day.setDate(day.getDate() - offset)
      const dateKey = businessDate(day)
      const openAt = new Date(day)
      openAt.setHours(8, 0, 0, 0)
      const closeAt = new Date(day)
      closeAt.setHours(21, 0, 0, 0)
      const shiftId = randomUUID()
      const cashIn = offset % 2 === 0 ? 100_000 : 0
      const cashOut = offset % 3 === 1 ? 25_000 : 0

      let cashSales = 0
      let cardSales = 0
      let qrisSales = 0
      let gross = 0
      let orderCount = 0

      // Shift row must exist before orders because orders.shift_id is a FK.
      insertShift.run(
        shiftId,
        shiftCodeFor(dateKey, 1),
        kasir.id,
        kasir.name,
        dateKey,
        openAt.toISOString(),
        closeAt.toISOString(),
        500_000,
        0,
        0,
        0,
        null,
        kasir.name,
        closeAt.toISOString(),
      )

      for (let index = 0; index < 3; index += 1) {
        const firstIndex = (offset * 3 + index * 5) % seedProducts.length
        let secondIndex = (offset * 7 + index * 3 + 4) % seedProducts.length
        if (secondIndex === firstIndex) secondIndex = (secondIndex + 1) % seedProducts.length
        const lines: PlannedLine[] = [
          { product: seedProducts[firstIndex], qty: 1 },
          { product: seedProducts[secondIndex], qty: index === 1 ? 2 : 1 },
        ]
        const method = methods[(offset + index) % methods.length]
        const discountPct = index === 2 ? 5 : 0
        const totals = calcTotals(
          lines.map((line) => ({ price: line.product.price, qty: line.qty })),
          discountPct,
          defaultSettings.taxPct,
          defaultSettings.servicePct,
          true,
        )
        const tendered =
          method === 'cash'
            ? Math.ceil(totals.total / 50_000) * 50_000
            : totals.total
        const createdAt = new Date(day)
        createdAt.setHours(11 + index * 3, 15, 0, 0)

        const orderId = randomUUID()
        insertOrder.run(
          orderId,
          randomUUID(),
          orderNumberFor(dateKey, index + 1),
          shiftId,
          kasir.id,
          kasir.name,
          dateKey,
          createdAt.toISOString(),
          method,
          totals.subtotal,
          discountPct,
          totals.discount,
          defaultSettings.taxPct,
          totals.tax,
          defaultSettings.servicePct,
          totals.service,
          totals.rounding,
          totals.total,
          tendered,
          tendered - totals.total,
        )
        for (const line of lines) {
          insertLine.run(
            randomUUID(),
            orderId,
            line.product.id,
            line.product.name,
            line.product.emoji,
            line.product.price,
            line.product.cost,
            line.qty,
            line.product.price * line.qty,
          )
          sold.set(line.product.id, (sold.get(line.product.id) ?? 0) + line.qty)
        }
        gross += totals.total
        orderCount += 1
        if (method === 'cash') cashSales += totals.total
        if (method === 'card') cardSales += totals.total
        if (method === 'qris') qrisSales += totals.total
      }

      const expected = 500_000 + cashSales + cashIn - cashOut
      const variance = offset === 2 ? -5_000 : 0
      updateShift.run(
        expected + variance,
        expected,
        variance,
        variance === 0 ? null : 'Selisih kecil saat hitung ulang',
        shiftId,
      )
      insertSnapshot.run(
        shiftId,
        orderCount,
        gross,
        cashSales,
        cardSales,
        qrisSales,
        cashIn,
        cashOut,
        closeAt.toISOString(),
      )
      if (cashIn > 0) {
        insertMovement.run(
          randomUUID(),
          shiftId,
          new Date(openAt.getTime() + 60 * 60 * 1000).toISOString(),
          'in',
          cashIn,
          'Tambah modal receh',
          kasir.id,
          kasir.name,
        )
      }
      if (cashOut > 0) {
        insertMovement.run(
          randomUUID(),
          shiftId,
          new Date(openAt.getTime() + 3 * 60 * 60 * 1000).toISOString(),
          'out',
          cashOut,
          'Beli es batu & gas',
          kasir.id,
          kasir.name,
        )
      }
    }

    for (const product of seedProducts) {
      const quantity = sold.get(product.id) ?? 0
      insertStock.run(
        randomUUID(),
        product.id,
        new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString(),
        'initial',
        product.stock + quantity,
        'seed',
        null,
        'Stok awal',
        owner.id,
        owner.name,
      )
      if (quantity > 0) {
        insertStock.run(
          randomUUID(),
          product.id,
          now.toISOString(),
          'sale',
          -quantity,
          'seed',
          null,
          'Penjualan',
          null,
          'Sistem',
        )
      }
    }

    const auditInsert = db.prepare(
      `INSERT INTO audit_log (id, at, actor_id, actor_name, role, category, action, summary)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    const auditRows: Array<[string, string, string, string, string, string, string]> = [
      [
        new Date(now.getTime() - 26 * 60 * 60 * 1000).toISOString(),
        owner.id,
        owner.name,
        'owner',
        'product',
        'Harga produk diubah',
        'Beef Steak Lokal: Rp 62.000 → Rp 65.000',
      ],
      [
        new Date(now.getTime() - 18 * 60 * 60 * 1000).toISOString(),
        owner.id,
        owner.name,
        'owner',
        'settings',
        'Pengaturan disimpan',
        'Pajak 11% · biaya layanan 5%',
      ],
      [
        new Date(now.getTime() - 9 * 60 * 60 * 1000).toISOString(),
        kasir.id,
        kasir.name,
        'kasir',
        'auth',
        'Login kasir',
        'Masuk sebagai Rina (kasir)',
      ],
      [
        new Date(now.getTime() - 2 * 60 * 60 * 1000).toISOString(),
        kasir.id,
        kasir.name,
        'kasir',
        'shift',
        'Tutup kasir',
        'Shift ditutup dengan selisih Rp -5.000',
      ],
    ]
    for (const row of auditRows) {
      auditInsert.run(
        randomUUID(),
        row[0],
        row[1],
        row[2],
        row[3],
        row[4],
        row[5],
        row[6],
      )
    }
  })()
}

export async function ensureSeeded(db: DB): Promise<void> {
  const existingOrders = db.prepare('SELECT COUNT(*) AS c FROM orders').get() as { c: number }
  const users = db.prepare('SELECT COUNT(*) AS c FROM users').get() as { c: number }
  if (users.c === 0) {
    const at = nowIso()
    const insert = db.prepare(
      `INSERT INTO users (id, username, name, role, pin_hash, active, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 1, ?, ?)`,
    )
    const [ownerHash, kasirHash] = await Promise.all([hashPin('1234'), hashPin('1111')])
    insert.run('u-owner', 'owner', 'Pak Hendra', 'owner', ownerHash, at, at)
    insert.run('u-rina', 'rina', 'Rina', 'kasir', kasirHash, at, at)
  }

  insertSettings(db)
  insertCategories(db)
  insertProducts(db)
  await seedProductPhotos(db)
  insertDemoHistory(db)
  if (existingOrders.c === 0) addDemoChartData(db)
}

/** How many days of demo history the chart filler aims to cover, up to today. */
const DEMO_CHART_DAYS = 30
/** Order time template that clusters sales around lunch and dinner rush. */
const DEMO_RUSH_HOURS = [
  10, 11, 11, 12, 12, 12, 13, 13, 14, 14, 15, 15, 16, 16, 17, 17, 18, 18, 18, 19, 19, 20, 20,
]
/** Small over/short pattern that balances out to zero over the demo window. */
const DEMO_VARIANCES = [0, 0, 0, 5000, 0, 0, 0, -5000]

/** Target orders per day so the busy-hour heatmap has a realistic shape. */
function demoOrderTarget(day: Date, now: Date, daysAgo: number): number {
  const weekday = day.getDay()
  const base =
    weekday === 6 ? 15 : weekday === 0 ? 13 : weekday === 5 ? 12 : weekday === 1 ? 8 : 10
  if (daysAgo > 0) return base
  const openHour = Math.min(8, now.getHours())
  const ratio = Math.min(
    1,
    Math.max(0, (now.getHours() + now.getMinutes() / 60 - openHour) / (21 - openHour)),
  )
  return Math.max(1, Math.round(base * ratio))
}

export function addDemoChartData(db: DB, now = new Date()): number {
  const owner = db
    .prepare("SELECT id, name FROM users WHERE role = 'owner' AND active = 1 LIMIT 1")
    .get() as { id: string; name: string } | undefined
  const kasir = db
    .prepare("SELECT id, name FROM users WHERE role = 'kasir' AND active = 1 LIMIT 1")
    .get() as { id: string; name: string } | undefined
  if (!owner || !kasir) {
    throw new Error('Akun owner dan kasir aktif dibutuhkan untuk membuat data demo grafik.')
  }

  const settings = db
    .prepare('SELECT tax_pct, service_pct FROM settings WHERE id = 1')
    .get() as { tax_pct: number; service_pct: number } | undefined
  if (!settings) throw new Error('Pengaturan toko belum tersedia untuk data demo grafik.')

  const products = db
    .prepare(
      `SELECT id, name, emoji, price, cost, stock
       FROM products
       WHERE active = 1 AND deleted_at IS NULL AND stock > 0
       ORDER BY stock DESC, name COLLATE NOCASE`,
    )
    .all() as Array<{
    id: string
    name: string
    emoji: string
    price: number
    cost: number
    stock: number
  }>
  if (products.length < 2) {
    throw new Error('Minimal dua produk aktif dengan stok tersedia dibutuhkan untuk data demo grafik.')
  }

  const insertShift = db.prepare(
    `INSERT INTO shifts
      (id, code, cashier_id, cashier_name, business_date, opened_at, closed_at, opening_cash,
       counted_cash, expected_cash, difference, note, status, closed_by, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'closed', ?, ?)`,
  )
  const insertOrder = db.prepare(
    `INSERT INTO orders
      (id, client_id, number, shift_id, cashier_id, cashier, business_date, created_at, status, method,
       subtotal, discount_pct, discount, tax_pct, tax, service_pct, service, rounding, total, tendered,
       change, refunded_total)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'paid', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
  )
  const insertLine = db.prepare(
    `INSERT INTO order_lines
      (id, order_id, product_id, name, emoji, unit_price, unit_cost, qty, note, line_total)
     VALUES (?, ?, ?, ?, ?, ?, ?, 1, NULL, ?)`,
  )
  const insertStock = db.prepare(
    `INSERT INTO stock_movements
      (id, product_id, at, type, qty_delta, reference_type, reference_id, note, actor_id, actor_name)
     VALUES (?, ?, ?, 'sale', -1, 'demo_chart', ?, ?, ?, ?)`,
  )
  const updateStock = db.prepare('UPDATE products SET stock = stock - 1 WHERE id = ? AND stock > 0')
  const orderExists = db.prepare('SELECT 1 FROM orders WHERE client_id = ?')
  const orderNumberExists = db.prepare('SELECT 1 FROM orders WHERE number = ?')
  const shiftCodeExists = db.prepare('SELECT 1 FROM shifts WHERE code = ?')
  const daySummary = db.prepare(
    'SELECT COUNT(*) AS count, MIN(shift_id) AS shiftId FROM orders WHERE business_date = ?',
  )
  const shiftRow = db.prepare(
    'SELECT opening_cash AS openingCash, difference, status, closed_at AS closedAt FROM shifts WHERE id = ?',
  )
  const salesTotals = db.prepare(
    `SELECT COUNT(*) AS orderCount,
       COALESCE(SUM(total), 0) AS gross,
       COALESCE(SUM(CASE WHEN method = 'cash' THEN total ELSE 0 END), 0) AS cash,
       COALESCE(SUM(CASE WHEN method = 'card' THEN total ELSE 0 END), 0) AS card,
       COALESCE(SUM(CASE WHEN method = 'qris' THEN total ELSE 0 END), 0) AS qris
     FROM orders WHERE shift_id = ? AND status = 'paid'`,
  )
  const movementTotals = db.prepare(
    `SELECT COALESCE(SUM(CASE WHEN type = 'in' THEN amount ELSE 0 END), 0) AS cashIn,
       COALESCE(SUM(CASE WHEN type = 'out' THEN amount ELSE 0 END), 0) AS cashOut
     FROM cash_movements WHERE shift_id = ?`,
  )
  const updateShiftTotals = db.prepare(
    'UPDATE shifts SET counted_cash = ?, expected_cash = ?, difference = ?, closed_at = ? WHERE id = ?',
  )
  const upsertSnapshot = db.prepare(
    `INSERT OR REPLACE INTO shift_snapshots
      (shift_id, order_count, gross_sales, cash_sales, card_sales, qris_sales, refunds, cash_refunds,
       cash_in, cash_out, computed_at)
     VALUES (?, ?, ?, ?, ?, ?, 0, 0, ?, ?, ?)`,
  )
  const sold = new Map<string, number>()
  const methods: Array<'cash' | 'card' | 'qris'> = ['cash', 'qris', 'card']
  const dayStart = new Date(now)
  dayStart.setHours(0, 0, 0, 0)
  const windowStart = new Date(dayStart)
  windowStart.setDate(windowStart.getDate() - (DEMO_CHART_DAYS - 1))
  const windowStartKey = businessDate(windowStart, config.timeZone)
  let inserted = 0

  db.transaction(() => {
    for (let daysAgo = DEMO_CHART_DAYS - 1; daysAgo >= 0; daysAgo -= 1) {
      const day = new Date(dayStart)
      day.setDate(day.getDate() - daysAgo)
      const dateKey = businessDate(day, config.timeZone)
      const digits = Number(dateKey.replaceAll('-', ''))
      const target = demoOrderTarget(day, now, daysAgo)
      const summary = daySummary.get(dateKey) as { count: number; shiftId: string | null }
      // Top up days that are below target; re-runs only add the missing orders.
      if (summary.count >= target) continue

      let shiftId = summary.shiftId
      const variance = DEMO_VARIANCES[daysAgo % DEMO_VARIANCES.length]
      if (!shiftId) {
        shiftId = `demo-chart-shift-${dateKey}`
        let shiftSequence = 900
        let shiftCode = shiftCodeFor(dateKey, shiftSequence)
        while (shiftCodeExists.get(shiftCode)) {
          shiftSequence += 1
          shiftCode = shiftCodeFor(dateKey, shiftSequence)
        }
        const openedAt = new Date(day)
        openedAt.setHours(daysAgo === 0 ? Math.min(8, now.getHours()) : 8, 0, 0, 0)
        const closedAt = daysAgo === 0 ? new Date(now) : new Date(day)
        if (daysAgo > 0) closedAt.setHours(21, 0, 0, 0)
        insertShift.run(
          shiftId,
          shiftCode,
          kasir.id,
          kasir.name,
          dateKey,
          openedAt.toISOString(),
          closedAt.toISOString(),
          500000,
          500000,
          500000,
          variance,
          variance === 0 ? 'Transaksi penjualan' : 'Selisih hitung kas kecil',
          kasir.name,
          closedAt.toISOString(),
        )
      }

      const openAt = new Date(day)
      openAt.setHours(daysAgo === 0 ? Math.min(8, now.getHours()) : 8, 0, 0, 0)
      const closeLimit = new Date(day)
      closeLimit.setHours(21, 0, 0, 0)
      const todayEnd = Math.max(openAt.getTime(), Math.min(now.getTime(), closeLimit.getTime()))
      let lastAt = 0

      let remaining = target - summary.count
      for (let index = 0; remaining > 0 && index < target + 100; index += 1) {
        const clientId = `demo-chart-${dateKey}-${index}`
        if (orderExists.get(clientId)) continue

        const lineCount = index % 3 === 0 ? 2 : 1
        const lines: Array<(typeof products)[number]> = []
        let productCursor = (digits + index * 5) % products.length
        for (let lineIndex = 0; lineIndex < lineCount; lineIndex += 1) {
          let selected: (typeof products)[number] | undefined
          for (let attempt = 0; attempt < products.length; attempt += 1) {
            const candidate = products[(productCursor + attempt) % products.length]
            const reserved = sold.get(candidate.id) ?? 0
            if (candidate.id !== lines[0]?.id && candidate.stock - reserved > 0) {
              selected = candidate
              productCursor = (productCursor + attempt + 1) % products.length
              break
            }
          }
          if (!selected) {
            throw new Error('Stok produk tidak cukup untuk membuat data demo grafik.')
          }
          sold.set(selected.id, (sold.get(selected.id) ?? 0) + 1)
          lines.push(selected)
        }

        const method = methods[(digits + index) % methods.length]
        const discountPct = index % 4 === 3 ? 5 : 0
        const totals = calcTotals(
          lines.map((line) => ({ price: line.price, qty: 1 })),
          discountPct,
          settings.tax_pct,
          settings.service_pct,
          true,
        )
        const tendered =
          method === 'cash' ? Math.ceil(totals.total / 50000) * 50000 : totals.total
        let orderSequence = 900 + index
        let orderNumber = orderNumberFor(dateKey, orderSequence)
        while (orderNumberExists.get(orderNumber)) {
          orderSequence += 1
          orderNumber = orderNumberFor(dateKey, orderSequence)
        }

        const at = new Date(day)
        if (daysAgo === 0) {
          const elapsed = todayEnd - openAt.getTime()
          at.setTime(openAt.getTime() + (elapsed * (index + 1)) / (target + 1))
        } else {
          at.setHours(
            DEMO_RUSH_HOURS[(digits + index) % DEMO_RUSH_HOURS.length],
            (index * 17) % 60,
            0,
            0,
          )
        }
        lastAt = Math.max(lastAt, at.getTime())

        const orderId = randomUUID()
        insertOrder.run(
          orderId,
          clientId,
          orderNumber,
          shiftId,
          kasir.id,
          kasir.name,
          dateKey,
          at.toISOString(),
          method,
          totals.subtotal,
          discountPct,
          totals.discount,
          settings.tax_pct,
          totals.tax,
          settings.service_pct,
          totals.service,
          totals.rounding,
          totals.total,
          tendered,
          tendered - totals.total,
        )

        for (const product of lines) {
          insertLine.run(
            randomUUID(),
            orderId,
            product.id,
            product.name,
            product.emoji,
            product.price,
            product.cost,
            product.price,
          )
          const result = updateStock.run(product.id)
          if (result.changes !== 1) {
            throw new Error(`Stok produk ${product.name} berubah saat membuat data demo grafik.`)
          }
          insertStock.run(
            randomUUID(),
            product.id,
            at.toISOString(),
            orderId,
            'Penjualan',
            kasir.id,
            kasir.name,
          )
        }

        inserted += 1
        remaining -= 1
      }

      // Recompute the shift from all of its orders so counted cash always
      // equals expected cash plus the recorded variance.
      const shift = shiftRow.get(shiftId) as {
        openingCash: number
        difference: number | null
        status: string
        closedAt: string | null
      }
      const totals = salesTotals.get(shiftId) as {
        orderCount: number
        gross: number
        cash: number
        card: number
        qris: number
      }
      const moves = movementTotals.get(shiftId) as { cashIn: number; cashOut: number }
      upsertSnapshot.run(
        shiftId,
        totals.orderCount,
        totals.gross,
        totals.cash,
        totals.card,
        totals.qris,
        moves.cashIn,
        moves.cashOut,
        nowIso(),
      )
      if (shift.status === 'closed') {
        const expected = shift.openingCash + totals.cash + moves.cashIn - moves.cashOut
        const counted = expected + variance
        const closedAt = new Date(
          Math.max(shift.closedAt ? new Date(shift.closedAt).getTime() : 0, lastAt + 60000),
        )
        updateShiftTotals.run(counted, expected, variance, closedAt.toISOString(), shiftId)
      }
    }

    // Keep the demo pantry stocked so the stock charts stay sensible.
    const lowStock = db
      .prepare(
        `SELECT id, name, stock FROM products
         WHERE deleted_at IS NULL AND active = 1 AND stock < 20
         ORDER BY name COLLATE NOCASE`,
      )
      .all() as Array<{ id: string; name: string; stock: number }>
    const restockExists = db.prepare('SELECT 1 FROM stock_movements WHERE reference_id = ?')
    const insertRestock = db.prepare(
      `INSERT INTO stock_movements
        (id, product_id, at, type, qty_delta, reference_type, reference_id, note, actor_id, actor_name)
       VALUES (?, ?, ?, 'restock', ?, 'demo_restock', ?, 'Restock demo', ?, ?)`,
    )
    const addStock = db.prepare(
      'UPDATE products SET stock = stock + ?, updated_at = ? WHERE id = ?',
    )
    lowStock.forEach((product, index) => {
      const at = new Date(dayStart)
      at.setDate(at.getDate() - (index % 7) - 1)
      at.setHours(9 + (index % 3), 0, 0, 0)
      const referenceId = `demo-restock-${product.id}-${businessDate(at, config.timeZone)}`
      if (restockExists.get(referenceId)) return
      const target = 30 + (index % 4) * 6
      const qty = target - product.stock
      if (qty <= 0) return
      insertRestock.run(
        randomUUID(),
        product.id,
        at.toISOString(),
        qty,
        referenceId,
        owner.id,
        owner.name,
      )
      addStock.run(qty, nowIso(), product.id)
    })

    // Keep the demo cash variance balanced: individual shifts still show a
    // small over/short, but the report-wide total nets out to zero.
    const varianceTotal = db
      .prepare('SELECT COALESCE(SUM(difference), 0) AS total FROM shifts')
      .get() as { total: number }
    if (varianceTotal.total !== 0) {
      const latest = db
        .prepare(
          `SELECT id FROM shifts
           WHERE status = 'closed' AND counted_cash IS NOT NULL AND business_date >= ?
           ORDER BY business_date DESC, opened_at DESC LIMIT 1`,
        )
        .get(windowStartKey) as { id: string } | undefined
      if (latest) {
        db.prepare(
          'UPDATE shifts SET counted_cash = counted_cash - ?, difference = difference - ? WHERE id = ?',
        ).run(varianceTotal.total, varianceTotal.total, latest.id)
      }
    }
  })()

  return inserted
}

export function resetDemoData(db: DB): void {
  db.transaction(() => {
    for (const table of [
      'order_lines',
      'refunds',
      'orders',
      'stock_movements',
      'cash_movements',
      'shift_snapshots',
      'shifts',
      'approvals',
      'audit_log',
      'product_images',
      'products',
      'categories',
      'settings',
    ]) {
      db.prepare(`DELETE FROM ${table}`).run()
    }
    insertSettings(db)
    insertCategories(db)
    insertProducts(db)
    insertDemoHistory(db)
    addDemoChartData(db)
  })()
}

const invokedDirectly =
  process.argv[1] !== undefined &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)

if (invokedDirectly) {
  const db = openDatabase()
  await ensureSeeded(db)
  const chartOrders = process.argv.includes('--chart-data')
    ? addDemoChartData(db)
    : 0
  const counts = {
    users: (db.prepare('SELECT COUNT(*) AS c FROM users').get() as { c: number }).c,
    products: (db.prepare('SELECT COUNT(*) AS c FROM products').get() as { c: number }).c,
    productPhotos: (db.prepare('SELECT COUNT(*) AS c FROM product_images').get() as { c: number }).c,
    orders: (db.prepare('SELECT COUNT(*) AS c FROM orders').get() as { c: number }).c,
    shifts: (db.prepare('SELECT COUNT(*) AS c FROM shifts').get() as { c: number }).c,
    chartOrders,
  }
  console.log('Seed demo selesai:', counts)
  db.close()
}
