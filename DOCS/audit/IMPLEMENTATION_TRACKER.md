# KADAI — Master Reengineering Implementation Tracker

- **Terakhir Diperbarui:** 1 Desember 2026

| Phase | Ruang Lingkup | Status | Bukti Utama |
|---|---|---|---|
| **Phase 1 — Discovery** | Pembacaan penuh codebase (50 halaman, 78 API, 80 lib, schema 1.372 baris, 33 migrasi, audit terdahulu) | **Selesai** | `docs/audit/CODEBASE_COVERAGE.md`, `docs/product/17_BUSINESS_LOGIC_FINDINGS.md` |
| **Phase 2 — External Research** | Benchmarking 8 POS Indonesia + 6 POS Internasional; riset resmi PMK 131/2024, UU HKPD 1/2022, Perda Pekanbaru 1/2024, PP 55/2022, PP 20/2026, IAI SAK EMKM | **Selesai** | `docs/research/POS_BENCHMARK.md`, `docs/research/TAX_REGULATORY_RESEARCH.md` |
| **Phase 3 — Product Reassessment** | Klasifikasi seluruh modul & Feature Decision Matrix + rancangan arsitektur 4-lapisan & 5-lapisan kontrol akses | **Selesai** | `docs/product/FEATURE_DECISION_MATRIX.md`, `docs/product/PRODUCT_ARCHITECTURE.md` |
| **Phase 4 — Core POS, Catalog, Inventory & Capabilities** | Migrasi aditif `20261201140000_capability_config_and_tax_snapshot`, `src/lib/capabilities.ts`, `src/lib/tenant-capabilities.ts`, perbaikan `FND-01`/`FND-02`/`FND-03`/`FND-04`/`FND-11`, gate backend KDS/Tables/Transfers | **Selesai** | `prisma/schema.prisma`, `src/app/api/sales/route.ts`, `tests/product-reengineering.test.ts` |
| **Phase 5 — Tax & Financial Remediation** | Default pajak/service opt-in `0%`, snapshot pajak di `Sale`, koreksi Rp 500jt khusus WP OP (`FND-05`), hapus klaim SAK EMKM palsu, Simulator Struk & Audit Log di `/settings` | **Selesai** | `src/app/api/finance/tax-summary/route.ts`, `src/app/(dashboard)/finance/tax/page.tsx`, `src/app/(dashboard)/settings/page.tsx` |
| **Phase 6 — SaaS Maturation, Navigation & UX** | Navigasi progresif berbasis kapabilitas (`navigation.ts`, `sidebar.tsx`, `navbar.tsx`), penyederhanaan istilah UMKM, loyalitas opt-in di `/customers`, BOM progresif di `/products`, standardisasi lebar full-width halaman master, perbaikan filter `/platform/subscriptions` | **Selesai** | `src/components/layout/*`, `src/app/(dashboard)/customers/page.tsx`, `src/app/(dashboard)/products/page.tsx` |
| **Phase 7 — E2E Simulations & Visual QA** | 459 automated tests + simulasi bisnis nyata Skenario A–H di browser Chromium & verifikasi API cross-tenant | **Selesai / Verifikasi** | `docs/audit/TESTING_REPORT.md`, `docs/audit/VISUAL_QA_REPORT.md` |
| **Phase 8 — Documentation & Final Build** | Dokumentasi lengkap AS-IS/TO-BE (`docs/product/`, `docs/research/`, `docs/audit/`, `docs/README.md`) + TypeScript + ESLint + Production `next build` | **Selesai** | `docs/README.md` |
