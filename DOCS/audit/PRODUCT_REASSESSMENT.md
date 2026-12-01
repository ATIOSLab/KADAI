# KADAI — Master Product Reassessment Report (Before vs After)

- **Tanggal Audit & Reengineering:** 1 Desember 2026
- **Cakupan:** Reassessment produk menyeluruh (Konsep Bisnis, Arsitektur 4 Lapisan, Capability Engine, Core POS, Produk, Inventori, Pajak & Regulasi RI, Buku Kas, Navigasi, Multi-Tenancy, dan UI/UX).

---

## 1. Ringkasan Kondisi KADAI Sebelum Reassessment (AS-IS Awal)
KADAI secara teknis sudah memiliki fondasi rekayasa yang kuat (Next.js 16, Prisma PostgreSQL, transaksi `Serializable`, idempotensi per-tenant, RBAC 7 peran, dan 450+ test regresi). Namun dari sudut pandang **konsep produk SaaS POS komersial**, ditemukan 7 masalah konseptual mendasar:

1. **Kompleksitas Enterprise Dipaksakan ke UMKM Sederhana:** Warung kecil melihat menu `"Produk & Resep (BOM)"`, `"Persediaan & Multi-Batch"`, `"Shift & Rekonsiliasi Kas"`, `"Pajak & SAK EMKM"`, `"Transfer Stok Antar Cabang"`, dan tier loyalitas `BRONZE/SILVER/GOLD/PLATINUM` secara paksa.
2. **Default Pajak Berbahaya untuk Tenant/Outlet Baru (`FND-14`):** `Outlet` memiliki default `PB1_10 (10%)` + `serviceChargeRate (5%)` + `RETAIL_BOOTH`, sehingga toko ritel/apotek/warung Non-PKP baru berisiko memungut pajak restoran 10% + service 5% secara tidak sah.
3. **Klaim Kepatuhan Akuntansi & Pajak Tidak Akurat (`FND-05`):** Halaman `/finance/tax` memasang badge `"SAK EMKM Compliant"` tanpa Neraca & CALK, serta memberikan pembebasan PPh Rp 500 juta (khusus WP Orang Pribadi) kepada PT/CV.
4. **Cacat Integritas Kas & Stok pada Alur Khusus (`FND-01`, `FND-02`, `FND-03`, `FND-04`, `FND-11`):**
   - Form `/products/new` mengirim `"COMPOSITE"` yang ditolak backend (400).
   - Produk `MANUFACTURED` yang diproduksi via `/produce` terpotong bahan bakunya dua kali saat checkout.
   - Produk jasa (`SERVICE`) wajib stok fisik fiktif agar bisa dijual.
   - Penjualan `TEMPO` (termasuk Laundry & Katering) mencatat 100% kas masuk saat checkout sehingga Laundry `TEMPO` tercatat 2× dan cicilan Katering tidak tercatat di Buku Kas.
5. **Kontrol Fitur Masih Terikat Kaku ke `BusinessType`:** Tidak ada toggle kapabilitas modular per tenant (`Store.featureConfig`) yang terintegrasi dengan entitlement paket di backend & frontend.
6. **Ketidakkonsistenan UI/UX & Lebar Halaman:** Sebagian halaman memakai `max-w-5xl`/`max-w-7xl` sempit sementara halaman lain full-width; istilah Bahasa Inggris/jargon (`Enterprise Pipeline`, `Multi-Batch`, `Ledger`) bercampur.
7. **Status Langganan UI Tidak Selaras Enum DB (`FND-13`):** Filter `/platform/subscriptions` memuat `TRIAL`/`SUSPENDED` yang tidak ada pada `SubscriptionStatus`.

---

## 2. Perubahan Bisnis & Arsitektur yang Diimplementasikan (TO-BE Aktif)
1. **Capability-Based Architecture (`src/lib/capabilities.ts`, `src/lib/tenant-capabilities.ts`, `Store.featureConfig`):**
   - Memisahkan `BusinessType` (preset awal) × `SubscriptionPlan.limits` (ceiling paket) × `Store.featureConfig` (pilihan pemilik di `/settings`) × `Role` × `Outlet`.
   - Warung (`FNB_WARUNG`) kini ringan secara default (tanpa KDS, Meja, BOM, Shift wajib, Loyalitas, atau Pajak otomatis).
   - Penegakan backend aktif di `/api/kds`, `/api/tables`, `/api/inventory/transfers`, dan dispatch KDS di `/api/sales`.
2. **Core POS, Katalog & Inventori yang Benar Secara Bisnis:**
   - `SERVICE` bebas stok fisik; `MANUFACTURED` memisahkan *pre-batched* (`PROD-`) vs *made-to-order*; `/products/new` mengirim `MANUFACTURED`/`SERVICE` valid; tombol BOM disembunyikan jika `recipeBom` nonaktif.
3. **Buku Kas Cash-Basis Murni:**
   - `TEMPO` biasa & Laundry `TEMPO` tidak mencatat kas masuk saat checkout (pelunasan Laundry dicatat 1× saat ambil); Katering mencatat DP saat checkout + tiap cicilan di `/catering-payment`.
4. **Arsitektur Pajak Transaksi yang Jujur & Sesuai Regulasi RI:**
   - Default aman opt-in `NONE / 0% / 0%` di `schema.prisma`, `validators/outlet.ts`, dan `POST /api/platform/owners`.
   - Snapshot pajak historis (`taxTypeSnapshot`, `taxRateSnapshot`, `taxInclusiveSnapshot`, `serviceChargeRateSnapshot`) disimpan pada setiap `Sale`.
   - Opsi regulasi akurat (PBJT UU HKPD 1/2022, PPN 11% efektif PMK 131/2024, PPN 12% mewah) + Simulator Struk Kasir + Audit Log perubahan di `/settings`.
   - Penghapusan badge `"SAK EMKM Compliant"`, perbaikan batas Rp 500jt khusus `PERORANGAN`, serta catatan PP 20/2026 di `/finance/tax`.
5. **Navigasi Progresif, Terminologi Sederhana & Lebar Halaman Konsisten:**
   - Menu sidebar & mobile drawer otomatis menyembunyikan fitur nonaktif; istilah disederhanakan (`Produk`, `Persediaan`, `Satuan`, `Pemasok`, `Pelanggan`, `Penjualan`, `Shift Kasir`, `Buku Kas`, `Rekap Pajak`, `Cabang`, `Pengaturan`); tier loyalitas di `/customers` hanya tampil bila `customerLoyalty` aktif; seluruh halaman daftar/master kini seragam full-width.
