# KADAI — Product Owner Decisions Register

- **Tanggal Pembaruan:** 1 Desember 2026
- **Tujuan:** Mencatat secara transparan seluruh keputusan bisnis, komersial, regulasi, dan arsitektur yang **sudah diselesaikan** vs yang **masih memerlukan persetujuan Product Owner** sebelum dieksekusi.

---

## 1. Keputusan Prioritas 1 yang Sudah Diselesaikan & Diimplementasikan (1 Des 2026)

| ID | Keputusan | Tindakan yang Telah Diterapkan |
|---|---|---|
| **PO-01** | Perbaikan `ProductType` di `/products/new` (`FND-01`) | Mengganti `"COMPOSITE"` yang tidak valid menjadi `"MANUFACTURED"` + menambahkan `"SERVICE"` tanpa stok fisik. |
| **PO-02** | Anti Double-Deduction BOM (`FND-02`) | Memisahkan *pre-batched* (`PROD-` batch hasil `/produce`) vs *made-to-order* di `POST /api/sales`. |
| **PO-03** | Buku Kas Cash-Basis Murni (`FND-03`, `FND-04`) | `TEMPO` biasa/Laundry tidak mencatat kas masuk saat checkout (Laundry catat 1× saat pelunasan ambil); Katering catat DP saat checkout + tiap cicilan di `/catering-payment`. |
| **PO-04** | Produk Jasa `SERVICE` Non-Stok (`FND-11`) | `POST /api/sales` & `/products` mendukung produk `SERVICE` tanpa pemotongan batch/stok fiktif. |
| **PO-05** | Koreksi Pajak PP 55/2022 & Penghapusan Klaim SAK EMKM (`FND-05`) | Batas bebas Rp 500 juta hanya untuk `PERORANGAN` (WP OP); badge `"SAK EMKM Compliant"` dihapus; disclaimer PP 20/2026 & batasan data POS ditambahkan. |
| **PO-07** | Default Pajak & Costing Tenant/Outlet Baru (`FND-14`) | Default aman opt-in `taxType: NONE, 0%`, `serviceChargeRate: 0%`, `FEFO` otomatis untuk `PHARMACY`, `DIRECT_SERVE` untuk non-KDS; ditambah snapshot pajak historis di `Sale`. |

---

## 2. Keputusan Komersial, Regulasi & Arsitektur yang Masih Membutuhkan Persetujuan PO

| ID | Topik | Konteks & Risiko | Opsi untuk Product Owner |
|---|---|---|---|
| **POD-01** | **Model Onboarding & Self-Serve Free Trial** | Saat ini `/api/auth/register` diblokir (403) dan onboarding tenant dilakukan *sales-assisted* via Super Admin (`/platform/owners`). | A) Pertahankan *sales-assisted* + ubah copy marketing agar tidak menjanjikan self-serve trial 14 hari.<br>B) Aktifkan self-serve onboarding + status `TRIAL` + cron auto-suspend/grace period + halaman `/billing` tenant. |
| **POD-02** | **Kebijakan Komersial Paket, Harga & Grace Period** | Harga paket, durasi trial, kebijakan downgrade (saat outlet/user melebihi batas paket baru), dan grace period sebelum read-only belum ditetapkan resmi. | Tetapkan tabel harga komersial resmi, durasi grace period (mis. 7/14 hari), dan aturan soft-lock saat downgrade (tanpa hapus data). |
| **POD-03** | **Validasi Konsultan Pajak Terdaftar (PP 20/2026 & Perda Daerah)** | PP 20/2026 mengubah kelayakan PPh Final 0,5% untuk badan usaha (CV/Firma/PT) dan setiap Pemda punya threshold omzet PBJT berbeda (mis. Pekanbaru Rp 15jt/bln). | Lakukan review hukum singkat dengan konsultan pajak untuk teks edukasi/disclaimer pada `/settings` dan `/finance/tax`. |
| **POD-04** | **Migrasi 5 Kolom `@unique` Global ke Composite Per-Tenant (`FND-06`)** | `Outlet.code`, `RestaurantTable.tableNo`, `ProductBatch.batchNumber`, `LaundryJobOrder.jobCode`, dan `StockTransfer.transferNumber` masih `@unique` global di DB. | Jadwalkan jendela migrasi terkoordinasi untuk mengganti constraint menjadi `@@unique([storeId, ...])` demi skalabilitas multi-tenant penuh. |
| **POD-05** | **Ruang Lingkup Bot Telegram AI (`FND-07`)** | Saat ini singleton global milik `SUPER_ADMIN` yang membaca lintas tenant. | A) Tegaskan khusus internal operator platform.<br>B) Refactor skema multi-tenant (`storeId` per bot) sebagai fitur add-on Pro/Enterprise. |
| **POD-06** | **Roadmap Fitur POS & Inventory Tahap Berikutnya** | Hold/Resume Bill (open bill F&B), Split Payment (Tunai+QRIS), Pelunasan Piutang `TEMPO` umum (AR), Pembelian Kredit/PO Supplier (AP), Konversi Multi-Satuan (dus→pcs), dan QR Self-Order write (saat ini read-only katalog `KD-P1`). | Tentukan urutan prioritas rilis (Q1–Q2) berdasarkan segmen klien utama pertama KADAI. |
| **POD-07** | **Akses Manajemen Staf oleh `MANAGER` (`FND-09`)** | API `/api/users` mengizinkan `MANAGER`, tetapi UI manajemen staf berada di `/settings` yang khusus `ADMIN`. | A) Pisahkan halaman `/users` untuk `ADMIN` + `MANAGER`.<br>B) Batasi `/api/users` hanya `ADMIN`. |
| **POD-08** | **Infrastruktur Produksi Multi-Instance** | Rate limiter in-memory (`security.ts`) & penyimpanan gambar lokal (`public/uploads/products/`). | Sebelum horizontal scaling (>1 container), migrasikan ke Redis rate-limiter dan Object Storage (S3/R2/MinIO). |
