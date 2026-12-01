import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { PrismaClient, Prisma } from "@prisma/client";

// R-009: kunci idempotensi penjualan unik GLOBAL padahal lookup per-tenant.
// Akibatnya tenant kedua yang memakai kunci milik tenant pertama ditolak
// selamanya (P2002) sementara lookup per-tenant tidak menemukan barisnya,
// sehingga handler membalas 400 "Nomor transaksi bentrok" yang SALAH.
// Perbaikan: keunikan komposit (storeId, idempotencyKey).
//
// Uji ini BERPERILAKU: selain memeriksa kontrak skema/migrasi/route, ia
// menabrak indeks unik SUNGGUHAN di database pada transaksi yang selalu
// di-ROLLBACK, jadi tidak meninggalkan baris uji.

const root = path.resolve(import.meta.dirname, "..");
const schema = readFileSync(path.join(root, "prisma/schema.prisma"), "utf8");
const route = readFileSync(path.join(root, "src/app/api/sales/route.ts"), "utf8");
const migration = readFileSync(
  path.join(
    root,
    "prisma/migrations/20261126130000_sales_idempotency_per_tenant/migration.sql"
  ),
  "utf8"
);

test("skema: kunci idempotensi unik PER TENANT, bukan global", () => {
  // Field tidak boleh lagi membawa @unique global - itu akar R-009.
  assert.doesNotMatch(schema, /idempotencyKey\s+String\?\s+@unique/);
  // Keunikan pindah ke indeks komposit (storeId, idempotencyKey) bernama tetap
  // supaya migrasi lama `sales_idempotencyKey_key` bisa dicabut dengan pasti.
  assert.match(
    schema,
    /@@unique\(\[storeId, idempotencyKey\], map: "sales_storeId_idempotencyKey_key"\)/
  );
});

test("migrasi: cabut indeks global lama, pasang indeks komposit", () => {
  assert.match(migration, /DROP INDEX IF EXISTS "sales_idempotencyKey_key"/);
  assert.match(
    migration,
    /CREATE UNIQUE INDEX IF NOT EXISTS "sales_storeId_idempotencyKey_key"\s+ON "sales"\("storeId", "idempotencyKey"\)/
  );
});

test("route: lookup & penanganan tabrakan memakai kunci komposit yang sama", () => {
  // Pencarian pra-cek dan pencarian kembar sama-sama dibatasi tenant (komposit).
  const scoped = route.match(/idempotencyKey, storeId: scope\.storeId/g) ?? [];
  assert.ok(scoped.length >= 2, `lookup komposit hanya ${scoped.length}x`);
  // Pesan jujur menyebut kunci sudah dipakai di TOKO INI, bukan alasan
  // menyesatkan seperti tabrakan nomor invoice.
  assert.match(route, /Kunci idempotensi sudah dipakai pada toko ini/);
  assert.match(route, /"IDEMPOTENCY_KEY_CONFLICT"/);
});

// ---- Uji perilaku pada indeks unik NYATA (semua transaksi di-ROLLBACK) ----

const prisma = new PrismaClient();
const SENTINEL = Symbol("rollback");

/** Menjalankan fn pada satu transaksi lalu SELALU rollback (tanpa sisa baris). */
async function inRolledBackTx(
  fn: (tx: Prisma.TransactionClient) => Promise<void>
): Promise<void> {
  try {
    await prisma.$transaction(async (tx) => {
      await fn(tx);
      throw SENTINEL;
    });
  } catch (error) {
    if (error !== SENTINEL) throw error; // kegagalan nyata diteruskan
  }
}

function insertSale(
  tx: Prisma.TransactionClient,
  row: { id: string; storeId: string | null; key: string; invoice: string; cashierId: string }
) {
  return tx.sale.create({
    data: {
      id: row.id,
      invoiceNumber: row.invoice,
      idempotencyKey: row.key,
      storeId: row.storeId,
      subtotal: new Prisma.Decimal("1"),
      totalAmount: new Prisma.Decimal("1"),
      totalCost: new Prisma.Decimal("0"),
      grossProfit: new Prisma.Decimal("1"),
      paymentType: "CASH",
      cashierId: row.cashierId,
    },
  });
}

// Prasyarat: minimal 2 tenant + 1 kasir. Bila DB tak tersedia, uji perilaku
// di-skip (kontrak statis di atas tetap dijalankan). Dicek malas (lazy) supaya
// tak ada top-level await - tsx mengompilasi berkas .ts ke CJS tanpa itu.
let prasyaratCache: { storeA: string; storeB: string; cashier: string } | null | undefined;
async function prasyarat(): Promise<{ storeA: string; storeB: string; cashier: string } | null> {
  if (prasyaratCache !== undefined) return prasyaratCache;
  try {
    const [stores, user] = await Promise.all([
      prisma.store.findMany({ take: 2, select: { id: true } }),
      prisma.user.findFirst({ select: { id: true } }),
    ]);
    prasyaratCache =
      stores.length >= 2 && user
        ? { storeA: stores[0].id, storeB: stores[1].id, cashier: user.id }
        : null;
  } catch {
    prasyaratCache = null;
  }
  return prasyaratCache;
}
const NEED_DB = "butuh koneksi DB + minimal 2 tenant & 1 kasir";

test("Dua tenant boleh memakai kunci idempotensi yang SAMA", async (t) => {
  const p = await prasyarat();
  if (!p) return t.skip(NEED_DB);
  const key = "W1G-UNIT-XT";
  // Dulu baris kedua ini meledak P2002 walau tenantnya berbeda.
  await inRolledBackTx(async (tx) => {
    await insertSale(tx, { id: "w1g-xt-a", storeId: p.storeA, key, invoice: "W1G-XT-A", cashierId: p.cashier });
    await insertSale(tx, { id: "w1g-xt-b", storeId: p.storeB, key, invoice: "W1G-XT-B", cashierId: p.cashier });
  });
});

test("Toko yang sama + kunci sama tetap unik (idempoten)", async (t) => {
  const p = await prasyarat();
  if (!p) return t.skip(NEED_DB);
  const key = "W1G-UNIT-REUSE";
  let collision: unknown = null;
  await inRolledBackTx(async (tx) => {
    await insertSale(tx, { id: "w1g-re-1", storeId: p.storeA, key, invoice: "W1G-RE-1", cashierId: p.cashier });
    try {
      await insertSale(tx, { id: "w1g-re-2", storeId: p.storeA, key, invoice: "W1G-RE-2", cashierId: p.cashier });
    } catch (error) {
      collision = error; // duplikat ditolak: justru yang kita harapkan
    }
  });
  assert.ok(collision, "kunci sama pada toko sama harus ditolak indeks unik");
  assert.equal((collision as Prisma.PrismaClientKnownRequestError).code, "P2002");
});

test("Kunci berbeda pada toko yang sama boleh berdampingan", async (t) => {
  const p = await prasyarat();
  if (!p) return t.skip(NEED_DB);
  await inRolledBackTx(async (tx) => {
    await insertSale(tx, { id: "w1g-di-1", storeId: p.storeA, key: "W1G-UNIT-DIFF-1", invoice: "W1G-DI-1", cashierId: p.cashier });
    await insertSale(tx, { id: "w1g-di-2", storeId: p.storeA, key: "W1G-UNIT-DIFF-2", invoice: "W1G-DI-2", cashierId: p.cashier });
  });
});

test("storeId NULL (baris legacy) tidak ikut dideduplikasi PostgreSQL", async (t) => {
  const p = await prasyarat();
  if (!p) return t.skip(NEED_DB);
  // Didokumentasikan: PostgreSQL menganggap setiap NULL berbeda, jadi beberapa
  // baris storeId NULL dengan kunci sama TETAP boleh. Aman karena jalur checkout
  // selalu mengisi storeId (resolveTenantScope), sehingga tak menghasilkan
  // duplikat nyata untuk transaksi baru.
  await inRolledBackTx(async (tx) => {
    await insertSale(tx, { id: "w1g-null-1", storeId: null, key: "W1G-UNIT-NULL", invoice: "W1G-NULL-1", cashierId: p.cashier });
    await insertSale(tx, { id: "w1g-null-2", storeId: null, key: "W1G-UNIT-NULL", invoice: "W1G-NULL-2", cashierId: p.cashier });
  });
});

test.after(async () => {
  await prisma.$disconnect();
});
