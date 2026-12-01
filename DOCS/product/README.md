# Dokumentasi Bisnis & Sistem As-Is — KADAI

> **Sifat Dokumen:** Dokumentasi kondisi aktual (*as-is*) berdasarkan pembacaan dan verifikasi langsung seluruh source code pada `D:\Aplikasi\KADAI\kasir-pro` (branch `refinement/product-refinement-20261123`), skema database Prisma, migrasi, skrip seed/infrastruktur, laporan audit/verifikasi sebelumnya, serta hasil eksekusi test suite aktual.  
> **Tanggal Penyusunan:** 2026-12-01  
> **Lokasi Direktori:** `docs/product/` (pada filesystem Windows NTFS terletak di `D:\Aplikasi\KADAI\DOCS\product\`, sejajar dengan folder `DOCS/audit/` dan `DOCS/refinement/`).

---

## Ringkasan Eksekutif

**KADAI** (`kadai-operating-system` v1.0.0) adalah aplikasi web SaaS POS (*Point of Sale*) multi-tenant dan multi-vertikal untuk pasar Indonesia yang dibangun di atas **Next.js 16.4.5 (App Router)**, **React 19.2.4**, **Prisma 6.19.3**, dan **PostgreSQL**. Sistem dirancang untuk menangani 9 jenis usaha dalam 4 kategori (F&B, Ritel, Jasa, Kesehatan) melalui satu codebase terpadu dengan mekanisme:

1. **Multi-Tenancy & Multi-Outlet**: Satu `Store` (tenant) dapat memiliki satu atau banyak `Outlet` (cabang/gudang/dapur pusat) dan banyak `User` dengan 7 peran RBAC (`SUPER_ADMIN` khusus platform + 6 peran tenant).
2. **Operasional POS & Inventori Batch**: Mendukung perhitungan harga berjenjang per batch, metode costing `FIFO`, `FEFO`, dan `AVERAGE`, BOM (*Bill of Materials* / resep bahan baku), produksi batch, stock adjustment/opname, serta transfer stok antar-cabang (`DRAFT` / `IN_TRANSIT` -> `RECEIVED` / `CANCELLED`).
3. **Vertikal Khusus**: Meja & QR Menu Mandiri (*katalog-only* pada `/order/[token]`), KDS (*Kitchen Display System*) multi-stasiun (`KITCHEN`/`BAR`), Manajemen Booking & Cicilan Catering (`/catering`), serta Work Order Laundry & Pelacakan Publik (`/laundry`, `/lacak/[token]`).
4. **Kontrol Kas, Buku Kas & Pajak RI**: Rekonsiliasi Shift Kasir (*Z-Report* bernomor urut dengan deteksi *late void* & *reprintCount*), Buku Kas Tunggal (*single-entry cashbook*) berbasis `FinanceEntry`, serta rekap Pajak PB1/PPN dan estimasi PPh Final UMKM 0,5% (PP 55/2022).
5. **Fondasi Komersial SaaS**: Paket berlangganan 4 tier (`FREE`, `STARTER`, `PRO_BUSINESS`, `ENTERPRISE`), penegakan kuota (`maxOutlets`, `maxUsers`, `maxProducts`, `maxSku`, feature flags), tagihan (`PaymentInvoice`), integrasi webhook Midtrans/Xendit, mekanisme refund reversal, demo lead capture, program referral/komisi 20%, serta bot Telegram AI platform global.

---

## Panduan Membaca Berdasarkan Peran Pembaca

| Peran Pembaca | Urutan Baca yang Disarankan |
|---|---|
| **Product Owner / Founder** | [00_PRODUCT_OVERVIEW.md](./00_PRODUCT_OVERVIEW.md) → [06_BUSINESS_TYPE_FEATURE_MATRIX.md](./06_BUSINESS_TYPE_FEATURE_MATRIX.md) → [15_IMPLEMENTATION_STATUS.md](./15_IMPLEMENTATION_STATUS.md) → [17_BUSINESS_LOGIC_FINDINGS.md](./17_BUSINESS_LOGIC_FINDINGS.md) → [18_PRODUCT_OWNER_DECISIONS.md](./18_PRODUCT_OWNER_DECISIONS.md) |
| **Business / System Analyst** | [01_MODULE_FEATURE_INVENTORY.md](./01_MODULE_FEATURE_INVENTORY.md) → [02_BUSINESS_LOGIC_DOCUMENTATION.md](./02_BUSINESS_LOGIC_DOCUMENTATION.md) → [03_BUSINESS_RULES_REGISTER.md](./03_BUSINESS_RULES_REGISTER.md) → [04_BUSINESS_WORKFLOWS.md](./04_BUSINESS_WORKFLOWS.md) → [13_STATUS_LIFECYCLE.md](./13_STATUS_LIFECYCLE.md) |
| **Solution Architect / Principal Engineer** | [05_ROLE_PERMISSION_MATRIX.md](./05_ROLE_PERMISSION_MATRIX.md) → [08_POS_TRANSACTION_LOGIC.md](./08_POS_TRANSACTION_LOGIC.md) → [09_INVENTORY_LOGIC.md](./09_INVENTORY_LOGIC.md) → [10_FINANCIAL_CALCULATIONS.md](./10_FINANCIAL_CALCULATIONS.md) → [12_DATABASE_RELATIONSHIPS.md](./12_DATABASE_RELATIONSHIPS.md) |
| **Finance / Tax / QA Lead** | [10_FINANCIAL_CALCULATIONS.md](./10_FINANCIAL_CALCULATIONS.md) → [11_DASHBOARD_KPI_REPORTS.md](./11_DASHBOARD_KPI_REPORTS.md) → [14_VALIDATION_EDGE_CASES.md](./14_VALIDATION_EDGE_CASES.md) → [16_PREVIOUS_CHANGES_REVIEW.md](./16_PREVIOUS_CHANGES_REVIEW.md) → [19_CODEBASE_COVERAGE.md](./19_CODEBASE_COVERAGE.md) |

---

## Indeks Lengkap Dokumen (21 Berkas)

| No | Nama Berkas | Fokus Pembahasan |
|---|---|---|
| 0 | [README.md](./README.md) | Indeks navigasi, ringkasan eksekutif, dan konvensi klasifikasi status |
| 1 | [00_PRODUCT_OVERVIEW.md](./00_PRODUCT_OVERVIEW.md) | Gambaran produk KADAI, arsitektur entitas SaaS, target pengguna, dan alur operasional |
| 2 | [01_MODULE_FEATURE_INVENTORY.md](./01_MODULE_FEATURE_INVENTORY.md) | Inventori seluruh modul, submodul, pengaturan, dan fitur tersembunyi beserta referensi file |
| 3 | [02_BUSINESS_LOGIC_DOCUMENTATION.md](./02_BUSINESS_LOGIC_DOCUMENTATION.md) | Dokumentasi business logic komprehensif seluruh domain A–U |
| 4 | [03_BUSINESS_RULES_REGISTER.md](./03_BUSINESS_RULES_REGISTER.md) | Daftar aturan bisnis terindeks (`BR-001` dst.) beserta penegak dan lokasi kode |
| 5 | [04_BUSINESS_WORKFLOWS.md](./04_BUSINESS_WORKFLOWS.md) | Alur proses bisnis end-to-end dengan diagram Mermaid |
| 6 | [05_ROLE_PERMISSION_MATRIX.md](./05_ROLE_PERMISSION_MATRIX.md) | Matriks RBAC 7 peran, hak halaman & API, PIN supervisor, dan isolasi tenant/outlet |
| 7 | [06_BUSINESS_TYPE_FEATURE_MATRIX.md](./06_BUSINESS_TYPE_FEATURE_MATRIX.md) | Perbandingan 9 jenis usaha, pembatasan frontend vs backend, dan celah implementasi |
| 8 | [07_SAAS_SUBSCRIPTION_LOGIC.md](./07_SAAS_SUBSCRIPTION_LOGIC.md) | Paket langganan, harga, limit, trial/demo, invoice, webhook, refund, referral, Super Admin |
| 9 | [08_POS_TRANSACTION_LOGIC.md](./08_POS_TRANSACTION_LOGIC.md) | Alur POS kasir end-to-end, hold/split/credit/void, receipt browser & ESC/POS |
| 10 | [09_INVENTORY_LOGIC.md](./09_INVENTORY_LOGIC.md) | Sumber kebenaran stok batch, FIFO/FEFO/AVERAGE, opname, transfer, BOM/produksi, konkurensi |
| 11 | [10_FINANCIAL_CALCULATIONS.md](./10_FINANCIAL_CALCULATIONS.md) | Seluruh rumus harga, diskon, pajak, HPP, laba kotor, shift, valuasi & simulasi angka |
| 12 | [11_DASHBOARD_KPI_REPORTS.md](./11_DASHBOARD_KPI_REPORTS.md) | Rumus KPI dashboard, laporan, pajak SAK EMKM, buku kas, timezone & redaksi data |
| 13 | [12_DATABASE_RELATIONSHIPS.md](./12_DATABASE_RELATIONSHIPS.md) | ERD & relasi 35 model & 35 enum Prisma, constraint unik per-tenant vs global |
| 14 | [13_STATUS_LIFECYCLE.md](./13_STATUS_LIFECYCLE.md) | Siklus hidup & state machine seluruh entitas berstatus |
| 15 | [14_VALIDATION_EDGE_CASES.md](./14_VALIDATION_EDGE_CASES.md) | Validasi Zod, aturan edge case, retry konkurensi, keamanan, upload, & katalog error code |
| 16 | [15_IMPLEMENTATION_STATUS.md](./15_IMPLEMENTATION_STATUS.md) | Klasifikasi status implementasi aktual tiap fitur & perbandingan terhadap klaim marketing |
| 17 | [16_PREVIOUS_CHANGES_REVIEW.md](./16_PREVIOUS_CHANGES_REVIEW.md) | Review riwayat git, perubahan uncommitted, Wave 1/Wave 2, & Audit Remediation (A/B/C) |
| 18 | [17_BUSINESS_LOGIC_FINDINGS.md](./17_BUSINESS_LOGIC_FINDINGS.md) | Temuan ketidakkonsistenan, kontradiksi UI-backend, risiko akuntansi, & potensi bug |
| 19 | [18_PRODUCT_OWNER_DECISIONS.md](./18_PRODUCT_OWNER_DECISIONS.md) | Daftar keputusan bisnis & arsitektur yang menunggu konfirmasi Product Owner |
| 20 | [19_CODEBASE_COVERAGE.md](./19_CODEBASE_COVERAGE.md) | Bukti cakupan pembacaan codebase (`312` src, `65` tests, `33` migrations) & hasil tes terkini |

---

## Konvensi Klasifikasi Status Implementasi

Setiap fitur dalam dokumentasi ini diklasifikasikan secara ketat sesuai fakta kode:

| Label | Makna |
|---|---|
| `IMPLEMENTED & VERIFIED` | Terimplementasi penuh pada UI + API + DB dan terverifikasi oleh test suite / pemeriksaan langsung |
| `IMPLEMENTED` | Terimplementasi penuh pada codebase sesuai kontrak saat ini |
| `PARTIALLY IMPLEMENTED` | Sebagian fitur berjalan (mis. backend ada tanpa UI penuh, atau hanya kasus tertentu yang ditangani) |
| `UI ONLY` | Elemen tampilan/pilihan ada di antarmuka namun tidak memiliki alur backend penuh / belum tersambung |
| `BACKEND ONLY` | Endpoint, helper, atau skema database tersedia tanpa antarmuka pengguna khusus |
| `MOCK / PLACEHOLDER` | Masih berupa data/teks statis, placeholder konfigurasi, atau stub |
| `NOT IMPLEMENTED` | Tidak ditemukan pada codebase (meski mungkin disebut di dokumen blueprint/marketing) |
| `POTENTIAL ISSUE` | Berfungsi sebagian atau penuh, tetapi mengandung risiko logika bisnis, inkonsistensi UI-backend, atau celah akuntansi |
