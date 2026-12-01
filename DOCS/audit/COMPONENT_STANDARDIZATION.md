# KADAI — Component Standardization & Micro-Level Audit

- **Audit Date:** 2026-12-01
- **Objective:** Enforce one unified, reusable, theme-aware component family across every page and role in KADAI, removing ad-hoc local UI patterns, native form overrides, and unlayered CSS cascade conflicts.

---

## 1. Core Shared Primitives Standardized

| Component Family | Canonical Source | Standardization Enforced |
|---|---|---|
| **Design Tokens & Surfaces** | `src/app/globals.css` | Moved `.neo-card`, `.neo-input`, `.neo-table`, `.neo-badge`, `.neo-button`, `.neo-border`, `.neo-shadow*`, `.neo-scrollbar` into `@layer components`; switched `.neo-card` to `background-color: var(--card)` so Tailwind utilities & `.dark` scopes compose cleanly; mapped `@theme inline` legacy tokens to semantic CSS vars; added unlayered `.dark .neo-badge.bg-*` adaptation. |
| **Theme Provider & Switcher** | `src/components/shared/theme-provider.tsx`, `src/components/layout/navbar.tsx` | Centralized `next-themes` (`defaultTheme="light"`, `storageKey="kadai-theme"`, per-request CSP `nonce`); added accessible Light/Dark switcher in `Navbar` for all roles; adapted `KadaiLockup` logos to active theme with eager LCP loading. |
| **Page Header** | `src/components/shared/page-header.tsx` | Standardized `eyebrow`, `icon`, `title` (`text-2xl font-bold tracking-tight lg:text-3xl`), `description`, and right-aligned action slots across all tenant and Super Admin pages; eliminated duplicate outer `p-6` padding inside `DashboardShell`. |
| **KPI Cards** | `src/components/shared/stat-card.tsx` | Replaced ad-hoc KPI boxes on `/reports`, `/shifts`, `/laundry`, `/demo-requests`, and `/kds` with canonical `StatCard` (consistent header, badge, value scale with `tabular-nums`, helper description, icon container, and dark-mode support). Preserved `SummaryCards` SSR contract (`tests/kpi-card-consolidation.test.ts`). |
| **Data Tables & Pagination** | `src/components/shared/data-table.tsx`, `table-pagination.tsx`, `table-toolbar.tsx` | Migrated `/shifts` from raw `<table>` + 2-button pagination to canonical `Table` + `TablePagination` (`[10, 25, 50, 100]`, total records, First/Prev/Numbered/Next/Last, Go-to-Page). Verified interactive pagination on `/sales` (`48` records). |
| **Dialogs & Modals** | `src/components/ui/dialog.tsx` | Audited every `DialogContent` usage across `src/app/`. Fixed **7 modules** (`tables`, `customers`, `outlets`, `suppliers`, `units`, `inventory/transfers`, `catering`) that rendered forms directly inside `DialogContent` (`p-0`) without `<DialogBody>` (`p-6`). |
| **Selects & Dropdown Portals** | `src/components/ui/select.tsx` | Replaced native HTML `<select>` controls on `/laundry`, `/finance/tax`, and `/products/new` with canonical Radix `Select`. Propagated `className={cn(cockpitMode && "dark")}` to `SelectContent` portal on `/kds` so Dark Cockpit dropdowns match seamlessly. |
| **Badges & Semantic Status** | `src/components/ui/badge.tsx`, `status-badge.tsx`, `src/lib/status-colors.ts` | Fixed semantic mismatches (`Aktif` on `/outlets` & `/suppliers` changed from orange `default` to green `success`; `"Bawaan Platform"` on `/units` changed from black `secondary` to `muted`; `DEMO-*` codes given `whitespace-nowrap`; fixed `<p>` wrapping `<StatusBadge>` on `/platform/owners`). |
| **Empty & Error States** | `src/components/shared/empty-state.tsx`, `error-state.tsx` | Replaced custom error/empty boxes on `/kds`, `/reports`, `/shifts`, `/laundry`, `/finance/tax`, `/tables`, and `/platform/plans` with canonical `EmptyState` and dark-mode-safe `ErrorState` with retry actions. |
| **Charts & Date Filters** | `src/lib/chart-theme.ts`, `src/components/dashboard/*`, `reports/page.tsx`, `finance/page.tsx` | Unified explicit chart container heights (`h-[300px]`/`h-[350px] w-full min-w-0` + `minWidth={0}`) eliminating all 77 Recharts `-1` warnings; converted tooltip, gridline, axis, and pie strokes to CSS design tokens; widened `ChartDateFilter` inputs (`144px–152px`) to prevent calendar icon clipping; fixed `Tunai` dark-mode contrast. |
| **Navigation & Shell** | `src/components/layout/navigation.ts`, `sidebar.tsx`, `navbar.tsx` | Fixed parent-route double highlight in `isActivePath`; mapped `SUPER_ADMIN` to `"Super Admin"` in `roleLabelMap`; verified collapsible desktop sidebar (`256px` → `64px`) and mobile drawer. |

---

## 2. Automated Component & Design System Guards

All existing UI regression tests plus new global consistency guards in `tests/ui-design-pagination.test.ts` pass (451/451 total tests):

- `tests/ui-design-pagination.test.ts`: Pagination options `[10, 25, 50, 100]`, `TablePagination` First/Last/Go-to-Page, `DataTable` alignment/empty/error states, `.neo-table` overflow, mobile `Dialog` inset, zero double padding (incl. `/kds`), `.neo-card` in `@layer components` with `background-color`, KDS light default (`useState(false)`), CSP `nonce` on `ThemeProvider`, zero `<p>` wrapping `<StatusBadge>`.
- `tests/kpi-card-consolidation.test.ts`, `tests/page-heading-convention.test.ts`, `tests/status-color-source.test.ts`, `tests/badge-primitive-migration.test.ts`, `tests/brand-utility-palette.test.ts`, `tests/touch-and-aria.test.ts`, `tests/dialog-and-error-feedback.test.ts`, `tests/security.test.ts`: **100% Pass.**
