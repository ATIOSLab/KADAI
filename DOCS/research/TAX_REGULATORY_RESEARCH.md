# KADAI — Riset Regulasi Perpajakan & Standar Akuntansi Indonesia

- **Tanggal Akses & Verifikasi:** 1 Desember 2026
- **Sumber Resmi yang Diverifikasi:** Direktorat Jenderal Pajak (`pajak.go.id`), Kementerian Keuangan (`kemenkeu.go.id`), JDIH / BPK / DDTC (`peraturan.bpk.go.id`, `ddtc.co.id`), Pemerintah Kota Pekanbaru (`pekanbaru.go.id`), Bapenda DKI Jakarta (`jakarta.go.id`), dan Ikatan Akuntan Indonesia (`iaiglobal.or.id`).
- **Catatan Hukum:** Dokumen ini adalah dasar desain sistem POS berdasarkan regulasi publik yang diverifikasi per 1 Desember 2026. Untuk kepastian kewajiban pajak spesifik tiap wajib pajak, wajib dilakukan validasi oleh konsultan pajak terdaftar atau KPP/Bapenda setempat.

---

## 1. PPN 12% & DPP Nilai Lain 11/12 (UU HPP & PMK 131/2024)

- **Dasar Hukum:** UU No. 7 Tahun 2021 (UU HPP) dan **PMK Nomor 131 Tahun 2024** (berlaku mulai 1 Januari 2025; sumber: `pajak.go.id`, `kemenkeu.go.id`, `menpan.go.id`, akses 1 Des 2026).
- **Ketentuan Tarif:**
  1. **Barang & Jasa Kena Pajak (BKP/JKP) Non-Mewah:** Tarif PPN **12%** dikenakan atas **DPP Nilai Lain sebesar 11/12** dari harga jual/penggantian → `12% × (11/12) = 11%` **tarif efektif**.
  2. **BKP Tergolong Mewah (objek PPnBM):** Tarif PPN **12% penuh** (tanpa pengurang 11/12).
  3. **Pengecualian / Fasilitas:** Bahan kebutuhan pokok (sembako), jasa kesehatan, jasa pendidikan, dll. mengikuti fasilitas dibebaskan / 0%.
- **PKP vs Non-PKP:** Hanya Pengusaha Kena Pajak (PKP — wajib bagi omzet > Rp 4,8 miliar/tahun atau memilih dikukuhkan sebagai PKP) yang berhak dan wajib memungut PPN. Pengusaha **Non-PKP dilarang memungut PPN**.
- **Non-Overlap dengan PBJT:** Makanan dan minuman yang disediakan oleh restoran, kafe, warung, katering, dan hotel merupakan **objek Pajak Daerah (PBJT)**, sehingga **BUKAN objek PPN** (tidak boleh dipungut keduanya secara bersamaan!).

---

## 2. PBJT Makanan & Minuman (UU HKPD No. 1/2022 & Perda Kota Pekanbaru No. 1/2024)

- **Dasar Hukum Nasional:** **UU Nomor 1 Tahun 2022 tentang Hubungan Keuangan antara Pemerintah Pusat dan Pemerintahan Daerah (UU HKPD)** — menggantikan istilah lama "PB1 / Pajak Restoran" (UU PDRD 28/2009) menjadi **PBJT (Pajak Barang dan Jasa Tertentu) atas Makanan dan/atau Minuman** (sumber: `kemenkeu.go.id`, `ddtc.co.id`, `ortax.org`, akses 1 Des 2026).
- **Tarif Maksimal:** Paling tinggi **10%** (ditetapkan oleh masing-masing Perda Kabupaten/Kota).
- **Dasar Pengenaan Pajak (DPP) & Service Charge (Pasal 57 ayat 1 UU HKPD):** DPP PBJT adalah jumlah yang dibayarkan konsumen akhir. Dalam praktik perpajakan daerah (a.l. `jakarta.go.id`), *service charge* umumnya masuk ke dalam DPP PBJT: `DPP = (Subtotal - Diskon) + Service Charge`, kemudian `PBJT = DPP × Tarif`.
- **Contoh Implementasi Daerah — Kota Pekanbaru (Perda Kota Pekanbaru No. 1 Tahun 2024 tentang PDRD):**
  - Tarif PBJT Makanan & Minuman: **10%** (`pekanbaru.go.id`, `ddtc.co.id`, akses 1 Des 2026).
  - **Pengecualian Omzet (Pasal 19 ayat 2 Perda Pekanbaru No. 1/2024):** Warung/usaha kuliner dengan peredaran usaha **tidak melebihi Rp 15.000.000 per bulan dikecualikan** dari objek PBJT! (Pengecualian lain: swalayan yang tidak semata-mata menjual makanan/minuman, pabrik makanan/minuman, lounge bandara.)
- **Implikasi Kritis untuk KADAI:**
  - KADAI **TIDAK BOLEH** otomatis memungut PBJT 10% + Service Charge 5% pada warung/toko baru hanya karena memilih jenis usaha kuliner! Default wajib **`NONE` (0%)** sampai pemilik mengonfirmasi status kewajiban PBJT/PKP daerahnya.
  - Label resmi harus menyebut **PBJT** (bukan hanya istilah lama PB1).

---

## 3. PPh Final UMKM 0,5% (PP 55/2022 & Pembaruan PP 20/2026)

- **Dasar Hukum:** **PP Nomor 55 Tahun 2022** (turunan UU HPP) beserta pembaruan **PP Nomor 20 Tahun 2026** (sumber: `pajak.go.id`, `kemenkeu.go.id`, `umkm.go.id`, `muc.co.id`, akses 1 Des 2026).
- **Ketentuan Kunci:**
  1. **Tarif:** **0,5%** dari peredaran bruto bagi Wajib Pajak dengan total omzet ≤ **Rp 4,8 miliar/tahun**.
  2. **PPh Final BUKAN Pajak Konsumen:** PPh Final UMKM adalah pajak penghasilan yang ditanggung pelaku usaha, **TIDAK PERNAH** ditambahkan ke struk belanja pelanggan di kasir POS!
  3. **Batas Bebas Pajak Rp 500 Juta/Tahun (Pasal 60 PP 55/2022):** **HANYA berlaku untuk Wajib Pajak Orang Pribadi (WP OP / `PERORANGAN`)!** Badan Usaha (`PT`, `CV`, `KOPERASI`, `FIRMA`, `PT_PERORANGAN`) **TIDAK** mendapat pembebasan Rp 500 juta.
  4. **Pembaruan PP 20/2026:**
     - Menghapus batas jangka waktu 7 tahun khusus bagi **WP Orang Pribadi** (selama omzet ≤ Rp 4,8M).
     - Mempersempit kelayakan badan usaha: difokuskan kepada **WP Orang Pribadi, Perseroan Perorangan (1 pendiri), dan Koperasi** — CV dan Firma umum tidak lagi otomatis menggunakan skema PPh Final UMKM 0,5%.
- **Implikasi Kritis untuk KADAI:**
  - Bug lama `/api/finance/tax-summary` yang memberikan pembebasan Rp 500 juta ke PT/CV **telah diperbaiki** (`ptkpEligible = legalEntityType === "PERORANGAN"`).
  - Karena POS KADAI tidak mengetahui seluruh penghasilan Wajib Pajak di luar KADAI, angka PPh di `/finance/tax` wajib dilabeli **Estimasi Indikatif (Hanya Data POS)** — bukan ketetapan pajak resmi!

---

## 4. Standar Akuntansi Keuangan EMKM (IAI SAK EMKM)

- **Sumber Resmi:** Ikatan Akuntan Indonesia (`iaiglobal.or.id`, akses 1 Des 2026).
- **Syarat Laporan Keuangan Minimum SAK EMKM (Komparatif min. 2 periode):**
  1. **Laporan Posisi Keuangan (Neraca)** pada akhir periode (Aset, Liabilitas, Ekuitas).
  2. **Laporan Laba Rugi** selama periode (seluruh pendapatan & seluruh beban usaha).
  3. **Catatan atas Laporan Keuangan (CALK)** berisi kebijakan akuntansi dan rincian pos.
  - Serta pemisahan tegas kekayaan entitas dari kekayaan pribadi pemilik (*entity concept*).
- **Implikasi Kritis untuk KADAI:**
  - KADAI adalah sistem POS & Buku Kas operasional (belum memiliki Neraca, Buku Besar/GL, maupun CALK).
  - Oleh karena itu, badge **`"SAK EMKM Compliant"`** di halaman `/finance/tax` **tidak berdasar secara standar akuntansi IAI dan telah DIHAPUS**, diganti label jujur **`"Estimasi Data POS"`** disertai disclaimer eksplisit.
