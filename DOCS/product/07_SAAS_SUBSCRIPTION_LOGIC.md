# 07 — SaaS Platform & Subscription Logic

Dokumen ini memetakan seluruh arsitektur komersial multi-tenant KADAI: penciptaan tenant, paket berlangganan, kuota, penagihan, pembayaran gateway, pembatalan/refund, demo request, referral, serta pengelolaannya oleh Super Admin.

---

## 1. Bagaimana Tenant & Bisnis Didaftarkan

| Jalur | Endpoint / Halaman | Mekanisme & Status |
|---|---|---|
| **Self-Service Signup (`POST /api/auth/register`)** | `/api/auth/register` | **NONAKTIF (`403`)**. Endpoint selalu menolak pendaftaran mandiri publik. |
| **Permohonan Demo Publik (`/demo`, `/register`)** | `POST /api/demo-requests` | Terbuka publik (exempt CSRF untuk `POST`). Membuat `DemoRequest`, langsung menghasilkan `accessCode` (`DEMO-XXXXXX`) tanpa membuat `Store` produksi baru. Jika cookie/input `kadai_ref` ada, mengaitkan `ReferralLead`. Login dengan `accessCode` masuk ke salah satu dari 9 klaster demo (`Store.isDemo = true`). |
| **Onboarding Tenant Produksi oleh Super Admin** | `POST /api/platform/owners` (`/platform/owners`) | Satu-satunya jalur membuat tenant komersial baru dari UI. Di dalam `prisma.$transaction`, sistem membuat: (1) `Store` (`name`, `businessType`, `tier`), (2) `Outlet` utama (`isMain: true`, kode `STORE-01` unik), (3) `User` (`ADMIN`, optional `supervisorPin`), dan (4) `StoreSubscription` awal (`status: ACTIVE`). |
| **Penautan Owner ke Tenant Existing** | `POST /api/platform/owners` (`mode: "existing"`) | Membuat `User` (`ADMIN`) baru yang diarahkan ke `storeId` eksisting. |

---

## 2. Katalog Paket Berlangganan & Harga (`SubscriptionPlan` + `PlanPrice` + `src/lib/pricing.ts`)

Harga sumber kebenaran berasal dari tabel database `subscription_plans` dan `plan_prices` (dapat diedit oleh `SUPER_ADMIN` di `/platform/plans`), dengan fallback statis pada `TIER_PRICES` (`src/lib/pricing.ts:7-29`):

| Tier Enum (`SubscriptionTier`) | Nama Resmi Default | Bulanan (`MONTHLY`, 1 bln) | Triwulan (`QUARTERLY`, 3 bln) | Tahunan (`ANNUAL`, 12 bln) | Kebijakan Harga |
|---|---|---:|---:|---:|---|
| `FREE` | **Starter** | Rp 0 | Rp 0 | Rp 0 | Wajib Rp 0 di semua siklus (`BR-016`) |
| `STARTER` | **Professional** | Rp 99.000 | Rp 267.300 | Rp 950.400 | Quarterly ~diskon 10%; Annual ~diskon 20% |
| `PRO_BUSINESS` | **Business Pro** | Rp 249.000 | Rp 672.300 | Rp 2.390.400 | Paket unggulan (*popular*) |
| `ENTERPRISE` | **Enterprise** | Rp 599.000 | Rp 1.617.300 | Rp 5.750.400 | Skala multi-gudang & central kitchen |

- **Snapshot Harga Invoice**: Perubahan harga di `/platform/plans` langsung berlaku untuk `PaymentInvoice` **baru**; invoice yang sudah terbit mempertahankan nominal historisnya.
- **Tampilan Publik**: `GET /api/public/plans` dan komponen `src/app/page.tsx` serta `src/app/harga/page.tsx` membaca `getPlans()` (hanya `isActive: true`, diurutkan berdasar `sortOrder`), dengan fallback `STATIC_PLANS` bila DB gagal.

---

## 3. Penegakan Kuota & Feature Gating (`src/lib/plan-limits.ts`)

Kuota dan fitur disimpan pada JSON `SubscriptionPlan.limits`. Fungsi `getStoreLimits(storeId)` mengambil `Store.tier` dan membaca `limits` paket tersebut (dengan fallback `DEFAULT_LIMITS`).

| Kunci Limit / Fitur | Default Statis (`FREE` / `STARTER` / `PRO` / `ENT`) | Cara Penghitungan & Endpoint Penegak |
|---|---|---|
| `maxOutlets` | `1` / `1` / `3` / `null` (∞) | Menghitung `Outlet` aktif (`isActive: true`, `isDemo: false`) milik `storeId`. Ditegakkan pada `POST /api/outlets` (`403`). |
| `maxUsers` | `1` / `3` / `10` / `null` (∞) | Menghitung `User` aktif (`isActive: true`, `isDemo: false`) milik `storeId`. Ditegakkan pada `POST /api/users` (`403`). |
| `maxProducts` | `50` / `null` / `null` / `null` | Menghitung `Product` aktif (`isActive: true`) milik `storeId`. Ditegakkan pada `POST /api/products` & `POST /api/products/import-batch` (`403`). |
| `maxSku` | `null` (dapat diset Super Admin) | Menghitung `Product` aktif (`isActive: true`, karena `sku` wajib di tiap produk). Ditegakkan pada `POST /api/products` & `import-batch`. |
| `kds` | `false` / `false` / `true` / `true` | Boolean flag. Ditegakkan pada `POST/PUT /api/kds` via `checkFeatureAccess(storeId, "kds")`. |
| `transferStock` | `false` / `false` / `true` / `true` | Boolean flag. Ditegakkan pada `POST/PUT /api/inventory/transfers`. |
| `centralKitchen` | `false` / `false` / `false` / `true` | Boolean flag. Ditegakkan pada `POST/PUT /api/outlets` ketika `outletType === "CENTRAL_KITCHEN"`. |

*(Catatan: `limit <= 0` atau `null` atau `undefined` bermakna **tanpa batas / unlimited**. Jika data paket tidak ditemukan di DB maupun fallback, `getStoreLimits` mengembalikan `{}` yang meloloskan operasi / fail-open.)*

---

## 4. Trial, Aktivasi, Upgrade, Downgrade & Kedaluwarsa

1. **Trial**:
   - **Status di Codebase: `NOT IMPLEMENTED` (sebagai siklus otomatis)**. Enum `SubscriptionStatus` pada `schema.prisma` hanya memiliki: `ACTIVE`, `PAST_DUE`, `EXPIRED`, `CANCELLED` (tidak ada status `TRIAL` di DB maupun periode trial otomatis 14 hari pada creation tenant — meskipun filter UI `/platform/subscriptions` sempat mencantumkan opsi filter `TRIAL` dan copy `/referral` menyebut *"demo gratis 14 hari"*).
   - Eksplorasi gratis prospek saat ini dilakukan via **Demo Access Code (`DEMO-XXXXXX`)** ke 9 klaster demo terpisah, atau onboarding ke paket `FREE` (Starter Rp 0).
2. **Aktivasi Subscription**:
   - Terjadi saat Super Admin membuat tenant di `/platform/owners`, mengubah status secara manual di `/platform/subscriptions` (`SET_TIER_CYCLE`, `SET_STATUS`, `SET_EXPIRY`), atau ketika `PaymentInvoice` berstatus `PENDING` dilunasi melalui `settleInvoice()` (manual oleh Super Admin maupun otomatis via webhook Midtrans/Xendit).
   - Perpanjangan periode (`calculateNextExpiry`): mengambil `max(currentExpiresAt, now)` lalu menambah `1`, `3`, atau `12` bulan (`CYCLE_MONTHS`). Paket `FREE` tidak wajib memiliki tanggal `expiresAt`.
3. **Upgrade & Downgrade**:
   - **Upgrade**: Dapat dipicu dengan menerbitkan & melunasi `PaymentInvoice` bertier lebih tinggi atau diubah langsung oleh Super Admin via `SET_TIER_CYCLE`. Akses fitur dan kuota baru langsung aktif karena `checkFeatureAccess`/`plan-limits` selalu membaca `Store.tier` terkini.
   - **Downgrade**: Jika Super Admin menurunkan `tier`, data lama yang sudah melebihi kuota baru (mis. 3 outlet di `PRO_BUSINESS` turun ke `STARTER` max 1 outlet) **tetap aktif dan tidak dihapus otomatis**, namun tenant diblokir dari menambah outlet/user/produk baru selama jumlah aktif `>= limit`. Tidak ada kalkulasi prorata otomatis.
4. **Pembayaran Gagal, Langganan Berakhir & Tenant Tidak Aktif**:
   - **Pembayaran Gagal**: `failInvoice()` memindahkan `PaymentInvoice` dari `PENDING -> FAILED`. Webhook Xendit dengan nominal kurang (`paid_amount < expectedAmount`) ditolak (`400`) tanpa melunasi tagihan; Midtrans status `deny`/`cancel`/`expire` memicu `failInvoice()`.
   - **Jatuh Tempo (Cron `renewDueSubscriptions`)**: Berjalan ketika `/api/cron/billing-referral` dipanggil. Untuk langganan `ACTIVE` non-`FREE` yang akan habis `<= 3 hari`, cron menerbitkan 1 invoice `PENDING` perpanjangan (jika belum ada invoice pending) dan menandai langganan yang sudah melewati `expiresAt` (`expiresAt < now`) menjadi `PAST_DUE`.
   - **Transisi `EXPIRED` & Pemblokiran**: Belum ada cron otomatis yang mengubah `PAST_DUE -> EXPIRED` setelah *grace period* tertentu (dilakukan manual oleh `SUPER_ADMIN` di `/platform/subscriptions`). Begitu status menjadi `EXPIRED` atau `CANCELLED`, **`login` (`403`) dan `proxy.ts` (`403`/redirect) langsung memblokir seluruh user non-demo tenant tersebut** (`AUD-002`).

---

## 5. Pengelolaan oleh Super Admin vs Fitur Fondasi

| Kemampuan SaaS | Status Implementasi | Keterangan Aktual |
|---|---|---|
| Manajemen Owner & Onboarding Store + Outlet | `IMPLEMENTED & VERIFIED` | `/platform/owners` + `POST /api/platform/owners` |
| Katalog Paket & Edit Harga/Kuota Dinamis | `IMPLEMENTED & VERIFIED` | `/platform/plans` + `/api/platform/plans/**` |
| Manajemen Langganan, Expiry & Suspend Tenant | `IMPLEMENTED & VERIFIED` | `/platform/subscriptions` + `SUSPEND_TENANT` atomik |
| Penerbitan Invoice, Manual Settle, Fail & Refund Reversal | `IMPLEMENTED & VERIFIED` | `/api/billing/invoices/**` + `billing-refund.ts` |
| Webhook Gateway Midtrans (SHA-512) & Xendit (Callback Token) | `IMPLEMENTED & VERIFIED` | Butuh env key gateway saat live; mode `MANUAL` sebagai fallback |
| Demo Request Capture & Persetujuan/Tolak + WA | `IMPLEMENTED & VERIFIED` | `/demo`, `/register`, `/demo-requests` |
| Program Mitra Referral, Komisi 20%, Batch Payout | `IMPLEMENTED & VERIFIED` | `/referral`, `/referrals`, `referral-engine.ts` |
| Self-Serve Tenant Billing / Halaman Upgrade Mandiri di Dashboard Tenant | `NOT IMPLEMENTED` | Pemilik tenant belum memiliki halaman `/billing` sendiri untuk melihat invoice atau bayar online mandiri; saat ini lewat Super Admin |
| Automated Free Trial & Auto-Suspend Setelah Grace Period | `PARTIALLY IMPLEMENTED` | Cron baru sampai `PAST_DUE`; transisi `PAST_DUE -> EXPIRED` & trial 14 hari belum otomatis |
