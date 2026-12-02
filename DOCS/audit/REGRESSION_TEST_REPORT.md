# KADAI — Regression Test Report

Laporan hasil build check, static analysis, dan seluruh automated test suite pasca perbaikan terakhir pada sistem modular KADAI (`kasir-pro`).

## 1. Static Analysis & Production Build

| Pemeriksaan | Perintah | Hasil | Detail |
|---|---|---|---|
| TypeScript Typecheck | `npx tsc --noEmit` | **PASS (exit 0)** | `0` errors di seluruh proyek (`src/` dan `tests/`). |
| ESLint Check | `npm run lint` | **PASS (exit 0)** | `0` errors (hanya warning `react-hooks/set-state-in-effect` bawaan yang sudah ada sebelumnya). |
| Next.js Production Build | `npm run build` | **PASS (exit 0)** | Kompilasi & trace **114 / 114 routes** berhasil tanpa error. |

---

## 2. Automated Test Suites (`470 / 470 PASS`)

| Suite | Perintah | Total Tests | Pass | Fail | Skipped | Catatan |
|---|---|---:|---:|---:|---:|---|
| Security & Module Suite | `npm run test:security` | 461 | 461 | 0 | 0 | Mencakup `tests/modular-capabilities-e2e.test.ts` (baru) dan penyesuaian `tests/tenant-isolation.test.ts:620` agar konsisten dengan kontrak baru `capability`. |
| Bot Integration Suite | `npm run test:bot` | 3 | 3 | 0 | 0 | Lulus penuh tanpa modifikasi relaksasi. |
| Referral Program Suite | `npm run test:referral` | 6 | 6 | 0 | 0 | Lulus penuh tanpa modifikasi relaksasi. |
| **Total Automated Tests** | — | **470** | **470** | **0** | **0** | **100% lulus pasca edit kode terakhir.** |

---

## 3. Penambahan Regression Tests Baru

File baru `kasir-pro/tests/modular-capabilities-e2e.test.ts` ditambahkan untuk mengunci kontrak berikut secara permanen terhadap regresi di masa depan:

1. **Dependency Matrix & Transitive Closure:**
   - Memastikan `CAPABILITY_DEPENDENCIES` (`batchExpiry -> [inventoryTracking]`, `recipeBom -> [inventoryTracking]`, `stockTransfer -> [inventoryTracking, multiOutlet]`) tervalidasi melalui `validateCapabilityDependencies` dan `applyCapabilityToggleWithDependencies`.
   - Memastikan permintaan API tanpa `skipDependencyClosure` yang melanggar dependensi ditolak dengan `400 CAPABILITY_DEPENDENCY_CONFLICT`.
2. **Operational Safety Blocker:**
   - Memastikan `validateCapabilityDeactivation` bersama `getTenantOperationalSafetySnapshot` memblokir penonaktifan (`409 ACTIVE_OPERATIONS_EXIST`) saat masih terdapat `CashShift` (`OPEN`), `KDSOrder` (`QUEUED`/`COOKING`), atau `StockTransfer` (`DRAFT`/`IN_TRANSIT`).
3. **Plan Entitlement Lock & Partial Updates:**
   - Memastikan `isCapabilityLockedByPlan` menolak aktivasi fitur terlarang dengan `403 CAPABILITY_PLAN_LOCKED`.
   - Memastikan `z.partialRecord(z.enum(CAPABILITY_KEYS), z.boolean())` pada `PUT /api/settings/store` mengizinkan payload parsial.
4. **Sinkronisasi Session & Gate Terpadu:**
   - Memastikan `getRequiredCapabilityForRoute`, `getTenantCapabilities`, `isNavItemVisible`, serta guard `multiOutlet` dan `transactionTax` berjalan konsisten dengan `tests/tenant-isolation.test.ts`.
