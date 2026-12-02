# KADAI — Settings Integration Matrix

Audit of every setting exposed in `/settings` and its real downstream impact across KADAI:

| Setting Field | Storage Column | Live Downstream Consumers | Immediate Reactivity (No Reload) | Verified Behavior |
|---|---|---|---|---|
| `name` (Nama Toko) | `Store.name` | `Navbar` store badge, `/api/auth/session`, `ThermalReceipt` header, Z-Report | Yes (`refreshSession({ broadcast: true })` + DB priority in `/api/auth/session`) | Verified in G2 E2E (`Resto ... LIVE` appeared in Navbar header immediately without reload). |
| `address`, `phone`, `email` | `Store.*` | Store profile, printable receipts/reports | Yes | Saved cleanly via `PUT /api/settings/store` + audit logged. |
| `taxStatus` (`NON_PKP`/`PKP`) | `Store.taxStatus` | `SettingsPage` tax type dropdown (`PPN_11` / `PPN_12` disabled when `NON_PKP`) | Instant in form | Verified in UAT: `NON_PKP` disables PPN options; `PKP` unlocks them. |
| `legalEntityType` (`PERORANGAN`/`CV`/`PT`/...) | `Store.legalEntityType` | `/api/finance/tax-summary` & `/finance/tax` (PP 55/2022 + PP 20/2026 Rp 500M eligibility) | Immediate on next tax summary query | Verified: only `PERORANGAN` gets `ptkpEligible: true`. |
| `legalName`, `nib`, `npwp`, `ownerNik` | `Store.*` | Store legal profile & compliance records | Immediate on save | Validated by Zod (`max` lengths) and persisted. |
| `taxType`, `taxRate`, `taxInclusive` | `Store.taxType`, `taxRate`, `taxInclusive` | `SettingsPage` live Rp 100.000 receipt simulator, `GET /api/pos/pricing`, `Cart`, `CheckoutDialog`, `POST /api/sales` (`Sale.*Snapshot`) | Yes (`sessionVersion` triggers `Cart` & `CheckoutDialog` pricing reload); saving active rate auto-syncs `transactionTax` & `taxReport` = `true` | Verified: PBJT 10% + SC 5% charged Rp 13.900 / Rp 40.400; toggling `transactionTax` OFF pauses checkout tax cleanly while preserving historical `Sale` snapshots. |
| `serviceChargeRate`, `enableRounding` | `Store.*` | `SettingsPage` simulator, `/api/pos/pricing`, `POST /api/sales` | Yes (`sessionVersion`) | Verified live calculation & rounding to Rp 100. |
| `maxCashierDiscountPercent` | `Store.maxCashierDiscountPercent` | `CheckoutDialog` early warning & `POST /api/sales` Supervisor PIN gate (`evaluateDiscountPolicy`) | Yes (`sessionVersion`) | Enforced server-side for `CASHIER` role. |
| `costingMethod` (`FIFO`/`FEFO`/`AVERAGE`) | `Store.costingMethod` | `POST /api/sales` stock deduction (`processFIFODeduction`) | Immediate on next sale | Preserved per tenant/outlet hierarchy. |
| `featureConfig` (12 owner toggles) | `Store.featureConfig` (`Json`) | `SessionProvider`, `Sidebar`, `Navbar`, `BottomTab`, `DashboardShell`, `proxy.ts`, POS, Inventory, Products, Customers, Tax, Shifts, Outlets | Yes — zero manual reload required | All 12 toggles verified end-to-end across UI, URLs, APIs, and business rules. |
| User CRUD (`users`, `role`, `outletId`, `supervisorPin`) | `User.*` | `resolveTenantScope`, `outlet-resolution`, `verifySupervisorPin`, `rbac.ts` | Immediate on next API call; role/password change invalidates old JWT (`version`) | Verified RBAC `403` and cross-tenant `404` isolation. |
