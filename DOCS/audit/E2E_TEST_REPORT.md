# KADAI — End-to-End Test Report

Laporan eksekusi pengujian End-to-End (E2E) nyata di browser menggunakan Playwright terhadap build produksi (`next start`) serta database aktual setelah seluruh perbaikan arsitektur modular dan reaktivitas selesai diterapkan.

## 1. Lingkungan & Cakupan Pengujian

- **Mode Server:** Production build (`npm run build` -> `114/114` routes sukses, dijalankan di atas `next start`).
- **Artefak Skrip E2E:**
  - `full_functional_e2e.py` (`64 / 64` assertions lulus — `0` gagal).
  - `verify_reconcile.py` (rekonsiliasi stok, entri keuangan, dan paginasi Radix `/sales`).
- **Status Server:** Seluruh proses server sementara sudah dihentikan bersih (`task-1187` stopped) dan baseline data tenant uji (`Resto`, `Warung`, dll.) telah dikembalikan bersih (transaksi uji di-void).

---

## 2. Hasil Group 1 — Reaktivitas Global, Dependensi, & Error Network (`37 / 37 PASS`)

| Aspek Diuji | Hasil Observasi |
|---|---|
| Reaktivitas Sidebar & Navigasi Tanpa Reload | Saat toggle `kds`, `tableManagement`, `taxReport`, dan `cashierShift` ON maupun OFF di `/settings`, item menu muncul dan menghilang seketika tanpa reload (`warung_kds_appeared_without_reload`, `warung_tables_appeared_without_reload`, `tax_report_appeared_without_reload`, `shift_appeared_without_reload`, dan versi `*_removed_without_reload` semua `true`). |
| Toast Pengaturan | Toast tidak lagi menginstruksikan muat ulang halaman (`toast_instant_applied_no_reload_prompt: true`, berisi `"Pengaturan fitur usaha berhasil disimpan dan langsung diterapkan."`). |
| Konsistensi URL Guard & API | Ketika fitur OFF, akses URL `/kds` langsung dialihkan (`warung_kds_url_redirected: true`), endpoint mengembalikan `403` (`warung_kds_api_blocked_403`, `warung_tables_api_blocked_403`, `tax_report_api_blocked_403`, `shift_post_api_blocked_403`), dan saat ON langsung terbuka `200` serta bertahan setelah reload maupun relogin (`warung_kds_persisted_after_reload`, `warung_tables_persisted_across_relogin`). |
| Isolasi Multi-Tenant | Mengaktifkan `tableManagement` pada Warung tidak membuka akses `Retail` ke endpoint meja (`multi_tenant_retail_tables_still_403: true`). |
| Dampak Langsung per Fitur | `loyaltyProgram` ON langsung memunculkan filter tier (`loyalty_on_shows_tier_filter: true`); `batchExpiry` OFF/ON langsung menyembunyikan dan memunculkan KPI kedaluwarsa di `/inventory` serta input expiry di `/inventory/restock`; `recipeBom` OFF menyembunyikan opsi `MANUFACTURED` dan memblokir `PUT /api/products/[id]/recipe` (`403`). |
| Dependency Graph & Konfirmasi | Mematikan `inventoryTracking` memicu konfirmasi `useConfirm()` dan otomatis mematikan `batchExpiry` & `stockTransfer`; akses `/inventory` hilang & API `adjustment` serta `stockTransfer` `403`. Menyalakan `stockTransfer` otomatis menyalakan prasyarat `inventoryTracking` dan mengembalikan menu `/inventory`. Kirim payload tidak konsisten ke API ditolak `400` (`api_dependency_conflict_400: true`). |
| Simulasi Abort Jaringan | Intersepsi `page.route` abort pada Simpan Settings tidak mengubah sidebar/state palsu (`network_abort_no_false_sidebar_update: true`). Satu-satunya console error pada G1 berasal dari simulasi abort yang disengaja (`net::ERR_FAILED`), `console_warn: []`, `page_err: []`, `http_5xx: []`. |

---

## 3. Hasil Group 2 — Operational Safety Guards, POS, Pajak, & Paginasi (`19 / 19 PASS`)

| Aspek Diuji | Hasil Observasi |
|---|---|
| Operational Safety Blocker (`409`) | Mematikan `cashierShift` saat shift `OPEN` aktif ditolak backend `409` (`active_shift_blocks_disable_409: true`, `warung_open_shift_blocks_disable_409: true`), dan UI langsung me-revert checkbox (`ui_reverts_checkbox_on_409_error: true`). Setelah shift ditutup bersih (`warung_temp_shift_closed_cleanly: true`), `cashierShift` berhasil dimatikan dan tombol `"Tutup Shift"` di `/pos` ikut tersembunyi (`cashier_shift_off_hides_tutup_shift_in_pos: true`). Satu-satunya console error pada G2 berasal dari tes `409 Conflict` yang disengaja; `console_warn: []`, `page_err: []`, `http_5xx: []`. |
| Multi-Outlet Guard | Tenant `Retail` (`multiOutlet` OFF) ditolak `403` saat mencoba membuat outlet kedua (`retail_second_outlet_blocked_403: true`). |
| Store Name Sync | Perubahan `storeName` di `/settings` langsung memperbarui nama toko di Navbar tanpa reload (`navbar_store_name_updated_without_reload: true`). |
| Kalkulasi Pajak POS & Imutabilitas Historis | - **Sale 1 (`transactionTax` ON, `PB1_10` 10% + SC 5%, subtotal Rp 35.000):** Dialog checkout menampilkan **Rp 40.400** (`35.000 + 1.750 + 3.675` dibulatkan), struk sukses, snapshot DB tersimpan `taxTypeSnapshot: "PB1_10"`, `taxRateSnapshot: 10`.<br>- **Sale 2 (`transactionTax` OFF tanpa hapus tarif):** Cart POS otomatis merefresh pricing melalui `sessionVersion`, total checkout menjadi **Rp 35.000** dengan pajak `0`, dan **Sale 1 historis tetap utuh** (`3675` / `"PB1_10"`). |
| Pembayaran `creditSales` (`TEMPO`) | Mematikan `creditSales` langsung menyembunyikan opsi `TEMPO` di `CheckoutDialog` (`credit_sales_off_hides_tempo_in_checkout: true`) dan permintaan API `POST /api/sales` dengan `TEMPO` ditolak `403` (`api_tempo_blocked_403_when_credit_off: true`). |
| Paginasi `/sales` | Terverifikasi pada G2 (`sales_pagination_shows_range`, `sales_pagination_next_page_changed`) dan diperdalam di `verify_reconcile.py`. |

---

## 4. Hasil Group 3 — Vertikal Usaha & RBAC (`8 / 8 PASS`)

| Aspek Diuji | Hasil Observasi |
|---|---|
| Laundry (`SERVICE` + Non-Stok) | Item jasa/layanan (`SERVICE`) tampil dan bisa ditambahkan ke keranjang POS tanpa error stok (`laundry_service_items_enabled_in_pos: true`, `laundry_service_item_added_to_cart: true`). |
| Verifikasi RBAC | `CASHIER` ditolak `403` pada `GET` maupun `PUT /api/settings/store`; `SUPER_ADMIN` ditolak `403` pada endpoint transaksi tenant (`errors: []`). |
| Validasi & Profil Default Vertikal | Input tarif pajak invalid ditolak `400` (`invalid_tax_rate_rejected_400: true`); profil default `Apotek` memiliki `batchExpiry` aktif dan `Bangunan` memiliki `multiOutlet` + `stockTransfer` aktif (`errors: []`). |

---

## 5. Hasil Rekonsiliasi & Paginasi Lanjut (`verify_reconcile.py`)

- **Rekonsiliasi Stok `Ayam Goreng Lengkuas Gurih`:** Stok awal `95` -> berkurang `93` setelah 2 transaksi Sale -> kembali tepat `95` setelah 2 kali Void (`RECONCILE STOCK AYAM GORENG (after 2 sales + 2 voids): 95`).
- **Entri Keuangan:** `FINANCE ENTRIES: 5` (sinkron dengan data transaksi).
- **Radix Select & Paginasi `/sales`:**
  - Default `10` per halaman: `['Menampilkan 1–10 dari 54 transaksi']`
  - Ubah ke `25` per halaman: `['Menampilkan 1–25 dari 54 transaksi']`
  - Navigasi ke Halaman 2 (`GOTO 2`): `['Menampilkan 26–50 dari 54 transaksi']`
