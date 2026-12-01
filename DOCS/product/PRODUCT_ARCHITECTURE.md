# KADAI — Product Architecture (4-Layer SaaS & 5-Layer Access Model)

- **Tanggal Pembaruan:** 1 Desember 2026
- **Referensi Kode Utama:** `src/lib/capabilities.ts`, `src/lib/tenant-capabilities.ts`, `src/lib/business-catalog.ts`, `src/lib/plan-limits.ts`, `src/lib/rbac.ts`, `src/lib/tenant-scope.ts`, `src/proxy.ts`.

---

## 1. Arsitektur 4 Lapisan Produk

```text
+-----------------------------------------------------------------------+
| LAYER 4 — SAAS PLATFORM (SUPER_ADMIN Only)                            |
| Tenant Owners | Plans & Limits | Subscriptions & Invoices | Leads     |
| Referral Partners | Platform Bot | Audit & Health Monitoring          |
+-----------------------------------------------------------------------+
| LAYER 3 — ADVANCED & INDUSTRY CAPABILITIES (Modular / Opt-In)         |
| KDS (Dapur) | Meja & QR | Resep BOM & Produksi | Batch & FEFO Expiry  |
| Multi-Cabang & Transfer | Pajak Transaksi (PBJT/PPN) & Rekap Pajak    |
| Program Loyalitas & Poin | Order Laundry | Booking Katering           |
+-----------------------------------------------------------------------+
| LAYER 2 — OPERATIONAL CAPABILITIES (Pendukung Harian)                 |
| Pelanggan | Pemasok & Restock | Shift Kasir (Opt-In) | Buku Kas       |
| Manajemen Staf & RBAC | Pengaturan Bisnis & Fitur | Log Aktivitas     |
+-----------------------------------------------------------------------+
| LAYER 1 — CORE POS (Fondasi Wajib Semua Tenant)                       |
| Kasir (POS) | Produk (Fisik/Jasa) | Persediaan Dasar                  |
| Riwayat Penjualan & Void | Dashboard | Laporan Bisnis                 |
+-----------------------------------------------------------------------+
```

## 2. Model Kontrol Akses 5 Lapisan (Backend + Frontend)

Setiap permintaan halaman maupun API melewati 5 gerbang independen yang tidak lagi dicampur menjadi satu logika kondisional:

1. **Tenant Isolation (`src/lib/tenant-scope.ts`, `src/proxy.ts`):** Setiap query & mutasi tenant wajib membawa `storeId` dari sesi terverifikasi DB (`SUPER_ADMIN` tidak boleh menyentuh API operasional tenant → `403`).
2. **Role Permission / RBAC (`src/lib/rbac.ts`):** 7 peran (`SUPER_ADMIN`, `ADMIN`, `MANAGER`, `CASHIER`, `KITCHEN`, `INVENTORY`, `ACCOUNTANT`) dengan aturan *fail-closed* pada `canAccessPath()` dan *cost redaction* (`redactCosts`) bagi kasir.
3. **Subscription Entitlement Ceiling (`src/lib/plan-limits.ts`):** Batas kuantitatif (`maxOutlets`, `maxUsers`, `maxProducts`, `maxSku`) dan flag fitur paket (`kds`, `transferStock`, `centralKitchen`) bertindak sebagai batas atas keras yang tidak dapat dilewati toggle tenant.
4. **Business-Type Preset + Tenant Capability Config (`src/lib/capabilities.ts`, `Store.featureConfig`):** Jenis usaha menyediakan preset awal yang ringan; pemilik (`ADMIN`) dapat menyalakan/mematikan kapabilitas di `/settings` (ditegakkan di backend via `requireTenantCapability` pada `/api/kds`, `/api/tables`, `/api/inventory/transfers`, dan dispatch KDS di `/api/sales`).
5. **Outlet Scope (`outletId`):** Stok batch, penyesuaian stok, shift kasir, meja, dan tarif pajak per cabang terikat pada outlet milik tenant.
