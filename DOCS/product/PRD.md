# KADAI — Product Requirements Document (PRD) — AS-IS vs TO-BE

- **Versi:** 2.0 (1 Desember 2026)
- **Status Implementasi:** Membedakan secara tegas kondisi **AS-IS (Terimplementasi & Terverifikasi)** dan **TO-BE (Roadmap Terencana / Membutuhkan Keputusan PO)**.

---

## 1. Arsitektur 4 Lapisan Produk

### Layer 1 — Core POS (Wajib Aktif, Sederhana & Akurat untuk Semua Tenant)
- **Kasir (`/`pos):** Pencarian produk, barcode, keranjang, diskon (dengan batas kasir + PIN supervisor), metode pembayaran (Tunai, QRIS, Transfer Bank, E-Wallet, Tempo), cetak struk thermal/ESC-POS, idempotensi transaksi per-tenant. *(AS-IS: Terimplementasi & diperkuat)*
- **Produk (`/products`):** Produk fisik (`FINISHED_GOOD`), jasa tanpa stok fisik (`SERVICE`), produk ber-resep (`MANUFACTURED`), bahan baku (`RAW_MATERIAL`). *(AS-IS: Diperbaiki `FND-01` & `FND-11`)*
- **Persediaan Dasar (`/inventory`):** Stok tersedia, restock, penyesuaian stok per cabang, batas stok rendah, riwayat pergerakan. *(AS-IS: Terimplementasi)*
- **Penjualan (`/sales`):** Riwayat transaksi, filter/pagination server-side, detail transaksi, pembatalan (`void`) dengan pemulihan stok & pembatalan tiket KDS. *(AS-IS: Terimplementasi)*
- **Dashboard & Laporan Bisnis (`/dashboard`, `/reports`):** KPI omzet bruto/neto, HPP, laba kotor, margin, metode pembayaran, produk terlaris, filter tanggal & cabang. *(AS-IS: Terimplementasi)*

### Layer 2 — Operational Capabilities (Pendukung Operasional — Sebagian Configurable)
- **Pelanggan (`/customers`):** Direktori pelanggan & histori belanja (loyalitas/tier bersifat opt-in!). *(AS-IS: Diperbarui — tier opt-in)*
- **Pemasok (`/suppliers`):** Master pemasok dan riwayat restock. *(AS-IS: Terimplementasi)*
- **Shift Kasir (`/shifts`):** Buka/tutup laci kasir, selisih kas, Z-Report, deteksi void susulan. *(AS-IS: Terimplementasi, kini configurable per tenant via `cashierShift`)*
- **Buku Kas (`/finance`):** Pemasukan/pengeluaran operasional & arus kas riil berbasis *cash-basis*. *(AS-IS: Diperbaiki `FND-03`/`FND-04` agar `TEMPO` tidak dicatat dobel)*
- **Pengaturan Bisnis & Staf (`/settings`, `/profile`, `/activity-log`):** Profil usaha, legalitas opsional, pajak & biaya layanan opt-in dengan simulator struk, toggle fitur modular (`Store.featureConfig`), manajemen staf & RBAC, jejak aktivitas. *(AS-IS: Diperbarui)*

### Layer 3 — Advanced & Industry Capabilities (Modular & Opt-In Sesuai Bisnis + Paket)
- **Layar Dapur / KDS (`/kds`):** Mode terang default + Dark Cockpit & Fullscreen opsional; hanya aktif jika `kitchenDisplay` aktif & dicakup paket. *(AS-IS: Diperbarui + backend gate)*
- **Meja & QR Katalog (`/tables`, `/order/[token]`):** Hanya aktif jika `tableManagement` aktif. *(AS-IS: Diperbarui + backend gate; QR self-order write masih read-only katalog per keputusan keamanan `KD-P1`)*
- **Resep & Produksi Batch (BOM):** Pemisahan *pre-batched* (`PROD-` batch) vs *made-to-order* agar bahan baku tidak terpotong ganda. *(AS-IS: Diperbaiki `FND-02`)*
- **Batch & Kedaluwarsa (FEFO/FIFO):** Aktif default untuk `PHARMACY`, opsional untuk ritel/F&B lainnya. *(AS-IS: Terimplementasi)*
- **Multi-Cabang & Transfer Stok (`/outlets`, `/inventory/transfers`):** Stok & tarif pajak per cabang, transfer atomik `IN_TRANSIT → RECEIVED`, dibatasi paket & kapabilitas. *(AS-IS: Diperbarui + backend gate)*
- **Order Laundry (`/laundry`, `/lacak/[token]`):** Khusus `LAUNDRY`; pelunasan saat ambil tercatat sekali di Buku Kas. *(AS-IS: Diperbaiki `FND-03`)*
- **Booking Katering (`/catering`):** Khusus `CATERING`; DP & cicilan tercatat berbasis kas riil di Buku Kas. *(AS-IS: Diperbaiki `FND-04`)*
- **Pajak Transaksi & Rekap Pajak (`/settings`, `/finance/tax`):** Opt-in, snapshot pajak historis di `Sale`, pemisahan PBJT vs PPN (PMK 131/2024), koreksi batas Rp 500jt khusus WP OP (`PERORANGAN`), tanpa klaim SAK EMKM palsu. *(AS-IS: Diperbarui)*

### Layer 4 — SaaS Platform (`/platform/*`, `/demo-requests`, `/referrals`)
- **Terimplementasi (AS-IS):** Manajemen akun Owner & provisioning tenant baru dengan default aman (`taxType: NONE, 0%`), katalog paket (`SubscriptionPlan`), manajemen langganan & invoice manual, webhook Midtrans/Xendit terverifikasi signature, demo leads, mitra referral, bot Telegram platform.
- **Belum Tersedia / Roadmap (TO-BE — Memerlukan Keputusan PO):** Self-serve trial 14 hari + tenant billing portal (`/billing`), Hold/Resume Bill & Split Payment di POS, Purchase Order (PO/GRN/AP) & Konversi Satuan multi-tier, Pelunasan Piutang `TEMPO` umum (non-laundry/non-catering), Bot Telegram multi-tenant per toko, serta migrasi 5 kolom `@unique` global ke composite per-tenant (`FND-06`).

---

## 2. Out-of-Scope (Secara Sadar Tidak Dimasukkan ke Core POS)
- General Ledger, Jurnal Umum, Neraca, dan Laporan Keuangan SAK EMKM penuh (sebaiknya integrasi ekspor ke software akuntansi khusus bila bisnis membutuhkan).
- Enterprise Procurement (PR, RFQ, multi-level approval PO).
- Payroll & HRIS penuh.
- Sistem ERP manufaktur multi-stage.
