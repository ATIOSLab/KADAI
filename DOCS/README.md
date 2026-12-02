# KADAI — Documentation Index

Pusat dokumentasi produk, riset pasar & regulasi, serta laporan audit teknis dan visual KADAI (diperbarui **1 Desember 2026**).

---

## 1. Product Documentation (`docs/product/`)
- [PRODUCT_VISION.md](file:///d:/Aplikasi/KADAI/docs/product/PRODUCT_VISION.md) — Visi, filosofi produk (*Simple by default, advanced when needed*), dan segmentasi pasar UMKM–Multi-Cabang.
- [PRD.md](file:///d:/Aplikasi/KADAI/docs/product/PRD.md) — Product Requirements Document 4-lapisan (pemisahan tegas AS-IS vs TO-BE & Out-of-Scope).
- [PRODUCT_ARCHITECTURE.md](file:///d:/Aplikasi/KADAI/docs/product/PRODUCT_ARCHITECTURE.md) — Arsitektur 4 lapisan produk dan 5 lapisan kontrol akses SaaS.
- [FEATURE_DECISION_MATRIX.md](file:///d:/Aplikasi/KADAI/docs/product/FEATURE_DECISION_MATRIX.md) — Evaluasi & keputusan seluruh modul/fitur existing KADAI.
- [BUSINESS_TYPE_CAPABILITIES.md](file:///d:/Aplikasi/KADAI/docs/product/BUSINESS_TYPE_CAPABILITIES.md) — Matriks preset kapabilitas per jenis usaha dan aturan override modular.
- [TAX_CONFIGURATION.md](file:///d:/Aplikasi/KADAI/docs/product/TAX_CONFIGURATION.md) — Arsitektur pajak transaksi opt-in (PBJT/PPN), service charge, snapshot historis, dan keputusan modul `/finance/tax`.
- [FINANCIAL_LOGIC.md](file:///d:/Aplikasi/KADAI/docs/product/FINANCIAL_LOGIC.md) — Aturan Buku Kas *cash-basis*, HPP FIFO/FEFO/Average, anti double-deduction BOM, dan layanan non-stok.
- [SAAS_SUBSCRIPTION.md](file:///d:/Aplikasi/KADAI/docs/product/SAAS_SUBSCRIPTION.md) — Multi-tenancy, isolasi data, batas paket (*entitlements*), dan kesiapan komersial.
- [PRODUCT_OWNER_DECISIONS.md](file:///d:/Aplikasi/KADAI/docs/product/PRODUCT_OWNER_DECISIONS.md) — Daftar keputusan yang telah diselesaikan vs yang masih memerlukan persetujuan PO.
- Referensi inventaris & register teknis mendalam: [01_MODULE_FEATURE_INVENTORY.md](file:///d:/Aplikasi/KADAI/docs/product/01_MODULE_FEATURE_INVENTORY.md), [03_BUSINESS_RULES_REGISTER.md](file:///d:/Aplikasi/KADAI/docs/product/03_BUSINESS_RULES_REGISTER.md), [04_BUSINESS_WORKFLOWS.md](file:///d:/Aplikasi/KADAI/docs/product/04_BUSINESS_WORKFLOWS.md), [05_ROLE_PERMISSION_MATRIX.md](file:///d:/Aplikasi/KADAI/docs/product/05_ROLE_PERMISSION_MATRIX.md), [17_BUSINESS_LOGIC_FINDINGS.md](file:///d:/Aplikasi/KADAI/docs/product/17_BUSINESS_LOGIC_FINDINGS.md).

## 2. Research & Regulatory References (`docs/research/`)
- [POS_BENCHMARK.md](file:///d:/Aplikasi/KADAI/docs/research/POS_BENCHMARK.md) — Benchmarking 8 POS Indonesia & 6 POS Internasional.
- [TAX_REGULATORY_RESEARCH.md](file:///d:/Aplikasi/KADAI/docs/research/TAX_REGULATORY_RESEARCH.md) — Riset resmi PMK 131/2024 (PPN 12% / 11% efektif), UU HKPD 1/2022 & Perda Pekanbaru 1/2024 (PBJT), PP 55/2022 & PP 20/2026 (PPh Final UMKM), dan IAI SAK EMKM.

## 3. Audit, QA & Change Tracking (`docs/audit/`)
- [FULL_FUNCTIONAL_AUDIT.md](file:///d:/Aplikasi/KADAI/DOCS/audit/FULL_FUNCTIONAL_AUDIT.md) — Laporan audit fungsional menyeluruh, akar masalah reaktivitas modular, & integrasi akhir sistem.
- [FEATURE_CONFIGURATION_AUDIT.md](file:///d:/Aplikasi/KADAI/DOCS/audit/FEATURE_CONFIGURATION_AUDIT.md) — Audit end-to-end 12 fitur & modul usaha (UI Settings → API → DB → Session → Navigasi → Business Logic).
- [FEATURE_DEPENDENCY_MATRIX.md](file:///d:/Aplikasi/KADAI/DOCS/audit/FEATURE_DEPENDENCY_MATRIX.md) — Graf dependensi antarmodul (`CAPABILITY_DEPENDENCIES`) & operational safety blockers (`409 ACTIVE_OPERATIONS_EXIST`).
- [FEATURE_ACCESS_MATRIX.md](file:///d:/Aplikasi/KADAI/DOCS/audit/FEATURE_ACCESS_MATRIX.md) — Matriks lapisan akses 5-tier (Plan Lock → Feature Config → Route Guard → Nav Filter → API Guard).
- [SETTINGS_INTEGRATION_MATRIX.md](file:///d:/Aplikasi/KADAI/DOCS/audit/SETTINGS_INTEGRATION_MATRIX.md) — Peta integrasi seluruh pengaturan toko/pajak/shift/modular ke alur hilir.
- [FUNCTIONAL_TEST_MATRIX.md](file:///d:/Aplikasi/KADAI/DOCS/audit/FUNCTIONAL_TEST_MATRIX.md) — Matriks skenario uji fungsional (`FIXED & VERIFIED`, `PASS`, `PARTIAL`, `0` fail).
- [E2E_TEST_REPORT.md](file:///d:/Aplikasi/KADAI/DOCS/audit/E2E_TEST_REPORT.md) — Laporan pengujian Playwright real-browser `64/64` skenario + rekonsiliasi stok & paginasi.
- [REGRESSION_TEST_REPORT.md](file:///d:/Aplikasi/KADAI/DOCS/audit/REGRESSION_TEST_REPORT.md) — Laporan `tsc`, `eslint`, `next build` (`114/114`), dan `470/470` automated regression tests.
- [BUG_FIX_TRACKER.md](file:///d:/Aplikasi/KADAI/DOCS/audit/BUG_FIX_TRACKER.md) — Pelacakan `BUG-FUNC-01` s.d. `BUG-FUNC-12` lengkap dengan root cause & verifikasi.
- [PRODUCT_REASSESSMENT.md](file:///d:/Aplikasi/KADAI/docs/audit/PRODUCT_REASSESSMENT.md) — Laporan reassessment produk sebelum vs sesudah reengineering.
- [IMPLEMENTATION_TRACKER.md](file:///d:/Aplikasi/KADAI/docs/audit/IMPLEMENTATION_TRACKER.md) — Status eksekusi Phase 1–8.
- [GLOBAL_UI_CONSISTENCY.md](file:///d:/Aplikasi/KADAI/docs/audit/GLOBAL_UI_CONSISTENCY.md) — Standardisasi design system & perbaikan runtime dev overlay.
- [THEME_AUDIT.md](file:///d:/Aplikasi/KADAI/docs/audit/THEME_AUDIT.md) — Kebijakan Light Mode default, Global Dark Mode + CSP nonce, dan KDS Dark Cockpit/Fullscreen.
- [COMPONENT_STANDARDIZATION.md](file:///d:/Aplikasi/KADAI/docs/audit/COMPONENT_STANDARDIZATION.md) — Standardisasi komponen UI (KPI, tabel, pagination, dialog, badge, chart).
- [UI_PAGE_COVERAGE.md](file:///d:/Aplikasi/KADAI/docs/audit/UI_PAGE_COVERAGE.md) — Cakupan verifikasi langsung 50/50 route `page.tsx`.
- [VISUAL_QA_REPORT.md](file:///d:/Aplikasi/KADAI/docs/audit/VISUAL_QA_REPORT.md) — Hasil Visual QA sebelum vs sesudah lintas viewport, tema, role, dan jenis bisnis.
- [TESTING_REPORT.md](file:///d:/Aplikasi/KADAI/docs/audit/TESTING_REPORT.md) — Ringkasan 459 automated tests + simulasi E2E Skenario A–H.
- [CODEBASE_COVERAGE.md](file:///d:/Aplikasi/KADAI/docs/audit/CODEBASE_COVERAGE.md) & [CHANGELOG.md](file:///d:/Aplikasi/KADAI/docs/audit/CHANGELOG.md).
