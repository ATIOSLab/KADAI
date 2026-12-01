# KADAI — Benchmarking Produk POS Indonesia & Internasional

- **Tanggal Akses & Riset:** 1 Desember 2026
- **Tujuan:** Memahami praktik industri POS komersial (fitur inti, modul pendukung, fitur khusus industri, arsitektur konfigurasi, pajak, onboarding UMKM) untuk menajamkan positioning KADAI — **bukan** menyalin seluruh fitur kompetitor.

---

## 1. Benchmark POS Indonesia

| Produk | Sumber / Referensi | Target Utama | Kekuatan & Praktik Operasional Kunci | Relevansi terhadap KADAI |
|---|---|---|---|---|
| **Moka POS** | `mokapos.com`, ulasan ekosistem POS Indonesia (`mas-software.com`, `pashaaldoblog.com`, akses 1 Des 2026) | Kafe, restoran, ritel modern | UI kasir sangat ramah pengguna; pemisahan pajak (PBJT/PPN) & service charge jelas di struk; manajemen meja & resep (BOM) modular untuk F&B. | Validasi bahwa pajak & service charge harus konfigurabel dan terpisah jelas; KDS & BOM khusus F&B, tidak dipaksakan ke warung/ritel. |
| **Majoo** | `majoo.id`, ulasan POS modular (`jubelio.com`, `mas-software.com`, akses 1 Des 2026) | UMKM berkembang, multi-outlet | Pendekatan paket berjenjang (*tiered pricing*) + modul opsional (kasir, inventori, karyawan, laporan, akuntansi dasar). | Validasi pemisahan tier langganan vs konfigurasi fitur agar UMKM mulai sederhana lalu berkembang tanpa migrasi platform. |
| **Kasir Pintar** | `kasirpintar.co.id`, ulasan UMKM (`bee.id`, `mas-software.com`, akses 1 Des 2026) | Warung, toko kelontong, UMKM mikro | Onboarding sangat cepat di perangkat terjangkau; stok esensial + peringatan stok menipis tanpa konfigurasi gudang kompleks; pengaturan pajak sederhana (opsional untuk Non-PKP). | Validasi bahwa `FNB_WARUNG` dan toko kecil KADAI wajib bebas dari kompleksitas BOM, multi-batch, shift wajib, maupun pajak otomatis. |
| **Qasir** | `qasir.id`, ulasan UMKM (`bee.id`, `mas-software.com`, akses 1 Des 2026) | Usaha mikro, kedai, pedagang harian | Kesederhanaan maksimal: langsung tambah produk dan berjualan dalam hitungan menit; fitur tambahan diaktifkan bertahap (*progressive disclosure*). | Menjadi acuan filosofi **"Simple by default, advanced when needed"** untuk KADAI Layer 1 (Core POS). |
| **Olsera** | `olsera.com`, ulasan POS hibrida (`pashaaldoblog.com`, akses 1 Des 2026) | Ritel & F&B menengah | Mendukung pajak per item/global serta pemisahan PBJT vs PPN; integrasi katalog/online store. | Validasi pemisahan label dan dasar pengenaan pajak PBJT vs PPN pada pengaturan bisnis. |
| **Pawoon** | `pawoon.com`, ulasan F&B (`pashaaldoblog.com`, akses 1 Des 2026) | Restoran, kafe, waralaba | Kuat pada operasional multi-outlet, laporan per cabang & konsolidasi, serta manajemen meja/dapur. | Validasi pola KADAI Multi-Outlet: pisahkan stok & laporan per cabang, tampilkan Transfer Stok hanya bila multi-outlet aktif. |
| **Accurate POS** | `accurate.id`, ulasan POS akuntansi (`mas-software.com`, akses 1 Des 2026) | Bisnis yang butuh akuntansi ketat | Memisahkan secara tegas aplikasi POS operasional dari mesin akuntansi penuh (Neraca, GL, CALK); pengaturan *tax-inclusive* vs *tax-exclusive* matang. | **Pelajaran kritis bagi KADAI:** POS tidak boleh mengklaim "SAK EMKM Compliant" bila belum punya Neraca & CALK. Buku Kas POS harus jujur berbasis kas riil (*cash-basis*). |
| **iSeller** | `isellercommerce.com`, ulasan omnichannel (`jubelio.com`, akses 1 Des 2026) | Ritel multi-varian & omnichannel | Pengelolaan SKU, varian, multi-gudang, dan pajak *inclusive/exclusive* yang rapi. | Referensi roadmap masa depan (varian matriks & PO lanjutan) sebagai modul opsional Layer 3, bukan beban default Layer 1. |

---

## 2. Benchmark POS Internasional

| Produk | Sumber / Referensi | Model Modularitas & Feature Toggle | Pola Onboarding & Checkout | Relevansi terhadap KADAI |
|---|---|---|---|---|
| **Square POS** | `squareup.com` (akses 1 Des 2026) | Core register ramping + hub fitur opsional (Restaurants, Retail, Appointments, Loyalty) yang dikontrol lewat toggle dashboard. | Benchmark global *low-friction onboarding*: mulai jualan dalam menit; checkout linear & cepat tanpa field wajib yang tidak relevan. | Acuan desain `Store.featureConfig` di KADAI: pemilik bisa mengaktifkan/menonaktifkan KDS, Shift, Loyalitas, Pajak dari `/settings`. |
| **Shopify POS** | `shopify.com` (akses 1 Des 2026) | Entitlement berdasarkan tier (`Lite` vs `Pro`) yang membatasi hak fitur lanjutan (peran staf kustom, multi-lokasi). | Cepat untuk ritel modern; kontrol batas paket ditegakkan di backend. | Acuan pemisahan tegas **Preset Jenis Usaha vs Tenant Config vs Subscription Entitlement Ceiling** di `src/lib/capabilities.ts`. |
| **Lightspeed** | `lightspeedhq.com` (akses 1 Des 2026) | Paket vertikal terpisah (Retail vs Restaurant) dengan modul inventori lanjutan dan loyalitas opsional. | *Guided onboarding* untuk bisnis menengah multi-cabang. | Memvalidasi kenapa satu platform KADAI bisa melayani banyak vertikal lewat kapabilitas modular tanpa memecah codebase. |
| **Toast POS** | `pos.toasttab.com` (akses 1 Des 2026) | Khusus hospitality: KDS routing per stasiun, manajemen meja, resep, dan split bill. | Spesialisasi tinggi F&B — namun terlalu kaku bagi non-F&B. | Memvalidasi bahwa fitur KDS, Meja, dan BOM hanya diaktifkan pada vertikal kuliner yang membutuhkan, bukan ritel/laundry/apotek. |
| **Loyverse** | `loyverse.com` (akses 1 Des 2026) | Core POS gratis & sangat ringan + add-on berbayar (Advanced Inventory, Employee Management). | Onboarding instan untuk UMKM & kafe kecil; kasir sangat cepat. | Memvalidasi pemisahan **Basic Inventory** vs **Advanced Inventory (Batch/Expiry/Transfer/BOM)**. |
| **Odoo POS** | `odoo.com` (akses 1 Des 2026) | Arsitektur modul independen (`pos_restaurant`, `pos_loyalty`, `pos_discount`) yang bisa dipasang/lepas; memisahkan jurnal akuntansi dari kasir. | Sangat fleksibel, namun berisiko terlalu kompleks jika semua modul aktif sejak hari pertama. | Peringatan nyata bagi KADAI: jangan aktifkan seluruh modul kompleks secara default kepada UMKM baru. |

---

## 3. Kesimpulan Positioning KADAI

1. **Positioning:** KADAI adalah **SaaS POS Modular untuk UMKM hingga Bisnis Multi-Cabang di Indonesia** — sepraktis **Qasir/Loyverse** pada hari pertama untuk warung/toko kecil, namun siap bertumbuh ke kapabilitas **Moka/Majoo/Square** (KDS, Resep BOM, FEFO Apotek, Order Laundry, Booking Katering, Multi-Cabang & Transfer Stok) secara progresif tanpa ganti sistem.
2. **Prinsip Kunci Hasil Riset:**
   - **Pajak & Loyalitas wajib opt-in** (bukan dipaksakan aktif default).
   - **Produk Jasa (`SERVICE`) tidak wajib stok fisik.**
   - **Metode pengeluaran fisik (FIFO/FEFO)** dibedakan jelas dari **metode penilaian HPP (FIFO/Weighted Average)** (`kliklogistics.co.id`, `foliopos.com`, `bosnetdis.com`, akses 1 Des 2026).
   - **Buku Kas POS ≠ Akuntansi Enterprise:** jangan mengklaim SAK EMKM penuh tanpa Neraca & CALK.
