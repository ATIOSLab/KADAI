import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { jsonError } from "../src/lib/api-response";
import {
  NotificationListBody,
  type NotificationLog,
} from "../src/components/layout/notification-menu";

const root = path.resolve(import.meta.dirname, "..");
const read = (rel: string) => readFileSync(path.join(root, rel), "utf8");

const salesRoute = read("src/app/api/sales/route.ts");
const notificationMenu = read("src/components/layout/notification-menu.tsx");
const ownersPage = read("src/app/(dashboard)/platform/owners/page.tsx");

// ---------------------------------------------------------------------------
// R-041 (LOGIC_AUDIT@LG-007) - amplop error POST /api/sales memakai jsonError
// ---------------------------------------------------------------------------
test("R-041: jsonError menghasilkan amplop kanonik { success:false, error, code }", async () => {
  const res = jsonError(
    "Jumlah minimal 1 unit",
    400,
    { quantity: ["terlalu kecil"] },
    "VALIDATION_ERROR"
  );
  assert.equal(res.status, 400);
  const body = await res.json();
  assert.equal(body.success, false);
  assert.equal(body.error, "Jumlah minimal 1 unit");
  assert.equal(body.code, "VALIDATION_ERROR");
  assert.deepEqual(body.details, { quantity: ["terlalu kecil"] });
});

test("R-041: POST /api/sales memakai jsonError/handleApiError, bukan {error} polos", () => {
  // Import kanonik tersedia di route.
  assert.match(
    salesRoute,
    /import \{ ApiBusinessError, jsonError, handleApiError \} from "@\/lib\/api-response"/
  );
  // Zod -> handleApiError (bentuk identik route lain: 400 + VALIDATION_ERROR + details).
  assert.match(salesRoute, /return handleApiError\(error, "POST \/api\/sales"\)/);
  // Cabang aturan bisnis + tabrakan tulis yang sudah kanonik (success:false+code)
  // dipertahankan apa adanya.
  assert.match(salesRoute, /code: error\.code/);
  assert.match(salesRoute, /code: "TRANSACTION_CONFLICT"/);
  // Fallback memakai jsonError dengan kode alasan.
  assert.match(salesRoute, /return jsonError\(clientMessage, status, undefined, code\)/);
  // Bentuk lama tanpa success/code harus hilang dari blok catch.
  assert.doesNotMatch(
    salesRoute,
    /NextResponse\.json\(\s*\{ error: error\.issues\[0\]/,
    "cabang Zod masih mem-bypass amplop kanonik"
  );
  assert.doesNotMatch(
    salesRoute,
    /NextResponse\.json\(\{ error: clientMessage \}/,
    "fallback masih mengembalikan {error} polos"
  );
});

// ---------------------------------------------------------------------------
// R-036 (PRODUCT_AUDIT@PA-015) - menu notifikasi: memuat != kosong != gagal
// ---------------------------------------------------------------------------
const sampleLog = (id: string): NotificationLog => ({
  id,
  action: "SALE_CREATED",
  entity: "Sale",
  entityId: id,
  details: null,
  createdAt: new Date().toISOString(),
  user: { id: "u1", name: "Kasir A", email: "a@kadai.asia", role: "CASHIER" },
});

const baseProps = {
  loading: false,
  error: null as string | null,
  logs: [] as NotificationLog[],
  visibleLogs: [] as NotificationLog[],
  onRetry: () => {},
};

const render = (overrides: Partial<typeof baseProps> = {}) =>
  renderToStaticMarkup(
    React.createElement(NotificationListBody, { ...baseProps, ...overrides })
  );

test("R-036: menu notifikasi membedakan memuat / kosong / gagal", () => {
  // 1) Memuat -> skeleton, bukan teks keadaan akhir.
  const loadingHtml = render({ loading: true });
  assert.doesNotMatch(loadingHtml, /Belum ada notifikasi/);
  assert.doesNotMatch(loadingHtml, /Gagal memuat/);

  // 2) Kosong (tidak ada log sama sekali) -> 'Belum ada notifikasi'.
  const emptyHtml = render();
  assert.match(emptyHtml, /Belum ada notifikasi/);
  assert.doesNotMatch(emptyHtml, /Gagal memuat/);
  assert.doesNotMatch(emptyHtml, /Coba lagi/);

  // 3) Gagal memuat -> pesan kegagalan jujur + aksi coba lagi, BUKAN 'belum ada'.
  const errorHtml = render({ error: "Gagal menghubungi server" });
  assert.match(errorHtml, /Gagal memuat notifikasi/);
  assert.match(errorHtml, /Gagal menghubungi server/);
  assert.match(errorHtml, /Coba lagi/);
  assert.doesNotMatch(errorHtml, /Belum ada notifikasi/);
});

test("R-036: daftar terisi tetap tampil; kosong-gagal sudah tidak disamakan", () => {
  const log = sampleLog("sale-1");
  const filledHtml = render({ logs: [log], visibleLogs: [log] });
  assert.doesNotMatch(filledHtml, /Belum ada notifikasi/);
  assert.doesNotMatch(filledHtml, /Gagal memuat notifikasi/);

  // Teks lama yang menyamakan 'gagal memuat' dengan 'fitur belum ada' harus hilang.
  assert.doesNotMatch(notificationMenu, /Notifikasi belum tersedia/);
  // Tombol coba lagi memicu muat ulang nyata.
  assert.match(notificationMenu, /onRetry=\{\(\) => void fetchNotifications\(true\)\}/);
});

// ---------------------------------------------------------------------------
// R-037 (PRODUCT_AUDIT@PA-016) - satu CTA "Tambah Owner" di halaman platform
// ---------------------------------------------------------------------------
test("R-037: halaman owner platform hanya punya satu CTA 'Tambah Owner'", () => {
  const ctas = ownersPage.match(/<Plus[^>]*\/>\s*Tambah Owner/g) ?? [];
  assert.equal(
    ctas.length,
    1,
    `harus tepat satu tombol "Tambah Owner", ditemukan ${ctas.length}`
  );
  // Hanya satu pemicu dialog tambah (dulu PageHeader + header kartu).
  assert.equal((ownersPage.match(/onClick=\{openAdd\}/g) ?? []).length, 1);
  // CTA yang dipertahankan ada di dalam PageHeader (konvensi halaman lain).
  assert.match(ownersPage, /<PageHeader[\s\S]*?Tambah Owner[\s\S]*?<\/PageHeader>/);
  // Header kartu tidak lagi menduplikasi CTA.
  assert.doesNotMatch(
    ownersPage,
    /CardHeader[^>]*className="flex[\s\S]*?Tambah Owner/
  );
});
