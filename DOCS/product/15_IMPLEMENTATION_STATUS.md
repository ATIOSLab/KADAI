# 15 — Implementation Status Matrix (Realitas Codebase Saat Ini)

Dokumen ini mengklasifikasikan kondisi aktual setiap fitur dan klaim produk dalam codebase `kasir-pro/` dibandingkan dokumentasi blueprint/marketing yang ada di repositori.

---

## Tabel Status Implementasi Per Fitur

| Domain | Fitur / Kemampuan | Status Aktual | Penjelasan Faktual dari Codebase |
|---|---|---|---|
| **Auth & Security** | Login Email/Password & Revalidasi Sesi Proxy | `IMPLEMENTED & VERIFIED` | HMAC cookie 8 jam + revalidasi DB di `src/proxy.ts` + logout server-side invalidation. |
| | Login Demo Passwordless (`DEMO-XXXXXX`) | `IMPLEMENTED & VERIFIED` | 9 klaster demo, pengecekan `status !== "REJECTED"`, terisolasi `isDemo: true`. |
| | Self-Serve User Signup (`/api/auth/register`) | `NOT IMPLEMENTED` *(Diblokir 403)* | Sengaja dimatikan; halaman `/register` diarahkan ke form Demo Request. |
| | Lupa Password / Verifikasi Email OTP | `NOT IMPLEMENTED` | Tidak ada modul email/SMTP/token reset mandiri. Reset password lewat Admin/Super Admin/Profil sendiri. |
| | PIN Supervisor (Diskon & Void) | `IMPLEMENTED & VERIFIED` | Hash bcrypt 6–8 digit, fail-closed tenant isolation + dual rate limit. |
| **SaaS & Billing** | 4 Paket Harga, Limit Kuota & Feature Gating | `IMPLEMENTED & VERIFIED` | `plan-catalog.ts` & `plan-limits.ts` aktif pada outlets, users, products, SKU, KDS, transfer, central kitchen. |
| | Onboarding & Kelola Owner/Subscription (`/platform/*`) | `IMPLEMENTED & VERIFIED` | Full CRUD oleh `SUPER_ADMIN` termasuk `SUSPEND_TENANT` atomik. |
| | Invoice, Manual Settle, Fail & Refund Reversal | `IMPLEMENTED & VERIFIED` | Memulihkan tier, langganan, & kompensasi komisi referral saat refund. |
| | Payment Gateway Webhook (Midtrans & Xendit) | `IMPLEMENTED` | Verifikasi signature & callback token teruji di test unit; membutuhkan env key merchant produksi untuk live charge. |
| | Tenant Self-Serve Billing / Portal Upgrade Mandiri | `NOT IMPLEMENTED` | Pemilik toko belum punya halaman tagihan/pembayaran mandiri di dashboard tenant. |
| | Free Trial 14 Hari Otomatis & Auto-Expire Cron | `NOT IMPLEMENTED` | Tidak ada status `TRIAL` di schema; cron baru mengubah lewat tempo menjadi `PAST_DUE` (belum auto-`EXPIRED`). |
| | Program Mitra Referral & Batch Payout | `IMPLEMENTED & VERIFIED` | Tracking cookie 30 hari, komisi 20%, batch payout & kompensasi refund. Transfer bank aktual manual admin. |
| **POS & Transaksi** | POS Katalog, Scan Barcode Enter, Multi-Batch Pricing | `IMPLEMENTED & VERIFIED` | Pencarian cepat, `Enter` barcode bypass debounce, pilih batch harga. |
| | Checkout Server-Authoritative, Pajak, SC, Pembulatan | `IMPLEMENTED & VERIFIED` | `Prisma.Decimal` di server, idempotensi per-tenant, redaksi HPP untuk kasir. |
| | Void & Late Void (Koreksi Susulan Pasca Tutup Shift) | `IMPLEMENTED & VERIFIED` | Stok, KDS, CRM, & kas tunai kembali atomik; penandaan Z-Report. |
| | Cetak Struk Thermal Browser & ESC/POS WebUSB/BT | `IMPLEMENTED & VERIFIED` | White-label `store.name`, label pajak dinamis, watermark `BATAL`. |
| | Hold / Resume Cart (Banyak Keranjang Tersimpan) | `NOT IMPLEMENTED` | Hanya 1 keranjang lokal pada `localStorage`. |
| | Split Payment (Kombinasi Metode Bayar) | `NOT IMPLEMENTED` | 1 nota hanya mendukung 1 `paymentType`. |
| | Mode Layanan `DELIVERY` di POS & Diskon Per-Item UI | `BACKEND ONLY` / `PARTIAL` | Didukung skema & `useCart`, tetapi `CheckoutDialog` & `CartItem` tidak menampilkannya untuk kasir umum. |
| | Pelunasan Piutang / Cicilan `TEMPO` Ritel | `NOT IMPLEMENTED` | `TEMPO` bisa dicatat di POS, namun tidak ada modul penagihan/pelunasan piutang ritel (hanya Catering & Laundry yang punya). |
| | Mode Offline Kasir (Transaksi Tanpa Internet) | `NOT IMPLEMENTED` | UI memantau `navigator.onLine`, tetapi checkout wajib koneksi ke server PostgreSQL. |
| **Shift & Kas** | Buka/Tutup Shift, Z-Report & Rekonsiliasi Varian | `IMPLEMENTED & VERIFIED` | Nomor urut Z-Report, `reportJson` beku, auto-posting selisih ke `FinanceEntry`, `reprintCount`. |
| | Kas Masuk/Keluar Laci Shift Khusus | `PARTIALLY IMPLEMENTED` | `CashMovementDialog` di `/pos` mencatat ke `FinanceEntry(MANUAL)` bukan ke `CashShift` (`expectedCash` tidak berubah). |
| **Produk & Stok** | Produk, Kategori, Auto-SKU, Upload Gambar Lokal | `IMPLEMENTED & VERIFIED` | Isolasi gambar per-tenant & validasi magic-bytes. |
| | Pembuatan Produk Tipe `MANUFACTURED` & `SERVICE` di UI | `POTENTIAL ISSUE` | `/products/new` mengirim `"COMPOSITE"` yang ditolak Zod (seharusnya `MANUFACTURED`) & menyembunyikan `SERVICE`. |
| | Stok Multi-Batch (`FIFO`, `FEFO`, `AVERAGE`), Restock & Opname (+/-) | `IMPLEMENTED & VERIFIED` | Transaksi `Serializable` + retry `P2034` + atomic decrement mencegah stok minus. |
| | Resep BOM & Eksekusi Produksi Batch (`produce`) | `POTENTIAL ISSUE` | Berjalan baik secara terpisah, namun produk `MANUFACTURED` ber-resep akan memotong bahan baku **dua kali** jika diproduksi lewat `produce` lalu dijual lewat POS. |
| | Transfer Stok Antar-Cabang (`IN_TRANSIT -> RECEIVED/CANCELLED`) | `IMPLEMENTED & VERIFIED` | Pemotongan FIFO cabang asal, penerimaan atomik batch cabang tujuan dengan HPP & harga jual terjaga. |
| | Konversi Satuan & Produk Varian (Size/Rasa) | `NOT IMPLEMENTED` | 1 produk hanya 1 satuan & tanpa sub-varian SKU; harga ganda hanya via batch berbeda. |
| | Purchase Order (PO) -> Goods Receipt -> Hutang Supplier | `NOT IMPLEMENTED` | Hanya restock langsung (`POST /api/batches`) + master `Supplier`. |
| **Keuangan & Pajak** | Buku Kas Single-Entry (`FinanceEntry`) | `IMPLEMENTED & VERIFIED` | Otomatis dari Sale, Void Tunai, Restock, Shift Variance + Entri Manual. |
| | Akuntansi Double-Entry (COA / Jurnal / Neraca / Laba Rugi Lengkap) | `NOT IMPLEMENTED` | Buku kas tunggal; halaman pajak mencatat Omzet Neto - HPP sebagai Laba Kotor (tanpa beban operasional di laporan pajak). |
| | Rekap Pajak PB1/PPN & PPh Final 0,5% (PP 55/2022) | `POTENTIAL ISSUE` | Rumus bruto & PPh 0,5% berjalan konsisten, tetapi PTKP Rp 500jt diterapkan ke semua badan usaha (tidak mengecualikan PT/CV). |
| | Dashboard Eksekutif & Laporan Analisis Cabang | `IMPLEMENTED & VERIFIED` | Konsisten memakai formula kanonik KD-1/KD-4 & zona waktu bisnis. |
| **Vertikal Industri** | KDS (Dapur & Bar) & Denah Meja | `IMPLEMENTED & VERIFIED` | Polling 6 detik, mode cockpit, pemisahan stasiun `KITCHEN`/`BAR` (`DESSERT` tak punya filter tab). |
| | QR Self-Order Meja (`/order/[token]`) | `PARTIALLY IMPLEMENTED` | Sengaja hanya sebagai **Menu Showcase baca-saja** (`POST /api/order` diblokir `403` per KD-P1). Gambar QR menggunakan API publik eksternal `api.qrserver.com`. |
| | Catering Booking, Jadwal, DP & Cicilan | `IMPLEMENTED & VERIFIED` | `POTENTIAL ISSUE`: `FinanceEntry` penuh di muka dan batal status non-void tidak mengembalikan stok. |
| | Laundry Work Order, Rak & Pelacakan Publik (`/lacak/[token]`) | `IMPLEMENTED & VERIFIED` | `POTENTIAL ISSUE`: Order Laundry dengan metode `TEMPO` berisiko double-posting `FinanceEntry` saat pelunasan pickup. |
| **Bot & Otomasi** | Telegram AI Bot & Daily Closing Summary | `BACKEND ONLY` / Platform | Berjalan global khusus `SUPER_ADMIN` (`storeId` belum ada di model Bot); default model code fallback `"gpt-5.5"` (env Docker `"gpt-4o-mini"`). |
| **Skala Multi-Tenant** | Composite Unique (`Outlet.code`, `tableNo`, `batchNumber`, `jobCode`, `transferNumber`) | `NOT IMPLEMENTED` | Kolom-kolom ini masih `@unique` global di `schema.prisma` (utang migrasi dari `AUD-016` + dev DB drift). |
