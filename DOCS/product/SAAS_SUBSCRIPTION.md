# KADAI — SaaS Multi-Tenancy, Subscription & Entitlements Architecture

- **Tanggal Pembaruan:** 1 Desember 2026
- **Sumber Kode:** `src/lib/tenant-scope.ts`, `src/lib/plan-limits.ts`, `src/lib/capabilities.ts`, `src/lib/tenant-capabilities.ts`, `src/lib/billing-service.ts`, `src/lib/payment/providers.ts`, `src/app/api/platform/*`, `src/app/api/billing/invoices/*`, `src/app/api/webhooks/payment/*`.

---

## 1. Pemisahan 5 Lapisan Kontrol SaaS
| Lapisan | Sumber Data | Tanggung Jawab | Penegakan Backend |
|---|---|---|---|
| **1. Tenant Isolation** | `SessionUser.storeId` + `resolveTenantScope` | Memastikan 100% query & mutasi hanya menyentuh data milik tenant pemanggil (`SUPER_ADMIN` ditolak `403` pada API operasional tenant) | Semua endpoint `/api/*` tenant |
| **2. Business Type Preset** | `Store.businessType` (`business-catalog.ts` & `capabilities.ts`) | Menyediakan preset awal yang masuk akal per industri (mis. Warung ringan, Apotek FEFO, Laundry non-stok) | `proxy.ts` + `resolveStoreCapabilities` |
| **3. Subscription Entitlements** | `SubscriptionPlan.limits` (`plan-limits.ts`) | Batas kuota (`maxOutlets`, `maxUsers`, `maxProducts`, `maxSku`) & hak fitur paket (`kds`, `transferStock`, `centralKitchen`) — **ceiling keras** | `checkOutletLimit`, `checkUserLimit`, `checkProductLimit`, `checkSkuLimit`, `checkFeature` |
| **4. Tenant Configuration** | `Store.featureConfig` (`capabilities.ts`) | Pilihan pemilik (`ADMIN`) mengaktifkan/menonaktifkan fitur dalam batas paket | `requireTenantCapability` (`/api/kds`, `/api/tables`, `/api/inventory/transfers`, dispatch KDS di `/api/sales`) |
| **5. Role & Outlet Scope** | `User.role`, `User.outletId` (`rbac.ts`) | Hak akses per fungsi kerja + isolasi stok/kasir per cabang | `proxy.ts`, `hasRequiredRole`, `redactCosts` |

---

## 2. Status Kesiapan Komersial (AS-IS vs TO-BE)
- **Tersedia & Terverifikasi (AS-IS):**
  - Provisioning tenant baru oleh Super Admin (`POST /api/platform/owners`) dengan default aman (`taxType: NONE, 0%`, `serviceChargeRate: 0%`, costing & kitchen workflow sesuai jenis usaha).
  - Manajemen katalog paket (`SubscriptionPlan`, `PlanPrice`) + manajemen langganan & penerbitan/pelunasan invoice manual (`/platform/subscriptions`, `/api/billing/invoices`).
  - Verifikasi signature webhook Midtrans (SHA-512) & Xendit (constant-time callback token, fail-closed) di `tests/referral-billing.test.ts`.
  - Perlindungan data saat downgrade/expired: data transaksi/outlet/produk historis **tidak pernah dihapus otomatis**.
- **Belum Tersedia / Membutuhkan Keputusan Komersial PO (TO-BE):**
  - Self-serve signup & free trial 14 hari (`TRIAL` status + cron transisi `ACTIVE → PAST_DUE → EXPIRED` + masa tenggang *grace period*).
  - Halaman billing mandiri di dashboard tenant (`/billing`) untuk melihat kuota, unduh invoice, dan upgrade mandiri.
  - Kebijakan resmi harga paket, durasi trial, kebijakan refund langganan, serta kredensial produksi Midtrans/Xendit.
