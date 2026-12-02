import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
// @ts-expect-error Node native TypeScript runner requires the explicit extension.
import { productImageFileBelongsToStore, productImageUrlAllowedForStore } from "../src/lib/product-image.ts";
// @ts-expect-error Node native TypeScript runner requires the explicit extension.
import { createProductSchema } from "../src/lib/validators/product.ts";

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const apiDir = new URL("../src/app/api", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const route = (p: string) => read(`src/app/api/${p}/route.ts`);

/** Kedelapan model yang dulu global dan kini wajib punya kunci tenant. */
const TENANT_MODELS = [
  "Category",
  "Product",
  "Customer",
  "Supplier",
  "Unit",
  "FinanceCategory",
  "FinanceEntry",
  "StockAdjustment",
] as const;

/** Model tenant yang query-nya harus memakai resolveTenantScope di route ber-sesi. */
const SCOPED_MODEL_QUERY =
  /\b(prisma|tx)\.(product|category|customer|supplier|unit|financeEntry|financeCategory|stockAdjustment)\b/;

/** Endpoint publik tanpa sesi: tenant diturunkan dari meja QR, bukan dari session user. */
const PUBLIC_ROUTES = new Set(["order"]);

function modelBlock(schema: string, model: string): string {
  const start = schema.indexOf(`model ${model} {`);
  assert.notEqual(start, -1, `model ${model} tidak ditemukan di schema.prisma`);
  const end = schema.indexOf("\n}", start);
  return schema.slice(start, end === -1 ? undefined : end + 2);
}

function routeFiles(dir: string, acc: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) routeFiles(full, acc);
    else if (entry.name === "route.ts") acc.push(full);
  }
  return acc;
}

test("8 model katalog punya storeId + FK SetNull + index tenant", () => {
  const schema = read("prisma/schema.prisma");
  for (const model of TENANT_MODELS) {
    const block = modelBlock(schema, model);
    assert.match(block, /storeId\s+String\?/, `${model} harus punya storeId nullable`);
    assert.match(
      block,
      /references: \[id\], onDelete: SetNull/,
      `${model} harus punya FK ke Store dengan onDelete: SetNull`
    );
    assert.match(
      block,
      /@@index\(\[storeId(, [A-Za-z]+)?\]\)/,
      `${model} harus punya index yang dimulai storeId`
    );
  }
});

test("unique constraint dilunakkan per tenant, kecuali identitas platform", () => {
  const schema = read("prisma/schema.prisma");
  const perTenant = [
    ["Category", "@@unique([storeId, name])"],
    ["Product", "@@unique([storeId, sku])"],
    ["Product", "@@unique([storeId, barcode])"],
    ["Unit", "@@unique([storeId, normalizedName])"],
    ["Customer", "@@unique([storeId, phone])"],
    ["FinanceCategory", "@@unique([storeId, name, direction])"],
  ] as const;
  for (const [model, constraint] of perTenant) {
    assert.ok(
      modelBlock(schema, model).includes(constraint),
      `${model} harus memakai ${constraint}`
    );
  }
  // Kategori sistem platform dipakai semua tenant → tetap unik global.
  assert.match(modelBlock(schema, "FinanceCategory"), /systemKey\s+String\?\s+@unique/);
});

test("setiap route ber-sesi yang menyentuh model tenant memanggil resolveTenantScope", () => {
  const files = routeFiles(apiDir);
  assert.ok(files.length > 20, `harus menemukan route API, dapat ${files.length}`);
  const scoped: string[] = [];
  for (const file of files) {
    const src = readFileSync(file, "utf8");
    if (!SCOPED_MODEL_QUERY.test(src)) continue;
    const key = relative(apiDir, dirname(file)).replace(/\\/g, "/");
    if (PUBLIC_ROUTES.has(key)) {
      assert.doesNotMatch(
        src,
        /resolveTenantScope/,
        `${key} publik tanpa sesi: tidak boleh mengandalkan session user`
      );
      assert.match(src, /storeId/, `${key} harus menurunkan store dari meja QR`);
      continue;
    }
    scoped.push(key);
    assert.match(src, /resolveTenantScope/, `${key} menyentuh model tenant tanpa scope`);
    assert.match(src, /if \(!sessionUser\b/, `${key} harus menolak request tanpa sesi`);
  }
  assert.ok(scoped.length >= 18, `route terscope terlalu sedikit: ${scoped.length}`);
});

test("lib agregasi (dashboard, laporan, kuota) menerima storeId", () => {
  assert.match(read("src/lib/dashboard.ts"), /storeId\?: string \| null/);
  assert.match(read("src/lib/dashboard.ts"), /outlet: \{ storeId: options\.storeId \}/);
  assert.match(read("src/lib/reporting.ts"), /storeId\?: string \| null/);
  assert.match(read("src/lib/reporting.ts"), /\{ outlet: \{ storeId \} \}/);
  assert.match(read("src/lib/plan-limits.ts"), /storeId/);
});

test("seeder demo meng-klaim per tenant, bukan lintas tenant", () => {
  const js = read("prisma/seed-demo-clusters.js");
  assert.match(js, /findFirst\(\{ where: \{ sku: prod\.sku, storeId: null \} \}\)/);
  assert.match(js, /findFirst\(\{ where: \{ sku: prod\.sku, storeId: tenantId \} \}\)/);
  assert.doesNotMatch(
    js,
    /findFirst\(\{ where: \{ sku: prod\.sku \} \}\)/,
    "klaim SKU tanpa scope bisa mencuri produk tenant lain"
  );
  const ts = read("src/lib/demo-seeder.ts");
  assert.match(ts, /storeId: null/);
  assert.match(ts, /storeId: tenantId/);
});

test("migrasi scoping + backfill tersedia dan backfill tidak menebak", () => {
  const scoping = read(
    "prisma/migrations/20261116160000_tenant_scoping_catalog/migration.sql"
  );
  assert.match(scoping, /ADD COLUMN "storeId" TEXT/);
  assert.match(scoping, /ON DELETE SET NULL/);
  assert.match(scoping, /DROP INDEX "categories_name_key"/);

  const backfill = read(
    "prisma/migrations/20261116160100_backfill_tenant_scoping/migration.sql"
  );
  assert.match(backfill, /UPDATE "finance_entries"/);
  assert.match(backfill, /NOTICE/, "baris tanpa jalur relasi harus dilaporkan, bukan ditebak");

  const barcode = read(
    "prisma/migrations/20261116170000_product_barcode_per_tenant/migration.sql"
  );
  assert.match(barcode, /DROP INDEX IF EXISTS "products_barcode_key"/);
  assert.match(barcode, /ON "products" \("storeId", "barcode"\)/);
  assert.match(barcode, /products_storeId_barcode_key/);
});

test("penjualan lintas tenant ditolak dengan 404, bukan 500", () => {
  const sales = route("sales");
  // Id produk tenant lain harus tampak "tidak ada" (404), bukan kegagalan server
  assert.match(
    sales,
    /if \(!product\) \{\s*throw new ApiBusinessError\(\s*"Produk tidak ditemukan pada tenant Anda",\s*404/
  );
  assert.doesNotMatch(sales, /if \(!product\) throw new Error\(/);
  assert.match(sales, /const isNotFound = message\.includes\("tidak ditemukan"\)/);
  assert.match(sales, /storeId: scope\.storeId/);
  assert.match(
    sales,
    /where: \{ id: data\.outletId, storeId: scope\.storeId \}/,
    "outlet yang dipilih klien wajib divalidasi kepemilikannya"
  );
});

test("endpoint publik QR tetap tanpa sesi dan memvalidasi meja", () => {
  const order = route("order");
  assert.doesNotMatch(order, /resolveTenantScope/);
  assert.match(order, /storeId/);
  assert.match(order, /table/i);
});

// ── Regresi UAT produksi (16 Nov 2026) ─────────────────────────────────────────
// Temuan UAT: beberapa sumbu sistem belum ter-scope, dan satu perbaikan isolasi
// sebelumnya membuat POS gagal checkout. Tes di bawah mengunci semua itu.

test("nomor invoice penjualan unik per tenant, bukan global (regresi checkout 500)", () => {
  const schema = read("prisma/schema.prisma");
  const sale = modelBlock(schema, "Sale");
  assert.doesNotMatch(
    sale,
    /invoiceNumber\s+String\s+@unique/,
    "invoiceNumber unik global bertabrakan dengan penomoran per tenant → POS 500"
  );
  assert.match(sale, /storeId\s+String\?/, "Sale wajib menyimpan storeId pemilik");
  assert.match(sale, /@@unique\(\[storeId, invoiceNumber\]\)/, "keunikan invoice harus per tenant");

  const sales = route("sales");
  assert.match(sales, /storeId: scope\.storeId/, "baris penjualan wajib menyertakan storeId tenant");
  assert.match(sales, /createSaleWithRetry/, "checkout wajib retry saat nomor invoice bentrok");
  assert.match(sales, /\.includes\("invoiceNumber"\)/, "retry hanya untuk bentrok nomor invoice");
});

test("penomoran dokumen yang indeksnya unik global memakai hitungan global", () => {
  const schema = read("prisma/schema.prisma");
  assert.match(modelBlock(schema, "StockTransfer"), /transferNumber\s+String\s+@unique/);
  assert.match(modelBlock(schema, "ProductBatch"), /batchNumber\s+String\s+@unique/);

  // Nomor transfer unik GLOBAL, tetapi urutannya per-hari (startsWith TRF-<tanggal>)
  // dan tahan balapan lewat createTransferWithRetry - bukan count() global tanpa filter.
  assert.match(
    route("inventory/transfers"),
    /transferNumber: \{ startsWith: `TRF-\$\{dateStr\}` \}/
  );
  assert.doesNotMatch(route("inventory/transfers"), /prisma\.stockTransfer\.count\(\)/);
  assert.doesNotMatch(
    route("batches"),
    /todayBatchCount = await tx\.productBatch\.count\(\{\s*where: \{\s*productId/,
    "batchNumber unik global tetapi SKU hanya unik per tenant → hitungan wajib global"
  );
});

test("konfigurasi bot platform hanya untuk SUPER_ADMIN", () => {
  const bot = route("settings/bot");
  assert.match(bot, /SUPER_ADMIN_ROLES/, "bot platform tidak boleh dikelola peran tenant");
  assert.doesNotMatch(bot, /ADMIN_ONLY_ROLES/);
  assert.match(bot, /Pengaturan bot dikelola di level platform/);
});

test("toko, meja, shift, dan laundry selalu ter-scope ke tenant pemanggil", () => {
  const store = route("settings/store");
  assert.match(store, /resolveTenantScope/);
  assert.doesNotMatch(store, /store\.findFirst\(\)/, "toko pertama di DB bukan milik tenant");

  const tables = route("tables");
  assert.match(tables, /outlet: \{ storeId: scope\.storeId \}/);
  assert.match(tables, /"Cabang tidak ditemukan pada tenant Anda"/);

  const shift = route("pos/shift-summary");
  assert.match(shift, /resolveTenantScope/);
  assert.match(shift, /storeId: scope\.storeId/);
  assert.doesNotMatch(
    shift,
    /cashShift\.findMany\(\{\s*where: \{\s*status/,
    "rekap shift tidak boleh membaca laci lintas tenant"
  );

  const laundry = route("laundry/jobs");
  assert.match(laundry, /outlet: \{ storeId: scope\.storeId \}/);
  assert.doesNotMatch(
    laundry,
    /laundryJobOrder\.findUnique\(\{\s*where: \{ id \}/,
    "PATCH laundry tidak boleh findUnique({ id }) tanpa guard tenant"
  );
});

test("pelacakan publik butuh token acak atau pasangan resi + nomor HP", () => {
  const track = route("laundry/track");
  assert.match(track, /trackingToken/);
  assert.match(track, /normalizePhone/, "nomor HP dibandingkan setelah normalisasi");
});

test("tanggal navbar dirender setelah mount (hindari hydration error #418)", () => {
  const navbar = read("src/components/layout/navbar.tsx");
  assert.match(navbar, /const \[todayLabel, setTodayLabel\] = useState\(""\)/);
  assert.doesNotMatch(
    navbar,
    /const todayLabel = new Intl\.DateTimeFormat/,
    "tanggal tidak boleh dihitung saat render: nilai SSR memakai jam server"
  );
});

test("pesan kesalahan tidak membocorkan nama kolom database", () => {
  const api = read("src/lib/api-response.ts");
  assert.match(api, /FIELD_LABELS/);
  assert.doesNotMatch(api, /Data dengan \$\{target\} tersebut sudah digunakan/);
});

// ── Regresi UAT round 3: tampilan & zona waktu ─────────────────────────────────

test("dialog sukses kasir memakai nilai dari server, bukan keranjang yang kosong", () => {
  const dialog = read("src/components/pos/checkout-dialog.tsx");
  assert.match(
    dialog,
    /const settledTotal = completedSale \? Number\(completedSale\.totalAmount\) : grandTotal/,
    "keranjang dikosongkan saat sukses -> total harus diambil dari respons server"
  );
  assert.match(dialog, /\{formatCurrency\(settledTotal\)\}/);
  assert.match(dialog, /formatCurrency\(settledChange\)/);
});

test("batas hari, rentang, dan bucket grafik memakai zona waktu toko", () => {
  const dashboard = read("src/lib/dashboard.ts");
  assert.match(dashboard, /resolveBusinessTimezone/);
  assert.doesNotMatch(
    dashboard,
    /startOfDay\(now\)/,
    "hari 'ini' tidak boleh memakai jam server (UTC) untuk toko WIB"
  );
  assert.match(dashboard, /toLocalDate\(sale\.createdAt, timezone\)/, "bucket harian wajib zona bisnis");
  assert.match(
    dashboard,
    /formatInTimeZone\(sale\.createdAt, timezone, "HH"\)/,
    "grafik per jam wajib zona bisnis"
  );

  const reporting = read("src/lib/reporting.ts");
  assert.match(
    reporting,
    /formatInTimeZone\(dateValue, timezone, "yyyy-MM-dd"\)/,
    "kunci hari pada grafik laporan tidak boleh memakai jam server"
  );

  const periods = read("src/lib/dashboard-periods.ts");
  assert.match(periods, /formatInTimeZone\(value, timezone, "yyyy-MM-dd"\)/);
  assert.match(periods, /DEFAULT_BUSINESS_TIMEZONE/);

  const reports = route("reports");
  assert.match(reports, /resolveBusinessTimezone\(\)/);
  assert.match(reports, /timezone,/);
});

test("zona waktu bisnis dibaca dari pengaturan platform", () => {
  const helper = read("src/lib/business-timezone.ts");
  assert.match(helper, /botSettings\.findFirst/);
  assert.match(helper, /DEFAULT_BUSINESS_TIMEZONE/);
});

test("nomor dokumen (invoice/batch) memakai tanggal zona bisnis", () => {
  const utils = read("src/lib/utils.ts");
  assert.match(
    utils,
    /return formatInTimeZone\(date, timezone, "yyyyMMdd"\)/,
    "segmen tanggal nomor dokumen tidak boleh memakai jam server (UTC)"
  );
  assert.match(utils, /timezone = DEFAULT_BUSINESS_TIMEZONE/);

  const sales = route("sales");
  assert.match(sales, /gte: getBusinessDayStart\(new Date\(\), timezone\)/);
  // Hitungan per tenant + pergeseran nomor percobaan saat nomor bentrok.
  assert.match(
    sales,
    /generateInvoiceNumber\(\s*todaySalesCount \+ 1 \+ attemptOffset,\s*new Date\(\),\s*timezone\s*\)/
  );

  const batches = route("batches");
  assert.match(batches, /gte: getBusinessDayStart\(new Date\(\), timezone\)/);
});

test("jendela harian modul kas, shift, dan buku kas memakai zona bisnis", () => {
  const shift = route("pos/shift-summary");
  assert.doesNotMatch(
    shift,
    /setHours\(0, 0, 0, 0\)/,
    "awal hari tidak boleh memakai jam server (UTC)"
  );
  assert.match(shift, /getBusinessDayStart\(new Date\(\), timezone\)/);

  const finance = route("finance");
  assert.match(finance, /getBusinessMonthStart\(now, timezone\)/);
  assert.match(finance, /await parseDateRange\(request\)/);

  const tax = route("finance/tax-summary");
  assert.match(tax, /formatInTimeZone\(sale\.createdAt, timezone, "M"\)/);
  assert.match(tax, /fromZonedTime\(`\$\{year\}-01-01T00:00:00\.000`, timezone\)/);
});

test("transfer stok tidak boleh menciptakan stok atau harga nol di cabang tujuan", () => {
  const transfers = route("inventory/transfers");

  assert.match(
    transfers,
    /INSUFFICIENT_STOCK/,
    "stok sumber kurang harus menggagalkan transaksi, bukan menciptakan stok"
  );
  assert.match(transfers, /if \(remainingToDeduct > 0\) \{/, "wajib ada gerbang stok kurang");
  assert.doesNotMatch(
    transfers,
    /sellingPrice: new Decimal\(0\)/,
    "barang hasil transfer tidak boleh berharga jual 0"
  );
  assert.match(
    transfers,
    /sellingPrice: averagePrice/,
    "harga jual tujuan = rata-rata tertimbang batch sumber"
  );
  assert.match(transfers, /costPrice: averageCost/, "HPP tujuan = rata-rata tertimbang");
  assert.match(transfers, /createTransferWithRetry/, "nomor transfer harus tahan balapan");
  assert.match(
    transfers,
    /formatInTimeZone\(new Date\(\), timezone, "yyyyMMdd"\)/,
    "tanggal nomor transfer = tanggal bisnis"
  );
});

test("pelanggaran aturan bisnis dijawab 4xx, bukan 500", () => {
  const apiResponse = read("src/lib/api-response.ts");
  assert.match(apiResponse, /export class ApiBusinessError extends Error/);
  assert.match(
    apiResponse,
    /if \(error instanceof ApiBusinessError\) \{[\s\S]{0,220}?jsonError\(error\.message, error\.status/,
    "handler wajib memakai status dari error bisnis"
  );
});

test("penjualan tanpa cabang tetap terlihat oleh tenantnya, tanpa membuka tenant lain", () => {
  const list = route("sales");
  const detail = route("sales/[id]");

  for (const [name, src] of [
    ["daftar", list],
    ["detail", detail],
  ] as const) {
    assert.match(
      src,
      /\{ storeId: scope\.storeId \}/,
      `${name}: cakupan lewat storeId langsung`
    );
    assert.match(
      src,
      /\{ storeId: null, outlet: \{ storeId: scope\.storeId \} \}/,
      `${name}: baris lama dikenali lewat outlet`
    );
  }

  // Filter tanggal daftar penjualan = tanggal kalender zona bisnis, bukan UTC
  assert.match(list, /fromZonedTime\(`\$\{startDate\}T00:00:00\.000`, timezone\)/);
  assert.match(list, /fromZonedTime\(`\$\{endDate\}T23:59:59\.999`, timezone\)/);
  assert.doesNotMatch(list, /new Date\(endDate \+ "T23:59:59\.999Z"\)/);
});

test("produksi batch mewarisi harga jual nyata & menolak bahan kurang sebagai 409", () => {
  const produce = route("products/[id]/produce");

  assert.match(
    produce,
    /where: \{ productId: product\.id, sellingPrice: \{ gt: 0 \} \}/,
    "harga jual hasil produksi tidak boleh 0 hanya karena batch terakhir 0"
  );
  assert.match(produce, /INSUFFICIENT_STOCK/, "bahan baku kurang harus 409");
  assert.match(produce, /formatInTimeZone\(new Date\(\), timezone, "yyyyMMdd"\)/);
  assert.doesNotMatch(produce, /new Date\(\)\.toISOString\(\)\.slice\(0, 10\)/);
});

test("tanggal default di UI memakai kalender lokal, bukan UTC", () => {
  const financePage = read("src/app/(dashboard)/finance/page.tsx");
  const salesPage = read("src/app/(dashboard)/sales/page.tsx");
  const businessDay = read("src/lib/business-day.ts");

  assert.match(
    businessDay,
    /export function toLocalIsoDate\(/,
    "helper tanggal kalender lokal harus tersedia"
  );

  for (const [name, page] of [
    ["finance", financePage],
    ["sales", salesPage],
  ] as const) {
    assert.doesNotMatch(
      page,
      /toISOString\(\)\.slice\(0, ?10\)/,
      `${name}: tanggal default tidak boleh memakai UTC`
    );
    assert.match(page, /import \{ toLocalIsoDate \} from "@\/lib\/business-day"/);
  }

  // Default tanggal entri baru & form edit buku kas memakai tanggal lokal
  assert.match(financePage, /entryDate: toLocalIsoDate\(\),/);
  assert.match(financePage, /entryDate: toLocalIsoDate\(new Date\(entry\.entryDate\)\)/);
});

test("pendaftaran mitra referral tidak membocorkan data mitra lain", () => {
  const register = route("referrals/register");

  assert.match(register, /checkRateLimit\(/, "endpoint publik wajib dibatasi per IP");
  assert.match(
    register,
    /const isSamePerson =\s*existing\.phone === validated\.phone &&\s*existing\.email\.toLowerCase\(\) === validated\.email\.toLowerCase\(\)/,
    "detail mitra hanya untuk pemilik data (nomor DAN email cocok)"
  );
  assert.match(register, /isCodeCollision/, "tabrakan kode referral harus diulang, bukan gagal");
  assert.doesNotMatch(
    register,
    /if \(existing\) \{\s*return NextResponse\.json\(\{\s*success: true,\s*isExisting: true,\s*data:/,
    "jangan langsung membalas data lengkap saat duplikat"
  );
});

test("stok kurang dan void ganda menjawab 409 beserta kodenya", () => {
  const sales = route("sales");
  const voidRoute = route("sales/[id]/void");

  // Handler kasir tidak boleh meratakan ApiBusinessError jadi 400 tanpa kode
  assert.match(sales, /if \(error instanceof ApiBusinessError\)/);
  assert.match(sales, /code: error\.code/);
  assert.doesNotMatch(sales, /const status = isStockError\s*\?\s*400/);

  assert.match(voidRoute, /SALE_ALREADY_VOIDED/);
  assert.match(voidRoute, /"Transaksi sudah di-void"[\s\S]{0,120}?\{ status: 409 \}/);
});

test("pengaturan bot platform punya halaman SUPER_ADMIN sendiri", () => {
  const page = read("src/app/(dashboard)/platform/bot/page.tsx");
  const settingsPage = read("src/app/(dashboard)/settings/page.tsx");
  const rbac = read("src/lib/rbac.ts");
  const nav = read("src/components/layout/navigation.ts");

  assert.match(page, /\/api\/settings\/bot/, "halaman bot memanggil API bot");
  assert.match(page, /PageHeader/, "halaman memakai PageHeader standar");
  assert.doesNotMatch(
    settingsPage,
    /api\/settings\/bot/,
    "panel bot tidak boleh tertinggal di /settings (halaman tenant)"
  );
  assert.match(
    rbac,
    /\{ path: "\/platform\/bot", roles: SUPER_ADMIN_ROLES \}/,
    "/platform/bot hanya untuk SUPER_ADMIN"
  );
  assert.match(nav, /href: "\/platform\/bot"/, "menu platform memuat tautan bot");
});

test("fitur paket (KDS, transfer stok, dapur pusat, SKU) benar-benar ditegakkan", () => {
  const limits = read("src/lib/plan-limits.ts");

  // Hanya `false` eksplisit yang memblokir — paket lama tanpa kunci tetap jalan
  assert.match(limits, /export async function checkFeature\(/);
  assert.match(limits, /limits\[feature\] !== false/);
  // Fail-open tidak boleh senyap: tier tanpa paket harus menulis peringatan
  assert.match(limits, /tanpa SubscriptionPlan yang cocok/);
  assert.match(limits, /export async function checkSkuLimit\(/);

  const enforced: [string, RegExp][] = [
    ["src/app/api/inventory/transfers/route.ts", /checkFeature\(scope\.storeId, "transferStock"\)/],
    ["src/app/api/outlets/route.ts", /checkFeature\(scope\.storeId, "centralKitchen"\)/],
    ["src/app/api/kds/route.ts", /checkFeature\(scope\.storeId, "kds"\)/],
    ["src/app/api/products/route.ts", /checkSkuLimit\(scope\.storeId\)/],
  ];

  for (const [file, pattern] of enforced) {
    assert.match(read(file), pattern, `${file}: fitur paket harus dicek`);
  }

  // Dapur pusat hanya dicek untuk tipe outlet yang benar
  assert.match(
    read("src/app/api/outlets/route.ts"),
    /validated\.outletType === "CENTRAL_KITCHEN"/
  );
});

// ── Regresi audit otorisasi aegis R-010 (SEC-010) ─────────────────────────────
// SEC-010-01: DELETE /api/uploads/products dulu hanya digerbangi peran; URL dari
// klien dipercaya apa adanya sehingga berkas milik tenant lain dapat dihapus
// siapa pun yang berperan INVENTORY/MANAGER. Kini kepemilikan diverifikasi dari
// prefiks storeId pada nama berkas (dibuat server-side) + scope tenant pemanggil.

test("hapus gambar produk hanya untuk berkas milik store pemanggil (SEC-010-01)", () => {
  const uploads = route("uploads/products");
  const lib = read("src/lib/product-image.ts");

  // Endpoint wajib meresolusi tenant pemanggil, bukan sekadar memeriksa peran.
  assert.match(uploads, /resolveTenantScope/, "endpoint upload wajib resolve tenant");
  assert.match(
    uploads,
    /saveProductImage\(file, scope\.storeId\)/,
    "unggahan baru harus diberi label storeId server-side"
  );

  // URL dari klien divalidasi kepemilikannya; selain milik store pemanggil → 403.
  assert.match(
    uploads,
    /productImageFileBelongsToStore\(imageUrl, scope\.storeId\)\)\s*\{[\s\S]{0,220}?status: 403/,
    "berkas bukan milik store pemanggil wajib ditolak 403 sebelum dihapus"
  );
  assert.match(
    uploads,
    /deleteProductImageByUrl\(imageUrl\)/,
    "penghapusan hanya terjadi setelah kepemilikan terbukti"
  );

  // Kepemilikan dibaca dari prefiks nama berkas yang berisi storeId.
  assert.match(
    lib,
    /export async function saveProductImage\(file: File, storeId: string\)/,
    "saveProductImage harus menerima storeId pembuat berkas"
  );
  assert.match(
    lib,
    /export function productImageFileBelongsToStore\(/,
    "lib wajib menyediakan pengecekan kepemilikan berkas"
  );
  assert.match(
    lib,
    /startsWith\(`\$\{storeId\}-`\)/,
    "kepemilikan dibaca dari prefiks storeId nama berkas"
  );
});

// SEC-010-02: /api/auth/session dulu memakai findFirst tanpa filter saat storeId
// NULL → SUPER_ADMIN (tanpa tenant) menerima data store tenant sembarang
// (fail-open). Kini tanpa storeId, store dikembalikan null, bukan store nyata.

test("sesi tanpa storeId mengembalikan store null, bukan tenant sembarang (SEC-010-02)", () => {
  const session = route("auth/session");

  assert.doesNotMatch(
    session,
    /storeId \? \{ id: sessionUser\.storeId \} : undefined/,
    "findFirst tanpa filter saat storeId NULL = fail-open lintas tenant"
  );
  assert.match(
    session,
    /sessionUser\.storeId\s*\?\s*await prisma\.store\.findUnique\(\{\s*where: \{ id: sessionUser\.storeId \}/,
    "store hanya diambil bila sesi benar-benar terikat tenant"
  );
  assert.match(
    session,
    /store: store\s*\?\s*\{/,
    "tanpa tenant, objek store harus null (bukan store tenant sembarang)"
  );
  assert.match(
    session,
    /storeName: store\?\.name \?\? sessionUser\.storeName \?\? null/,
    "storeName harus mengambil store.name DB (atau fallback sessionUser) dan null bila sesi tanpa storeId"
  );
});

// ── Regresi SEC-010-05: penghapusan gambar produk lintas-tenant ───────────────
// SEC-010-01 hanya menggerbangi DELETE /api/uploads/products. Jalur produk
// (POST, PUT, DELETE /api/products*) menyimpan `image` apa adanya lalu menghapus
// berkas lama via deleteProductImageByUrl TANPA memeriksa kepemilikan, sehingga
// tenant yang tahu URL berkas tenant lain bisa menghapusnya. Tes berikut mengunci
// gerbang tulis + gerbang hapus (perilaku), bukan sekadar bentuk sumber.

test("nilai image produk hanya sah bila null atau berkas milik store pemanggil (SEC-010-05)", () => {
  const storeA = "cmwt6tpj500bso45ajpii52yp";
  const storeB = "cmwt6tiz90023o45apoic0xpv";
  const ownA = `/uploads/products/${storeA}-kopi-1111-2222-3333-444455556666.jpg`;
  const foreignB = `/uploads/products/${storeB}-teh-9999-8888-7777-666655554444.jpg`;

  // null/kosong = tidak ada gambar → sah
  assert.equal(productImageUrlAllowedForStore(null, storeA), true);
  assert.equal(productImageUrlAllowedForStore(undefined, storeA), true);
  assert.equal(productImageUrlAllowedForStore("", storeA), true);

  // berkas milik store sendiri → sah
  assert.equal(productImageUrlAllowedForStore(ownA, storeA), true);

  // berkas store lain, URL di luar /uploads/products/, berkas legacy tanpa
  // prefiks storeId, dan sesi tanpa tenant → SEMUA ditolak.
  assert.equal(productImageUrlAllowedForStore(foreignB, storeA), false);
  assert.equal(productImageUrlAllowedForStore(ownA, storeB), false);
  assert.equal(
    productImageUrlAllowedForStore("https://contoh.test/x.jpg", storeA),
    false
  );
  assert.equal(
    productImageUrlAllowedForStore(
      "/uploads/products/oip-0d84d5a1-2d34-426b-92e0-bb08dc555d58.jpg",
      storeA
    ),
    false
  );
  assert.equal(productImageUrlAllowedForStore(ownA, null), false);

  // kepemilikan sesungguhnya dibaca dari prefiks storeId nama berkas
  assert.equal(productImageFileBelongsToStore(ownA, storeA), true);
});

test("validator produk menolak URL gambar di luar /uploads/products/ (SEC-010-05)", () => {
  const base = {
    name: "Produk Uji",
    sku: "SKU-SEC-010-05",
    unit: "pcs",
    categoryId: "cat_uji",
  };

  // URL bebas / eksternal tidak boleh lolos bentuk skema
  for (const bad of [
    "https://contoh.test/x.jpg",
    "javascript:alert(1)",
    "/etc/passwd",
    "/uploads/products/../x.jpg",
    "data:image/png;base64,AAAA",
  ]) {
    assert.equal(
      createProductSchema.safeParse({ ...base, image: bad }).success,
      false,
      `image tidak sah harus ditolak: ${bad}`
    );
  }

  // bentuk berkas upload yang sah diterima (kepemilikan dicek terpisah di route)
  assert.equal(
    createProductSchema.safeParse({
      ...base,
      image: "/uploads/products/cmwt6tpj500bso45ajpii52yp-kopi-abc123.jpg",
    }).success,
    true
  );
  // null dan kosong sah (produk tanpa gambar)
  assert.equal(createProductSchema.safeParse({ ...base, image: null }).success, true);
  assert.equal(createProductSchema.safeParse({ ...base, image: "" }).success, true);
});

test("route produk menjaga image & penghapusan berkas milik sendiri (SEC-010-05)", () => {
  const create = route("products");
  const update = route("products/[id]");

  // POST & PUT memverifikasi kepemilikan nilai `image` sebelum disimpan.
  for (const [method, src] of [
    ["POST /api/products", create],
    ["PUT /api/products/[id]", update],
  ] as const) {
    assert.match(
      src,
      /if \(!productImageUrlAllowedForStore\(data\.image, scope\.storeId\)\)/,
      `${method}: image lintas-tenant wajib ditolak sebelum disimpan`
    );
  }

  // Penghapusan berkas lama (PUT ganti gambar & DELETE produk) hanya untuk
  // berkas milik pemanggil — dua gerbang kepemilikan di route [id].
  const ownershipGuards =
    update.match(
      /productImageFileBelongsToStore\(existingProduct\.image, scope\.storeId\)/g
    ) ?? [];
  assert.ok(
    ownershipGuards.length >= 2,
    "PUT ganti gambar & DELETE produk wajib memeriksa kepemilikan sebelum menghapus"
  );
  // Tak ada pemanggilan deleteProductImageByUrl(existingProduct.image) yang
  // berdiri di luar gerbang kepemilikan.
  assert.doesNotMatch(
    update,
    /if \(existingProduct\.image && existingProduct\.image !== product\.image\) \{/
  );
  assert.doesNotMatch(update, /if \(existingProduct\.image\) \{\s*try \{/);
});
