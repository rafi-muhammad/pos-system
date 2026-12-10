import fs from 'node:fs'
import Database from 'better-sqlite3'
import { config, paths } from '../config.js'

export type DB = Database.Database

const migrations: Array<{ version: number; sql: string }> = [
  {
    version: 1,
    sql: `
      CREATE TABLE users (
        id TEXT PRIMARY KEY,
        username TEXT NOT NULL UNIQUE COLLATE NOCASE,
        name TEXT NOT NULL,
        role TEXT NOT NULL CHECK (role IN ('owner','kasir')),
        pin_hash TEXT NOT NULL,
        active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0,1)),
        failed_attempts INTEGER NOT NULL DEFAULT 0,
        locked_until TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      ) STRICT;

      CREATE TABLE sessions (
        token_hash TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        created_at TEXT NOT NULL,
        expires_at TEXT NOT NULL,
        revoked_at TEXT,
        ip TEXT,
        user_agent TEXT
      ) STRICT;

      CREATE TABLE settings (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        store_name TEXT NOT NULL,
        tagline TEXT NOT NULL,
        address TEXT NOT NULL,
        phone TEXT NOT NULL,
        cashier TEXT NOT NULL,
        tax_pct INTEGER NOT NULL CHECK (tax_pct BETWEEN 0 AND 100),
        service_pct INTEGER NOT NULL CHECK (service_pct BETWEEN 0 AND 100),
        cashier_discount_limit_pct INTEGER NOT NULL CHECK (cashier_discount_limit_pct BETWEEN 0 AND 100),
        updated_at TEXT NOT NULL
      ) STRICT;

      CREATE TABLE categories (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        icon TEXT NOT NULL,
        sort_order INTEGER NOT NULL DEFAULT 0
      ) STRICT;

      CREATE TABLE products (
        id TEXT PRIMARY KEY,
        sku TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL,
        category_id TEXT NOT NULL REFERENCES categories(id),
        price INTEGER NOT NULL CHECK (price >= 0),
        cost INTEGER NOT NULL DEFAULT 0 CHECK (cost >= 0),
        stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
        emoji TEXT NOT NULL DEFAULT '🍽️',
        description TEXT,
        active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0,1)),
        deleted_at TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      ) STRICT;

      CREATE TABLE product_images (
        id TEXT PRIMARY KEY,
        product_id TEXT NOT NULL UNIQUE REFERENCES products(id) ON DELETE CASCADE,
        path_full TEXT NOT NULL,
        path_thumb TEXT NOT NULL,
        mime TEXT NOT NULL,
        width INTEGER NOT NULL,
        height INTEGER NOT NULL,
        bytes INTEGER NOT NULL,
        sha256 TEXT NOT NULL,
        created_at TEXT NOT NULL
      ) STRICT;

      CREATE TABLE shifts (
        id TEXT PRIMARY KEY,
        code TEXT NOT NULL UNIQUE,
        cashier_id TEXT NOT NULL REFERENCES users(id),
        cashier_name TEXT NOT NULL,
        business_date TEXT NOT NULL,
        opened_at TEXT NOT NULL,
        closed_at TEXT,
        opening_cash INTEGER NOT NULL CHECK (opening_cash >= 0),
        counted_cash INTEGER,
        expected_cash INTEGER,
        difference INTEGER,
        note TEXT,
        status TEXT NOT NULL CHECK (status IN ('open','closed')),
        closed_by TEXT,
        created_at TEXT NOT NULL
      ) STRICT;

      CREATE UNIQUE INDEX ux_shift_open ON shifts(status) WHERE status = 'open';
      CREATE INDEX ix_shift_business_date ON shifts(business_date);

      CREATE TABLE shift_snapshots (
        shift_id TEXT PRIMARY KEY REFERENCES shifts(id) ON DELETE CASCADE,
        order_count INTEGER NOT NULL,
        gross_sales INTEGER NOT NULL,
        cash_sales INTEGER NOT NULL,
        card_sales INTEGER NOT NULL,
        qris_sales INTEGER NOT NULL,
        refunds INTEGER NOT NULL,
        cash_refunds INTEGER NOT NULL,
        cash_in INTEGER NOT NULL,
        cash_out INTEGER NOT NULL,
        computed_at TEXT NOT NULL
      ) STRICT;

      CREATE TABLE cash_movements (
        id TEXT PRIMARY KEY,
        shift_id TEXT NOT NULL REFERENCES shifts(id) ON DELETE CASCADE,
        at TEXT NOT NULL,
        type TEXT NOT NULL CHECK (type IN ('in','out')),
        amount INTEGER NOT NULL CHECK (amount > 0),
        reason TEXT NOT NULL,
        actor_id TEXT NOT NULL REFERENCES users(id),
        actor_name TEXT NOT NULL
      ) STRICT;
      CREATE INDEX ix_movements_shift ON cash_movements(shift_id, at);

      CREATE TABLE orders (
        id TEXT PRIMARY KEY,
        client_id TEXT NOT NULL UNIQUE,
        number TEXT NOT NULL UNIQUE,
        shift_id TEXT NOT NULL REFERENCES shifts(id),
        cashier_id TEXT NOT NULL REFERENCES users(id),
        cashier TEXT NOT NULL,
        business_date TEXT NOT NULL,
        created_at TEXT NOT NULL,
        status TEXT NOT NULL CHECK (status IN ('paid','partially_refunded','refunded')),
        method TEXT NOT NULL CHECK (method IN ('cash','card','qris')),
        subtotal INTEGER NOT NULL,
        discount_pct INTEGER NOT NULL,
        discount INTEGER NOT NULL,
        tax_pct INTEGER NOT NULL,
        tax INTEGER NOT NULL,
        service_pct INTEGER NOT NULL,
        service INTEGER NOT NULL,
        rounding INTEGER NOT NULL,
        total INTEGER NOT NULL CHECK (total >= 0),
        tendered INTEGER NOT NULL,
        change INTEGER NOT NULL,
        refunded_total INTEGER NOT NULL DEFAULT 0
      ) STRICT;
      CREATE INDEX ix_orders_created ON orders(created_at DESC);
      CREATE INDEX ix_orders_cashier ON orders(cashier_id, created_at DESC);
      CREATE INDEX ix_orders_shift ON orders(shift_id);
      CREATE INDEX ix_orders_business_date ON orders(business_date);

      CREATE TABLE order_lines (
        id TEXT PRIMARY KEY,
        order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
        product_id TEXT REFERENCES products(id),
        name TEXT NOT NULL,
        emoji TEXT NOT NULL,
        unit_price INTEGER NOT NULL,
        qty INTEGER NOT NULL CHECK (qty > 0),
        note TEXT,
        line_total INTEGER NOT NULL
      ) STRICT;
      CREATE INDEX ix_lines_order ON order_lines(order_id);

      CREATE TABLE refunds (
        id TEXT PRIMARY KEY,
        order_id TEXT NOT NULL REFERENCES orders(id),
        shift_id TEXT NOT NULL REFERENCES shifts(id),
        created_at TEXT NOT NULL,
        amount INTEGER NOT NULL CHECK (amount > 0),
        method TEXT NOT NULL CHECK (method IN ('cash','card','qris')),
        reason TEXT NOT NULL,
        restock INTEGER NOT NULL DEFAULT 1 CHECK (restock IN (0,1)),
        created_by TEXT NOT NULL REFERENCES users(id),
        approved_by TEXT REFERENCES users(id)
      ) STRICT;
      CREATE INDEX ix_refunds_shift ON refunds(shift_id, created_at);

      CREATE TABLE stock_movements (
        id TEXT PRIMARY KEY,
        product_id TEXT NOT NULL REFERENCES products(id),
        at TEXT NOT NULL,
        type TEXT NOT NULL CHECK (type IN ('initial','sale','refund','restock','adjustment')),
        qty_delta INTEGER NOT NULL,
        reference_type TEXT,
        reference_id TEXT,
        note TEXT,
        actor_id TEXT REFERENCES users(id),
        actor_name TEXT NOT NULL
      ) STRICT;
      CREATE INDEX ix_stock_product ON stock_movements(product_id, at);

      CREATE TABLE approvals (
        id TEXT PRIMARY KEY,
        token_hash TEXT NOT NULL UNIQUE,
        purpose TEXT NOT NULL,
        payload_hash TEXT NOT NULL,
        requested_by TEXT NOT NULL REFERENCES users(id),
        approved_by TEXT NOT NULL REFERENCES users(id),
        created_at TEXT NOT NULL,
        expires_at TEXT NOT NULL,
        consumed_at TEXT
      ) STRICT;

      CREATE TABLE audit_log (
        id TEXT PRIMARY KEY,
        at TEXT NOT NULL,
        actor_id TEXT REFERENCES users(id),
        actor_name TEXT NOT NULL,
        role TEXT NOT NULL,
        category TEXT NOT NULL CHECK (category IN ('auth','product','order','shift','settings','security')),
        action TEXT NOT NULL,
        summary TEXT NOT NULL,
        entity_type TEXT,
        entity_id TEXT,
        metadata TEXT CHECK (metadata IS NULL OR json_valid(metadata)),
        request_id TEXT
      ) STRICT;
      CREATE INDEX ix_audit_at ON audit_log(at DESC);
      CREATE INDEX ix_audit_category ON audit_log(category, at DESC);
    `,
  },
  {
    version: 2,
    sql: `
      ALTER TABLE categories ADD COLUMN active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0,1));
      CREATE UNIQUE INDEX ix_categories_name ON categories(name COLLATE NOCASE);
    `,
  },
  {
    version: 3,
    sql: `
      CREATE TABLE category_images (
        id TEXT PRIMARY KEY,
        category_id TEXT NOT NULL UNIQUE REFERENCES categories(id) ON DELETE CASCADE,
        path_full TEXT NOT NULL,
        path_thumb TEXT NOT NULL,
        mime TEXT NOT NULL,
        width INTEGER NOT NULL,
        height INTEGER NOT NULL,
        bytes INTEGER NOT NULL,
        sha256 TEXT NOT NULL,
        created_at TEXT NOT NULL
      ) STRICT;
      CREATE INDEX ix_category_images_category ON category_images(category_id);
    `,
  },
  {
    version: 4,
    sql: `
      ALTER TABLE order_lines ADD COLUMN unit_cost INTEGER NOT NULL DEFAULT 0 CHECK (unit_cost >= 0);
      UPDATE order_lines
      SET unit_cost = COALESCE(
        (SELECT products.cost FROM products WHERE products.id = order_lines.product_id),
        0
      );
    `,
  },
  {
    version: 5,
    sql: `
      UPDATE stock_movements SET note = 'Stok awal' WHERE note = 'Stok awal demo';
      UPDATE stock_movements SET note = 'Penjualan'
        WHERE note IN ('Penjualan demo', 'Penjualan contoh untuk pratinjau grafik');
      UPDATE audit_log
        SET summary = 'Shift ditutup dengan selisih Rp -5.000'
        WHERE summary = 'Shift demo ditutup dengan selisih Rp -5.000';
    `,
  },
  {
    version: 6,
    sql: `
      ALTER TABLE settings ADD COLUMN monthly_target INTEGER NOT NULL DEFAULT 0 CHECK (monthly_target >= 0);
    `,
  },
  {
    version: 7,
    sql: `
      ALTER TABLE settings ADD COLUMN report_charts TEXT;
    `,
  },
  {
    version: 8,
    sql: `
      ALTER TABLE settings ADD COLUMN owner_pos_preview INTEGER NOT NULL DEFAULT 1
        CHECK (owner_pos_preview IN (0, 1));
    `,
  },
]

export function openDatabase(): DB {
  fs.mkdirSync(config.dataDir, { recursive: true })
  fs.mkdirSync(paths.productUploads, { recursive: true })

  const db = new Database(paths.db)
  db.pragma('journal_mode = WAL')
  db.pragma('foreign_keys = ON')
  db.pragma('busy_timeout = 5000')
  db.pragma('synchronous = NORMAL')

  const current = db.pragma('user_version', { simple: true }) as number
  for (const migration of migrations) {
    if (migration.version <= current) continue
    db.transaction(() => {
      db.exec(migration.sql)
      db.pragma(`user_version = ${migration.version}`)
    })()
  }

  return db
}

export function nowIso(): string {
  return new Date().toISOString()
}
