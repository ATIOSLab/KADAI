/**
 * Sumber kebenaran tunggal untuk peta status → kelas warna.
 *
 * Latar belakang (audit DESIGN_SYSTEM_AUDIT@DS-003 / backlog R-018): sebelumnya
 * ada TIGA definisi peta warna status yang saling menyalin — `ui/badge.tsx`,
 * `shared/status-badge.tsx`, dan `shared/stat-card.tsx`. Akibatnya badge di
 * konten dan kartu KPI bisa tampil berbeda untuk status yang sama.
 *
 * Modul ini mengumpulkan SEMUA kelas warna status di satu tempat. Komponen
 * pemakai hanya mengimpor dan memetakan nama variannya ke kunci di sini —
 * tidak boleh ada literal peta warna lagi di komponen.
 *
 * Aturan penting: kelas permukaan terang (default) WAJIB identik dengan
 * tampilan lama. Karena itu kunci seperti `slate`/`slateStrong`/`primaryTint`
 * dipertahankan terpisah — ketiganya historis memang berbeda dan tidak boleh
 * digabung tanpa keputusan desain (koordinasi MUSE).
 */

/** Sepasang kelas: permukaan terang (selalu dipakai) + permukaan gelap (opsional). */
export interface StatusColor {
  /** Kelas permukaan terang — dirender secara default. */
  light: string;
  /** Kelas permukaan gelap (`dark:`), hanya dipakai bila konsumen memilih opt-in gelap. */
  dark?: string;
}

/** Kunci status yang valid. */
export type StatusVariant =
  | "primary"
  | "secondary"
  | "success"
  | "warning"
  | "danger"
  | "ember"
  | "info"
  | "outline"
  | "muted"
  | "neutral"
  | "slate"
  | "slateStrong"
  | "primaryTint";

/**
 * Kunci status → kelas warna. Inilah SATU-SATUNYA peta warna status di aplikasi.
 */
export const STATUS_COLORS: Record<StatusVariant, StatusColor> = {
  /** Badge aksen primer (token Tailwind `accent-primary`). */
  primary: { light: "bg-accent-primary text-white shadow-2xs" },
  /** Badge aksen sekunder (token `accent-secondary`). */
  secondary: { light: "bg-accent-secondary text-white shadow-2xs" },
  success: {
    light: "bg-emerald-50 text-emerald-700 border-emerald-200",
    dark: "dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800",
  },
  warning: {
    light: "bg-amber-50 text-amber-700 border-amber-200",
    dark: "dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800",
  },
  danger: {
    light: "bg-rose-50 text-rose-700 border-rose-200",
    dark: "dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800",
  },
  /** Oranye "ember" (aksen merek) — BUKAN alias `warning`. */
  ember: {
    light: "bg-orange-50 text-[#EA580C] border-orange-200",
    dark: "dark:bg-orange-950/40 dark:text-orange-300 dark:border-orange-800",
  },
  info: { light: "bg-sky-50 text-sky-700 border-sky-200" },
  /** Permukaan kartu netral (dipakai Badge varian `outline`). */
  outline: { light: "bg-bg-card text-text-primary" },
  /** Permukaan token redup (Badge varian `muted`). */
  muted: { light: "bg-bg-main text-text-secondary border-border-light" },
  /** Permukaan netral untuk StatusBadge (token `card`/`text-muted`). */
  neutral: { light: "bg-card text-text-muted border-border" },
  /** Permukaan slate redup (tone `muted` StatusBadge) — teks slate-600. */
  slate: { light: "bg-slate-100 text-slate-600 border-slate-200" },
  /** Permukaan slate kuat (badge `neutral` StatCard) — teks slate-700. */
  slateStrong: { light: "bg-slate-100 text-slate-700 border-slate-200" },
  /** Permukaan aksen primer transparan (badge `default` StatCard). */
  primaryTint: { light: "bg-primary/10 text-primary border-primary/20" },
};

/**
 * Varian TAMBAHAN (di luar 13 kunci inti `STATUS_COLORS`) untuk chip/badge
 * domain yang memakai shade berbeda. Tetap tinggal di modul kanonik ini supaya
 * halaman/komponen TIDAK perlu menulis peta warna baru (aturan R-017/R-070).
 *
 * Setiap entri di sini hanya berisi permukaan terang (default) dan nilainya
 * identik dengan kelas mentah yang mereka gantikan — jadi tampilan tidak
 * berubah. Pemetaan makna→varian tetap dilakukan pemanggil (mis. `catering.ts`).
 */
export const STATUS_COLORS_EXT = {
  /** Chip status indigo (mis. booking DELIVERED pada catering). */
  indigo: { light: "bg-indigo-50 text-indigo-700 border-indigo-200" },
  /** Permukaan rose lembut dengan teks rose-600 (mis. void/cancelled). */
  roseSoft: { light: "bg-rose-50 text-rose-600 border-rose-200" },
  /** Chip peringatan oranye (mis. status pajak PKP) — beda dari `ember`. */
  caution: { light: "bg-orange-50 text-orange-700 border-orange-200" },
  /** Badge status "soft" shade 100/800. */
  warningSoft: { light: "bg-amber-100 text-amber-800 border-amber-200" },
  successSoft: { light: "bg-emerald-100 text-emerald-800 border-emerald-200" },
  dangerSoft: { light: "bg-rose-100 text-rose-800 border-rose-200" },
  infoSoft: { light: "bg-blue-100 text-blue-800 border-blue-200" },
  /** Badge status "strong" shade 100/900 dengan border shade 300. */
  warningStrong: { light: "bg-amber-100 text-amber-900 border-amber-300" },
  successStrong: { light: "bg-emerald-100 text-emerald-900 border-emerald-300" },
  /** Badge netral gelap (tier tertinggi / label gelap). */
  slateDeep: { light: "bg-slate-900 text-white" },
  /** Badge netral lebih terang (shade 200). */
  slateLight: { light: "bg-slate-200 text-slate-800" },
  /** Chip hitungan netral (slate-100 dengan teks slate-900). */
  slateChip: { light: "bg-slate-100 text-slate-900" },
  /** Chip tag kecil redup (mis. tag artikel blog) — border alpha 60%. */
  tagMuted: { light: "bg-slate-50 text-slate-600 border-slate-200/60" },
  /** Chip tint transparan (alpha 15%) untuk anomali laporan shift. */
  amberTint: { light: "bg-amber-500/15 text-amber-600" },
  slateTint: { light: "bg-slate-500/15 text-slate-600" },
  /** Chip "spot" pada artefak showcase landing (shade 50/100 + 800/900 + 300). */
  chipSuccess: { light: "bg-emerald-50 text-emerald-800 border-emerald-300" },
  chipNeutral: { light: "bg-slate-100 text-slate-800 border-slate-300" },
  chipWarning: { light: "bg-amber-50 text-amber-800 border-amber-300" },
  chipWarningDeep: { light: "bg-amber-50 text-amber-900 border-amber-300" },
  chipDanger: { light: "bg-rose-50 text-rose-800 border-rose-300" },
  /** Label peringatan/kesalahan (border alpha 90%) pada halaman error. */
  alertDanger: { light: "bg-rose-50 text-rose-700 border-rose-200/90" },
} as const satisfies Record<string, StatusColor>;

/** Kunci varian tambahan dari `STATUS_COLORS_EXT`. */
export type StatusColorExt = keyof typeof STATUS_COLORS_EXT;
/** Semua kunci warna status yang sah (inti + tambahan). */
export type StatusColorKey = StatusVariant | StatusColorExt;

/**
 * Kembalikan kelas warna untuk sebuah status.
 *
 * @param variant kunci status (inti `StatusVariant` atau tambahan `StatusColorExt`)
 * @param opts.dark `true` → tambahkan kelas permukaan gelap bila ada (opt-in, default `false`)
 */
export function statusColorClasses(
  variant: StatusColorKey,
  opts?: { dark?: boolean }
): string {
  const entry: StatusColor =
    (STATUS_COLORS as Record<string, StatusColor>)[variant] ??
    STATUS_COLORS_EXT[variant as StatusColorExt];
  if (opts?.dark && entry.dark) {
    return `${entry.light} ${entry.dark}`;
  }
  return entry.light;
}

// ── Pemetaan nama varian tiap komponen → kunci status (tanpa literal warna) ──

/** Varian publik `Badge` → kunci status. */
export const BADGE_VARIANTS = {
  default: "primary",
  secondary: "secondary",
  success: "success",
  warning: "warning",
  danger: "danger",
  amber: "warning",
  ember: "ember",
  outline: "outline",
  muted: "muted",
} as const satisfies Record<string, StatusVariant>;

/** Tone publik `StatusBadge` → kunci status. */
export const STATUS_TONES = {
  success: "success",
  warning: "warning",
  danger: "danger",
  info: "info",
  muted: "slate",
  neutral: "neutral",
} as const satisfies Record<string, StatusVariant>;

/** Varian badge pada `StatCard` → kunci status. */
export const STAT_CARD_VARIANTS = {
  default: "primaryTint",
  success: "success",
  warning: "warning",
  danger: "danger",
  neutral: "slateStrong",
} as const satisfies Record<string, StatusVariant>;

export type BadgeVariantName = keyof typeof BADGE_VARIANTS;
export type StatusTone = keyof typeof STATUS_TONES;
export type StatCardBadgeVariant = keyof typeof STAT_CARD_VARIANTS;
