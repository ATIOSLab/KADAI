# KADAI — Feature Access Matrix (5-Layer SaaS Single Source of Truth)

All feature access decisions across Sidebar, Mobile Drawer, Bottom Tabs, Page Guards, `proxy.ts`, and API Handlers resolve from one canonical pipeline:

```
Tenant Active & Subscription Active (not CANCELLED/EXPIRED)
  └─> PlanLimits Ceiling (SubscriptionPlan.limits: maxOutlets, kds, transferStock)
       └─> Resolved Tenant Capabilities (BusinessType Preset + Active Facts + Store.featureConfig + Dependency Closure)
            └─> RBAC Role Permissions (rbac.ts: 7 roles)
                 └─> Outlet Scope (resolveDefaultOutletId / user.outletId)
```

| Module / Route | Capability Required | Plan Limit Flag | Allowed Roles (`rbac.ts`) | Backend API Gate |
|---|---|---|---|---|
| `/dashboard` | None (Core) | — | `ADMIN`, `MANAGER` | Tenant-scoped `/api/dashboard/*` |
| `/pos` | None (Core) | — | `ADMIN`, `MANAGER`, `CASHIER` | `/api/sales` (`transactionTax`, `creditSales`, `tableManagement`, `inventoryTracking`) |
| `/products`, `/units`, `/suppliers` | None (Core) | `maxProducts`, `maxSku` | `ADMIN`, `MANAGER`, `INVENTORY` | `PUT /api/products/[id]/recipe` & `POST .../produce` require `recipeBom` |
| `/customers`, `/sales`, `/reports`, `/finance` | None (Core) | — | Per `rbac.ts` | CRM loyalty tiers follow `customerLoyalty`; Tempo follows `creditSales` |
| `/kds` | `kitchenDisplay` | `limits.kds` | `ADMIN`, `MANAGER`, `KITCHEN` | `proxy.ts` + `requireTenantCapability("kitchenDisplay")` in `/api/kds` |
| `/tables` | `tableManagement` | — | `ADMIN`, `MANAGER` | `proxy.ts` + `requireTenantCapability("tableManagement")` in `/api/tables` + `/api/sales` |
| `/inventory`, `/inventory/restock`, `/inventory/adjustments` | `inventoryTracking` | — | `ADMIN`, `MANAGER`, `INVENTORY` | `proxy.ts` + `requireTenantCapability("inventoryTracking")` in `/api/inventory/adjustment` POST |
| `/inventory/transfers` | `stockTransfer` | `limits.transferStock`, `maxOutlets > 1` | `ADMIN`, `MANAGER`, `INVENTORY` | `proxy.ts` + `requireTenantCapability("stockTransfer")` in `/api/inventory/transfers` |
| `/shifts` | `cashierShift` | — | `ADMIN`, `MANAGER`, `CASHIER` | `proxy.ts` + `requireTenantCapability("cashierShift")` in `POST /api/pos/shifts` |
| `/outlets` | `multiOutlet` | `maxOutlets` | `ADMIN`, `MANAGER` | `proxy.ts` + `requireTenantCapability("multiOutlet")` in `POST /api/outlets` (>1) |
| `/finance/tax` | `taxReport` | — | `ADMIN`, `MANAGER`, `ACCOUNTANT` | `proxy.ts` + `requireTenantCapability("taxReport")` in `/api/finance/tax-summary` |
| `/catering` | `cateringBooking` | — | `ADMIN`, `MANAGER`, `CASHIER` | `proxy.ts` + `businessType === "CATERING"` |
| `/laundry` | `laundryWorkOrder` | — | `ADMIN`, `MANAGER`, `CASHIER` | `proxy.ts` + vertical module gate |
| `/settings` | None (Core Admin) | — | `ADMIN` | `ADMIN_ONLY_ROLES` + `resolveTenantScope` |
| `/platform/*`, `/demo-requests`, `/referrals` | Platform Scope | — | `SUPER_ADMIN` | `SUPER_ADMIN` blocked (`403`) from all tenant APIs |
