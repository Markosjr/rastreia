import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import {
  addProduct,
  createDatabase,
  getProduct,
  listMovements,
  listProducts,
  moveStock,
} from "../src/lib/stock";

function withDatabase(run: (filename: string) => void) {
  const directory = mkdtempSync(path.join(tmpdir(), "rastreia-test-"));
  try {
    run(path.join(directory, "stock.db"));
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

test("seed inicial é idempotente, com seis produtos e saldos zerados", () =>
  withDatabase((filename) => {
    const db = createDatabase(filename);
    assert.equal(listProducts(db).length, 6);
    assert.ok(listProducts(db).every((product) => product.total === 0));
    db.close();
    const reopened = createDatabase(filename);
    assert.equal(listProducts(reopened).length, 6);
    assert.equal(listMovements(reopened).length, 0);
    reopened.close();
  }));

test("entrada, transferência, saída e persistência após reabrir", () =>
  withDatabase((filename) => {
    const db = createDatabase(filename);
    const product = listProducts(db).find(
      (item) => item.description === "Pastilha de freio",
    )!;
    moveStock(db, {
      type: "entrada",
      productId: product.id,
      quantity: 5,
      destination: "A03",
    });
    moveStock(db, {
      type: "transferencia",
      productId: product.id,
      quantity: 2,
      origin: "A03",
      destination: "B08",
    });
    assert.deepEqual(
      [
        getProduct(db, product.id)!.balances.A03,
        getProduct(db, product.id)!.balances.B08,
        getProduct(db, product.id)!.total,
      ],
      [3, 2, 5],
    );
    assert.throws(
      () =>
        moveStock(db, {
          type: "transferencia",
          productId: product.id,
          quantity: 4,
          origin: "A03",
          destination: "B08",
        }),
      /Saldo insuficiente/,
    );
    assert.equal(listMovements(db).length, 2);
    moveStock(db, {
      type: "saida",
      productId: product.id,
      quantity: 1,
      origin: "B08",
    });
    assert.equal(getProduct(db, product.id)!.total, 4);
    db.close();
    const reopened = createDatabase(filename);
    assert.equal(getProduct(reopened, product.id)!.total, 4);
    assert.equal(listMovements(reopened).length, 3);
    reopened.close();
  }));

test("cadastro, código único e validações de entrada", () =>
  withDatabase((filename) => {
    const db = createDatabase(filename);
    const product = addProduct(db, {
      code: " fa-007 ",
      description: " Filtro   de ar ",
    });
    assert.equal(product.code, "FA-007");
    assert.equal(product.description, "Filtro de ar");
    assert.equal(product.total, 0);
    assert.throws(
      () => addProduct(db, { code: "FA-007", description: "Outro filtro" }),
      /já está cadastrado/,
    );
    assert.throws(
      () => addProduct(db, { code: "*", description: "Filtro" }),
      /código/,
    );
    assert.throws(
      () => addProduct(db, { code: "FT-008", description: "a" }),
      /descrição/,
    );
    assert.throws(
      () =>
        moveStock(db, {
          type: "entrada",
          productId: product.id,
          quantity: 1.5,
          destination: "A01",
        }),
      /inteiro/,
    );
    assert.throws(
      () =>
        moveStock(db, {
          type: "entrada",
          productId: 99999,
          quantity: 1,
          destination: "A01",
        }),
      /Produto não encontrado/,
    );
    assert.throws(
      () =>
        moveStock(db, {
          type: "entrada",
          productId: product.id,
          quantity: 1,
          destination: "X01",
        }),
      /endereço válido/,
    );
    assert.throws(
      () =>
        moveStock(db, {
          type: "transferencia",
          productId: product.id,
          quantity: 1,
          origin: "A01",
          destination: "A01",
        }),
      /diferentes/,
    );
    assert.equal(listMovements(db).length, 0);
    db.close();
  }));

test("falha no histórico desfaz alteração do saldo; histórico é imutável", () =>
  withDatabase((filename) => {
    const db = createDatabase(filename);
    const product = listProducts(db)[0];
    db.exec(
      "CREATE TRIGGER fail_movement BEFORE INSERT ON movements BEGIN SELECT RAISE(ABORT, 'falha simulada'); END",
    );
    assert.throws(
      () =>
        moveStock(db, {
          type: "entrada",
          productId: product.id,
          quantity: 3,
          destination: "A01",
        }),
      /falha simulada/,
    );
    assert.equal(getProduct(db, product.id)!.total, 0);
    assert.equal(listMovements(db).length, 0);
    db.exec("DROP TRIGGER fail_movement");
    const movement = moveStock(db, {
      type: "entrada",
      productId: product.id,
      quantity: 3,
      destination: "A01",
    });
    assert.throws(
      () =>
        db
          .prepare("UPDATE movements SET quantity=4 WHERE id=?")
          .run(movement.id),
      /Histórico imutável/,
    );
    assert.throws(
      () => db.prepare("DELETE FROM movements WHERE id=?").run(movement.id),
      /Histórico imutável/,
    );
    db.close();
  }));

test("reenvio da mesma operação não duplica saldo nem histórico", () =>
  withDatabase((filename) => {
    const db = createDatabase(filename);
    const product = listProducts(db)[0];
    const requestId = "11111111-1111-4111-8111-111111111111";
    const input = {
      type: "entrada",
      productId: product.id,
      quantity: 5,
      destination: "A03",
      requestId,
    };
    const first = moveStock(db, input);
    const retried = moveStock(db, input);
    assert.equal(retried.id, first.id);
    assert.equal(getProduct(db, product.id)!.total, 5);
    assert.equal(listMovements(db).length, 1);
    assert.throws(
      () => moveStock(db, { ...input, quantity: 6 }),
      /já foi registrada com outros dados/,
    );
    db.close();
    const reopened = createDatabase(filename);
    assert.equal(moveStock(reopened, input).id, first.id);
    assert.equal(getProduct(reopened, product.id)!.total, 5);
    reopened.close();
  }));
