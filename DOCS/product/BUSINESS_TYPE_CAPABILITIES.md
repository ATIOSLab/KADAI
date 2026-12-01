# KADAI — Business Type & Capability-Based Matrix

- **Sumber Kebenaran Kode:** `src/lib/capabilities.ts` (`BUSINESS_TYPE_CAPABILITY_PRESETS`, `resolveStoreCapabilities`) & `src/lib/business-catalog.ts`.

## 1. Prinsip Desain
`BusinessType` **bukan** lagi satu-satunya penentu kaku. `BusinessType` hanya memberikan **preset awal** yang paling masuk akal saat tenant mulai menggunakan KADAI. Pemilik bisnis (`ADMIN`) dapat menyesuaikan toggle kapabilitas di **Pengaturan → Fitur & Modul Usaha** (`Store.featureConfig`) selama masih berada dalam batas paket langganan (`SubscriptionPlan.limits`).

## 2. Preset Kapabilitas Default per Jenis Usaha

| Jenis Usaha | Inventory | Batch/Expiry | Resep BOM | KDS | Meja/QR | Shift Kasir | Loyalitas | Multi-Outlet / Transfer | Pajak Transaksi | Vertikal Khusus |
|---|---|---|---|---|---|---|---|---|---|---|
| **Warung & Kedai (`FNB_WARUNG`)** | ON | OFF | OFF | **OFF** *(opt-in)* | OFF | **OFF** *(opt-in)* | OFF | OFF | **OFF** *(opt-in)* | — |
| **Ritel & Sembako (`RETAIL`)** | ON | OFF *(opt-in)* | OFF | OFF | OFF | ON | OFF | OFF *(opt-in)* | **OFF** *(opt-in)* | — |
| **Kafe (`FNB_CAFE`)** | ON | OFF | ON | ON | ON | ON | OFF | OFF *(opt-in)* | **OFF** *(opt-in)* | — |
| **Restoran (`FNB_RESTAURANT`)** | ON | OFF | ON | ON | ON | ON | OFF | OFF *(opt-in)* | **OFF** *(opt-in)* | — |
| **Katering (`CATERING`)** | ON | OFF | ON | ON | OFF | ON | OFF | OFF *(opt-in)* | **OFF** *(opt-in)* | Booking Katering |
| **Jasa & Salon (`SERVICE`)** | **OFF** *(Non-Stok)* | OFF | OFF | OFF | OFF | OFF *(opt-in)* | OFF | OFF | **OFF** *(opt-in)* | — |
| **Laundry (`LAUNDRY`)** | **OFF** *(Non-Stok)* | OFF | OFF | OFF | OFF | ON | OFF | OFF | **OFF** *(opt-in)* | Order Laundry & Lacak |
| **Toko Bangunan (`BUILDING_SUPPLY`)** | ON | OFF | OFF | OFF | OFF | ON | OFF | **ON** | **OFF** *(opt-in)* | — |
| **Apotek (`PHARMACY`)** | ON | **ON (FEFO)** | OFF | OFF | OFF | ON | OFF | OFF *(opt-in)* | **OFF** *(opt-in)* | — |

## 3. Aturan Perlindungan Data Historis (Backwards-Compatibility)
- Jika tenant lama sudah memiliki **> 1 cabang aktif**, `multiOutlet` dan `stockTransfer` otomatis tetap aktif agar data operasional lama tidak tersembunyi (kecuali dimatikan secara eksplisit atau diblokir paket).
- Jika tenant lama sudah mengaktifkan pajak (`taxRate > 0`), `transactionTax` dan `taxReport` otomatis tetap aktif.
- Menonaktifkan sebuah kapabilitas di `/settings` **tidak pernah menghapus** data transaksi, meja, tiket KDS, atau poin historis.
