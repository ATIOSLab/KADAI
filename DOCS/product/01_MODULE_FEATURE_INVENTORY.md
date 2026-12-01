# 01 — Inventori Lengkap Modul & Fitur Sistem KADAI

Dokumen ini memetakan **seluruh modul, submodul, pengaturan, dan proses latar belakang** yang ditemukan dalam codebase `kasir-pro/src/**`, `prisma/**`, dan `scripts/**` dengan format standar 14 atribut per modul.

---

## Daftar Modul Sistem

1. [Modul 1: Autentikasi, Sesi, Demo Access & PIN Supervisor](#modul-1-autentikasi-sesi-demo-access--pin-supervisor)
2. [Modul 2: Platform SaaS, Onboarding Owner, Paket & Langganan](#modul-2-platform-saas-onboarding-owner-paket--langganan)
3. [Modul 3: Penagihan (Billing Invoices), Payment Gateway & Webhooks](#modul-3-penagihan-billing-invoices-payment-gateway--webhooks)
4. [Modul 4: Program Mitra Referral & Demo Lead Management](#modul-4-program-mitra-referral--demo-lead-management)
5. [Modul 5: Manajemen Bisnis (Store), Cabang (Outlet) & Pengaturan](#modul-5-manajemen-bisnis-store-cabang-outlet--pengaturan)
6. [Modul 6: Manajemen Pengguna, Role & PIN Supervisor](#modul-6-manajemen-pengguna-role--pin-supervisor)
7. [Modul 7: Katalog Produk, Kategori, Satuan, Upload, Impor CSV & BOM Produksi](#modul-7-katalog-produk-kategori-satuan-upload-impor-csv--bom-produksi)
8. [Modul 8: Manajemen Persediaan (Batch FIFO/FEFO/Average, Restock, Opname, Transfer, Supplier)](#modul-8-manajemen-persediaan-batch-fifofefoaverage-restock-opname-transfer-supplier)
9. [Modul 9: Kasir POS (Point of Sale), Transaksi Penjualan, Void & Struk Thermal/ESC-POS](#modul-9-kasir-pos-point-of-sale-transaksi-penjualan-void--struk-thermalesc-pos)
10. [Modul 10: Manajemen Shift Kasir (Laci Kas) & Z-Report](#modul-10-manajemen-shift-kasir-laci-kas--z-report)
11. [Modul 11: Pelanggan & Loyalitas (CRM)](#modul-11-pelanggan--loyalitas-crm)
12. [Modul 12: Buku Kas Keuangan (Finance Ledger) & Rekap Pajak SAK EMKM](#modul-12-buku-kas-keuangan-finance-ledger--rekap-pajak-sak-emkm)
13. [Modul 13: Dashboard Eksekutif & Laporan Analisis Bisnis](#modul-13-dashboard-eksekutif--laporan-analisis-bisnis)
14. [Modul 14: Vertikal F&B — Manajemen Meja, QR Menu Mandiri & Kitchen Display System (KDS)](#modul-14-vertikal-fb--manajemen-meja-qr-menu-mandiri--kitchen-display-system-kds)
15. [Modul 15: Vertikal Catering — Jadwal Acara, DP & Pelunasan Bertahap](#modul-15-vertikal-catering--jadwal-acara-dp--pelunasan-bertahap)
16. [Modul 16: Vertikal Laundry — Work Order, Rak Simpan & Pelacakan Publik](#modul-16-vertikal-laundry--work-order-rak-simpan--pelacakan-publik)
17. [Modul 17: Bot Telegram AI Platform & Pekerjaan Terjadwal (Cron/Worker)](#modul-17-bot-telegram-ai-platform--pekerjaan-terjadwal-cronworker)
18. [Modul 18: Activity Log, Notifikasi, Profil Pengguna & Halaman Publik Marketing/Legal](#modul-18-activity-log-notifikasi-profil-pengguna--halaman-publik-marketinglegal)

---

### Modul 1: Autentikasi, Sesi, Demo Access & PIN Supervisor

- **Tujuan Bisnis:** Mengautentikasi pengguna tenant dan superadmin, memfasilitasi uji coba demo terisolasi, menjaga keamanan sesi, serta memvalidasi otorisasi aksi sensitif kasir.
- **Hak Akses:** Publik (`/login`, `/register`, `/demo`), semua role terautentikasi (`/api/auth/session`, `/api/auth/logout`), `POS_ROLES` (`/api/auth/verify-pin`).
- **Fitur Tersedia:** Login email/password; login demo berbasis `accessCode` (`DEMO-XXXXXX`) per klaster industri; verifikasi kode akses demo; pemblokiran `POST /api/auth/register` (`403`); revalidasi sesi di Edge/Middleware proxy; verifikasi PIN supervisor 6–8 digit.
- **Cara Penggunaan:** Pengguna masuk melalui `/login` (tab Akun atau tab Akses Demo dengan kode akses dari form `/demo` / `/register`), atau `CASHIER` memasukkan PIN `ADMIN`/`MANAGER` di `SupervisorPinDialog` saat void atau memberi diskon > batas.
- **Business Logic:** Cookie `session` ditandatangani HMAC-SHA256 (`iat`, `exp` 8 jam, `version` = `user.updatedAt`). Proxy memvalidasi ulang `isActive`, `role`, `updatedAt`, dan status langganan ke DB pada setiap permintaan API/halaman terproteksi.
- **Business Rules:** Email di-normalize huruf kecil + trim; dummy `bcrypt.compare` mencegah *timing enumeration*; tenant dengan `StoreSubscription.status` `CANCELLED` atau `EXPIRED` ditolak login dan diblokir aksesnya; `logout` menaikkan `updatedAt` user untuk mencabut token lama di server dan menghapus keranjang `localStorage` di browser.
- **Validasi:** Email format valid, password min 1 char saat login (min 6 char saat buat/ubah), PIN 6–8 digit numerik; rate limit login `20 req/15 menit` per IP, demo code `30 req/15 menit`, verify-pin `10 percobaan/10 menit` + kunci 30 menit per IP dan per `(storeId, actorUserId)`.
- **Proses Otomatis:** Pencatatan `lastLoginAt`, log aktivitas `USER_LOGIN` / `USER_LOGOUT`, rotasi header CSP nonce & cookie TTL.
- **Hubungan Modul Lain:** Menjadi gerbang seluruh modul lain; menentukan `storeId`, `outletId`, `businessType`, dan redirect awal berdasarkan `getDefaultPathForRole()`.
- **Pengaruh Database:** Baca `users`, `stores`, `store_subscriptions`, `demo_requests`; tulis `users.lastLoginAt`, `users.updatedAt`, `activity_logs`.
- **Kondisi & Batasan:** Self-serve `/api/auth/register` dikunci `403`. Demo login hanya dapat dipakai jika `DemoRequest.status !== "REJECTED"`. File `src/lib/auth.ts` (`betterAuth`) ada di repo tetapi tidak terpakai oleh flow login aktif.
- **Status Implementasi:** `IMPLEMENTED & VERIFIED`.
- **Referensi File & Fungsi:** `src/proxy.ts` (`proxy`), `src/lib/session.ts` (`getServerSessionUser`), `src/lib/security.ts` (`createSessionToken`, `verifySessionToken`, `checkRateLimit`, `isCsrfSafe`), `src/lib/rbac/pin.ts` (`verifySupervisorPin`), `src/app/api/auth/{login,logout,register,session,demo-login,verify-demo-code,verify-pin}/route.ts`, `src/app/(auth)/{login,register}/page.tsx`, `src/components/shared/supervisor-pin-dialog.tsx`.

---

### Modul 2: Platform SaaS, Onboarding Owner, Paket & Langganan

- **Tujuan Bisnis:** Memungkinkan operator platform (`SUPER_ADMIN`) mengelola pemilik tenant, konfigurasi harga/kuota paket langganan, dan status berlangganan seluruh bisnis di KADAI.
- **Hak Akses:** Eksklusif `SUPER_ADMIN` (`PLATFORM_ROLES`).
- **Fitur Tersedia:** Platform overview KPI (`/platform`); daftar, buat, edit, aktif/nonaktifkan owner + onboarding `Store` + `Outlet` utama sekaligus (`/platform/owners`); edit nama, deskripsi, badge, fitur tampilan, harga 3 siklus, dan kuota/flag fitur paket (`/platform/plans`); kelola tier/siklus/status/jatuh tempo dan *Suspend Tenant* (`/platform/subscriptions`).
- **Cara Penggunaan:** `SUPER_ADMIN` membuka menu `/platform/*` untuk menautkan owner baru ke tenant yang ada atau membuat tenant baru, mengubah tarif paket (yang langsung berlaku untuk tagihan baru tanpa mengubah tagihan lama), atau menangguhkan tenant bermasalah.
- **Business Logic:** `POST /api/platform/owners` menjalankan transaksi Prisma yang membuat `Store`, `Outlet` utama (`isMain: true`), `User` (`ADMIN`), serta `StoreSubscription` awal (`ACTIVE` tanpa batas `expiresAt` jika FREE, atau dengan jatuh tempo siklus). `SUSPEND_TENANT` mengubah status langganan menjadi `CANCELLED` dan menonaktifkan seluruh user non-demo milik store dalam satu transaksi atomik.
- **Business Rules:** Paket `FREE` harganya selalu terkunci `Rp 0` pada seluruh siklus; `Platform` mengecualikan store `isDemo: true` dari daftar langganan komersial; pembaruan `StoreSubscription` menyinkronkan `Store.tier`.
- **Validasi:** Zod pada `src/lib/validators/platform.ts`; `maxOutlets`/`maxUsers`/`maxProducts`/`maxSku` integer non-negatif atau `null` (unlimited); tanggal `expiresAt` divalidasi valid ISO date.
- **Proses Otomatis:** Pencatatan `ActivityLog` (`SUBSCRIPTION_UPDATED`, dll.); penonaktifan serentak akun tenant saat suspend yang langsung memicu penolakan sesi oleh `proxy.ts`.
- **Hubungan Modul Lain:** Mengendalikan `plan-limits.ts` (kuota outlet, user, produk, SKU, KDS, transfer stok, central kitchen) serta pemblokiran akses di `proxy.ts` dan `/api/auth/login`.
- **Pengaruh Database:** Baca/tulis `users`, `stores`, `outlets`, `subscription_plans`, `plan_prices`, `store_subscriptions`, `payment_invoices`, `activity_logs`.
- **Kondisi & Batasan:** Paket `FREE` tidak bisa dihapus atau diubah kodenya; downgrade paket tidak otomatis menghapus data berlebih yang sudah ada—hanya memblokir penambahan baru.
- **Status Implementasi:** `IMPLEMENTED & VERIFIED`.
- **Referensi File & Fungsi:** `src/lib/plan-catalog.ts`, `src/lib/plan-limits.ts`, `src/lib/platform.ts`, `src/lib/pricing.ts`, `src/app/api/platform/{owners,plans,subscriptions}/**`, `src/app/(dashboard)/platform/**`.

---

### Modul 3: Penagihan (Billing Invoices), Payment Gateway & Webhooks

- **Tujuan Bisnis:** Menerbitkan tagihan perpanjangan/upgrade langganan tenant, memproses niat bayar (*payment intent*) atau pelunasan manual, menerima webhook Midtrans/Xendit secara aman, dan mendukung *refund* komersial penuh.
- **Hak Akses:** `SUPER_ADMIN` (`/api/billing/invoices/**`, `/platform/subscriptions`), server-to-server payment provider (`/api/webhooks/payment/{midtrans,xendit}`).
- **Fitur Tersedia:** Pembuatan invoice bernomor urut (`INV-YYYYMM-XXXX`); pembuatan intent Midtrans/Xendit (Snap/Invoice URL jika kredensial env diset, atau mode `MANUAL` jika tidak diset); pelunasan manual/otomatis (`SETTLE`); pembatalan tagihan gagal (`FAIL`); pengembalian dana penuh (`REFUND`); pembaharuan periode jatuh tempo massal (`renewDueSubscriptions` via cron).
- **Cara Penggunaan:** `SUPER_ADMIN` menerbitkan invoice di dialog Invoice pada `/platform/subscriptions` dan dapat menandainya `Lunas` (`SETTLE`) secara manual, atau gateway mengirim callback ke `/api/webhooks/payment/{midtrans|xendit}` yang memicu `settleInvoice()`.
- **Business Logic:**
  - `settleInvoice()` secara atomik mengklaim invoice `PENDING -> SETTLED`, menyimpan snapshot state sebelumnya (`details.reversal`) di `ActivityLog`, memperpanjang atau membuat `StoreSubscription` sesuai siklus (`MONTHLY` +1 bln, `QUARTERLY` +3 bln, `ANNUAL` +12 bln), menyinkronkan `Store.tier`, dan memanggil `attributeInvoiceToReferral()`.
  - `refundInvoice()` secara atomik mengklaim `SETTLED -> REFUNDED` (idempoten bila sudah `REFUNDED`), memulihkan `Store.tier` dan `StoreSubscription` ke state pra-SETTLE (atau `CANCELLED` jika langganan baru lahir dari invoice tersebut), serta membalik komisi referral melalui entri kompensasi negatif.
- **Business Rules:** `FAIL` hanya sah dari `PENDING`; payment intent hanya boleh dibuat dari `PENDING`; signature Midtrans SHA-512 & Xendit callback token diverifikasi constant-time (`Buffer.length` UTF-8 safe); Xendit wajib memiliki `paid_amount >= expectedAmount`.
- **Validasi:** Amount `> 0` (di-round integer IDR), status transisi ketat (`409 INVOICE_NOT_SETTLED` jika refund pada PENDING).
- **Proses Otomatis:** Nomor invoice unik (`billing-invoice-numbering`), perpanjangan tanggal langganan berbasis UTC, penciptaan komisi referral otomatis saat `SETTLE` dan kompensasi saat `REFUND`.
- **Hubungan Modul Lain:** Terhubung erat dengan Modul 2 (Subscription), Modul 4 (Referral), dan Modul 17 (Cron billing).
- **Pengaruh Database:** `payment_invoices`, `store_subscriptions`, `stores`, `referral_leads`, `referral_payouts`, `activity_logs`.
- **Kondisi & Batasan:** Refund hanya membalik pembukuan internal database (tidak memanggil API *refund* uang keluar ke Midtrans/Xendit). Tenant sendiri belum memiliki halaman *self-service billing/checkout* di dashboard tenant.
- **Status Implementasi:** `IMPLEMENTED & VERIFIED` (intinya), `PARTIALLY IMPLEMENTED` untuk sisi UI tenant self-checkout (hanya via Super Admin atau webhook link eksternal).
- **Referensi File & Fungsi:** `src/lib/billing-service.ts` (`createPaymentInvoice`, `settleInvoice`, `failInvoice`, `renewDueSubscriptions`), `src/lib/billing-refund.ts` (`refundInvoice`), `src/lib/billing-refund-plan.ts`, `src/lib/payment/providers.ts`, `src/app/api/billing/invoices/**`, `src/app/api/webhooks/payment/{midtrans,xendit}/route.ts`.

---

### Modul 4: Program Mitra Referral & Demo Lead Management

- **Tujuan Bisnis:** Mengakuisisi prospek bisnis lewat pengajuan demo publik dan memberdayakan mitra afiliasi (komisi berulang 20%) lengkap dengan tracking cookie dan pencairan komisi.
- **Hak Akses:** Publik (`POST /api/demo-requests`, `POST /api/referrals/register`, halaman `/demo`, `/register`, `/referral`); `SUPER_ADMIN` (`/demo-requests`, `/referrals`, `GET/PATCH /api/demo-requests/**`, `GET/PATCH /api/referrals/**`, `POST /api/referrals/payouts`).
- **Fitur Tersedia:**
  - **Demo Request**: Pengisian data pemohon, jenis usaha, jumlah gerai, data legalitas opsional (`taxStatus`, `legalEntityType`, `legalName`, `nib`, `npwp`, `ownerNik`), kode referral opsional, pembuatan `DEMO-XXXXXX`, tombol approval/tolak/WA link di `/demo-requests`.
  - **Referral**: Pendaftaran mitra publik (`/referral`), pembuatan kode referral unik (`REF-XXXXXX`), cookie `kadai_ref` (30 hari via `proxy.ts` query `?ref=` + `localStorage`), kalkulator simulasi komisi, deteksi otomatis *leading zero* nomor WA (`08xx -> 628xx`), batch payout bulanan (`POST /api/referrals/payouts`), dan suspensi mitra.
- **Cara Penggunaan:** Pengunjung mengklik link `?ref=REF-XXX` → cookie tersimpan → mengajukan demo di `/demo` atau `/register` → `ReferralLead` terhubung. Ketika tenant terkait membayar invoice, komisi 20% terakumulasi dan dicairkan via tombol `"Proses Komisi Bulanan"` atau cron.
- **Business Logic:** Jika mitra mendaftar ulang dengan email sama, `/api/referrals/register` mengembalikan profil miliknya (`isExisting: true`) dengan redaksi data milik mitra lain. Atribusi invoice mengutamakan relasi `linkedStoreId` lalu fallback nomor telepon yang dinormalisasi (`62...`).
- **Business Rules:** Default komisi `20%` (`commissionRate = 20.00`). Payout batch menggunakan klaim atomik untuk mencegah dua proses bersamaan membayar komisi ganda, dan periode payout menggunakan bulan UTC (`YYYY-MM`).
- **Validasi:** Skema nama, nomor telepon, email, bank & rekening, status enum (`PENDING`, `APPROVED`, `CONTACTED`, `REJECTED` pada demo; `ACTIVE`, `SUSPENDED` pada mitra).
- **Proses Otomatis:** Atribusi `kadai_ref` cookie otomatis di `proxy.ts`; notifikasi Telegram instan ke chat terotorisasi saat demo baru masuk; akumulasi `commissionEarned` saat invoice `SETTLED` & pengisian `commissionPaid` saat `payout.status = "PAID"`.
- **Hubungan Modul Lain:** Terhubung ke Modul 1 (Demo Login), Modul 3 (Settlement & Refund Invoice), Modul 17 (Cron & Telegram alert).
- **Pengaruh Database:** `demo_requests`, `referral_partners`, `referral_leads`, `referral_payouts`.
- **Kondisi & Batasan:** Halaman `/referrals` dan `/demo-requests` khusus `SUPER_ADMIN`. Pada `/referral` publik, klaim copy menyatakan *"coba demo gratis 14 hari"* dan *"ditransfer setiap tanggal 5"*, namun transfer bank tetap manual oleh admin setelah payout `PENDING/PAID` tercatat di DB.
- **Status Implementasi:** `IMPLEMENTED & VERIFIED`.
- **Referensi File & Fungsi:** `src/lib/referral-engine.ts` (`attributeInvoiceToReferral`, `reverseInvoiceReferral`, `generatePayoutBatch`), `src/lib/referral-client.ts`, `src/app/api/{demo-requests,referrals}/**`, `src/app/(dashboard)/{demo-requests,referrals}/page.tsx`, `src/app/{demo/page.tsx,referral/referral-content.tsx}`.

---

### Modul 5: Manajemen Bisnis (Store), Cabang (Outlet) & Pengaturan

- **Tujuan Bisnis:** Mengelola identitas toko, profil legal/pajak nasional, kebijakan pembulatan/diskon/printer, serta jaringan multi-cabang (`Outlet`) beserta karakteristik operasional per cabang.
- **Hak Akses:** Lihat cabang (`TENANT_READ_ROLES` via `GET /api/outlets`); ubah/kelola toko & cabang (`ADMIN_MANAGER_ROLES`, dengan beberapa batasan di `/settings` untuk `ADMIN` seperti profil toko/legal/users).
- **Fitur Tersedia:**
  - **Store Settings (`/settings`)**: Nama toko, kontak, alamat, `businessType`, `legalEntityType` (`PERORANGAN`..`LAINNYA`), `legalName`, `taxStatus` (`NON_PKP`/`PKP`), NPWP, NIB, `ownerNik`, `taxType` (`PB1_10`/`PPN_11`/`PPN_12`/`NONE`), `taxRate`, `taxInclusive`, `serviceChargeRate`, `enableRounding` (kelipatan Rp 100), `maxCashierDiscountPercent` (default 10%), `defaultMarkup` (default 30%).
  - **Multi-Outlet (`/outlets`)**: Tambah/ubah/nonaktifkan/aktifkan cabang; kode fiskal (`code`); penanda cabang pusat (`isMain`); `outletType` (`RETAIL_BOOTH`, `FULL_SERVICE_STORE`, `CENTRAL_KITCHEN`, `CENTRAL_WAREHOUSE`); `kitchenWorkflow` (`DIRECT_SERVE`, `KITCHEN_DISPATCH`, `HYBRID`); `costingMethod` (`FIFO`, `FEFO`, `AVERAGE`); `taxType`, `taxRate`, `serviceChargeRate` per cabang.
- **Cara Penggunaan:** Admin/Manager membuka `/settings` untuk aturan level tenant dan daftar pengguna, serta `/outlets` untuk membuat cabang baru (dibatasi kuota paket `maxOutlets` & feature flag `centralKitchen`).
- **Business Logic:**
  - `resolvePricingRates()` memprioritaskan tarif pajak dan service charge milik `Outlet` di atas `Store`.
  - Jika `Store.taxStatus === "NON_PKP"`, pilihan `PPN_11` / `PPN_12` dinonaktifkan di UI dan disinkronkan di frontend agar tidak memungut PPN secara keliru.
  - Perubahan `taxType` di `/outlets` dan `/settings` otomatis menyinkronkan `taxRate` (`PB1_10 -> 10`, `PPN_11 -> 11`, `PPN_12 -> 12`, `NONE -> 0`).
- **Business Rules:** Cabang utama (`isMain: true`) tidak boleh dinonaktifkan; cabang aktif terakhir tidak boleh dinonaktifkan; cabang dengan `CashShift` masih `OPEN` tidak boleh dinonaktifkan; tipe `CENTRAL_KITCHEN` membutuhkan fitur paket `centralKitchen: true`.
- **Validasi:** Zod pada `src/lib/validators/outlet.ts` dan handler `/api/settings/store`; service charge max 50% di UI.
- **Proses Otomatis:** Pencatatan `OUTLET_CREATED`, `SETTINGS_UPDATED`; pengalihan `isMain` otomatis menonaktifkan flag `isMain` pada cabang lain dalam transaksi.
- **Hubungan Modul Lain:** Menjadi sumber konfigurasi pajak & HPP di Modul 8, Modul 9, Modul 12, Modul 13, dan Modul 14.
- **Pengaruh Database:** `stores`, `outlets`, `activity_logs`.
- **Kondisi & Batasan:** `Outlet` belum memiliki kolom `taxInclusive` atau `enableRounding` sendiri (keduanya selalu diambil dari `Store`). `Outlet.code` di schema masih `@unique` global (belum komposit per `storeId`).
- **Status Implementasi:** `IMPLEMENTED & VERIFIED`.
- **Referensi File & Fungsi:** `src/lib/outlet-lifecycle.ts`, `src/lib/outlet-resolution.ts`, `src/lib/pricing-rates.ts`, `src/lib/tax-labels.ts`, `src/app/api/settings/store/route.ts`, `src/app/api/outlets/route.ts`, `src/app/(dashboard)/{settings,outlets}/page.tsx`.

---

### Modul 6: Manajemen Pengguna, Role & PIN Supervisor

- **Tujuan Bisnis:** Mengelola staf toko, pembagian peran, penugasan ke cabang tertentu, aktivasi/penonaktifan staf, serta manajemen PIN supervisor.
- **Hak Akses:** `ADMIN` & `MANAGER` (`ADMIN_MANAGER_ROLES`) pada `/api/users/**` (UI di `/settings`, bagian Manajemen Pengguna hanya tampil di halaman Settings yang diakses `ADMIN`).
- **Fitur Tersedia:** Lihat daftar staf tenant (`GET /api/users`), tambah pengguna baru (`POST /api/users`), edit data/peran/cabang/password/PIN atau aktif-nonaktifkan (`PUT/DELETE /api/users/[id]`).
- **Cara Penggunaan:** Admin membuka tab/kartu Manajemen Pengguna di `/settings` untuk menambah kasir/koki/gudang/akuntan/manager baru, mengikat staf ke cabang tertentu (atau "Cabang Utama / Semua Cabang"), dan mengisi PIN supervisor 6–8 digit untuk `ADMIN`/`MANAGER`.
- **Business Logic:** Jika `user.outletId` diisi, saat kasir tersebut membuat transaksi POS atau membuka shift, sistem memprioritaskan cabang penugasannya tersebut; jika `null`, sistem memakai cabang permintaan atau `resolveDefaultOutletId()`.
- **Business Rules:** Penambahan user dibatasi kuota `checkUserLimit(storeId)` (menghitung user aktif non-demo). Sistem mencegah *last-ADMIN lockout* (admin aktif terakhir tidak dapat dinonaktifkan atau diturunkan perannya). `MANAGER` tidak boleh membuat/mengubah `ADMIN` atau `SUPER_ADMIN`. Mengirim `supervisorPin: null` menghapus PIN secara permanen (`hashedPin = null`). Perubahan role/status/password langsung membatalkan sesi lama karena `updatedAt` ikut berubah.
- **Validasi:** Nama, email unik global (`users.email @unique`), password min 6 char, `supervisorPin` 6–8 digit numerik, `outletId` diverifikasi milik `scope.storeId`.
- **Proses Otomatis:** Hash password & PIN menggunakan `bcryptjs` (salt rounds 10/12); log `USER_CREATED`, `USER_UPDATED`, `USER_DELETED`.
- **Hubungan Modul Lain:** Menentukan hak akses di Modul 1, 5, 9, 10, dll.
- **Pengaruh Database:** `users`, `activity_logs`.
- **Kondisi & Batasan:** Halaman manajemen user menyatu di `/settings` (tidak ada halaman `/users` terpisah; `MANAGER` memiliki akses `ADMIN_MANAGER_ROLES` di API `/api/users`, namun `/settings` hanya dibuka oleh `ADMIN` pada `rbac.ts`!).
- **Status Implementasi:** `IMPLEMENTED & VERIFIED` (dengan catatan ketidakselarasan API `MANAGER` vs rute `/settings` khusus `ADMIN`).
- **Referensi File & Fungsi:** `src/lib/validators/user.ts`, `src/lib/rbac.ts`, `src/app/api/users/{route.ts,[id]/route.ts}`, `src/app/(dashboard)/settings/page.tsx`.

---

### Modul 7: Katalog Produk, Kategori, Satuan, Upload, Impor CSV & BOM Produksi

- **Tujuan Bisnis:** Mengelola master produk/menu/jasa beserta SKU, barcode, gambar, kategori, satuan kemasan, resep bahan baku (*Bill of Materials*), impor massal CSV, dan eksekusi produksi batch.
- **Hak Akses:** Baca (`TENANT_READ_ROLES` / `POS_ROLES` tergantung endpoint), tulis (`INVENTORY_ROLES`: `ADMIN`, `MANAGER`, `INVENTORY`), hapus produk (`ADMIN_MANAGER_ROLES` sesuai keputusan KD-P3).
- **Fitur Tersedia:** Daftar produk dengan pencarian nama/SKU/barcode & paginasi; tambah produk (`/products/new`); detail & edit produk (`/products/[id]`); generator SKU otomatis (`/api/products/generate-sku` berdasarkan awalan nama kategori/produk + nomor urut per tenant); upload/hapus gambar lokal (`/api/uploads/products`, maks 2MB JPEG/PNG/WebP dengan validasi *magic bytes*); manajemen Kategori (`/api/categories`, kelola saat membuat/mengedit); manajemen Satuan (`/units`, membedakan satuan bawaan platform vs kustom & melarang hapus satuan yang masih dipakai); Impor CSV massal (maks 500 baris); Resep BOM (`RecipeDialog`); Produksi batch BOM (`ProductionBatchDialog`).
- **Cara Penggunaan:** Staf mengisi form `/products/new` atau mengimpor CSV di `/products`; kemudian mengatur resep BOM via tombol ikon alat makan di `/products`, dan (untuk tipe `MANUFACTURED`) menjalankan produksi batch.
- **Business Logic:**
  - `POST /api/products` mengecek `checkProductLimit` dan `checkSkuLimit` sesuai paket langganan tenant, keunikan `(storeId, sku)` dan `(storeId, barcode)`.
  - `POST /api/products/[id]/produce` menghitung kebutuhan tiap bahan `(quantityNeeded * qty * (1 + wastagePercent/100))`, memotong batch bahan baku secara FIFO dalam transaksi `Serializable`, menghitung total biaya bahan sebagai `costPrice` per unit hasil jadi, mewarisi harga jual batch terakhir yang `> 0`, dan membuat `ProductBatch` baru bertipe `PROD-<SKU>-<YYYYMMDD>-<N>`.
  - `DELETE /api/products/[id]` melakukan **soft delete** (`isActive: false`) dengan syarat produk tidak memiliki stok batch tersisa atau riwayat transaksi? (Mari kita cek aktual di `products/[id]/route.ts`: selalu `isActive: false` agar riwayat transaksi lama tetap utuh, serta menghapus file gambar milik toko jika ada).
- **Business Rules:** `RecipeDialog` melarang bahan baku menunjuk diri sendiri (*self-loop*); upload gambar diberi prefiks `${storeId}-` agar isolasi kepemilikan gambar lintas-tenant terjamin (`SEC-010-05`); `import-batch` mem-parsing CSV RFC-4180 dan format angka Indonesia (`15.000 -> 15000`).
- **Validasi:** Skema Zod di `product.ts`, `category.ts`, `unit.ts`, `produce.ts`; gambar wajib berekstensi & magic-byte PNG/JPEG/WebP dan URL `/uploads/products/<safe>`.
- **Proses Otomatis:** Auto-SKU sequencing, auto-create `ProductBatch` awal saat impor CSV jika `initialStock > 0` atau `price > 0`, pencatatan `PRODUCT_CREATED/UPDATED/DELETED`, `RECIPE_UPDATED`.
- **Hubungan Modul Lain:** Menjadi sumber katalog untuk Modul 8 (Inventori), Modul 9 (POS), Modul 14 (QR Menu), dan Modul 15 (Catering).
- **Pengaruh Database:** `products`, `categories`, `units`, `product_recipes`, `product_batches`, `activity_logs`.
- **Kondisi & Batasan (`POTENTIAL ISSUE`):**
  1. Di `src/app/(dashboard)/products/new/page.tsx:41,395-397`, opsi `productType` menyediakan `COMPOSITE` padahal `schema.prisma` & `validators/product.ts` hanya menerima `FINISHED_GOOD`, `RAW_MATERIAL`, `MANUFACTURED`, `SERVICE` — memilih opsi ke-3 di UI memicu error validasi `400`! Selain itu tipe `MANUFACTURED` & `SERVICE` tidak muncul di dropdown `/products/new` maupun `/products/[id]` edit dialog.
  2. Jika produk `MANUFACTURED` punya resep BOM DAN sudah diproduksi lewat `produce`, menjualnya lewat POS akan memotong bahan baku **untuk kedua kalinya** sekaligus memotong batch produk jadi (didokumentasikan juga di `SAAS_READINESS.md` sebagai batasan arsitektural sebelum ada flag `bomDeductOn`).
- **Status Implementasi:** `IMPLEMENTED` (dengan 2 bug/batasan penting di atas).
- **Referensi File & Fungsi:** `src/app/api/products/**`, `src/app/api/{categories,units,uploads/products}/**`, `src/lib/product-image.ts`, `src/app/(dashboard)/{products,units}/**`, `src/components/{products/recipe-dialog,products/production-batch-dialog,pos/product-import-dialog}.tsx`.

---

### Modul 8: Manajemen Persediaan (Batch FIFO/FEFO/Average, Restock, Opname, Transfer, Supplier)

- **Tujuan Bisnis:** Mengendalikan stok fisik lintas batch dan lintas cabang dengan jejak nilai modal yang akurat, peringatan stok tipis & kedaluwarsa, penyesuaian opname, serta pengiriman antar-gudang/cabang.
- **Hak Akses:** Baca & kelola (`INVENTORY_ROLES`: `ADMIN`, `MANAGER`, `INVENTORY`); `CASHIER` & peran lain ditolak pada batch/adjustment/transfer/suppliers.
- **Fitur Tersedia:** Ringkasan valuasi & deteksi stok tipis + kedaluwarsa `< 7 hari` & `<= 30 hari` (`/inventory`); Restock batch baru dengan kalkulator dua arah Modal ↔ Markup % ↔ Margin % ↔ Harga Jual (`/inventory/restock`); daftar pemasok/vendor & status aktif/nonaktif (`/suppliers`); penyesuaian stok positif & negatif (`STOCK_OPNAME`, `DAMAGED`, `LOST`, `EXPIRED`, `OTHER` di `/inventory/adjustments`); transfer stok antar-cabang dengan status `IN_TRANSIT`, konfirmasi terima (`RECEIVE`), dan pembatalan (`CANCEL`) di `/inventory/transfers`.
- **Cara Penggunaan:** Staf gudang melakukan restock ke cabang tujuan; saat opname menemukan selisih atau barang rusak, staf mencatat adjustment di cabang spesifik; saat distribusi antar-cabang, staf membuat surat jalan transfer lalu cabang penerima mengklik `"Terima"`.
- **Business Logic:**
  - **Sumber Kebenaran Stok**: `SUM(ProductBatch.remainingQty)` untuk `ProductBatch` di cabang tersebut (tidak ada kolom `stock` terpisah di `Product`).
  - **Adjustment Positif (`quantityChange > 0`)**: Di dalam transaksi `Serializable`, menambah `remainingQty` pada batch terakhir di cabang (dibatasi `quantity = max(quantity, newRemaining)`), atau membuat batch `ADJ-...` jika belum ada batch, dengan harga dari batch referensi.
  - **Adjustment Negatif (`quantityChange < 0`)**: Mengurangi batch secara FIFO (`orderBy purchaseDate asc, createdAt asc`) secara kondisional.
  - **Transfer Stok (`POST` -> `PUT RECEIVE/CANCEL`)**: Pembuatan transfer langsung memotong batch di cabang asal secara FIFO (menyimpan rata-rata HPP dan meminjam/mengambil harga jual tertinggi dari batch sumber), status `IN_TRANSIT`. Saat `RECEIVE`, sistem secara atomik mengklaim `IN_TRANSIT -> RECEIVED` dan membuat `ProductBatch` baru (`TRF-...`) di cabang tujuan dengan mewarisi `costPrice` & `sellingPrice`. Saat `CANCEL`, sistem mengklaim `IN_TRANSIT -> CANCELLED` dan mengembalikan stok ke cabang asal (memakai `reinsertBatch`/penambahan batch asal).
- **Business Rules:** Transfer stok dikunci oleh feature flag paket `checkFeatureAccess(storeId, "transferStock")`; tenant multi-cabang wajib memilih `outletId` saat restock/adjustment; seluruh operasi stok memakai `IsolationLevel.Serializable` + `withWriteConflictRetry()`.
- **Validasi:** Zod pada `batch.ts`, `transfer.ts`; kuantitas adjustment != 0; cabang asal != tujuan; semua supplier/outlet/produk wajib milik `scope.storeId`.
- **Proses Otomatis:** Penomoran otomatis `BCH-YYYYMMDD-###` dan `TRF-YYYYMMDD-###` dengan retry `P2002`; pencatatan otomatis `FinanceEntry` (`RESTOCK`, arah `OUT`, nominal `quantity * costPrice`) saat restock; deteksi kedaluwarsa `<= 30 hari` & `< 7 hari`.
- **Hubungan Modul Lain:** Menyuplai ketersediaan barang dan harga jual ke POS (Modul 9), nilai HPP & valuasi ke Laporan/Pajak (Modul 12–13), dan arus kas keluar ke Buku Kas (Modul 12).
- **Pengaruh Database:** `product_batches`, `stock_adjustments`, `stock_transfers`, `stock_transfer_items`, `suppliers`, `finance_entries`, `activity_logs`.
- **Kondisi & Batasan:** Belum ada alur Purchase Order (PO) -> Penerimaan Barang (GRN) -> Retur Pembelian -> Hutang Usaha (AP). `ProductBatch.batchNumber` dan `StockTransfer.transferNumber` masih `@unique` global.
- **Status Implementasi:** `IMPLEMENTED & VERIFIED`.
- **Referensi File & Fungsi:** `src/lib/fifo.ts`, `src/lib/hpp.ts`, `src/app/api/{inventory,batches,suppliers}/**`, `src/app/(dashboard)/{inventory,suppliers}/**`.

---

### Modul 9: Kasir POS (Point of Sale), Transaksi Penjualan, Void & Struk Thermal/ESC-POS

- **Tujuan Bisnis:** Memproses transaksi penjualan kasir dari keranjang hingga cetak struk secara cepat, akurat harga/stoknya, terproteksi dari duplikasi/race condition, serta mendukung pembatalan terkontrol (void).
- **Hak Akses:** Kasir & transaksi (`POS_ROLES`: `ADMIN`, `MANAGER`, `CASHIER`); lihat detail penjualan semua (`SALE_DETAIL_ROLES` = `ADMIN`, `MANAGER`, `CASHIER` [hanya miliknya], `ACCOUNTANT` [read-only]); void (`POS_ROLES`, dengan kewajiban PIN untuk `CASHIER`).
- **Fitur Tersedia:** Halaman kasir `/pos` ber-toolbar penuh (info shift, koneksi printer USB/Bluetooth, tombol Kas & Modal untuk `FINANCE_ROLES`, toggle online/offline nyata dari `navigator.onLine`); pencarian grid/list & barcode Enter instan; pemilihan batch harga; pengaturan layanan (`DINE_IN` + pilih meja, `TAKEAWAY`), nama/member pelanggan, diskon nominal/% + alasan + otorisasi PIN; pembayaran 5 metode + uang diterima + kembalian; pratinjau & cetak struk browser & ESC/POS; riwayat penjualan (`/sales`) + ekspor CSV; detail transaksi (`/sales/[id]`) + cetak ulang & void.
- **Cara Penggunaan:** Kasir menambahkan produk di `/pos`, mengklik `Bayar / Checkout`, memilih tipe pesanan, pelanggan, diskon (jika ada + alasan), dan metode bayar; backend memvalidasi seluruh harga, stok, kebijakan diskon, pajak, shift, lalu menyimpan transaksi dan mengembalikan data struk otoritatif dari server.
- **Business Logic:** Lihat rincian penuh di [08_POS_TRANSACTION_LOGIC.md](./08_POS_TRANSACTION_LOGIC.md). Singkatnya:
  - Server **tidak pernah mempercayai harga/total dari klien** — harga selalu dibaca dari `ProductBatch` di cabang (`pos-pricing.ts`) dan total dihitung dengan Prisma `Decimal` (`pricing-rates.ts`).
  - Pemotongan stok memakai FIFO/FEFO/AVERAGE sesuai `Outlet.costingMethod`; jika `Product.productType === "SERVICE"` tidak ada pengurangan batch fisik apabila memakai alur service (catatan: di `POST /api/sales` saat ini semua item kecuali bahan racik tetap mengecek batch `priceBatch` > 0 agar punya harga jual, dan untuk `SERVICE` tetap mencari batch harga!).
  - `POST /api/sales/[id]/void` mengklaim atomik `isVoided: false -> true`, mengembalikan stok batch (`SaleItemBatch` + bahan resep jika `MANUFACTURED`), membatalkan tiket `KDSOrder` aktif (`CANCELED`), membalik statistik `Customer`, mencatat `FinanceEntry(SALE_VOID, OUT)` **hanya untuk transaksi tunai** (atau bila `SALE` tercatat), serta menegakkan aturan *late void* jika `CashShift` sudah tutup.
- **Business Rules:** Diskon manual kasir `> Store.maxCashierDiscountPercent` (default 10%) wajib PIN `ADMIN`/`MANAGER`; diskon manual wajib `discountReason`; pembayaran non-cash `>= Rp 250.000` wajib `paymentRef`; `TEMPO` wajib `customerId` atau `customerName >= 3 char`; `CASH` wajib `paidAmount >= totalAmount`; idempotensi unik per `(storeId, idempotencyKey)`.
- **Validasi:** Zod `createSaleSchema` (`src/lib/validators/sale.ts`) + `discount-policy.ts` + `payment-policy.ts` + `void-policy.ts`.
- **Proses Otomatis:** Penomoran invoice `INV-YYYYMMDD-XXXX` (retry `P2002`); pengaitan otomatis ke `CashShift` aktif jika ada; pengiriman tiket KDS otomatis sesuai `Outlet.kitchenWorkflow`; pembuatan `FinanceEntry(SALE, IN)`; pengikatan `LaundryJobOrder` jika ada flag laundry; `ActivityLog`.
- **Hubungan Modul Lain:** Inti integrasi ke Modul 8, 10, 11, 12, 13, 14, 15, dan 16.
- **Pengaruh Database:** `sales`, `sale_items`, `sale_item_batches`, `product_batches`, `cash_shifts`, `finance_entries`, `kds_orders`, `restaurant_tables`, `customers`, `laundry_job_orders`, `activity_logs`.
- **Kondisi & Batasan:** Tidak ada Hold/Resume cart di DB, tidak ada Split Payment, `DELIVERY` ada di backend namun tidak ditampilkan di `CheckoutDialog` UI, diskon per-item ada di `use-cart.ts` namun tidak ada inputnya di `CartItem`. Pembayaran `TEMPO` biasa belum punya UI/API pelunasan piutang khusus (hanya `CateringPayment` dan `Laundry` yang punya pelunasan lanjutan).
- **Status Implementasi:** `IMPLEMENTED & VERIFIED` (fitur inti); `NOT IMPLEMENTED` untuk Hold/Resume, Split Payment, dan Pelunasan TEMPO Ritel.
- **Referensi File & Fungsi:** `src/app/api/sales/**`, `src/lib/{pos-pricing,pricing-rates,discount-policy,payment-policy,void-policy,fifo,hpp}.ts`, `src/lib/escpos/*`, `src/components/{pos/*,shared/thermal-receipt.tsx}`, `src/hooks/use-cart.ts`, `src/app/(pos)/pos/page.tsx`, `src/app/(dashboard)/sales/**`.

---

### Modul 10: Manajemen Shift Kasir (Laci Kas) & Z-Report

- **Tujuan Bisnis:** Mengendalikan akuntabilitas laci uang fisik kasir per shift kerja, mendeteksi selisih uang fisik (*short* / *over*), menghasilkan *Z-Report* yang dibekukan, dan mencatat audit koreksi/cetak ulang pasca-tutup.
- **Hak Akses:** `POS_ROLES` untuk buka/tutup/ringkas shift (`/api/pos/shifts`, `/api/pos/shift-summary`); `SHIFT_HISTORY_ROLES` (`ADMIN`, `MANAGER`, `CASHIER` [hanya shift miliknya]) untuk `/shifts` & `/api/pos/shifts/history` & `[id]`.
- **Fitur Tersedia:** Buka shift dengan `startingCash` (`ShiftDialog`), ringkasan shift aktif (`/api/pos/shift-summary`), tutup shift dengan `actualCash` + Z-Report bernomor urut (`Z-YYYYMMDD-###`), riwayat shift & cetak ulang Z-Report (`/shifts`), penandaan `lateVoidCount` & `reprintCount`.
- **Cara Penggunaan:** Kasir membuka `ShiftDialog` ("Shift & Kas") dari header `/pos` untuk mencatat modal laci awal atau melakukan tutup kasir akhir shift dengan menghitung uang fisik laci; manager memantau seluruh riwayat selisih di `/shifts`.
- **Business Logic:**
  - `expectedCash = openingCash + totalCashSales - totalCashRefunds`.
  - Selisih `variance = closingCash - expectedCash` dianggap `BALANCED` bila `< 0.005`, `SHORT` jika `< 0`, `OVER` jika `> 0`.
  - Saat tutup shift (`shift-service.ts`), apabila non-balanced, sistem otomatis membuat `FinanceEntry` dengan sumber `SHIFT_VARIANCE` (`OUT` untuk `SHORT`, `IN` untuk `OVER`) dan membekukan snapshot Z-Report di `CashShift.reportJson`.
  - Jika transaksi yang terikat ke shift yang sudah `CLOSED` dibatalkan oleh `ADMIN`/`MANAGER`, sistem menaikkan `lateVoidCount` dan `lastLateVoidAt`.
  - Setiap pengambilan detail Z-Report shift yang sudah tutup (`GET /api/pos/shifts/[id]`) menaikkan `reprintCount` dan mencatat `SHIFT_REPRINTED`.
- **Business Rules:** 1 kasir maksimal memiliki 1 shift `OPEN` pada satu waktu di outlet terkait; kasir dilarang melakukan void atas transaksi dari shift yang sudah tutup (harus `ADMIN`/`MANAGER` dengan alasan minimal 5 karakter).
- **Validasi:** `startingCash >= 0`, `actualCash >= 0`, batas rentang tanggal riwayat.
- **Proses Otomatis:** Pembuatan `FinanceEntry(SHIFT_VARIANCE)`, pembekuan JSON laporan, penomoran Z-Report unik per tenant, auto-link transaksi di jendela waktu `findShiftForSale`.
- **Hubungan Modul Lain:** Terhubung ke POS (Modul 9) dan Buku Kas (Modul 12).
- **Pengaruh Database:** `cash_shifts`, `finance_entries`, `activity_logs`.
- **Kondisi & Batasan:**
  1. Membuka shift **tidak wajib** sebelum checkout POS (kasir dapat checkout dengan `shiftId = null`).
  2. Jika kasir membuka `ShiftDialog` tutup kasir sebelum pernah buka shift, `POST /api/pos/shift-summary` otomatis membuka shift baru yang *backdated* ke awal hari bisnis (`getBusinessDayStart()`).
  3. Transaksi kas masuk/keluar manual lewat `CashMovementDialog` di POS masuk ke `FinanceEntry(MANUAL)`, **bukan** ke hitungan kas diharapkan `CashShift`.
- **Status Implementasi:** `IMPLEMENTED & VERIFIED`.
- **Referensi File & Fungsi:** `src/lib/{shift,shift-ledger,shift-service}.ts`, `src/app/api/pos/{shifts/**,shift-summary/route.ts}`, `src/components/pos/shift-dialog.tsx`, `src/app/(dashboard)/shifts/page.tsx`.

---

### Modul 11: Pelanggan & Loyalitas (CRM)

- **Tujuan Bisnis:** Menyimpan basis data pelanggan member, tier keanggotaan, poin loyalitas, frekuensi kunjungan, dan riwayat belanja, serta mendukung penahanan piutang (`TEMPO`).
- **Hak Akses:** Baca/buat/ubah profil dasar (`POS_ROLES` & `/customers`); kelola `isActive`, `loyaltyPoints`, dan `memberTier` secara administratif (`ADMIN_MANAGER_ROLES`).
- **Fitur Tersedia:** Direktori pelanggan (`/customers`) dengan pencarian nama/HP/email, filter tier (`BRONZE`, `SILVER`, `GOLD`, `PLATINUM`), tambah/edit data, aktif/nonaktifkan pelanggan (soft delete `isActive: false`); pencarian dan pilihan pelanggan langsung di `CheckoutDialog` POS.
- **Cara Penggunaan:** Kasir memilih pelanggan saat checkout; atau Admin/Manager mengelola tier dan aktivasi pelanggan di `/customers`.
- **Business Logic:** Setiap transaksi yang memilih `customerId` menambah `visitCount += 1`, `totalSpent += totalAmount`, `lastVisitAt = now`, dan `loyaltyPoints += Math.floor(Number(totalAmount) / 10000)` (1 poin per Rp 10.000). Saat void, angka-angka tersebut dibalik (`decrement` dengan penjagaan minimal `0`).
- **Business Rules:** `CASHIER` tidak diizinkan mengubah `isActive`, `loyaltyPoints`, atau `memberTier` di `PUT /api/customers` (mencegah manipulasi poin/penghapusan histori).
- **Validasi:** Zod `customerSchema`, `email` valid atau kosong, kepemilikan `storeId`.
- **Proses Otomatis:** Akumulasi dan pembalikan otomatis statistik loyalty pada checkout & void.
- **Hubungan Modul Lain:** POS (Modul 9), Catering & Tempo.
- **Pengaruh Database:** `customers`.
- **Kondisi & Batasan:** Belum ada alur penukaran (*redeem*) poin loyalitas di POS menjadi potongan harga atau reward; kenaikan tier belum otomatis dari `totalSpent` (diubah manual oleh Admin/Manager).
- **Status Implementasi:** `IMPLEMENTED` (CRM & earn/reverse points); `NOT IMPLEMENTED` untuk *point redemption* & *auto-tier upgrade*.
- **Referensi File & Fungsi:** `src/lib/validators/customer.ts`, `src/app/api/customers/route.ts`, `src/app/api/sales/route.ts`, `src/app/api/sales/[id]/void/route.ts`, `src/app/(dashboard)/customers/page.tsx`.

---

### Modul 12: Buku Kas Keuangan (Finance Ledger) & Rekap Pajak SAK EMKM

- **Tujuan Bisnis:** Mencatat arus kas masuk dan keluar operasional toko dalam buku kas terstruktur, mengelola kategori kas kustom, serta menyajikan rekapitulasi pajak tahunan/bulanan sesuai regulasi UMKM Indonesia.
- **Hak Akses:** `FINANCE_ROLES` (`ADMIN`, `MANAGER`, `ACCOUNTANT`) pada `/finance`, `/finance/tax`, `/api/finance/**`.
- **Fitur Tersedia:**
  - **Buku Kas (`/finance`)**: KPI Saldo Bisnis akumulatif, Pemasukan, Pengeluaran, Arus Bersih; grafik batang breakdown Sumber & Kategori; tabel mutasi kas berfilter tanggal/arah/sumber/kategori/pencarian; input/edit/arsip transaksi manual; kelola kategori manual (`POST/PATCH/DELETE /api/finance/categories`); entri cepat dari tombol `Kas & Modal` di POS (`CashMovementDialog`).
  - **Pajak & SAK EMKM (`/finance/tax`)**: Buku Peredaran Bruto bulanan Jan–Des dengan filter Tahun Pajak & Cabang; rekap DPP/Bruto, Pajak Terpungut (PB1/PPN), HPP FIFO, Laba Kotor, estimasi PPh Final 0,5% (PP 55/2022) beserta PTKP Rp 500 juta kumulatif; tombol cetak rekap.
- **Cara Penggunaan:** Transaksi penjualan, restock, void tunai, dan selisih shift tercatat otomatis; akuntan/manager mencatat biaya listrik, sewa, gaji, atau suntikan modal secara manual di `/finance` dan mencetak rekap pajak tahunan di `/finance/tax`.
- **Business Logic:**
  - Entri otomatis (`SALE`, `SALE_VOID`, `RESTOCK`, `SHIFT_VARIANCE`) ditandai kategori sistem (`isSystem: true`) dan tidak dapat diedit/diarsipkan secara manual.
  - Perhitungan PPh Final 0,5% di `tax-summary/route.ts` mengakumulasikan `grossRevenue = sum(totalAmount - taxAmount)` bulan demi bulan dalam tahun kalender berjalan, dan mulai mengenakan `0.5%` hanya pada porsi omzet di atas `Rp 500.000.000`.
- **Business Rules:** `archivedAt IS NULL` dipakai sebagai filter saldo aktif; `FinanceCategory` sistem otomatis dipastikan eksis per store melalui `getSystemFinanceCategoryId()`; edit kategori manual melarang perubahan jika masih dipakai atau bila merupakan kategori sistem.
- **Validasi:** Zod `finance.ts`, validasi `year` (2000–2100), batas rentang tanggal, kepemilikan `categoryId` & `outletId`.
- **Proses Otomatis:** Auto-posting dari checkout, void tunai, restock, dan tutup shift; pembukuan pelunasan laundry.
- **Hubungan Modul Lain:** Menerima posting dari Modul 8, 9, 10, 16.
- **Pengaruh Database:** `finance_entries`, `finance_categories`.
- **Kondisi & Batasan (`POTENTIAL ISSUE`):**
  1. Model pembukuan berupa *single-entry cashbook*, bukan akuntansi *double-entry* (belum ada COA/jurnal/neraca/arus piutang-hutang).
  2. Penghitungan PTKP Rp 500 juta pada `tax-summary` diterapkan ke **semua toko tanpa mengecek `Store.legalEntityType`**, padahal secara regulasi PP 55/2022 pengecualian 500 juta hanya berlaku untuk Wajib Pajak Orang Pribadi (`PERORANGAN`), bukan badan (`PT`/`CV`), dan batas 4,8 M/tahun tidak memicu blokir/peringatan.
  3. `SALE` bertipe `TEMPO` & `CATERING` mencatat `FinanceEntry(SALE, IN)` penuh saat checkout, bukan saat kas termin benar-benar masuk.
- **Status Implementasi:** `IMPLEMENTED & VERIFIED` (sesuai kontrak cashbook & formula yang ada).
- **Referensi File & Fungsi:** `src/lib/finance.ts`, `src/lib/validators/finance.ts`, `src/app/api/finance/{route.ts,[id]/route.ts,categories/**,tax-summary/route.ts}`, `src/app/(dashboard)/finance/{page.tsx,tax/page.tsx}`, `src/components/pos/cash-movement-dialog.tsx`.

---

### Modul 13: Dashboard Eksekutif & Laporan Analisis Bisnis

- **Tujuan Bisnis:** Menyajikan ringkasan kinerja real-time (omzet hari ini, profit, transaksi, nilai rata-rata transaksi, low stock, produk aktif) dan grafik analitik multidimensi dengan definisi metrik finansial yang seragam.
- **Hak Akses:** `DASHBOARD_ROLES` (`ADMIN`, `MANAGER`, `ACCOUNTANT`).
- **Fitur Tersedia:** `/dashboard` (6 kartu KPI `SummaryCards` + 6 widget grafik independen dengan filter tanggal/minggu masing-masing + tombol aksi cepat + banner jika dialihkan karena modul diblokir); `/reports` (konsolidasi & filter per cabang `outletId`, rentang laporan + rentang mingguan, 7 KPI omzet/pajak/service charge/neto/HPP/laba/margin, 5 grafik analisis).
- **Cara Penggunaan:** Pemilik/Manager/Akuntan membuka `/dashboard` untuk ringkasan cepat hari bisnis aktif, atau membuka `/reports` untuk membedah performa cabang tertentu maupun konsolidasi seluruh gerai.
- **Business Logic:** Memakai definisi kanonik `calculateNetRevenue` (`totalAmount - taxAmount`) dan `calculateGrossProfit` (`totalAmount - taxAmount - totalCost`). Batas "hari ini" pada `/api/dashboard/summary` mengikuti **business day cutoff** dari pengaturan platform (`BotSettings.closingTimeLocal` + `timezone`, default `22:00` `Asia/Jakarta`). Grafik tren mingguan mengikuti Senin–Minggu (`dashboard-periods.ts`) dalam zona waktu bisnis (`formatInTimeZone`).
- **Business Rules:** Transaksi `isVoided: true` selalu dikecualikan; transaksi milik tenant yang belum terikat cabang (`outletId: null`, `storeId: scope.storeId`) tetap ikut dihitung; hanya cabang aktif atau milik tenant yang dapat dipilih pada filter `outletId`.
- **Validasi:** Validasi format tanggal `YYYY-MM-DD`, rentang maksimal hari/konsistensi `startDate <= endDate`.
- **Proses Otomatis:** Agregasi real-time langsung dari database pada setiap request (tanpa cache/tabel agregat terpisah).
- **Hubungan Modul Lain:** Mengambil data transaksi Modul 9, produk/batch Modul 7–8, dan konfigurasi jam tutup bisnis dari `BotSettings`.
- **Pengaruh Database:** Baca-saja terhadap `sales`, `sale_items`, `products`, `product_batches`, `categories`, `outlets`, `bot_settings`.
- **Kondisi & Batasan:** Tidak ada tombol ekspor PDF/CSV langsung pada `/reports` (ekspor CSV ada pada `/sales`, cetak browser ada di `/finance/tax` & `/shifts`); chart menggunakan sampling/agregasi per query langsung.
- **Status Implementasi:** `IMPLEMENTED & VERIFIED`.
- **Referensi File & Fungsi:** `src/lib/{dashboard,reporting,dashboard-periods,business-day,business-timezone,pricing-rates}.ts`, `src/app/api/{dashboard/summary,dashboard/overview,reports}/route.ts`, `src/app/(dashboard)/{dashboard/page.tsx,reports/page.tsx}`, `src/components/dashboard/*.tsx`.

---

### Modul 14: Vertikal F&B — Manajemen Meja, QR Menu Mandiri & Kitchen Display System (KDS)

- **Tujuan Bisnis:** Memfasilitasi manajemen denah meja dan QR menu untuk restoran/kafe (`FNB_CAFE`, `FNB_RESTAURANT`) serta sinkronisasi antrean masak real-time antara kasir dan stasiun dapur/bar (`FNB_*`).
- **Hak Akses:** `/tables` & `/api/tables` (`ADMIN`/`MANAGER` penuh; `CASHIER` hanya boleh mengubah `isOccupied`); `/kds` & `/api/kds` (`KDS_ROLES`: `ADMIN`, `MANAGER`, `CASHIER`, `KITCHEN`); `/order/[token]` & `GET /api/order` (Publik tanpa login).
- **Fitur Tersedia:**
  - **Meja & QR (`/tables`)**: Buat meja (nomor, area/lantai, kapasitas 1–50 kursi, cabang), status `Tersedia`/`Terisi`, salin tautan `/order/[qrToken]`, pratinjau/cetak kode QR, hapus meja.
  - **Menu QR Mandiri (`/order/[token]`)**: Menampilkan profil cabang, daftar kategori, daftar produk aktif di cabang beserta stok & harga saat ini dalam mode **katalog baca-saja (*menu showcase*)**.
  - **KDS (`/kds`)**: Mode *Dark Cockpit* / *Terang*, tampilan Kanban 3 kolom atau Grid, filter cabang & stasiun (`ALL`/`KITCHEN`/`BAR`), timer sejak `queuedAt` (peringatan kuning `>= 10m`, merah berkedip `>= 15m`), suara lonceng dapur saat pesanan bertambah, auto-refresh polling 6 detik.
- **Cara Penggunaan:** Kasir memilih meja pada `CheckoutDialog` (meja otomatis berstatus `isOccupied: true` hingga transaksi di-void atau meja dikosongkan manual di kasir/meja? **Catatan:** di codebase saat ini meja tidak otomatis kosong saat KDS `SERVED`, hanya dibebaskan otomatis saat void atau oleh perubahan status). Di dapur, koki memindahkan tiket `QUEUED -> COOKING -> READY -> SERVED`.
- **Business Logic:** Pada `POST /api/sales`, pembuatan tiket `KDSOrder` dipicu berdasarkan `Outlet.kitchenWorkflow`: `DIRECT_SERVE` melewati KDS; `KITCHEN_DISPATCH` mengirim semua item (dikelompokkan menjadi tiket per stasiun `KITCHEN`/`BAR`); `HYBRID` mengirim item selain stasiun `GENERAL`.
- **Business Rules:** `POST /api/order` dikunci `403` (pelanggan memesan via QR tidak membuat transaksi langsung ke kasir — sesuai keputusan KD-P1). `PUT /api/kds` menolak pembaruan tiket milik transaksi `isVoided` atau tiket yang sudah terminal (`SERVED`, `CANCELED`). Fitur KDS di-gate oleh `checkFeatureAccess(storeId, "kds")` pada `POST/PUT /api/kds`, dan akses halaman/API disekat berdasarkan `businessType` di `proxy.ts`.
- **Validasi:** Zod `tableSchema`, `order` rate-limit publik, validasi `table.outletId` wajib non-null agar menu QR hanya menampilkan produk milik toko & cabang meja terkait (`R-067`).
- **Proses Otomatis:** Pembuatan `qrToken` unik `tbl_<random>` atau custom; pemisahan otomatis tiket `KDSOrder` per stasiun saat checkout; pembatalan tiket KDS otomatis saat sale di-void.
- **Hubungan Modul Lain:** POS (Modul 9), Cabang/Outlet (Modul 5), Business Catalog.
- **Pengaruh Database:** `restaurant_tables`, `kds_orders`, `sales`, `activity_logs`.
- **Kondisi & Batasan:**
  1. Gambar QR meja dimuat dari layanan pihak ketiga `https://api.qrserver.com/v1/create-qr-code/...` (membocorkan `qrToken` URL ke pihak ketiga).
  2. Status `table.isOccupied = true` tidak ter-reset otomatis saat tiket KDS mencapai `SERVED` (harus dilepas manual atau melalui void, padahal UI `/tables` bahkan belum menyediakan tombol toggle `"Kosongkan Meja"` secara langsung!).
  3. Di halaman `/kds`, filter stasiun hanya menampilkan tombol `Semua`, `Dapur`, dan `Bar` — stasiun `DESSERT` tidak memiliki filter tab terpisah di UI meskipun ada di `StationType` enum!
- **Status Implementasi:** `IMPLEMENTED & VERIFIED` untuk KDS & Table showcase; `NOT IMPLEMENTED` untuk *Self-Order Cart Submission* (`POST /api/order` sengaja `403` per KD-P1) dan tombol reset okupansi meja.
- **Referensi File & Fungsi:** `src/app/api/{tables,kds,order}/route.ts`, `src/app/(dashboard)/{tables,kds}/page.tsx`, `src/app/order/[token]/page.tsx`.

---

### Modul 15: Vertikal Catering — Jadwal Acara, DP & Pelunasan Bertahap

- **Tujuan Bisnis:** Menangani pesanan jumlah besar/terjadwal untuk usaha `CATERING` beserta pencatatan DP, pelunasan bertahap (*installments*), tanggal acara, jadwal kirim, dan tahap produksi.
- **Hak Akses:** Hanya tenant bertipe `businessType === "CATERING"`; peran `POS_ROLES` (`ADMIN`, `MANAGER`, `CASHIER`).
- **Fitur Tersedia:** Halaman khusus `/catering`: 4 kartu ringkasan (Pesanan Aktif, Acara ≤ 7 Hari, Sisa Tagihan Belum Lunas, Total DP Diterima); filter status (`BOOKED`, `CONFIRMED`, `IN_PRODUCTION`, `DELIVERED`, `COMPLETED`, `CANCELLED`); buat pesanan catering baru (`Buat Pesanan Catering`); dialog detail berisi rincian menu, jadwal, buku kas `CateringPayment`, tombol catat pembayaran cicilan (`POST /api/sales/[id]/catering-payment`), transisi maju tahap (`POST /api/sales/[id]/catering-status`), dan pembatalan (`CANCELLED`).
- **Cara Penggunaan:** Admin/Kasir toko Catering membuka `/catering`, mengklik `"Buat Pesanan Catering"` (mengirim ke `POST /api/sales` dengan `paymentType: "TEMPO"`, `orderType: "DELIVERY"`, `cateringEventDate`, opsional `cateringDeposit`), lalu menerima cicilan lewat `"Catat Pembayaran"` dan menggeser status pesanan.
- **Business Logic:**
  - `canTransitionCateringStatus`: `BOOKED -> [CONFIRMED, CANCELLED]`, `CONFIRMED -> [IN_PRODUCTION, CANCELLED]`, `IN_PRODUCTION -> [DELIVERED, CANCELLED]`, `DELIVERED -> [COMPLETED]` (tidak bisa dibatalkan lagi), `COMPLETED/CANCELLED -> []`.
  - Mencapai `COMPLETED` **mensyaratkan sisa tagihan `<= 0`** (`cateringRemaining`).
  - Saat DP > 0 pada pembuatan pesanan, otomatis dibuat 1 baris `CateringPayment`. Saat cicilan masuk via `/catering-payment`, `Sale.cateringPaidAmount` bertambah secara atomik dalam transaksi.
- **Business Rules:** Fitur catering ditolak `403` untuk jenis usaha non-`CATERING` baik di `proxy.ts` maupun `POST /api/sales`. Pembayaran tidak boleh melebihi sisa tagihan.
- **Validasi:** Nama pemesan minimal 2 char; tanggal acara wajib; DP `0 <= deposit <= totalAmount`; validasi sisa tagihan pada `catering-payment`.
- **Proses Otomatis:** Pemotongan stok & tiket KDS terjadi saat pembuatan pesanan di `POST /api/sales`; pencatatan `CateringPayment`; log `CATERING_PAYMENT`, `CATERING_STATUS_UPDATED`.
- **Hubungan Modul Lain:** POS/Sales (Modul 9), KDS (Modul 14), Buku Kas (Modul 12).
- **Pengaruh Database:** `sales` (kolom `isCatering`, `catering*`), `catering_payments`, `activity_logs`.
- **Kondisi & Batasan (`POTENTIAL ISSUE`):** `POST /api/sales` membukukan **100% `totalAmount`** ke `FinanceEntry(SALE, IN)` di muka saat booking dibuat, sedangkan cicilan `CateringPayment` tidak membuat `FinanceEntry` dan pembatalan via `/catering-status` (`CANCELLED`) **tidak mengembalikan stok maupun membalik `FinanceEntry`** (hanya tombol Void di `/sales/[id]` yang membalik stok & `FinanceEntry`).
- **Status Implementasi:** `IMPLEMENTED & VERIFIED` (sesuai batasan teraudit di `BUSINESS_LOGIC_REVIEW.md`).
- **Referensi File & Fungsi:** `src/lib/catering.ts`, `src/app/api/sales/{route.ts,[id]/catering-payment/route.ts,[id]/catering-status/route.ts}`, `src/app/(dashboard)/catering/page.tsx`.

---

### Modul 16: Vertikal Laundry — Work Order, Rak Simpan & Pelacakan Publik

- **Tujuan Bisnis:** Mengelola alur kerja pencucian kiloan/satuan dari terima timbangan di kasir, proses cuci-kering-setrika, penempatan di rak simpan, pelunasan saat ambil, hingga portal pelacakan pelanggan via QR/token tanpa login.
- **Hak Akses:** Hanya tenant `businessType === "LAUNDRY"`; halaman `/laundry` & `/api/laundry/jobs` (`LAUNDRY_ROLES`: `ADMIN`, `MANAGER`, `CASHIER`, `INVENTORY`); halaman `/lacak/[token]` & `GET /api/laundry/track` (Publik tanpa login).
- **Fitur Tersedia:** Pendaftaran job order laundry dari POS atau dialog langsung di `/laundry` (via `POST /api/laundry/jobs` atau terintegrasi `POST /api/sales`); status pipeline 6 tahap (`QUEUED`, `WASHING`, `DRYING`, `IRONING`, `READY`, `COMPLETED`); input berat kg/estimasi selesai/catatan khusus/DP/`rackLocation`; dialog pelunasan saat pickup jika `remainingAmount > 0`; tautan WhatsApp `wa.me/62...` untuk memberitahu pelanggan; halaman publik `/lacak/[token]` dengan kode token acak 20 hex char atau pencarian kode resi + 4 digit terakhir HP.
- **Cara Penggunaan:** Kasir memasukkan order laundry (dapat lunas, DP, atau bayar nanti) → mencetak struk berisi tautan & QR `/lacak/[token]` → operator/staf di `/laundry` menggeser tahap cucian (`QUEUED -> WASHING -> DRYING -> IRONING -> READY`) sambil mengisi nomor rak → saat diambil, kasir menyelesaikan ke `COMPLETED` (jika masih ada sisa tagihan, muncul modal pilih metode bayar pelunasan).
- **Business Logic:**
  - Transisi status dikontrol *state machine* (`ALLOWED_LAUNDRY_TRANSITIONS`) yang memungkinkan maju atau melewati tahap tertentu menuju `READY`/`COMPLETED` namun melarang mundur atau mengubah order yang sudah `COMPLETED`.
  - Ketika job berpindah ke `COMPLETED` dan `remainingAmount > 0`, API mewajibkan `paymentMethod`, menyetel `remainingAmount = 0`, `paymentStatus = "PAID"`, dan membuat `FinanceEntry(SALE, IN)` sebesar sisa yang baru diterima.
- **Business Rules:** `LaundryJobOrder.trackingToken` dibangkitkan memakai 10 byte acak kriptografis (`20 hex char`); `/api/laundry/track` membatasi rate limit per IP (`60 req/15 menit`) dan membutuhkan kecocokan `token` penuh atau pasangan `jobCode` + 4 digit terakhir `customerPhone`.
- **Validasi:** Skema item/berat/DP; DP tidak boleh melebihi total tagihan; validasi kepemilikan tenant.
- **Proses Otomatis:** Generasi `jobCode` (`LND-YYYYMMDD-###`) & `trackingToken`; pembuatan `FinanceEntry` pada pelunasan pickup; log `LAUNDRY_CREATED`, `LAUNDRY_UPDATED`.
- **Hubungan Modul Lain:** POS/Sales (Modul 9), Buku Kas (Modul 12), Struk Thermal (URL tracking tercetak).
- **Pengaruh Database:** `laundry_job_orders`, `sales`, `finance_entries`, `activity_logs`.
- **Kondisi & Batasan (`POTENTIAL ISSUE`):**
  1. Jika transaksi laundry di POS memakai `paymentType: "TEMPO"`, `POST /api/sales` membuat `FinanceEntry(SALE, IN)` untuk **100% `totalAmount`**, lalu saat diambil dan dilunasi di `/laundry`, `PUT /api/laundry/jobs` membuat **lagi `FinanceEntry(SALE, IN)`** sebesar `remainingAmount` → terjadi **pencatatan ganda pemasukan kas** pada skenario TEMPO Laundry!
  2. `LaundryJobOrder.jobCode` di schema masih `@unique` global.
- **Status Implementasi:** `IMPLEMENTED & VERIFIED`.
- **Referensi File & Fungsi:** `src/app/api/laundry/{jobs,track}/route.ts`, `src/app/(dashboard)/laundry/page.tsx`, `src/app/(public)/lacak/[token]/page.tsx`.

---

### Modul 17: Bot Telegram AI Platform & Pekerjaan Terjadwal (Cron/Worker)

- **Tujuan Bisnis:** Menyediakan antarmuka tanya-jawab bisnis berbasis LLM (OpenAI) dan ringkasan penutupan harian otomatis melalui Telegram bagi operator platform (`SUPER_ADMIN`), serta menjalankan cron billing & referral.
- **Hak Akses:** Pengaturan `/platform/bot` & `/api/settings/bot` (`SUPER_ADMIN`); webhook `/api/telegram/webhook` (verifikasi `x-telegram-bot-api-secret-token`); cron endpoints `/api/cron/*` (verifikasi `CRON_SECRET` constant-time); proses background `src/bot/worker.ts`.
- **Fitur Tersedia:** Konfigurasi status bot aktif/nonaktif, timezone (`Asia/Jakarta`), jam cutoff harian (`22:00`), status summary otomatis, enkripsi AES-GCM penyimpanan `OpenAI API Key` & `Telegram Bot Token`; otorisasi chat Telegram kandidat yang mengirim `/start` beserta penanda `canReceiveSummary`; AI Q&A bahasa alami; ringkasan harian saat hari bisnis berakhir; worker antrean `BotJob` dengan *stale lock recovery* (>10 menit).
- **Cara Penggunaan:** `SUPER_ADMIN` mengisi API key OpenAI & Token Telegram di `/platform/bot`, mengirim `/start` ke bot dari Telegram lalu memberi otorisasi chat tersebut di UI; worker (`npm run bot:worker`) dan cron scheduler mengeksekusi antrean secara berkala.
- **Business Logic:**
  - Webhook Telegram menyimpan pesan masuk sebagai `BotJob(TELEGRAM_QA)` (tidak langsung menunggu respons AI agar webhook cepat).
  - Worker mengambil job secara atomik (`claimNextBotJob`), mereset lock yang kedaluwarsa (`> 10 menit`), memanggil `answerTelegramQuestion` (AI memanggil fungsi data penjualan/stok) atau `sendDailyClosingSummary` saat cutoff jam tutup terlampaui.
  - `/api/cron/billing-referral` memanggil `renewDueSubscriptions()` + `generatePayoutBatch()`.
  - `/api/cron/daily-summary` menjalankan pengecekan summary harian.
- **Business Rules:** Hanya chat dengan `isAuthorized: true` yang dijawab pertanyaannya; hanya 1 chat bertanda `canReceiveSummary` yang menerima broadcast ringkasan; pengirim `/start` yang bukan terotorisasi hanya mendaftarkan chat sebagai kandidat.
- **Validasi:** Skema Zod `botSettingsUpdateSchema` (`HH:mm` jam tutup, IANA timezone valid); secret webhook & cron fail-closed (`503` bila `CRON_SECRET` belum dikonfigurasi).
- **Proses Otomatis:** Enkripsi/dekripsi secret (`bot/secrets.ts`), pembersihan/pemulihan lock macet, antrean retry `attempts < 3`.
- **Hubungan Modul Lain:** Membaca `reporting.ts` dan `dashboard.ts`; cron menggerakkan `billing-service.ts` dan `referral-engine.ts`.
- **Pengaruh Database:** `bot_settings`, `telegram_chat_bindings`, `bot_jobs`, plus membaca tabel sales/batches untuk ringkasan.
- **Kondisi & Batasan (`POTENTIAL ISSUE`):**
  1. `BotSettings` & `TelegramChatBinding` berbentuk singleton global tanpa `storeId`, dan `src/lib/bot/qa.ts` + `summary.ts` memanggil fungsi `reporting.ts` **tanpa `storeId`** — sehingga mengagregasikan data **seluruh tenant (termasuk demo!) secara global** (`SEC-014`). Karena itu modul ini dikunci khusus `SUPER_ADMIN` dan **belum aman dibuka untuk masing-masing tenant**.
  2. Default model di `qa.ts` & `summary.ts` tertulis `"gpt-5.5"` (jika env `OPENAI_MODEL` kosong), sementara Docker compose menyetel `OPENAI_MODEL=gpt-4o-mini`.
- **Status Implementasi:** `BACKEND ONLY` / `IMPLEMENTED` untuk level Platform (`SUPER_ADMIN`); `NOT IMPLEMENTED` untuk fitur Bot per-tenant.
- **Referensi File & Fungsi:** `src/bot/{worker,sync-webhook}.ts`, `src/lib/bot/{jobs,qa,secrets,settings,summary,telegram}.ts`, `src/lib/{business-day,business-timezone,cron-auth}.ts`, `src/app/api/{telegram/webhook,settings/bot,cron/billing-referral,cron/daily-summary}/route.ts`, `src/app/(dashboard)/platform/bot/page.tsx`.

---

### Modul 18: Activity Log, Notifikasi, Profil Pengguna & Halaman Publik Marketing/Legal

- **Tujuan Bisnis:** Menyediakan jejak audit operasional per tenant, menu lonceng notifikasi real-time pada navbar, manajemen profil/password mandiri, serta situs pemasaran & dokumen legal publik.
- **Hak Akses:** `/activity-log` & `GET /api/activity-log` (`ADMIN`, `MANAGER`); `/profile` & `/api/profile/**` (semua peran terautentikasi); publik (`/`, `/fitur`, `/harga`, `/hardware`, `/solusi`, `/solusi/fnb`, `/solusi/ritel`, `/blog`, `/demo`, `/referral`, `/kebijakan-privasi`, `/syarat-ketentuan`, `/api/public/plans`, `/api/health`).
- **Fitur Tersedia:** Log aktivitas terfilter per `action` dengan presentasi ramah manusia (`activity-log-presenter.ts`); lonceng notifikasi di navbar dengan `last-read` di `localStorage` dan pemisahan jelas antara state *loading* / *error* / *kosong* / *unread*; ubah password dengan penerbitan ulang cookie sesi agar sesi user sendiri tetap aktif; landing page + halaman legal PT New Asia Tech; `/api/health` yang mengecek `SELECT 1` DB.
- **Cara Penggunaan:** User melihat profil/mengubah password di `/profile`; Admin/Manager memantau aktivitas staf di `/activity-log` atau lonceng navbar; publik menelusuri fitur & harga (dinamis dari `SubscriptionPlan` DB dengan fallback statis).
- **Business Logic:** Pengambilan `/api/activity-log` dibatasi per `scope.storeId` dan paginasi `1..100`. Perubahan password via `PUT /api/profile/password` memvalidasi password lama, mencegah password baru sama dengan lama, mengupdate `passwordHash`, lalu menerbitkan ulang cookie sesi baru di response.
- **Business Rules:** Redirect permanen (308) di `proxy.ts` untuk URL lama: `/pricing -> /harga`, `/request-demo -> /demo`, `/mitra -> /referral`, `/brand -> /`.
- **Validasi:** Password baru min 6 char dan berbeda dari password saat ini; konfirmasi password cocok.
- **Proses Otomatis:** Pencatatan otomatis `ActivityLog` di seluruh API mutasi (`logActivity()`), `sitemap.ts` dan `robots.ts` SEO, structured data JSON-LD FAQ di `/`.
- **Hubungan Modul Lain:** `logActivity` dipanggil oleh Modul 1, 2, 3, 5, 6, 7, 8, 9, 10, 14, 15, 16.
- **Pengaruh Database:** `activity_logs`, `users`, `subscription_plans`, `plan_prices`.
- **Kondisi & Batasan:** Pencarian cepat pada header navbar dihapus (`AUD-025`); blog memiliki `/blog` namun perlu diperhatikan apakah `/blog/[slug]` memakai konten statis; `NotificationMenu` membaca `localStorage` sehingga status terbaca bersifat per-browser bukan tersimpan di DB.
- **Status Implementasi:** `IMPLEMENTED & VERIFIED`.
- **Referensi File & Fungsi:** `src/lib/{activity-logger,activity-log-presenter}.ts`, `src/app/api/{activity-log,profile/**,public/plans,health}/route.ts`, `src/app/(dashboard)/{activity-log,profile}/page.tsx`, `src/components/layout/notification-menu.tsx`, `src/app/{page,harga/page,demo/page,fitur/page,hardware/page,blog/page,kebijakan-privasi/page,syarat-ketentuan/page}.tsx`.
