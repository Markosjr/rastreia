import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { randomUUID } from "node:crypto";
import path from "node:path";
import {
  addresses,
  type Product,
  type Movement,
  type MovementType,
} from "./model";

export const operator = "Operador demonstrativo";

const initialProducts = [
  ["PF-001", "Pastilha de freio"],
  ["FL-002", "Filtro de óleo"],
  ["VA-003", "Vela de ignição"],
  ["AM-004", "Amortecedor dianteiro"],
  ["CO-005", "Correia dentada"],
  ["BA-006", "Bateria automotiva"],
];

export class StockError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}

export function createDatabase(filename: string): DatabaseSync {
  mkdirSync(path.dirname(path.resolve(filename)), { recursive: true });
  const db = new DatabaseSync(filename);
  db.exec(`PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000; PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY, code TEXT NOT NULL UNIQUE, description TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );
    CREATE TABLE IF NOT EXISTS balances (
      product_id INTEGER NOT NULL REFERENCES products(id), address TEXT NOT NULL CHECK(address IN ('A01','A03','B08','C01')),
      quantity INTEGER NOT NULL DEFAULT 0 CHECK(quantity >= 0 AND quantity <= 1000000000), PRIMARY KEY(product_id,address)
    );
    CREATE TABLE IF NOT EXISTS movements (
      id INTEGER PRIMARY KEY, product_id INTEGER NOT NULL REFERENCES products(id),
      type TEXT NOT NULL CHECK(type IN ('entrada','transferencia','saida')),
      quantity INTEGER NOT NULL CHECK(quantity > 0 AND quantity <= 1000000),
      origin TEXT CHECK(origin IN ('A01','A03','B08','C01') OR origin IS NULL),
      destination TEXT CHECK(destination IN ('A01','A03','B08','C01') OR destination IS NULL),
      operator TEXT NOT NULL,
      request_id TEXT NOT NULL UNIQUE,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      CHECK ((type='entrada' AND origin IS NULL AND destination IS NOT NULL) OR
             (type='saida' AND origin IS NOT NULL AND destination IS NULL) OR
             (type='transferencia' AND origin IS NOT NULL AND destination IS NOT NULL AND origin <> destination))
    );
    CREATE INDEX IF NOT EXISTS movements_recent ON movements(created_at DESC, id DESC);
    CREATE TRIGGER IF NOT EXISTS movements_no_update BEFORE UPDATE ON movements BEGIN SELECT RAISE(ABORT, 'Histórico imutável'); END;
    CREATE TRIGGER IF NOT EXISTS movements_no_delete BEFORE DELETE ON movements BEGIN SELECT RAISE(ABORT, 'Histórico imutável'); END;`);
  db.exec("BEGIN IMMEDIATE");
  try {
    const insertProduct = db.prepare(
      "INSERT OR IGNORE INTO products(code,description) VALUES (?,?)",
    );
    const find = db.prepare("SELECT id FROM products WHERE code=?");
    const insertBalance = db.prepare(
      "INSERT OR IGNORE INTO balances(product_id,address,quantity) VALUES (?,?,0)",
    );
    for (const [code, description] of initialProducts) {
      insertProduct.run(code, description);
      const id = (find.get(code) as { id: number }).id;
      for (const address of addresses) insertBalance.run(id, address);
    }
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    db.close();
    throw error;
  }
  return db;
}

let singleton: DatabaseSync | undefined;
let currentPath: string | undefined;
export function getDb(): DatabaseSync {
  const filename = path.resolve(
    /* turbopackIgnore: true */
    process.env.DATABASE_PATH || "./data/rastreia.db",
  );
  if (!singleton || currentPath !== filename) {
    singleton?.close();
    singleton = createDatabase(filename);
    currentPath = filename;
  }
  return singleton;
}

export function normalizeCode(input: unknown): string {
  const code = String(input ?? "")
    .trim()
    .toUpperCase();
  if (!/^[A-Z0-9][A-Z0-9-]{1,23}$/.test(code))
    throw new StockError(
      "Informe um código de 2 a 24 caracteres, usando letras, números ou hífen.",
    );
  return code;
}

export function addProduct(
  db: DatabaseSync,
  input: { code?: unknown; description?: unknown },
): Product {
  const code = normalizeCode(input.code);
  const description = String(input.description ?? "")
    .trim()
    .replace(/\s+/g, " ");
  if (description.length < 3 || description.length > 100)
    throw new StockError("A descrição deve ter entre 3 e 100 caracteres.");
  db.exec("BEGIN IMMEDIATE");
  try {
    if (db.prepare("SELECT id FROM products WHERE code=?").get(code))
      throw new StockError(
        "Este código já está cadastrado. Use outro código ou localize o produto na lista.",
        409,
      );
    const id = Number(
      db
        .prepare("INSERT INTO products(code,description) VALUES (?,?)")
        .run(code, description).lastInsertRowid,
    );
    const insert = db.prepare(
      "INSERT INTO balances(product_id,address,quantity) VALUES (?,?,0)",
    );
    for (const address of addresses) insert.run(id, address);
    db.exec("COMMIT");
    return getProduct(db, id)!;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

export function listProducts(db: DatabaseSync): Product[] {
  const rows = db
    .prepare(
      "SELECT id,code,description FROM products ORDER BY description COLLATE NOCASE",
    )
    .all() as { id: number; code: string; description: string }[];
  return rows.map((row) => getProduct(db, row.id)!);
}

export function getProduct(db: DatabaseSync, id: number): Product | null {
  const row = db
    .prepare("SELECT id,code,description FROM products WHERE id=?")
    .get(id) as { id: number; code: string; description: string } | undefined;
  if (!row) return null;
  const balances: Record<string, number> = Object.fromEntries(
    addresses.map((address) => [address, 0]),
  );
  for (const balance of db
    .prepare("SELECT address,quantity FROM balances WHERE product_id=?")
    .all(id) as { address: string; quantity: number }[])
    balances[balance.address] = balance.quantity;
  return {
    ...row,
    balances,
    total: Object.values(balances).reduce((sum, quantity) => sum + quantity, 0),
  };
}

const movementColumns = `SELECT m.id, m.product_id productId, p.code, p.description, m.type, m.quantity,
  m.origin, m.destination, m.operator, m.created_at createdAt FROM movements m
  JOIN products p ON p.id=m.product_id`;

export function listMovements(
  db: DatabaseSync,
  limit = Number.MAX_SAFE_INTEGER,
): Movement[] {
  return db
    .prepare(`${movementColumns} ORDER BY m.created_at DESC,m.id DESC LIMIT ?`)
    .all(limit) as Movement[];
}

function getMovement(db: DatabaseSync, id: number): Movement {
  return db.prepare(`${movementColumns} WHERE m.id=?`).get(id) as Movement;
}

function validAddress(value: unknown): string {
  if (
    typeof value !== "string" ||
    !addresses.includes(value as (typeof addresses)[number])
  )
    throw new StockError("Selecione um endereço válido: A01, A03, B08 ou C01.");
  return value;
}

export function moveStock(
  db: DatabaseSync,
  input: {
    productId?: unknown;
    type?: unknown;
    quantity?: unknown;
    origin?: unknown;
    destination?: unknown;
    requestId?: unknown;
  },
): Movement {
  const productId = Number(input.productId);
  if (!Number.isSafeInteger(productId) || productId < 1)
    throw new StockError("Selecione um produto válido.");
  if (!["entrada", "transferencia", "saida"].includes(String(input.type)))
    throw new StockError("Selecione entrada, transferência ou saída.");
  const type = input.type as MovementType;
  const quantityText = String(input.quantity ?? "").trim();
  const quantity = Number(quantityText);
  if (
    !/^\d+$/.test(quantityText) ||
    !Number.isSafeInteger(quantity) ||
    quantity < 1 ||
    quantity > 1000000
  )
    throw new StockError(
      "A quantidade deve ser um número inteiro de 1 a 1.000.000.",
    );
  const origin = type === "entrada" ? null : validAddress(input.origin);
  const destination = type === "saida" ? null : validAddress(input.destination);
  if (type === "transferencia" && origin === destination)
    throw new StockError("Origem e destino devem ser endereços diferentes.");
  const requestId =
    input.requestId === undefined ? randomUUID() : String(input.requestId);
  if (!/^[A-Za-z0-9-]{16,80}$/.test(requestId))
    throw new StockError(
      "Identificador da operação inválido. Recarregue a página e tente novamente.",
    );
  db.exec("BEGIN IMMEDIATE");
  try {
    const existing = db
      .prepare(
        "SELECT id,product_id productId,type,quantity,origin,destination FROM movements WHERE request_id=?",
      )
      .get(requestId) as
      | {
          id: number;
          productId: number;
          type: string;
          quantity: number;
          origin: string | null;
          destination: string | null;
        }
      | undefined;
    if (existing) {
      if (
        existing.productId !== productId ||
        existing.type !== type ||
        existing.quantity !== quantity ||
        existing.origin !== origin ||
        existing.destination !== destination
      )
        throw new StockError(
          "Esta operação já foi registrada com outros dados. Recarregue a página antes de tentar novamente.",
          409,
        );
      const movement = getMovement(db, existing.id);
      db.exec("COMMIT");
      return movement;
    }
    if (!getProduct(db, productId))
      throw new StockError(
        "Produto não encontrado. Escolha um produto cadastrado.",
        404,
      );
    if (origin) {
      const changed = db
        .prepare(
          "UPDATE balances SET quantity=quantity-? WHERE product_id=? AND address=? AND quantity>=?",
        )
        .run(quantity, productId, origin, quantity).changes;
      if (changed !== 1)
        throw new StockError(
          `Saldo insuficiente em ${origin}. Consulte o saldo disponível e ajuste a quantidade.`,
          409,
        );
    }
    if (destination) {
      const changed = db
        .prepare(
          "UPDATE balances SET quantity=quantity+? WHERE product_id=? AND address=? AND quantity+?<=1000000000",
        )
        .run(quantity, productId, destination, quantity).changes;
      if (changed !== 1)
        throw new StockError(
          `O saldo em ${destination} ultrapassaria o limite permitido.`,
          409,
        );
    }
    const id = Number(
      db
        .prepare(
          "INSERT INTO movements(product_id,type,quantity,origin,destination,operator,request_id) VALUES (?,?,?,?,?,?,?)",
        )
        .run(
          productId,
          type,
          quantity,
          origin,
          destination,
          operator,
          requestId,
        ).lastInsertRowid,
    );
    const movement = getMovement(db, id);
    db.exec("COMMIT");
    return movement;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}
