# 04 — Alur Proses Bisnis End-to-End (Business Workflows)

Dokumen ini memvisualisasikan dan merinci seluruh alur kerja utama yang berjalan dalam sistem KADAI menggunakan diagram Mermaid serta urutan langkah aktual di kode.

---

## 1. Alur Onboarding Prospek Demo vs Tenant Komersial

```mermaid
flowchart TD
    Visitor["Pengunjung Web Publik"] --> RefCheck{"Ada ?ref=CODE?"}
    RefCheck -- Ya --> Cookie["proxy.ts simpan cookie kadai_ref (30 hari)"]
    RefCheck -- Tidak --> Choice
    Cookie --> Choice{"Pilih Jalur"}

    Choice -- "Coba Demo (/demo atau /register)" --> DemoForm["Isi form permohonan demo + jenis usaha"]
    DemoForm --> PostDemo["POST /api/demo-requests<br/>Buat DemoRequest + accessCode DEMO-XXXXXX<br/>Kaitkan ReferralLead jika ada ref<br/>Kirim notif Telegram ke Admin Platform"]
    PostDemo --> ShowCode["Tampil accessCode instan & tombol ke /login?code=..."]
    ShowCode --> DemoLogin["POST /api/auth/demo-login<br/>Cek status != REJECTED + user isDemo=true<br/>Masuk ke klaster demo sesuai role"]

    Choice -- "Daftar Tenant Produksi (/api/auth/register)" --> Blocked["HTTP 403 Permanen (Self-register dimatikan)"]

    Choice -- "Onboarding via Tim KADAI" --> SuperAdmin["SUPER_ADMIN di /platform/owners"]
    SuperAdmin --> CreateTenant["POST /api/platform/owners ($transaction)<br/>Buat Store + Outlet Utama + User ADMIN + StoreSubscription"]
    CreateTenant --> ProdLogin["Owner login via /login (POST /api/auth/login)"]
```

---

## 2. Alur Autentikasi, Revalidasi Sesi & Penentuan Rute Awal

```mermaid
sequenceDiagram
    actor U as Pengguna
    participant B as Browser
    participant P as src/proxy.ts
    participant DB as PostgreSQL
    participant API as Login / App Route

    U->>B: Masukkan email & password di /login
    B->>API: POST /api/auth/login
    API->>DB: Cari User + Store + StoreSubscription terakhir
    alt User nonaktif atau Subscription CANCELLED/EXPIRED (non-demo)
        API-->>B: 403 Ditolak
    else Valid
        API->>DB: Update User.lastLoginAt + ActivityLog(USER_LOGIN)
        API-->>B: Set cookie HTTP-only HMAC-SHA256 `session` + return role
        B->>B: Redirect via getDefaultPathForRole(role)
    end

    Note over B,P: Pada setiap request halaman/API berikutnya
    B->>P: Request + cookie `session`
    P->>P: Verifikasi HMAC, TTL 8 jam, CSRF Origin/Host (mutasi)
    P->>DB: Revalidasi isActive, role, updatedAt === version, subscription, businessType
    alt Token dicabut / suspen / role tak cocok
        P-->>B: Redirect ke /login atau default path (atau 401/403 API)
    else BusinessType tidak mendukung modul
        P-->>B: Redirect ?modul=tidak-tersedia (atau 403 API)
    else Lolos
        P-->>API: Teruskan request dengan CSP nonce
    end
```

---

## 3. Alur Kasir POS End-to-End (Checkout + FIFO/FEFO/AVG + BOM + KDS + Shift + Finance + CRM)

```mermaid
flowchart TD
    A["1. Kasir di /pos<br/>Scan barcode (Enter instan) / cari grid"] --> B["2. Pilih batch harga jika >1 batch<br/>Tambah ke Zustand localStorage Cart"]
    B --> C["3. Klik Bayar (CheckoutDialog)<br/>Pilih DINE_IN (meja) / TAKEAWAY, Pelanggan, Diskon + Alasan, Metode Bayar"]
    C --> D{"Diskon > maxCashierDiscountPercent (10%)<br/>oleh CASHIER?"}
    D -- Ya --> E["Buka SupervisorPinDialog<br/>POST /api/auth/verify-pin (ADMIN/MANAGER)"]
    E --> F
    D -- Tidak --> F["Kirim POST /api/sales + X-Idempotency-Key"]

    F --> G["Backend Gate:<br/>POS_ROLES + resolveTenantScope + Zod + PaymentPolicy + DiscountPolicy"]
    G --> H{"IdempotencyKey sudah ada di storeId?"}
    H -- Ya --> I["Kembalikan Sale lama (200) tanpa potong stok ulang"]
    H -- Tidak --> J["Prisma $transaction(Serializable) + Retry P2034"]

    J --> K["Validasi tableId & customerId milik storeId<br/>Hitung ulang subtotal, serviceCharge, tax, rounding, totalAmount via Decimal"]
    K --> L["Tentukan metode HPP outlet (FIFO/FEFO/AVERAGE)<br/>Potong ProductBatch.remainingQty atomik + buat SaleItemBatch"]
    L --> M{"Produk punya ProductRecipe (BOM)?"}
    M -- Ya --> N["Potong batch bahan baku (+ wastage%)<br/>(Catatan: + hitung totalCost bahan)"]
    M -- Tidak --> O
    N --> O["Simpan Sale + SaleItem + grossProfit kanonik"]
    O --> P["Jika tableId: set isOccupied = true<br/>Jika customerId: +visitCount, +totalSpent, +loyaltyPoints"]
    P --> Q["Jika Outlet kitchenWorkflow != DIRECT_SERVE:<br/>Buat KDSOrder per stasiun (KITCHEN / BAR)"]
    Q --> R["Buat FinanceEntry(SALE, IN, totalAmount)<br/>(Catatan: termasuk TEMPO & Catering penuh)"]
    R --> S["Jika payload isCatering & businessType=CATERING & DP>0:<br/>Buat CateringPayment"]
    S --> T["Commit Tx + ActivityLog(SALE_CREATED)<br/>Return Sale redacted (sembunyikan HPP untuk CASHIER)"]
    T --> U["UI: Kosongkan Cart, tampilkan sukses, cetak Browser / ESC-POS USB-Bluetooth"]
```

---

## 4. Alur Pembatalan Transaksi (Void & Koreksi Susulan)

```mermaid
flowchart TD
    V1["Buka /sales/[id] → Klik Batalkan"] --> V2{"Role CASHIER?"}
    V2 -- Ya --> V3["Wajib SupervisorPinDialog (ADMIN/MANAGER)"]
    V2 -- Tidak (ADMIN/MANAGER) --> V4["Isi alasan pembatalan"]
    V3 --> V4
    V4 --> V5["POST /api/sales/[id]/void (Serializable)"]
    V5 --> V6{"Shift terikat sudah CLOSED?"}
    V6 -- Ya & Aktor CASHIER --> V7["403 Ditolak: Tidak boleh void shift tertutup"]
    V6 -- Ya & ADMIN/MANAGER --> V8["Wajib alasan >= 5 char + naikkan CashShift.lateVoidCount"]
    V6 -- Tidak (Shift Open / null) --> V9
    V8 --> V9["Klaim atomik Sale (isVoided: false -> true)"]
    V9 --> V10["Kembalikan stok ke ProductBatch asal (SaleItemBatch + bahan BOM)<br/>Batalkan KDSOrder aktif (CANCELED)<br/>Kurangi poin & belanja Customer"]
    V10 --> V11{"paymentType == CASH?"}
    V11 -- Ya --> V12["Buat FinanceEntry(SALE_VOID, OUT, totalAmount)"]
    V11 -- Tidak --> V13["Tidak mencatat arus kas keluar"]
    V12 --> V14["Commit + ActivityLog(SALE_VOIDED)<br/>Struk selanjutnya bertanda *** TRANSAKSI DIBATALKAN ***"]
    V13 --> V14
```

---

## 5. Alur Buka & Tutup Shift Kasir (Z-Report)

```mermaid
flowchart LR
    S1["Buka ShiftDialog (POST /api/pos/shifts)"] --> S2["Buat CashShift(OPEN, Z-YYYYMMDD-###, openingCash)"]
    S2 --> S3["Transaksi sepanjang shift<br/>(CashShift terhubung ke Sale di cabang & kasir)"]
    S3 --> S4["Tutup Shift (PUT /api/pos/shifts)<br/>Input actualCash (uang fisik laci)"]
    S4 --> S5["Hitung expectedCash = openingCash + cashSales - priorCashRefunds"]
    S5 --> S6["Hitung variance = actualCash - expectedCash<br/>Status: BALANCED (<0.005) / SHORT (<0) / OVER (>0)"]
    S6 --> S7["Simpan reportJson beku + CLOSED"]
    S7 --> S8{"variance != 0?"}
    S8 -- Ya --> S9["Posting otomatis FinanceEntry(SHIFT_VARIANCE, IN/OUT)"]
    S8 -- Tidak --> S10["Selesai — Z-Report siap dicetak/reprint (/shifts)"]
    S9 --> S10
```

---

## 6. Alur Inventori: Restock, Produksi BOM, Opname & Transfer Antar-Cabang

```mermaid
flowchart TD
    subgraph Restock ["Restock Pembelian (/inventory/restock)"]
      R1["Pilih Cabang, Supplier (opsional), Produk, Qty, Cost, Selling"] --> R2["POST /api/batches"]
      R2 --> R3["Buat ProductBatch (BCH-YYYYMMDD-###)<br/>+ FinanceEntry(RESTOCK, OUT, qty * cost)"]
    end

    subgraph Produce ["Produksi Batch BOM (/products -> Produce)"]
      P1["Pilih Produk MANUFACTURED + Cabang Dapur + Qty"] --> P2["POST /api/products/[id]/produce (Serializable)"]
      P2 --> P3["Deduksi FIFO semua ProductBatch bahan baku (+ wastage%)"]
      P3 --> P4["Buat ProductBatch barang jadi (PROD-SKU-YYYYMMDD-###)<br/>costPrice = totalBiayaBahan/qty; sellingPrice = harga batch aktif terakhir"]
    end

    subgraph Adjust ["Stock Adjustment / Opname (/inventory/adjustments)"]
      A1["Pilih Cabang + Produk + (+/-) Qty + Alasan"] --> A2["POST /api/inventory/adjustment (Serializable)"]
      A2 --> A3{"quantityChange > 0?"}
      A3 -- Ya --> A4["Tambah remainingQty batch terbaru atau buat batch ADJ-..."]
      A3 -- Tidak --> A5["Potong remainingQty batch secara FIFO"]
      A4 --> A6["Simpan StockAdjustment + ActivityLog"]
      A5 --> A6
    end

    subgraph Transfer ["Transfer Stok Antar-Cabang (/inventory/transfers)"]
      T1["Buat Transfer: Asal -> Tujuan + Daftar Item"] --> T2["POST /api/inventory/transfers (Serializable)<br/>Potong batch cabang asal FIFO, hitung rata-rata HPP<br/>Status: IN_TRANSIT"]
      T2 --> T3{"Aksi di Tujuan / Pembatalan"}
      T3 -- "RECEIVE" --> T4["Klaim atomik IN_TRANSIT -> RECEIVED<br/>Buat ProductBatch baru (TRF-...) di cabang tujuan"]
      T3 -- "CANCEL" --> T5["Klaim atomik IN_TRANSIT -> CANCELLED<br/>Kembalikan qty ke batch cabang asal"]
    end
```

---

## 7. Alur Vertikal Catering & Laundry

```mermaid
flowchart TD
    subgraph CateringFlow ["Vertikal CATERING (/catering)"]
      C1["Buat Pesanan Catering (POST /api/sales, TEMPO, DELIVERY, eventDate, DP)"] --> C2["BOOKED (+ CateringPayment jika DP>0)"]
      C2 --> C3["CONFIRMED -> IN_PRODUCTION -> DELIVERED"]
      C3 --> C4{"Sisa Tagihan <= 0?"}
      C4 -- Tidak --> C5["POST /api/sales/[id]/catering-payment (cicilan)"] --> C4
      C4 -- Ya --> C6["COMPLETED"]
      C2 -.->|"Batal sebelum DELIVERED"| C7["CANCELLED (Catatan: stok tak otomatis kembali)"]
    end

    subgraph LaundryFlow ["Vertikal LAUNDRY (/laundry & /lacak/[token])"]
      L1["Order Baru (POST /api/laundry/jobs atau via POS)<br/>Catat berat/item, DP, rackLocation, trackingToken 20-hex"] --> L2["QUEUED -> WASHING -> DRYING -> IRONING -> READY"]
      L2 --> L3["Pelanggan lacak status via /lacak/[token] atau resi + 4 digit HP"]
      L2 --> L4{"Pelanggan Ambil Cucian (set COMPLETED)"}
      L4 -- "remainingAmount == 0" --> L5["COMPLETED"]
      L4 -- "remainingAmount > 0" --> L6["Wajib pilih paymentMethod<br/>Set remainingAmount=0, PAID + FinanceEntry(SALE, IN)"] --> L5
    end
```

---

## 8. Alur SaaS Billing, Webhook, Refund & Referral Commission

```mermaid
sequenceDiagram
    actor SA as SUPER_ADMIN
    participant BL as Billing Service
    participant PG as Midtrans / Xendit
    participant RE as Referral Engine
    participant DB as PostgreSQL

    SA->>BL: POST /api/billing/invoices (storeId, tier, cycle)
    BL->>DB: Buat PaymentInvoice(PENDING) berbasis PlanPrice saat ini

    alt Pelunasan Manual
        SA->>BL: PATCH /api/billing/invoices/[id] (SETTLE)
    else Pembayaran Gateway
        PG->>BL: POST /api/webhooks/payment/{midtrans|xendit} (signature valid)
    end

    BL->>DB: $transaction: Klaim PENDING->SETTLED, simpan snapshot reversal di ActivityLog
    BL->>DB: Buat/Perpanjang StoreSubscription(ACTIVE) + sinkron Store.tier
    BL->>RE: attributeInvoiceToReferral()
    RE->>DB: Tambah ReferralLead.commissionEarned (20% x amount)

    alt Refund Tagihan (REFUND)
        SA->>BL: PATCH /api/billing/invoices/[id] (REFUND)
        BL->>DB: Klaim atomik SETTLED->REFUNDED + pulihkan Store.tier & subscription
        BL->>RE: reverseInvoiceReferral() -> decrements lead + buat ReferralPayout negatif KOMPENSASI
    end

    Note over SA,DB: Pencairan Komisi Bulanan (Cron atau tombol di /referrals)
    SA->>RE: POST /api/referrals/payouts
    RE->>DB: Lock & hitung saldo commissionEarned - commissionPaid -> buat ReferralPayout + update commissionPaid
```
