import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
// @ts-expect-error Node native TypeScript runner requires the explicit extension.
import { prisma } from "../src/lib/prisma.ts";
// @ts-expect-error Node native TypeScript runner requires the explicit extension.
import { GET, POST } from "../src/app/api/order/route.ts";

/**
 * R-067 / KD-P6 — meja tanpa cabang (atau cabang tanpa storeId) TIDAK punya
 * tenant yang jelas: GET /api/order WAJIB menolak 400 dan TIDAK BOLEH
 * menyajikan produk `storeId = null` (dulu 43 baris lintas toko).
 *
 * Uji ini BERPERILAKU: memanggil handler GET nyata dengan delegate Prisma yang
 * distub, lalu memeriksa status + argumen kueri yang sebenarnya dipakai. Tidak
 * ada server atau DB yang dibutuhkan.
 *
 * Catatan: `prisma.restaurantTable`/`prisma.product` adalah objek delegate yang
 * stabil pada klien, jadi menimpa methodnya aman dan hanya memengaruhi uji ini.
 */

const anyPrisma = prisma as any;

function stubTable(table: unknown) {
  anyPrisma.restaurantTable.findUnique = async () => table;
}

function req(qs: string) {
  return { url: `http://localhost/api/order${qs}` } as any;
}

test("GET /api/order tanpa token → 400", async () => {
  const res = await GET(req(""));
  assert.equal(res.status, 400);
});

test("GET /api/order token tak dikenal → 404", async () => {
  stubTable(null);
  const res = await GET(req("?token=tidak-ada"));
  assert.equal(res.status, 404);
});

test("R-067: meja TANPA cabang → 400 dan kueri produk TIDAK dijalankan", async () => {
  stubTable({ id: "t1", tableNo: "A1", section: "Depan", qrToken: "tok", outletId: null, outlet: null });

  let productQueries = 0;
  let storeQueries = 0;
  anyPrisma.product.findMany = async () => {
    productQueries += 1;
    return [];
  };
  anyPrisma.store.findUnique = async () => {
    storeQueries += 1;
    return null;
  };

  const res = await GET(req("?token=meja-tanpa-cabang"));
  assert.equal(res.status, 400, "meja tanpa cabang harus ditolak 400, bukan menyajikan katalog");

  const body = await res.json();
  assert.match(String(body.error), /cabang/i, "pesan harus menyebut masalah cabang");

  // Inti R-067: kueri produk (yang dulu memakai storeId = null) tidak jalan sama sekali.
  assert.equal(productQueries, 0, "produk storeId NULL tidak boleh pernah disajikan");
  assert.equal(storeQueries, 0, "tanpa tenant, pengaturan toko pun tidak perlu dibaca");
});

test("R-067: cabang ada tetapi storeId NULL → 400 dan kueri produk TIDAK dijalankan", async () => {
  stubTable({
    id: "t2",
    tableNo: "A2",
    section: "Depan",
    qrToken: "tok2",
    outletId: "out1",
    outlet: { storeId: null, taxRate: 0, serviceChargeRate: 0 },
  });

  let productQueries = 0;
  anyPrisma.product.findMany = async () => {
    productQueries += 1;
    return [];
  };

  const res = await GET(req("?token=meja-cabang-null"));
  assert.equal(res.status, 400);
  assert.equal(productQueries, 0);
});

test("meja bercabang → 200 dan kueri produk ter-scope storeId tenant (bukan NULL)", async () => {
  stubTable({
    id: "t3",
    tableNo: "A3",
    section: "Teras",
    qrToken: "tok3",
    outletId: "out9",
    outlet: { storeId: "store-A", taxRate: 10, serviceChargeRate: 5 },
  });

  let capturedWhere: any = null;
  anyPrisma.product.findMany = async (args: any) => {
    capturedWhere = args?.where ?? null;
    return [];
  };
  anyPrisma.store.findUnique = async () => ({
    id: "store-A",
    name: "Toko Uji A",
    taxType: "PB1",
    taxRate: 10,
    serviceChargeRate: 5,
  });

  const res = await GET(req("?token=meja-bercabang"));
  assert.equal(res.status, 200);

  assert.ok(capturedWhere, "kueri produk harus dijalankan untuk meja bercabang");
  assert.equal(capturedWhere.storeId, "store-A", "produk discope ke storeId tenant meja");
  assert.notEqual(capturedWhere.storeId, null, "storeId NULL tidak boleh lolos ke kueri produk");

  const body = await res.json();
  assert.equal(body.selfOrderEnabled, false, "katalog-only: self-order tetap nonaktif (KD-P1)");
});

test("POST /api/order tetap 403 fail-closed (KD-P1)", async () => {
  const res = await POST();
  assert.equal(res.status, 403);
});

// ── Penjaga struktural: fail-closed pada storeId kosong ──────────────────────

test("route order menolak lebih dulu saat storeId kosong (fail-closed)", () => {
  const src = readFileSync(new URL("../src/app/api/order/route.ts", import.meta.url), "utf8");
  assert.match(
    src,
    /const storeId = table\.outlet\?\.storeId \?\? null;[\s\S]{0,600}?if \(!storeId\) \{[\s\S]{0,600}?status: 400/,
    "storeId kosong harus menolak 400 sebelum kueri produk"
  );
  // Kueri produk hanya boleh memakai storeId yang sudah dijamin bertipe string.
  assert.doesNotMatch(src, /product\.findMany\(\{[\s\S]{0,120}?storeId:\s*null/);
});
