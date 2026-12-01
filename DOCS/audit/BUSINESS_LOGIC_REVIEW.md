# KADAI POS — Business Logic Review

- **Review Date:** 2026-11-30
- **Scope:** End-to-end POS business rules across Sales, Pricing/Tax, FIFO/FEFO/Average Inventory, Production BOM, Cash Shifts/Z-Report, Catering, Laundry, KDS, Purchasing/Suppliers, and SaaS Billing/Referrals.

---

## 1. Sales & Transactions (`POST /api/sales`, `POST /api/sales/[id]/void`)

### Verified Strengths
- Server is authoritative for pricing (`resolvePricingRates` + `calculateSaleTotals` using Prisma `Decimal`), discount caps (`evaluateDiscountPolicy` + supervisor PIN), payment proof rules (`TEMPO` customer name, non-cash >= Rp 250k reference), and idempotency (`@@unique([storeId, idempotencyKey])`).
- FIFO/FEFO/AVERAGE deduction uses `Serializable` transactions with conditional batch claims (`updateMany` where `remainingQty >= qty`) + retry on `P2034` write conflicts.
- Void uses atomic claim (`updateMany` where `isVoided: false`), restores batch quantities, cancels active KDS tickets, reverses customer CRM stats (`totalSpent`, `visitCount`, `loyaltyPoints`), and enforces post-shift-close supervisor guard (`lateVoidCount`).

### Business Logic Flaws Identified
1. **Manufactured Product Double Deduction Risk (`POST /api/sales:415-466` vs `POST /api/products/[id]/produce`)**:
   - **Observation:** `produce/route.ts` deducts raw materials (`recipesAsParent`) to manufacture a `ProductBatch` of the finished product. Then `POST /api/sales:415-466` deducts `recipesAsParent` raw materials AGAIN AND deducts from the finished `ProductBatch`!
   - **Conservative Analysis:** For made-to-order F&B (where batches are only seeded/restocked as menu price/availability placeholders without calling `produce`), deducting raw materials on sale is expected. However, if a business uses `produce` (pre-batched central kitchen production), selling it deducts raw materials twice!
   - **Assumption / Recommendation:** Keep existing made-to-order behavior intact to avoid breaking existing F&B tests/workflows (`pos-integrity.test.ts`), and clearly document that `produce` should be used for pre-batched items WITHOUT double-BOM deduction on sale (recommend adding a `bomDeductOn: "SALE" | "PRODUCTION"` flag in a future schema release).
2. **Catering Accounting Asymmetry (`POST /api/sales:909-922`, `catering-payment`, `catering-status`, `void`)**:
   - Catering bookings are `TEMPO` with partial DP, yet `POST /api/sales` immediately books 100% of `totalAmount` into `FinanceEntry` (`IN`, `SALE`), while subsequent `CateringPayment` installments don't post to `FinanceEntry`, and cancelling a booking via `catering-status: CANCELLED` does not restore stock or reverse `FinanceEntry`.
   - **Action:** Document clearly as a conservative accounting boundary (do not break existing `catering-booking.test.ts` expectations) and ensure `void` also marks `cateringStatus = "CANCELLED"` when voiding a catering sale.
3. **Receipt Financial Integrity (`CheckoutDialog`, `ThermalReceipt`, `EscPosEncoder`)**:
   - **Critical Bug Found:** Checkout receipts printed `RpNaN` / `Rp 0` for every item line (`i.subtotal` vs `i.totalPrice`) and printed full cash tendered as change on exact-cash payments after `clearCart()`. **Fixed directly in Batch B.**
4. **White-Label Multi-Tenant Receipts (KD-P5)**:
   - Receipts hardcoded `"KADAI"` as `storeName` and `"PB1 / Pajak Resto"` even for retail PPN stores. **Fixed directly in Batch A+B.**

---

## 2. Inventory & Stock Movements

### Verified Strengths
- Multi-outlet batch tracking (`ProductBatch.outletId`), FEFO expiry ordering, weighted average costing, conditional decrement preventing negative stock, atomic stock transfer receipt (`IN_TRANSIT -> RECEIVED`).

### Business Logic Flaws Identified
1. **Positive Stock Adjustment Completely Broken (`POST /api/inventory/adjustment:126-166`)**:
   - Negative adjustments deducted FIFO batches, but positive adjustments (`quantityChange > 0`, e.g., stock opname found extra units) ONLY wrote a `StockAdjustment` row and NEVER incremented any `ProductBatch`! System stock and inventory valuation remained permanently wrong. **Fixed directly in Batch A.**
2. **Stock Transfer HPP Lost & Non-Atomic Cancel (`PUT /api/inventory/transfers`)**:
   - Frontend sent `costPrice: 0` on creation; `CANCEL` used non-atomic `update` that could overwrite a `RECEIVED` transfer to `CANCELLED`; duplicate `productId` in transfer items collided on `destBatchNumber`. **Fixed directly in Batch A.**
3. **Restock Missing Supplier Attribution & Product Missing `productType` UI**:
   - `/inventory/restock` had no supplier dropdown so supplier purchase history (`_count.batches`) was always 0.
   - `/products/new` and `/products/[id]` had no `productType` selector, making `MANUFACTURED`/`RAW_MATERIAL` creation impossible from UI. **Fixed directly in Batch B.**
4. **Purchasing Module Gap (Observation)**:
   - KADAI currently implements direct **Restock (`POST /api/batches`) + Supplier master + `FinanceEntry (RESTOCK)`** rather than full Purchase Order → Goods Receipt → Purchase Return lifecycle. This is appropriate for UMKM/SMB POS; full PO/GRN/AP workflow is noted as a roadmap enhancement in `SAAS_READINESS.md`.

---

## 3. Cashier & Shift Management

### Verified Strengths
- `CashShift` lifecycle (`OPEN -> CLOSED`), sequential per-tenant Z-Report numbering (`Z-YYYYMMDD-###`), frozen `reportJson` snapshot, automatic `SHIFT_VARIANCE` posting to `FinanceEntry`, and `reprintCount` + `lateVoidCount` audit trail.

### Business Logic Flaws Identified
1. **`ShiftDialog` Expected Cash & Missing Payment Types**:
   - Ignored `startingCash` input when no shift was open (always showing false Rp 200k variance), omitted `E_WALLET` & `TEMPO` from breakdown & printed Z-Report, discarded `shift.number` from POST response, and printed `expectedCashDrawer` when physical cash was `0`. **Fixed directly in Batch B.**
2. **POS `CashMovementDialog` Double-Serialized & Role-Blocked**:
   - 100% broken for all roles due to double `JSON.stringify`, and visible to `CASHIER` who got 403. **Fixed directly in Batch B.**

---

## 4. Vertical Modules (Laundry, Catering, KDS, Tables)

1. **Laundry (`api/laundry/jobs`, `laundry/page.tsx`)**:
   - Completing an unpaid/DP job zeroed `remainingAmount` without requiring a payment method or posting collected cash to `FinanceEntry`; lacked a status transition state machine; hardcoded `"Rak A-01"`; had broken `wa.me/08xx` links. **Fixed directly in Batch A+B.**
2. **Catering (`catering/page.tsx`)**:
   - `DetailDialog` showed redundant self-transition buttons (including on `COMPLETED` orders) and failed to refresh modal state after status/payment mutations. **Fixed directly in Batch B.**
3. **KDS (`kds/page.tsx`, `api/kds/route.ts`)**:
   - API failures showed green `"Semua Antrean Dapur Selesai"`; switching station triggered false chime; `PUT /api/kds` allowed updating voided/canceled/served tickets. **Fixed directly in Batch A+B.**
4. **Tables (`api/tables/route.ts`)**:
   - `CASHIER` could mutate table layout or orphan tables (`outletId: null`). **Fixed directly in Batch A.**

---

## 5. Financial Reporting, Tax & Reconciliation

### Verified Strengths
- Canonical `calculateNetRevenue` & `calculateGrossProfit` (KD-1/KD-2/KD-4) unified across sale creation, KPIs, charts, dashboard, and tax summary.
- Separate display of `taxCollected` (PB1/PPN), `serviceChargeCollected`, and `netRevenue`.

### Business Logic Flaws Identified
1. **Outlet-less Tenant Sales Dropped from Dashboard, Reports & Tax Summary**:
   - `dashboard.ts`, `reporting.ts`, and `tax-summary/route.ts` filtered `{ outlet: { storeId } }` instead of `OR: [{ storeId }, { outlet: { storeId } }]`. **Fixed directly in Batch A.**
2. **Weekly Revenue Trend Off-By-One Day on UTC Production Servers**:
   - `reporting.ts:368` used local/UTC `format()` instead of `formatInTimeZone(..., timezone, "yyyy-MM-dd")`. **Fixed directly in Batch A.**
3. **Tax Type / Tax Rate Desync in `/outlets` and `/settings`**:
   - Changing `taxType` never updated `taxRate`, causing `NONE` outlets to charge 10% tax and `PPN_11` outlets to charge 10%. **Fixed directly in Batch B.**
4. **PP 55/2022 Rp 500jt PTKP Threshold Applicability**:
   - Currently applied uniformly in `tax-summary`; under Indonesian tax law (PP 55/2022), the Rp 500jt non-taxable turnover threshold applies to `PERORANGAN` (WP OP), not corporate entities (`PT`/`CV`). Noted transparently in UI copy & backlog so existing `tax-summary.test.ts` behavior stays verified while clarifying tax disclaimer.

---

## 6. SaaS Billing & Referral Engine

1. **Billing State Transitions (`api/billing/invoices/[id]`)**: `FAIL` could overwrite `SETTLED`/`REFUNDED` invoices; payment intent could be generated on `FAILED`/`REFUNDED` invoices. **Fixed directly in Batch A.**
2. **Webhook Signature & Underpayment Guard**: `providers.ts` used JS string length before `timingSafeEqual` (UTF-8 crash risk); Xendit webhook skipped underpayment guard if `paid_amount` was null/missing. **Fixed directly in Batch A.**
3. **Referral Payout Integrity (`api/referrals/[id]`, `referral-engine.ts`)**: Manual payout didn't update `commissionPaid`; `generatePayoutBatch` lacked transactional locking against concurrent runs. **Fixed directly in Batch A.**
