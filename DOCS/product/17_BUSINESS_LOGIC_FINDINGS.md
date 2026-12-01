# 17 — Temuan Kritis Business Logic, Kontradiksi UI-Backend & Risiko Sistem

Dokumen ini merangkum seluruh temuan aktual yang terdeteksi saat pembacaan mendalam codebase (termasuk celah yang tersisa pasca-remediasi maupun kontradiksi baru yang ditemukan pada UI/API).

---

## Ringkasan Temuan Menurut Tingkat Keparahan

| ID | Keparahan | Domain | Judul Temuan | Lokasi Terkait |
|---|---|---|---|---|
| **FND-01** | **P1 — Tinggi** | Produk / BOM | UI `/products/new` mengirim `productType="COMPOSITE"` (ditolak Zod 400) & menyembunyikan `MANUFACTURED`/`SERVICE` | `src/app/(dashboard)/products/new/page.tsx:41,395-397`, `products/[id]/page.tsx`, `src/lib/validators/product.ts:28` |
| **FND-02** | **P1 — Tinggi** | Inventori / POS | Risiko pemotongan bahan baku **ganda** untuk produk `MANUFACTURED` jika diproduksi via `/produce` lalu dijual lewat POS | `src/app/api/products/[id]/produce/route.ts`, `src/app/api/sales/route.ts:439-509` |
| **FND-03** | **P1 — Tinggi** | Keuangan / Laundry | Potensi **double-counting** pemasukan kas pada order Laundry ber metode `TEMPO` (tercatat penuh saat checkout + tercatat lagi saat pelunasan pickup) | `src/app/api/sales/route.ts:938`, `src/app/api/laundry/jobs/route.ts:182-200` |
| **FND-04** | **P1 — Tinggi** | Keuangan / Catering | Asimetri akuntansi Catering & `TEMPO`: 100% omzet dicatat di buku kas saat checkout walau hanya DP; cicilan tak masuk ledger; batal via `catering-status` tak kembalikan stok/kas | `src/app/api/sales/route.ts:938`, `catering-payment/route.ts`, `catering-status/route.ts` |
| **FND-05** | **P1 — Tinggi** | Pajak SAK EMKM | Ambang bebas pajak Rp 500jt PP 55/2022 diterapkan seragam ke semua tenant tanpa mengecek `Store.legalEntityType` (PT/CV seharusnya kena 0,5% dari rupiah pertama) | `src/app/api/finance/tax-summary/route.ts:108-144` |
| **FND-06** | **P1 — Tinggi** | Skema Multi-Tenant | 5 kolom nomor/kode masih `@unique` global di DB (`Outlet.code`, `RestaurantTable.tableNo`, `batchNumber`, `jobCode`, `transferNumber`) + dev DB migration drift | `prisma/schema.prisma`, `W1G_VERIFICATION.md`, `SAAS_READINESS.md` |
| **FND-07** | **P1 — Tinggi** | Bot Telegram AI | Singleton global `BotSettings` & `TelegramChatBinding` menanyakan data lintas seluruh tenant tanpa `storeId` | `src/lib/bot/qa.ts`, `src/lib/bot/summary.ts`, `prisma/schema.prisma` |
| **FND-08** | **P2 — Sedang** | Shift & Buku Kas | `CashMovementDialog` (`/pos` -> "Kas & Modal") masuk ke `FinanceEntry(MANUAL)`, tidak mempengaruhi `CashShift.expectedCash`; `shift-summary` auto-buka shift backdated; kasir tetap bisa checkout tanpa shift | `src/components/pos/cash-movement-dialog.tsx`, `src/app/api/pos/shift-summary/route.ts`, `src/app/api/sales/route.ts` |
| **FND-09** | **P2 — Sedang** | Pengaturan / RBAC | `MANAGER` diberi akses `/api/users` di API, namun UI manajemen user berada di `/settings` yang hanya bisa diakses `ADMIN` (`ADMIN_ONLY_ROLES`) | `src/lib/rbac.ts`, `src/app/api/users/route.ts`, `src/app/(dashboard)/settings/page.tsx` |
| **FND-10** | **P2 — Sedang** | POS / Meja | Meja yang terisi (`isOccupied = true`) tidak otomatis kosong saat tiket KDS mencapai `SERVED` dan UI `/tables` tidak menyediakan tombol cepat "Kosongkan Meja"; `checkout` backend belum memblokir `DINE_IN` untuk non-restoran | `src/app/api/kds/route.ts`, `src/app/(dashboard)/tables/page.tsx`, `src/app/api/sales/route.ts` |
| **FND-11** | **P2 — Sedang** | Jasa / Non-Stok | `ProductType.SERVICE` di POS tetap mencari & memotong `ProductBatch` dengan `remainingQty > 0` (belum ada bypass tracking inventori untuk produk jasa) | `src/app/api/sales/route.ts`, `src/lib/demo-seeder.ts` (isi stok dummy 999 / 99999) |
| **FND-12** | **P2 — Sedang** | Penjualan / POS | Fitur yang didukung sebagian/tidak tersinkron: item-level discount ada di `useCart`/backend tapi tak ada input UI; `DELIVERY` ada di backend tapi tak ada di `CheckoutDialog`; piutang `TEMPO` biasa tanpa modul penagihan | `src/components/pos/{cart-item,checkout-dialog}.tsx`, `src/app/api/sales/route.ts` |
| **FND-13** | **P2 — Sedang** | SaaS / Marketing | Klaim marketing vs sistem: `/referral` menyebut *"demo gratis 14 hari"*, padahal sistem tidak punya mekanisme trial 14 hari; filter `/platform/subscriptions` memuat opsi `TRIAL`/`SUSPENDED` yang tak ada di `SubscriptionStatus` enum | `src/app/referral/referral-content.tsx:137`, `src/app/(dashboard)/platform/subscriptions/page.tsx:372-374`, `prisma/schema.prisma` |
| **FND-14** | **P2 — Sedang** | Pajak / Outlet | Onboarding tenant baru di `/platform/owners` menciptakan `Outlet` dengan default `PB1_10` (`10%`) & `FIFO` tanpa menyesuaikan `businessType` (mis. `RETAIL` atau `PHARMACY` baru otomatis kena PB1 10% bila tidak diubah manual!) | `prisma/schema.prisma`, `src/app/api/platform/owners/route.ts`, `src/lib/business-catalog.ts` |
| **FND-15** | **P3 — Rendah** | UI / Laporan | Label KPI pada `/reports/page.tsx:315` hardcoded `"Pajak PB1"` meski untuk toko ritel PPN; tab KDS hanya punya filter `Semua / Dapur / Bar` tanpa tab `DESSERT`; `tables/page.tsx` kirim QR token ke `api.qrserver.com` | `src/app/(dashboard)/reports/page.tsx:315`, `src/app/(dashboard)/kds/page.tsx:73`, `src/app/(dashboard)/tables/page.tsx:349` |

---

## Penjelasan Teknis Ringkas Atas Temuan Kunci

1. **Bug Aktif UI `/products/new` (`FND-01`)**:
   - Pada `src/app/(dashboard)/products/new/page.tsx:41,389-398`, state & opsi `<select>` memakai `"COMPOSITE"` untuk label `"Produk Racikan / Resep BOM (Composite)"`, sedangkan `createProductSchema` (`src/lib/validators/product.ts:28`) dan `enum ProductType` (`schema.prisma:43-48`) **hanya menerima** `FINISHED_GOOD`, `RAW_MATERIAL`, `MANUFACTURED`, `SERVICE`. Akibatnya, membuat produk BOM racikan baru melalui UI `/products/new` pasti ditolak API dengan 400 `Validation error`, dan produk `MANUFACTURED` tidak pernah lahir lewat form tersebut (padahal tombol `"Eksekusi Produksi Batch"` di `/products/page.tsx:427` hanya muncul jika `product.productType === "MANUFACTURED"`). Selain itu halaman edit `/products/[id]` tidak menyediakan ubah `productType`.
2. **Ganda Bahan Baku vs Produksi Batch (`FND-02`)**:
   - Saat ini `POST /api/products/[id]/produce` mengurangi bahan baku untuk menghasilkan `ProductBatch` barang jadi. Lalu saat `POST /api/sales` menjual barang `MANUFACTURED` ber-resep, ia memotong `ProductBatch` barang jadi **dan** memotong lagi bahan baku `recipesAsParent` sambil menimpa `totalCost` menjadi biaya bahan baku. Perlu strategi pemisahan antara *made-to-order* vs *pre-batched*.
3. **Double Entry Kas pada Laundry `TEMPO` (`FND-03`)**:
   - Jika kasir laundry memilih `TEMPO` saat checkout di POS (`POST /api/sales`), sistem mencatat `FinanceEntry(SALE, IN)` senilai `totalAmount`. Kemudian ketika cucian diambil dan dilunasi di `/laundry` (`PUT /api/laundry/jobs`), API mencatat **lagi** `FinanceEntry(SALE, IN)` senilai `remainingAmount`!
4. **Sisa Residu Teknis yang Sudah Teridentifikasi di Docs Audit/Refinement**:
   - In-memory rate limiter (`security.ts`), penyimpanan gambar lokal disk (`public/uploads/products/`), fallback default OpenAI model `"gpt-5.5"` di `bot/qa.ts` & `bot/summary.ts`, serta 4 berkas residual kecil `fetch()` mentah (`R-072`) & token warna (`R-076`/`R-077`).
