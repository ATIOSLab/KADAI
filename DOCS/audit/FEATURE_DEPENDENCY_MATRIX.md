# KADAI — Feature Dependency & Operational Safety Matrix

## 1. Prerequisite Dependency Graph (`CAPABILITY_DEPENDENCIES`)

Defined as Single Source of Truth in [src/lib/capabilities.ts](file:///d:/Aplikasi/KADAI/kasir-pro/src/lib/capabilities.ts):

| Feature | Required Prerequisites | UI Behavior (`settings/page.tsx`) | Backend Validation (`PUT /api/settings/store`) | Resolver Behavior |
|---|---|---|---|---|
| `batchExpiry` | `inventoryTracking` | Explicit `useConfirm()` dialog asking user to auto-enable `Pelacakan Stok Barang` when enabling `batchExpiry`, or auto-disable `batchExpiry` when disabling `inventoryTracking`. Blocked if prerequisite is plan-locked. | `validateCapabilityDependencies` with `skipDependencyClosure: true` rejects inconsistent combinations with `400 CAPABILITY_DEPENDENCY_CONFLICT`. | Dependency closure enforces `!inventoryTracking => batchExpiry = false`. |
| `recipeBom` | `inventoryTracking` | Same explicit confirmation dialog + prerequisite badge on card. | `400 CAPABILITY_DEPENDENCY_CONFLICT` on invalid payload. | Dependency closure enforces `!inventoryTracking => recipeBom = false`. |
| `stockTransfer` | `inventoryTracking` AND `multiOutlet` | Same explicit confirmation dialog listing both `Pelacakan Stok Barang` and `Multi-Cabang`; plan ceiling (`maxOutlets <= 1` or `transferStock: false`) prevents activation. | `400 CAPABILITY_DEPENDENCY_CONFLICT` if prerequisite missing; `403 CAPABILITY_PLAN_LOCKED` if capped by subscription. | Enforces `!inventoryTracking || !multiOutlet => stockTransfer = false`. |

---

## 2. Active-Operation Deactivation Rules (`validateCapabilityDeactivation`)

Defined in [src/lib/tenant-capabilities.ts](file:///d:/Aplikasi/KADAI/kasir-pro/src/lib/tenant-capabilities.ts):

| Feature Being Disabled | Live DB Condition Checked | Enforcement Type | HTTP Status / Code | Impact & Historical Data Guarantee |
|---|---|---|---|---|
| `cashierShift` | `CashShift.status === "OPEN"` > 0 | **Hard Blocker** | `409 ACTIVE_OPERATIONS_EXIST` | Prevents leaving drawers unclosed/unreconciled; closed shifts remain in DB. UI reverts checkbox cleanly. |
| `kitchenDisplay` | `KDSOrder.status IN ["QUEUED", "COOKING"]` (non-voided sale) > 0 | **Hard Blocker** | `409 ACTIVE_OPERATIONS_EXIST` | Prevents stranding live kitchen tickets mid-cooking. Historical KDS rows preserved. |
| `stockTransfer` | `StockTransfer.status IN ["DRAFT", "IN_TRANSIT"]` > 0 | **Hard Blocker** | `409 ACTIVE_OPERATIONS_EXIST` | Prevents stranding in-transit stock before destination branch receives it. |
| `tableManagement` | `RestaurantTable.isOccupied === true` > 0 | **Informational Warning** | `200` + `warnings[]` | Toast alerts owner; table data retained safely. |
| `customerLoyalty` | `Customer.loyaltyPoints > 0` > 0 | **Informational Warning** | `200` + `warnings[]` | Member points preserved in DB for re-activation. |
| `creditSales` | `Sale.paymentType === "TEMPO"` (non-voided) > 0 | **Informational Warning** | `200` + `warnings[]` | Historical Tempo sales & settlement logs remain readable. |
| `batchExpiry` | Active batches with `expiryDate != null` > 0 | **Informational Warning** | `200` + `warnings[]` | Expiry dates retained on existing batches. |
| `multiOutlet` | Active outlets > 1 | **Informational Warning** | `200` + `warnings[]` | Existing outlets/transactions preserved; blocks creating additional outlets beyond 1. |
