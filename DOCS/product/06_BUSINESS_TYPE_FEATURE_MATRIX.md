# 06 — Business Type & Industry-Specific Logic Matrix

KADAI mendefinisikan **9 `BusinessType`** secara resmi di `kasir-pro/prisma/schema.prisma` dan `kasir-pro/src/lib/business-catalog.ts`. Dokumen ini memetakan dengan tepat perbedaan fitur nyata di kode sumber antara kesembilan jenis usaha tersebut — **tanpa mengasumsikan fitur yang tidak ditemukan di kode**.

---

## 1. Daftar 9 Jenis Usaha dalam Codebase (`src/lib/business-catalog.ts`)

| Kategori (`BUSINESS_CATEGORIES`) | `BusinessType` Enum | Label Indonesia di UI | Mode Pajak Saran (`taxMode`) | Contoh Klaster Demo (`demo-seeder.ts`) |
|---|---|---|---|---|
| **Makanan & Minuman (`FNB`)** | `FNB_CAFE` | Kafe & Kedai Kopi | `PB1` | Ruang Temu Coffee & Eatery |
| **Makanan & Minuman (`FNB`)** | `FNB_RESTAURANT` | Restoran & Rumah Makan | `PB1` | Resto Rasa Nusantara Multi-Cabang |
| **Makanan & Minuman (`FNB`)** | `FNB_WARUNG` | Warung & Kedai Cepat Saji | `PB1` | Bakso & Mie Ayam Mas Sigit Solo |
| **Makanan & Minuman (`FNB`)** | `CATERING` | Catering & Produksi Pesanan | `PPN` | *(Belum ada klaster seeder khusus Catering)* |
| **Ritel & Distribusi Barang (`RETAIL`)** | `RETAIL` | Toko Ritel & Kelontong | `PPN` | Toko Sembako Berkah Jaya |
| **Ritel & Distribusi Barang (`RETAIL`)** | `BUILDING_SUPPLY` | Toko Bangunan & Material | `PPN` | TB Surya Abadi Material & Alat Teknik |
| **Layanan & Jasa (`SERVICE`)** | `SERVICE` | Bisnis Jasa, Salon & Barbershop | `PPN` | Gentlemen & Co. Barbershop; GlowAura Clinic |
| **Layanan & Jasa (`SERVICE`)** | `LAUNDRY` | Laundry Kiloan & Satuan | `PPN` | KADAI Clean & Fresh Laundry |
| **Kesehatan & Farmasi (`HEALTH`)** | `PHARMACY` | Apotek & Alat Kesehatan | `PPN` | Apotek Sehat Medika & Alkes |

*(Catatan: "Grocery", "Coffee shop", dan "Fashion" pada umumnya tidak memiliki enum sendiri; masing-masing dipetakan ke `RETAIL`, `FNB_CAFE`, dan `RETAIL` sesuai kebutuhan.)*

---

## 2. Matriks Perbandingan Fitur Antar-Jenis Usaha

Dari **18 modul** di `MODULES` (`src/lib/business-catalog.ts:94-213`), **14 modul bersifat universal** (`dashboard`, `pos`, `sales`, `shifts`, `products`, `inventory`, `customers`, `suppliers`, `finance`, `tax`, `reports`, `outlets`, `units`, `settings`) dan **4 modul bersifat kondisional per jenis usaha**:

| Fitur / Modul / Perilaku | `FNB_CAFE` | `FNB_RESTAURANT` | `FNB_WARUNG` | `CATERING` | `RETAIL` | `BUILDING_SUPPLY` | `SERVICE` | `LAUNDRY` | `PHARMACY` |
|---|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|
| **14 Modul Universal** (POS, Sales, Shifts, Produk, Inv, CRM, Supplier, Finance, Tax, Reports, Outlets, Units, Settings) | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| **Meja & QR Showcase** (`/tables`, `/order/[token]`, `/api/tables`) | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| **KDS Dapur & Bar** (`/kds`, `/api/kds`) | ✅ | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ |
| **Catering Booking, DP & Cicilan** (`/catering`, `/api/sales/[id]/catering-*`) | ❌ | ❌ | ❌ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ |
| **Laundry Work Order, Rak & `/lacak/[token]`** (`/laundry`, `/api/laundry/*`) | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | ❌ |
| **Opsi `Dine-In` + Pilih Meja di Checkout POS** | ✅* | ✅* | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| **Saran Peran Khusus (`suggestedRoles` di Katalog)** | +KITCHEN | +KITCHEN | +KITCHEN | +KITCHEN | Non-Kitchen | Non-Kitchen | +Kasir/Mgr | +INVENTORY | +INVENTORY |
| **Mode Pajak Referensi (`taxMode` di Katalog)** | `PB1` | `PB1` | `PB1` | `PPN` | `PPN` | `PPN` | `PPN` | `PPN` | `PPN` |
| **Metode Costing HPP Aktual Default di DB** | `FIFO`** | `FIFO`** | `FIFO`** | `FIFO`** | `FIFO`** | `FIFO`** | `FIFO`** | `FIFO`** | `FIFO`** |
| **Workflow Khusus Industri (Mis. Resep Dokter/Konversi Satuan Toko Bangunan)** | BOM standar | BOM standar | BOM standar | BOM + Jadwal Acara | Batch FIFO/FEFO | Belum ada konversi unit/kirim material | Belum ada jadwal booking kursi/komisi kapster | Work order kiloan/satuan + rak | Belum ada nomor resep dokter/aturan obat keras |

*Keterangan matriks:*
- **(*)** Di UI `CheckoutDialog` (`src/components/pos/checkout-dialog.tsx`), `DINE_IN` (beserta pilihan meja) hanya ditawarkan bila bisnis memiliki akses `tables` (`FNB_CAFE`, `FNB_RESTAURANT`), namun di backend `POST /api/sales` **belum menolak `orderType: "DINE_IN"` untuk non-restoran** (hanya `tableId` yang dicek kepemilikannya).
- **(**)** Secara default pada `schema.prisma`, `Store.taxType = "PB1_10"` (`10%`) dan `Outlet.taxType = "PB1_10"` (`10%`), `Outlet.costingMethod = "FIFO"`, `Outlet.kitchenWorkflow = "DIRECT_SERVE"`. Pengaturan ini **tidak otomatis disesuaikan** oleh pembuat toko di `POST /api/platform/owners` berdasarkan `businessType` (sehingga toko `PHARMACY` baru atau `RETAIL` baru tetap lahir dengan default `PB1_10` + `FIFO` + `serviceChargeRate = 5%` kecuali diubah manual di `/outlets`!).

---

## 3. Bagaimana Pembatasan Diterapkan: Frontend vs Backend

| Titik Pembatasan | Mekanisme Frontend | Mekanisme Backend |
|---|---|---|
| **Halaman `/tables` & `/api/tables`** | Disembunyikan dari `sidebar.tsx` & `bottom-tab.tsx` oleh `getVisibleNavigationGroups(role, businessType)` | `src/proxy.ts` memblokir halaman (redirect `?modul=tidak-tersedia`) dan memblokir `/api/tables` (`403` JSON). Di `checkout-dialog.tsx`, list meja tidak dimuat jika tidak ada modul `tables`. |
| **Halaman `/kds` & `/api/kds`** | Disembunyikan dari sidebar & bottom-tab jika bukan `FNB_*` atau `CATERING` | `src/proxy.ts` memblokir halaman & `/api/kds` (`403`) + `plan-limits.ts` mengecek flag `limits.kds` pada paket langganan. |
| **Halaman `/catering` & API `/api/sales/[id]/catering-*`** | Disembunyikan dari navigasi jika `businessType !== "CATERING"` | `src/proxy.ts` memblokir halaman & `/api/sales/*/catering-*` (`403`); ditambah `POST /api/sales` baris 728 menolak `isCatering: true` dengan `403` bila `store.businessType !== "CATERING"`. |
| **Halaman `/laundry` & `/api/laundry/jobs`** | Disembunyikan dari navigasi jika `businessType !== "LAUNDRY"` | `src/proxy.ts` memblokir halaman `/laundry` dan API `/api/laundry` + `/api/laundry/jobs` dengan `403`. *(Catatan: `/lacak/[token]` dan `/api/laundry/track` tetap publik agar pelanggan selalu bisa melacak resi.)* |
| **Unit Hints (`unitHint` per industri)** | Ditampilkan hanya sebagai keterangan saat onboarding di `/platform/owners` atau placeholder form `/products/new` | `Unit` di database (`pcs`, `kg`, `botol`, `box`, `karung`, `kotak`) tersedia identik untuk semua jenis usaha. |
| **Perbedaan Tampilan / Laporan / Inventory** | Teks label pajak di struk & `/finance/tax` menyesuaikan `taxType` aktual toko/outlet (`PB1` vs `PPN` vs `Bebas Pajak`). Tampilan `/products` & `/inventory` sama untuk seluruh jenis usaha. | Endpoint `/api/products`, `/api/inventory`, `/api/reports`, `/api/dashboard/*`, dan `/api/finance/*` menggunakan logika seragam untuk semua `businessType`. |

---

## 4. Perbedaan Fitur Khusus Industri: Klaim vs Realitas Codebase

Untuk menjaga kejujuran produk bagi Product Owner, berikut kondisi aktual fitur per industri dibandingkan ekspektasi umum industri terkait:

1. **Restoran & Kafe (`FNB_RESTAURANT`, `FNB_CAFE`, `FNB_WARUNG`)**:
   - **Tersedia Penuh**: BOM Resep, HPP FIFO bahan baku, KDS Kitchen & Bar, QR Showcase menu meja (`FNB_CAFE`/`FNB_RESTAURANT`), Service Charge, PB1 10%, pembulatan Rp 100.
   - **Belum Tersedia**: Split bill / gabung meja / pindah meja, modifier menu bertingkat (*extra shot*, *less ice*, tingkat kepedasan terstruktur selain kolom teks catatan per item di KDS JSON), serta pengiriman self-order QR langsung ke antrean kasir/KDS (`POST /api/order` diset `403`).
2. **Catering (`CATERING`)**:
   - **Tersedia Penuh**: Kalender/tanggal acara, jadwal pengiriman, DP dan pelunasan bertahap (`CateringPayment`), workflow `BOOKED -> CONFIRMED -> IN_PRODUCTION -> DELIVERED -> COMPLETED`.
   - **Belum Tersedia**: Pengurangan bahan baku pada H-1 produksi (stok dipotong saat order dibuat), penjadwalan pengemasan/kurir terintegrasi.
3. **Laundry (`LAUNDRY`)**:
   - **Tersedia Penuh**: Order kiloan/satuan, penanda rak penyimpanan, tracking publik token 20-hex atau resi+HP, pelunasan saat pengambilan, pesan WA status cucian.
   - **Belum Tersedia**: Penimbangan timbangan digital serial otomatis, cetak tag barcode baju anti-air per potong, manajemen mesin cuci.
4. **Apotek (`PHARMACY`)**:
   - **Tersedia**: Batch tracking dengan tanggal kedaluwarsa (`expiryDate`), deteksi kadaluwarsa `< 7 hari` & `<= 30 hari` di `/inventory`, metode urutan jual `FEFO` (harus dipilih per outlet di `/outlets`).
   - **Belum Tersedia**: Nomor izin apoteker/SIA pada struk, input nomor resep dokter/nama pasien, racikan puyer di POS (selain BOM standar), pembatasan golongan obat keras/psikotropika, aturan PPN atas obat tertentu vs OTC.
5. **Toko Bangunan (`BUILDING_SUPPLY`) & Retail (`RETAIL`)**:
   - **Tersedia**: Barcode scan instan di POS, harga multi-batch, metode piutang/bon `TEMPO` (wajib nama pemborong/pelanggan), transfer antar toko-gudang.
   - **Belum Tersedia**: Konversi multi-satuan otomatis (mis. beli 1 dus/sak = jual 50 kg/pcs), manajemen surat jalan pengiriman truk bangunan, sistem pelunasan bertahap & limit piutang bon mandor (`TEMPO` hanya lunas/bon di checkout tanpa modul penagihan piutang di dashboard!).
6. **Jasa, Salon & Barbershop (`SERVICE`)**:
   - **Tersedia**: Transaksi POS cepat & layanan CRM pelanggan.
   - **Belum Tersedia**: Sistem reservasi jadwal/booking jam kursi/dokter, pemilihan nama kapster/terapis per item di POS, perhitungan otomatis komisi kapster/dokter, maupun bypass stok batch otomatis untuk `ProductType.SERVICE` (produk jasa tetap memerlukan 1 `ProductBatch` agar memiliki harga jual dan `remainingQty > 0`!).
