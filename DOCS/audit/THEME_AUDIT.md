# KADAI — Theme Consistency & KDS Dark Cockpit Audit

- **Audit Date:** 2026-12-01
- **Policy Enforced:** Light mode is the strict default across the entire KADAI application; global Dark Mode is opt-in, persisted, and fully consistent; Kitchen Display System (`/kds`) follows the global theme by default and offers optional **Dark Cockpit** and **Fullscreen** operational modes.

---

## 1. Global Theme Architecture

| Layer | Implementation | Verification |
|---|---|---|
| **Provider (`src/components/shared/theme-provider.tsx`)** | `next-themes` configured with `attribute="class"`, `defaultTheme="light"`, `enableSystem={false}`, `storageKey="kadai-theme"`, `disableTransitionOnChange`, and per-request CSP `nonce`. | Verified live: fresh sessions always load in Light Mode (`html` has no `.dark` class). |
| **CSP Nonce Wiring (`src/app/layout.tsx`)** | Reads `x-nonce` header set by `src/proxy.ts` via `await headers()` and passes `nonce={nonce}` into `<ThemeProvider nonce={nonce}>`. | Verified live: **0 CSP inline-script violations** across all 50 routes while preserving strict `'strict-dynamic'` nonce-based CSP. |
| **Theme Switcher (`src/components/layout/navbar.tsx`)** | Topbar toggle button (`Sun`/`Moon`, `aria-label="Aktifkan mode gelap"` / `"Aktifkan mode terang"`) accessible to both Tenant users and Super Admin. | Verified live: toggling sets `html.dark` + `localStorage["kadai-theme"] = "dark"` and persists cleanly across `page.reload()`. |
| **Logo Adaptation (`sidebar.tsx`, `navbar.tsx`, `kadai-logo.tsx`)** | `KadaiLockup` automatically switches between `variant="light"` and `variant="dark"` based on `resolvedTheme`, with `loading="eager"` when `priority` is set. | Verified live across Light & Dark screenshots (zero dark-text-on-dark-bg logo issues, zero LCP warnings). |
| **Semantic Token Unification (`src/app/globals.css`)** | `@theme inline` maps legacy tokens (`bg-main`, `bg-card`, `bg-sidebar`, `text-primary`, `text-secondary`, `text-muted`, `border-default`) to CSS vars (`--background`, `--card`, `--sidebar`, `--foreground`, `--text-secondary`, `--muted-foreground`, `--border`). | Verified live across `/dashboard`, `/products`, `/kds`, `/reports`, `/shifts`, and `/platform/owners` in both themes. |
| **Badge Dark Adaptation (`src/app/globals.css`)** | Unlayered `.dark .neo-badge.bg-*` overrides convert pastel semantic badges (`emerald-50`, `amber-50`, `rose-50`, `sky-50`, `slate-100`) to translucent dark-tinted pills in `.dark` scope without altering SSR class attributes. | Verified live in `dark_sa_owners.png` and `kds_dark_cockpit.png`, while keeping `tests/status-color-source.test.ts` 100% green. |
| **Chart Theme Adaptation (`src/lib/chart-theme.ts`, `payment-chart.tsx`)** | Chart tooltips, gridlines, axis ticks, and pie strokes use `var(--card)`, `var(--border)`, `var(--foreground)`, `var(--muted-foreground)`; pitch-black `#020617` pie slices remap to legible slate `#475569` with `text-foreground` legend labels. | Verified live in `dark_dashboard.png` and `dark_reports.png` (`Tunai` slice & legend 100% legible). |

---

## 2. Kitchen Display System (`/kds`) Theme & Operational Refinement

### Previous Violations (Baseline)
- Forced `bg-slate-950 text-slate-50` dark surface unconditionally, clashing with KADAI's light sidebar and light topbar.
- Empty state rendered a bright white card (`#FFFFFF`) inside the dark canvas due to `.neo-card`'s unlayered `background:` shorthand beating Tailwind utilities.
- Duplicate `p-6` outer padding inside `DashboardShell`.
- No option to return to standard light theme and no dedicated fullscreen display mode for mounted kitchen monitors.

### Implemented Solution (`src/app/(dashboard)/kds/page.tsx`)
1. **Light Mode Default (`cockpitMode = false`):** On initial visit, `/kds` inherits the global KADAI theme (`#F8FAFC` canvas, `#FFFFFF` cards, `#EA580C` active pill, canonical `PageHeader`, 4 canonical `StatCard`s, canonical `EmptyState`/`ErrorState`).
2. **Opt-In Dark Cockpit (`localStorage["kadai-kds-dark-cockpit"]`):**
   - Toggled via explicit `Dark Cockpit` / `Mode Standar` button without interrupting live polling (`10s` interval) or active order queues.
   - Applies scoped `.dark` surface (`bg-background text-foreground`) cleanly contained inside a rounded elevated frame (`rounded-2xl border border-border p-4 sm:p-6 shadow-lg`) when not fullscreen.
   - Propagates `className={cn(cockpitMode && "dark")}` to Radix `<SelectContent>` portals so the Outlet selector dropdown is 100% dark with zero white popup clash.
   - Applies dark-adapted `StatCard`, `EmptyState`, `ErrorState`, order cards, elapsed timers, and skeleton loaders.
3. **Opt-In Dedicated Fullscreen Mode (`data-kds-fullscreen="true"`):**
   - Toggled via `Maximize2` / `Minimize2` button (supports native Fullscreen API with `fixed inset-0 z-50` fallback and `Esc` keyboard exit).
   - Removes sidebar/topbar distractions for mounted kitchen displays while preserving all operational controls (outlet filter, station filter, Kanban/Grid toggle, Dark Cockpit toggle, chime mute/unmute, manual refresh).
4. **Responsive Polish:** KPI grid uses `grid-cols-1 sm:grid-cols-2 lg:grid-cols-4` so 360px mobile screens display full KPI titles with zero truncation.

---

## 3. Live Theme Verification Matrix

| Test Case | Verified State | Evidence |
|---|---|---|
| Fresh session default theme | Light (`html` class has no `dark`, `body` `#F8FAFC`) | `resto_dashboard.png`, `resto_kds.png`, `sa_owners.png` |
| Navbar Dark Mode toggle + reload persistence | `html.dark` active, `localStorage["kadai-theme"] = "dark"` survives reload | `dark_dashboard.png`, `dark_products.png`, `dark_reports.png`, `dark_sa_owners.png` |
| `/kds` Light default (Owner & Kitchen roles) | `data-kds-mode="global"`, 0 dark islands | `resto_kds.png`, `kitchen_kds.png` |
| `/kds` Dark Cockpit inside global Light Mode | `htmlDark: false`, `kdsMode: "cockpit"`, `kdsBg: rgb(2,6,23)`, `emptyBg: rgb(11,17,32)` | `kds_dark_cockpit.png` |
| `/kds` Dark Cockpit Outlet Select Portal | Dark popover + orange active check, zero white clash | `kds_dark_cockpit_dropdown.png` |
| `/kds` Fullscreen + Dark Cockpit | `data-kds-fullscreen="true"`, full viewport dark display, `Esc` exits cleanly | `kds_dark_cockpit_fullscreen.png` |
