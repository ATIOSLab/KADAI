# 13 — Status & Lifecycle Transitions (State Machines)

Dokumen ini memetakan seluruh entitas berstatus dalam sistem KADAI beserta transisi yang sah dan aturan pembatalan/pembalikan di kode aktual.

---

## 1. Transaksi Penjualan (`Sale`)

```mermaid
stateDiagram-v2
    [*] --> ACTIVE: POST /api/sales (isVoided = false)
    ACTIVE --> VOIDED: POST /api/sales/[id]/void (isVoided = true)
    note right of VOIDED: Atomik updateMany(isVoided: false -> true).<br/>Tidak bisa di-unvoid. Stok & loyalty dikembalikan.<br/>Jika shift CLOSED: CASHIER ditolak; ADMIN/MANAGER -> lateVoidCount++.
```

---

## 2. Shift Kasir (`CashShift.status`)

```mermaid
stateDiagram-v2
    [*] --> OPEN: POST /api/pos/shifts atau auto-open di shift-summary
    OPEN --> CLOSED: PUT /api/pos/shifts (actualCash diisi)
    CLOSED --> CLOSED: Void pasca-tutup oleh ADMIN/MANAGER (lateVoidCount++)<br/>atau cetak ulang Z-Report (reprintCount++)
```
- `varianceStatus` dihitung saat penutupan (dan `"OPEN"` saat masih terbuka): `BALANCED` (`|variance| < 0.005`), `SHORT` (`variance <= -0.005`), `OVER` (`variance >= 0.005`).

---

## 3. Kitchen Display System (`KDSOrder.status`)

```mermaid
stateDiagram-v2
    [*] --> QUEUED: Dibuat otomatis saat POST /api/sales (non-DIRECT_SERVE)
    QUEUED --> COOKING: PUT /api/kds (Mulai Masak)
    QUEUED --> CANCELED: Sale di-void (POST /api/sales/[id]/void)
    COOKING --> READY: PUT /api/kds (Siap Saji)
    COOKING --> CANCELED: Sale di-void
    READY --> SERVED: PUT /api/kds (Selesai Diantar)
    READY --> CANCELED: Sale di-void
    SERVED --> [*]
    CANCELED --> [*]
```
- `PUT /api/kds` menolak perubahan jika `KDSOrder` berasal dari transaksi `isVoided === true` atau status saat ini sudah `SERVED` / `CANCELED`.

---

## 4. Pesanan Catering (`CateringStatus`)

```mermaid
stateDiagram-v2
    [*] --> BOOKED: POST /api/sales (isCatering: true)
    BOOKED --> CONFIRMED: POST catering-status
    CONFIRMED --> IN_PRODUCTION: POST catering-status
    IN_PRODUCTION --> DELIVERED: POST catering-status
    DELIVERED --> COMPLETED: POST catering-status (Syarat: sisa tagihan <= 0)
    BOOKED --> CANCELLED: Batal
    CONFIRMED --> CANCELLED: Batal
    IN_PRODUCTION --> CANCELLED: Batal
    COMPLETED --> [*]
    CANCELLED --> [*]
```
- **Pembayaran Catering**: `cateringPaidAmount` bertambah via `POST /api/sales/[id]/catering-payment` pada semua status non-`CANCELLED` selama `amount <= cateringRemaining`.
- **Ketidaksimetrian**: Pembatalan ke `CANCELLED` lewat `catering-status` tidak membalik stok/buku kas; hanya `POST /api/sales/[id]/void` yang membalik stok, buku kas, dan otomatis menyetel `cateringStatus = "CANCELLED"`.

---

## 5. Work Order Laundry (`LaundryStatus`)

```mermaid
stateDiagram-v2
    [*] --> QUEUED: POST /api/laundry/jobs
    QUEUED --> WASHING: PUT /api/laundry/jobs
    QUEUED --> DRYING
    QUEUED --> IRONING
    QUEUED --> READY
    QUEUED --> COMPLETED
    WASHING --> DRYING
    WASHING --> IRONING
    WASHING --> READY
    WASHING --> COMPLETED
    DRYING --> IRONING
    DRYING --> READY
    DRYING --> COMPLETED
    IRONING --> READY
    IRONING --> COMPLETED
    READY --> COMPLETED: Wajib paymentMethod jika remainingAmount > 0
    COMPLETED --> [*]
```
- Diatur oleh `ALLOWED_LAUNDRY_TRANSITIONS` pada `src/app/api/laundry/jobs/route.ts` (boleh melangkahi tahap ke depan, dilarang mundur atau mengubah `COMPLETED`). `paymentStatus`: `UNPAID` | `DP` | `PAID`.

---

## 6. Transfer Stok Antar-Cabang (`TransferStatus`)

```mermaid
stateDiagram-v2
    [*] --> IN_TRANSIT: POST /api/inventory/transfers (Stok cabang asal dipotong)
    IN_TRANSIT --> RECEIVED: PUT action=RECEIVE (Buat batch di cabang tujuan)
    IN_TRANSIT --> CANCELLED: PUT action=CANCEL (Stok kembali ke cabang asal)
    RECEIVED --> [*]
    CANCELLED --> [*]
```
- Enum skema juga memuat `DRAFT`, namun API `POST /api/inventory/transfers` saat ini langsung membuat transfer dalam status `IN_TRANSIT`.

---

## 7. Langganan SaaS (`SubscriptionStatus`) & Tagihan (`InvoiceStatus`)

```mermaid
stateDiagram-v2
    state "StoreSubscription" as Sub {
        [*] --> ACTIVE: Onboarding / Settle Invoice / SuperAdmin
        ACTIVE --> PAST_DUE: Cron lewat expiresAt
        ACTIVE --> CANCELLED: SUSPEND_TENANT / Refund invoice awal
        PAST_DUE --> ACTIVE: Settle Invoice / SuperAdmin
        PAST_DUE --> EXPIRED: SuperAdmin (manual)
        EXPIRED --> ACTIVE: Settle Invoice / SuperAdmin
        CANCELLED --> ACTIVE: SuperAdmin re-activate
    }
```

```mermaid
stateDiagram-v2
    state "PaymentInvoice" as Inv {
        [*] --> PENDING: POST /api/billing/invoices atau Cron
        PENDING --> SETTLED: Manual SETTLE / Webhook valid (Midtrans/Xendit)
        PENDING --> FAILED: Manual FAIL / Webhook deny-expire
        SETTLED --> REFUNDED: Manual REFUND (membalik tier, sub, & referral)
        FAILED --> [*]
        REFUNDED --> [*]
    }
```

---

## 8. Entitas Lainnya (`DemoRequest`, `ReferralPartner`, `BotJob`)

| Entitas | Status yang Valid | Aturan Transisi Utama |
|---|---|---|
| `DemoRequestStatus` | `PENDING`, `APPROVED`, `CONTACTED`, `REJECTED` | Lahir `PENDING`; kode akses langsung keluar kecuali bila status diubah menjadi `REJECTED` (langsung diblokir pada `demo-login` & `verify-demo-code`). |
| `PartnerStatus` | `ACTIVE`, `SUSPENDED` | Toggle dua arah oleh `SUPER_ADMIN` di `/referrals`. |
| `BotJobStatus` | `PENDING`, `PROCESSING`, `COMPLETED`, `FAILED` | Worker mengambil `PENDING` -> `PROCESSING` (`lockedAt`), memulihkan lock > 10m; maksimal 3x percobaan (`attempts < 3`) sebelum `FAILED`. |
