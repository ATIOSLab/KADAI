import type { Metadata } from "next";

/**
 * Layout server untuk rute /dashboard (R-026 / DESIGN_SYSTEM_AUDIT@DS-025).
 *
 * `src/app/(dashboard)/dashboard/page.tsx` adalah Client Component ("use client"),
 * sehingga `export const metadata` tidak boleh didefinisikan di sana. Layout ini
 * adalah server component (tanpa "use client"), jadi judul halaman dapat
 * ditetapkan di sini dan diwarisi oleh tab/halaman aktif.
 *
 * Template judul root (`src/app/layout.tsx`) = "%s | KADAI", sehingga
 * `document.title` untuk /dashboard menjadi "Dashboard Eksekutif | KADAI"
 * (selaras dengan heading halaman via <PageHeader title="Dashboard Eksekutif" />).
 */
export const metadata: Metadata = {
  title: "Dashboard Eksekutif",
};

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
