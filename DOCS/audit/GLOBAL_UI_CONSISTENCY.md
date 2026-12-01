# KADAI — Global UI Consistency & Design System Enforcement Audit

- **Audit Date:** 2026-12-01
- **Application Scope:** `d:\Aplikasi\KADAI\kasir-pro` (Next.js 16.2 + Tailwind CSS v4 + Radix UI + Recharts)
- **Verification Method:** Full codebase audit + live Playwright Chromium browser verification across all 50 `page.tsx` routes, 7 RBAC roles, 9 business types, Light/Dark/KDS-Cockpit/KDS-Fullscreen themes, and 4 responsive viewports (`1440px`, `1280px`, `768px`, `360px`).
- **Status:** Enforced & Verified — 0 runtime console errors, 0 console warnings, 0 Next.js dev overlay issues, 0 horizontal overflows, 451/451 automated tests passing.

---

## 1. Root Causes of Previous Visual & Runtime Inconsistencies

Before this strict enforcement pass, live browser inspection revealed five structural root causes explaining why inconsistencies persisted across pages:

| # | Root Cause | Concrete Symptom Observed Live | Global Structural Fix |
|---|---|---|---|
| 1 | **`.neo-card` declared in `@layer utilities` with `background:` shorthand** | On `/kds`, `.neo-card`'s `background: var(--card)` overrode Tailwind's `bg-slate-900/80` (`background-color:`), creating a glaring white empty-state box inside a forced dark canvas. Same cascade bug broke tinted cards on `/platform` and `/sales/[id]`. | Moved `.neo-*` primitives to `@layer components` in `src/app/globals.css` and changed `.neo-card` to `background-color: var(--card)`. |
| 2 | **Hardcoded light-only legacy tokens in `@theme`** | `--color-bg-main`, `--color-bg-card`, `--color-bg-sidebar`, `--color-text-primary`, `--color-text-secondary`, `--color-text-muted`, and `--color-border-default` were hardcoded light hex values that ignored `.dark` mode. | Mapped all legacy `@theme inline` tokens directly to semantic CSS custom properties (`var(--background)`, `var(--card)`, `var(--sidebar)`, `var(--foreground)`, `var(--text-secondary)`, `var(--muted-foreground)`, `var(--border)`). |
| 3 | **Forced dark island on `/kds`** | `/kds` forced `bg-slate-950 text-slate-50` unconditionally on load, clashing with KADAI's light sidebar, light topbar, and light brand identity, while also applying duplicate `p-6` inside `DashboardShell`. | Refactored `/kds` to default strictly to the global KADAI Light theme (`cockpitMode = false`), removed duplicate padding, and made **Dark Cockpit** + **Fullscreen Mode** opt-in with consistent scoped `.dark` styling (including Radix `SelectContent` portals). |
| 4 | **Next.js Dev Overlay ("3 Issues" on `/platform/owners`, "1 Issue" globally)** | (a) `buildCspHeader` omitted `'unsafe-eval'` in `NODE_ENV === "development"`, triggering React 19 dev-mode eval errors on every page. (b) `/platform/owners` nested `<StatusBadge>` (which renders `<div>`) inside `<p>`, causing two React invalid-HTML-nesting hydration errors. (c) 77 Recharts `width(-1)/height(-1)` warnings from `flex-1` + `height="100%"` wrappers, plus 17 Next.js Image LCP warnings on `KadaiLockup`. | (a) Scoped `'unsafe-eval'` strictly to `process.env.NODE_ENV === "development"` in `src/lib/security.ts` (production `CSP_HEADER` untouched & verified by `tests/security.test.ts`). (b) Replaced `<p>` with `<div>` in `platform/owners/page.tsx` and passed request `x-nonce` from `layout.tsx` to `<ThemeProvider nonce={nonce}>`. (c) Standardized all chart wrappers to explicit heights (`h-[300px]`/`h-[350px] w-full min-w-0`) and added `loading="eager"` + `priority` to above-the-fold logos. |
| 5 | **Ad-hoc page layouts, KPIs, tables, native selects, and unpadded dialogs** | `/reports` crammed 7 overflowing KPI cards in `xl:grid-cols-7`; `/shifts` and `/demo-requests` built custom KPI boxes and custom pagination; `/laundry` used pitch-black `bg-slate-950` filter pills and displayed `"Sisa Rp0"`; 6 pages rendered forms directly inside `<DialogContent>` (`p-0`) without `<DialogBody>`. | Consolidated KPIs onto canonical `StatCard`, tables/pagination onto `DataTable` + `TablePagination` (`[10, 25, 50, 100]`, First/Prev/Numbered/Next/Last/Go-to-Page), replaced native `<select>`s with Radix `Select`, wrapped all dialog forms in `<DialogBody>`, and standardized `PageHeader` eyebrows/icons globally. |

---

## 2. Single Source of Truth Design System (`src/app/globals.css`)

All surfaces, text hierarchies, borders, semantic accents, radii, shadows, and interaction states resolve from one centralized token layer in `src/app/globals.css`:

| Token Category | Light Mode (Default) | Dark Mode (`.dark`) | Usage Rule |
|---|---|---|---|
| **Brand Accent (`--primary`)** | `#EA580C` (KADAI Ember) | `#F97316` | Primary CTAs, active nav highlight, focus accents |
| **Page Canvas (`--background`)** | `#F8FAFC` | `#020617` | Main application canvas across all tenant & superadmin views |
| **Card Surface (`--card`)** | `#FFFFFF` | `#0B1120` | Cards, tables, dialogs, filter bars, KPI cards |
| **Sidebar (`--sidebar`)** | `#FFFFFF` | `#090E1A` | Desktop sidebar & mobile navigation drawer |
| **Primary Foreground (`--foreground`)** | `#020617` | `#F8FAFC` | Headings, primary values, strong labels |
| **Secondary Text (`--text-secondary`)** | `#334155` | `#CBD5E1` | Body copy, descriptions, table secondary cells |
| **Muted Text (`--muted-foreground`)** | `#64748B` | `#94A3B8` | Eyebrows, helper captions, timestamps |
| **Border (`--border`)** | `#E2E8F0` | `#1E293B` | Cards, table dividers, headers, inputs |
| **Semantic Status** | `emerald` (success), `amber` (warning), `rose` (danger), `sky` (info), `slate` (neutral) | Automatic dark-tinted translucent adaptation via `.dark .neo-badge.*` | Standardized via `src/lib/status-colors.ts`, `Badge`, `StatusBadge`, and `StatCard` |
| **Typography** | `Plus Jakarta Sans` (UI), `Geist Mono` (codes/timers), `Saira` (wordmark) | Same | `tabular-nums` enforced on all currency, quantity, and timer values |
| **Charts (`src/lib/chart-theme.ts`)** | `var(--card)` tooltip, `var(--border)` gridlines, `var(--muted-foreground)` axes | Automatically adapts via CSS tokens | Zero hardcoded `#FFFFFF` or `#020617` chart strokes/legends |

---

## 3. Global Page Layout & Shell Standardization

- **Navigation Parity & Active State (`src/components/layout/navigation.ts`):** Fixed `isActivePath` so parent routes (`/platform`, `/finance`, `/inventory`) no longer double-highlight when a more specific sibling route (`/platform/owners`, `/finance/tax`, `/inventory/transfers`) is active.
- **Role Label Clarity (`sidebar.tsx`, `navbar.tsx`):** Mapped `SUPER_ADMIN` to `"Super Admin"` across sidebar footer and topbar profile badge (eliminating raw `SUPER_ADMIN` enum leak).
- **Page Header Consistency (`PageHeader`):** Audited all dashboard routes to enforce consistent eyebrow, icon, heading scale (`text-2xl font-bold tracking-tight lg:text-3xl`), subtitle, and right-aligned action slots with zero duplicate outer padding.
- **Responsive Density:** Verified zero horizontal overflow (`scrollWidth <= clientWidth + 2`) at `1440px`, `1280px`, `768px`, and `360px` across tenant dashboards, KDS, catalogs, sales tables, POS, and Super Admin views, plus desktop sidebar collapse (`256px` → `64px`).

---

## 4. Automated Regression Guards & Verification Gates

- `npx tsc --noEmit`: **Pass (0 errors)**
- `npm run lint`: **Pass (0 errors)**
- `npm run test:security`: **442 passed, 0 failed** (including new guards in `tests/ui-design-pagination.test.ts` locking KDS light-default, `@layer components` `.neo-card`, CSP `nonce` on `ThemeProvider`, and zero `<p>` wrapping `<StatusBadge>`).
- `npm run test:bot`: **3 passed, 0 failed**
- `npm run test:referral`: **6 passed, 0 failed**
- **Production Build (`npm run build`):** Verified clean production compilation without weakening CSP (`!CSP_HEADER.includes("unsafe-eval")`).
