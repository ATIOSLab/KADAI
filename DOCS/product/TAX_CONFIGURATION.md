# KADAI — Simplified Tax & Service Charge Architecture

- **Dasar Regulasi:** Lihat [TAX_REGULATORY_RESEARCH.md](file:///d:/Aplikasi/KADAI/docs/research/TAX_REGULATORY_RESEARCH.md) (UU HKPD 1/2022, Perda Kota Pekanbaru 1/2024, PMK 131/2024, PP 55/2022 & PP 20/2026, IAI SAK EMKM).
- **Sumber Kode:** `src/lib/pricing-rates.ts`, `src/lib/tax-labels.ts`, `src/app/api/sales/route.ts`, `src/app/api/settings/store/route.ts`, `src/app/api/finance/tax-summary/route.ts`, `src/app/(dashboard)/settings/page.tsx`, `src/app/(dashboard)/finance/tax/page.tsx`.

---

## 1. Kebijakan Default Aman (Opt-In)
- Setiap **Store baru** dan **Outlet baru** (`POST /api/platform/owners`, `POST /api/outlets`, `schema.prisma`) lahir dengan:
  - `taxStatus = "NON_PKP"`
  - `taxType = "NONE"`
  - `taxRate = 0`
  - `serviceChargeRate = 0`
- **Mengapa:** Usaha mikro/warung (seperti warung di Pekanbaru dengan omzet ≤ Rp 15 juta/bulan sesuai Perda 1/2024) atau Non-PKP tidak boleh secara diam-diam memungut pajak 10% + service charge 5% hanya karena memilih kategori usaha.
- **Disclaimer Operasional:** Menonaktifkan pajak pada kasir adalah pengaturan operasional POS, **bukan pembebasan kewajiban hukum perpajakan**.

## 2. Opsi Pajak Transaksi di Pengaturan Bisnis (`/settings`)
1. **Nonaktif (`NONE`, 0%):** Checkout berjalan normal tanpa baris pajak; menu `Rekap Pajak` tidak memenuhi sidebar.
2. **PBJT Makanan & Minuman (`PB1_10`, maks. 10% — UU HKPD 1/2022):** Khusus kuliner (restoran, kafe, warung yang memenuhi threshold Perda, katering). Tidak digabung dengan PPN.
3. **PPN Non-Mewah (`PPN_11`, tarif efektif 11% — PMK 131/2024: 12% × DPP 11/12):** Khusus usaha berstatus **PKP**.
4. **PPN Barang Mewah (`PPN_12`, 12% penuh — PMK 131/2024):** Khusus PKP untuk BKP mewah objek PPnBM.
5. **Tarif Kustom (`CUSTOM`):** Untuk tarif daerah/khusus lainnya.
6. **Mode Harga:** Mendukung **Harga Belum Termasuk Pajak (Tax-Exclusive)** dan **Harga Sudah Termasuk Pajak (Tax-Inclusive)**, plus **Biaya Layanan (Service Charge %)** terpisah dan **Simulasi Struk Kasir (contoh Rp 100.000)** secara real-time di halaman Pengaturan.

## 3. Rumus Perhitungan Backend & Snapshot Historis
- `netSubtotal = subtotal - totalDiscount`
- `serviceCharge = netSubtotal × (serviceChargeRate / 100)`
- `DPP (taxableBase) = netSubtotal + serviceCharge` *(selaras Pasal 57 ayat 1 UU HKPD)*
- `taxAmount`:
  - Eksklusif: `DPP × (taxRate / 100)` → `preRounding = DPP + taxAmount`
  - Inklusif: `DPP × (taxRate / (100 + taxRate))` → `preRounding = DPP`
- **Immutable Tax Snapshot (`Sale`):** Setiap transaksi menyimpan `taxTypeSnapshot`, `taxRateSnapshot`, `taxInclusiveSnapshot`, dan `serviceChargeRateSnapshot` sehingga perubahan tarif di kemudian hari **tidak pernah mengubah struk atau laporan transaksi lama**.
- **Audit Log:** Setiap perubahan pengaturan pajak/toko di `PUT /api/settings/store` tercatat ke `ActivityLog` (sebelum vs sesudah).

## 4. Keputusan Modul `/finance/tax` (Penghapusan Klaim SAK EMKM Palsu)
- Judul diperbarui dari *"Pajak & Standar SAK EMKM Indonesia"* menjadi **"Rekap Pajak Transaksi & Estimasi PPh"**.
- Badge **`"SAK EMKM Compliant"` DIHAPUS** dan diganti **`"Estimasi Data POS"`** + kotak disclaimer eksplisit bahwa data POS bukan laporan keuangan resmi SAK EMKM (tanpa Neraca & CALK) maupun ketetapan pajak resmi.
- Batas bebas PPh Final **Rp 500 juta/tahun** hanya diterapkan jika `legalEntityType === "PERORANGAN"` (WP Orang Pribadi), bukan untuk Badan Usaha (`PT`/`CV`/`KOPERASI`/dll.), disertai peringatan pembaruan **PP 20/2026**.
- Menu `Rekap Pajak` di sidebar bersifat **opsional** (`capability: "taxReport"`), tidak membebani warung/UMKM Non-PKP.
