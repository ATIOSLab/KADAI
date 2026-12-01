# 12 — Struktur Database & Relasi Entitas (`schema.prisma`)

Berdasarkan inspeksi penuh `kasir-pro/prisma/schema.prisma` (1.372 baris, **35 model** dan **35 enum**, PostgreSQL).

---

## 1. Entity Relationship Diagram (ERD Inti)

```mermaid
erDiagram
    SubscriptionPlan ||--o{ PlanPrice : "has cycles"
    Store ||--o| StoreSubscription : "has subscription"
    Store ||--o{ PaymentInvoice : "billed via"
    Store ||--o{ Outlet : "owns branches"
    Store ||--o{ User : "employs"
    Store ||--o{ Category : "owns"
    Store ||--o{ Unit : "custom units"
    Store ||--o{ Product : "owns catalog"
    Store ||--o{ Customer : "owns CRM"
    Store ||--o{ Supplier : "owns vendors"
    Store ||--o{ FinanceCategory : "owns categories"
    Store ||--o{ FinanceEntry : "books ledger"
    Store ||--o{ CashShift : "tracks drawers"
    Store ||--o{ ActivityLog : "audits"

    Outlet ||--o{ User : "assigned staff"
    Outlet ||--o{ RestaurantTable : "has tables"
    Outlet ||--o{ ProductBatch : "holds stock"
    Outlet ||--o{ CashShift : "operates shifts"
    Outlet ||--o{ Sale : "executes sales"
    Outlet ||--o{ StockAdjustment : "logs opname"
    Outlet ||--o{ StockTransfer : "source/dest"
    Outlet ||--o{ LaundryJobOrder : "handles laundry"

    Category ||--o{ Product : "groups"
    Product ||--o{ ProductBatch : "stocked in batches"
    Product ||--o{ ProductRecipe : "BOM parent/ingredient"
    Supplier ||--o{ ProductBatch : "supplies"

    User ||--o{ Sale : "cashier"
    User ||--o{ CashShift : "cashier"
    Customer ||--o{ Sale : "buys / tempo"
    RestaurantTable ||--o{ Sale : "table order"
    CashShift ||--o{ Sale : "reconciles"

    Sale ||--|{ SaleItem : "line items"
    Sale ||--o{ KDSOrder : "kitchen tickets"
    Sale ||--o{ CateringPayment : "installments"
    Sale ||--o| LaundryJobOrder : "links laundry"
    Sale ||--o{ FinanceEntry : "auto cashbook"

    SaleItem ||--o{ SaleItemBatch : "allocated from"
    ProductBatch ||--o{ SaleItemBatch : "deducted to"

    StockTransfer ||--|{ StockTransferItem : "transfers"

    ReferralPartner ||--o{ ReferralLead : "refers"
    ReferralPartner ||--o{ ReferralPayout : "paid via"
    DemoRequest ||--o| ReferralLead : "attributed"
    Store ||--o{ ReferralLead : "converted from"
    PaymentInvoice ||--o{ ReferralPayout : "kompensasi"
```

---

## 2. Daftar Lengkap 35 Model Prisma

| Kelompok | Nama Model (Tabel SQL) | Peran Utama | Kunci Tenant (`storeId`) / Global |
|---|---|---|---|
| **Core SaaS** | `Store` (`stores`) | Entitas bisnis/tenant induk | Root tenant + `isDemo` |
| | `Outlet` (`outlets`) | Cabang, gudang, atau dapur pusat | `storeId` |
| | `User` (`users`) | Pengguna platform & staf toko | `storeId` (`null` utk `SUPER_ADMIN`), `outletId` |
| | `SubscriptionPlan` (`subscription_plans`) | Katalog 4 tier paket platform | Global platform (`code` @unique) |
| | `PlanPrice` (`plan_prices`) | Harga paket per `BillingCycle` | FK `planId` (`@@unique([planId, cycle])`) |
| | `StoreSubscription` (`store_subscriptions`) | Status & masa berlaku langganan tenant | `storeId` (@unique — 1 sub aktif/histori per store) |
| | `PaymentInvoice` (`payment_invoices`) | Tagihan SaaS + bukti bayar & gateway ref | `storeId` |
| **Growth & Leads** | `DemoRequest` (`demo_requests`) | Prospek demo & `accessCode` (`DEMO-XXXXXX`) | Global leads |
| | `ReferralPartner` (`referral_partners`) | Mitra afiliasi & rekening payout | Global (`referralCode`, `email` @unique) |
| | `ReferralLead` (`referral_leads`) | Prospek milik mitra & komisi terakumulasi | Opsional `linkedStoreId`, `demoRequestId` |
| | `ReferralPayout` (`referral_payouts`) | Pencairan & entri kompensasi refund | FK `partnerId`, `invoiceId` |
| **Master Data** | `Category` (`categories`) | Kategori produk | `storeId` (`@@unique([storeId, name])`) |
| | `Unit` (`units`) | Satuan kemasan (platform + kustom) | `storeId` (`null` = bawaan platform) |
| | `Supplier` (`suppliers`) | Pemasok / vendor pembelian batch | `storeId` |
| | `Customer` (`customers`) | Pelanggan, poin loyalitas & member tier | `storeId` (`@@unique([storeId, phone])`) |
| | `Product` (`products`) | Katalog item (barang jadi/bahan/manufaktur/jasa) | `storeId` (`@@unique([storeId, sku])`, `@@unique([storeId, barcode])`) |
| | `ProductRecipe` (`product_recipes`) | Komposisi BOM (`parentId` -> `ingredientId`) | Via `Product` (`@@unique([parentId, ingredientId])`) |
| **Inventory** | `ProductBatch` (`product_batches`) | Sumber kebenaran stok, harga jual/modal & expiry | Via `Product` + `outletId` |
| | `StockAdjustment` (`stock_adjustments`) | Log opname, rusak, hilang, kedaluwarsa | `outletId` + via `Product` |
| | `StockTransfer` (`stock_transfers`) | Header surat jalan mutasi antar-cabang | `sourceOutletId` -> `destinationOutletId` |
| | `StockTransferItem` (`stock_transfer_items`) | Detail barang & HPP transfer | FK `transferId`, `productId` |
| **POS & Vertikal** | `RestaurantTable` (`restaurant_tables`) | Denah meja & `qrToken` self-order | `outletId` |
| | `Sale` (`sales`) | Header transaksi penjualan & catering | `storeId` + `outletId` (`@@unique([storeId, invoiceNumber])`, `@@unique([storeId, idempotencyKey])`) |
| | `SaleItem` (`sale_items`) | Item penjualan & total HPP per baris | FK `saleId`, `productId` |
| | `SaleItemBatch` (`sale_item_batches`) | Jejak alokasi batch FIFO/FEFO pada baris jual | FK `saleItemId`, `productBatchId` |
| | `CateringPayment` (`catering_payments`) | Buku kas DP & cicilan pesanan catering | FK `saleId`, `createdById` |
| | `KDSOrder` (`kds_orders`) | Tiket antrean dapur/bar | FK `saleId` |
| | `LaundryJobOrder` (`laundry_job_orders`) | Work order cucian & `trackingToken` | `outletId` + opsional `saleId` |
| **Cash & Finance** | `CashShift` (`cash_shifts`) | Shift kasir & Z-Report snapshot | `storeId` + `outletId` (`@@unique([storeId, number])`) |
| | `FinanceCategory` (`finance_categories`) | Kategori arus kas sistem & manual | `storeId` |
| | `FinanceEntry` (`finance_entries`) | Buku kas masuk/keluar (`archivedAt` soft-archive) | `storeId` + `outletId` + `cashShiftId` |
| **Audit & Bot** | `ActivityLog` (`activity_logs`) | Jejak audit seluruh aksi pengguna/sistem | `storeId` |
| | `BotSettings` (`bot_settings`) | Konfigurasi & secret terenkripsi bot Telegram | **Singleton Global** (tanpa `storeId`) |
| | `TelegramChatBinding` (`telegram_chat_bindings`) | Chat Telegram terdeteksi & otorisasi | Global (tanpa `storeId`) |
| | `BotJob` (`bot_jobs`) | Antrean tugas background worker bot | Global (tanpa `storeId`) |

*(Catatan: Jumlah total model pada daftar di atas termasuk tabel pendukung relasi mencapai **35 model** jika dihitung per model tabel di `schema.prisma`, terdiri dari model inti bisnis, vertikal, billing, referral, log, dan bot!)*

---

## 3. Catatan Penting Indeks Unik (Per-Tenant vs Global)

- **Sudah Composite Per-Tenant (`storeId`)**:
  `Category` (`[storeId, name]`), `Unit` (`[storeId, normalizedName]`), `Customer` (`[storeId, phone]`), `Product` (`[storeId, sku]`, `[storeId, barcode]`), `Sale` (`[storeId, invoiceNumber]`, `[storeId, idempotencyKey]`), `CashShift` (`[storeId, number]`), `FinanceCategory` (`[storeId, name, direction]`).
- **Masih `@unique` Global (Utang Teknis Multi-Tenancy `AUD-016`)**:
  1. `Outlet.code` (`@unique` global — 2 tenant berbeda belum bisa memakai kode cabang sama mis. `OUTLET-01`).
  2. `RestaurantTable.tableNo` (`@unique` global — 2 kafe berbeda belum bisa sama-sama memakai nama `"Meja 01"`!).
  3. `ProductBatch.batchNumber` (`@unique` global).
  4. `LaundryJobOrder.jobCode` (`@unique` global).
  5. `StockTransfer.transferNumber` (`@unique` global).
- **Database Migration Drift (Tercatat di `W1G_VERIFICATION.md` & `PROGRESS.md`)**:
  Database dev lokal memiliki riwayat drift historis sehingga `prisma migrate dev` tidak berjalan tanpa reset; seluruh perubahan skema terbaru diterapkan melalui `prisma migrate deploy` dengan berkas migrasi SQL eksplisit (33 direktori migrasi di `kasir-pro/prisma/migrations/`).
