# KADAI — Product Vision & Positioning

- **Versi:** 2.0 (Pasca Product Reassessment & Business Process Reengineering — 1 Desember 2026)
- **Website:** https://kadai.asia

## 1. Visi Produk
Menjadikan **KADAI** sebagai **platform SaaS Point of Sale (POS) modular paling jernih, akurat, dan mudah dipakai di Indonesia** — cukup sederhana untuk warung/toko tunggal yang baru mulai berjualan hari ini, sekaligus cukup tangguh untuk bisnis kuliner, ritel, apotek, laundry, katering, dan toko bangunan multi-cabang yang terus berkembang.

## 2. Filosofi Produk (Prinsip Pengambilan Keputusan)
1. **Simple by Default, Advanced When Needed:** Pengguna baru tidak boleh disambut kompleksitas BOM, multi-batch, tier loyalitas, shift wajib, atau pajak otomatis yang tidak mereka butuhkan.
2. **Capability-Based Modularity:** Jenis usaha memberikan *preset* awal yang cerdas, bukan kurungan kaku. Pemilik bisnis mengaktifkan/menonaktifkan fitur dalam batas paket langganan (*entitlement*).
3. **Financial & Regulatory Honesty:** Buku kas mencatat kas riil (*cash-basis*), pajak transaksi bersifat *opt-in* sesuai regulasi Indonesia (UU HKPD PBJT & PMK 131/2024 PPN), dan tidak ada klaim kepatuhan akuntansi formal (SAK EMKM) tanpa laporan keuangan lengkap.
4. **Single Source of Truth & Multi-Tenant Integrity:** Isolasi data antar-tenant ditegakkan di backend pada setiap query, mutasi, dan endpoint API.

## 3. Target Pasar & Persona Pengguna
| Segmen | Contoh Usaha | Kebutuhan Utama (Hari ke-1) | Kapabilitas Opsional Saat Tumbuh |
|---|---|---|---|
| **UMKM Mikro / Warung** | Warung makan, kedai kopi, toko kelontong | Kasir cepat, katalog produk, stok sederhana, laporan omzet harian | Shift kasir, pelanggan, buku kas, KDS |
| **F&B Menengah** | Kafe, restoran keluarga, cloud kitchen | Kasir, meja & QR, layar dapur (KDS), resep bahan baku (BOM) | Multi-cabang, transfer stok, PBJT & service charge, loyalitas |
| **Ritel & Toko Bangunan** | Minimarket, grosir sembako, toko material | Barcode, pemasok, restock, stok, HPP, penjualan tempo | Multi-cabang, transfer stok, PPN PKP, batch/expired |
| **Farmasi / Perishable** | Apotek, toko alkes, pangan olahan | Pelacakan batch & kedaluwarsa (FEFO), restock, stok menipis | Multi-cabang, PPN PKP, laporan HPP |
| **Jasa & Laundry** | Laundry kiloan/satuan, barbershop, bengkel | Produk jasa tanpa stok fisik, order pengerjaan & lacak pelanggan | Pelanggan, buku kas, multi-cabang |
| **Katering & Event** | Katering harian, pernikahan, nasi kotak | Booking acara, DP & cicilan, jadwal kirim, produksi dapur | Resep bahan baku, KDS, laporan profitabilitas |
