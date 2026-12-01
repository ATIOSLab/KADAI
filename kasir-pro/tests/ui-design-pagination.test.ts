import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import {
  TABLE_PAGE_SIZE_OPTIONS,
  clampPage,
  paginateItems,
  parsePageInput,
} from "../src/lib/pagination";
import { TablePagination } from "../src/components/shared/table-pagination";
import { DataTable, type DataTableColumn } from "../src/components/shared/data-table";
import { ErrorState } from "../src/components/shared/error-state";
import { EmptyState } from "../src/components/shared/empty-state";

const read = (rel: string) => readFileSync(new URL(rel, import.meta.url), "utf8");

test("Standardized pagination options include 10, 25, 50, 100 & clamp cleanly", () => {
  assert.deepEqual([...TABLE_PAGE_SIZE_OPTIONS], [10, 25, 50, 100]);
  assert.equal(clampPage(0, 5), 1);
  assert.equal(clampPage(99, 5), 5);
  assert.equal(parsePageInput("", 5), null);
  assert.equal(parsePageInput("abc", 5), null);
  assert.equal(parsePageInput("0", 5), 1);
  assert.equal(parsePageInput("99", 5), 5);
  assert.equal(parsePageInput("3", 5), 3);

  const sliced = paginateItems([1, 2, 3, 4, 5], 99, 2);
  assert.equal(sliced.pagination.page, 3);
  assert.deepEqual(sliced.data, [5]);
});

test("TablePagination renders range info, First/Last, numbered ellipsis & Go-to-Page input", () => {
  const html = renderToStaticMarkup(
    h(TablePagination, {
      page: 4,
      pageSize: 25,
      totalItems: 240,
      totalPages: 10,
      itemLabel: "produk",
      onPageChange: () => {},
      onPageSizeChange: () => {},
    })
  );
  assert.match(html, /Baris per halaman/);
  assert.match(html, /Menampilkan .*76–100.* dari .*240.* produk/);
  assert.match(html, /aria-label="Halaman pertama"/);
  assert.match(html, /aria-label="Halaman terakhir"/);
  assert.match(html, /aria-current="page"/);
  assert.match(html, /Ke hal\./);
  assert.match(html, /type="number"/);
  assert.match(html, /Buka/);
});

test("DataTable renders columns, right-aligned tabular numbers, empty & error states", () => {
  type Row = { id: string; name: string; total: number };
  const cols: DataTableColumn<Row>[] = [
    { id: "name", header: "Nama", cell: (r) => r.name },
    { id: "total", header: "Total", align: "right", cell: (r) => r.total },
  ];

  const html = renderToStaticMarkup(
    h(DataTable<Row>, {
      data: [{ id: "1", name: "Kopi", total: 25000 }],
      columns: cols,
      rowKey: (r) => r.id,
    })
  );
  assert.match(html, /overflow-x-auto/);
  assert.match(html, /tabular-nums/);
  assert.match(html, /Kopi/);

  const filteredEmpty = renderToStaticMarkup(
    h(DataTable<Row>, {
      data: [],
      columns: cols,
      rowKey: (r) => r.id,
      isFiltered: true,
      onResetFilters: () => {},
    })
  );
  assert.match(filteredEmpty, /Reset Filter/);

  const errorHtml = renderToStaticMarkup(
    h(ErrorState, { message: "Koneksi gagal", onRetry: () => {} })
  );
  assert.match(errorHtml, /Coba Lagi/);

  const emptyHrefHtml = renderToStaticMarkup(
    h(EmptyState, {
      title: "Kosong",
      description: "Desc",
      actionLabel: "Tambah",
      actionHref: "/products/new",
    })
  );
  assert.match(emptyHrefHtml, /href="\/products\/new"/);
});

test("Design system guards: no overflow clipping in .neo-table, no double padding, mobile Dialog inset", () => {
  const css = read("../src/app/globals.css");
  assert.match(css, /\.neo-table\s*\{[^}]*overflow-x:\s*auto/);

  const header = read("../src/components/shared/page-header.tsx");
  assert.match(header, /shrink-0/);
  assert.match(header, /flex-wrap/);

  const dialog = read("../src/components/ui/dialog.tsx");
  assert.match(dialog, /w-\[calc\(100vw-1\.5rem\)\]/);

  for (const rel of [
    "../src/app/(dashboard)/units/page.tsx",
    "../src/app/(dashboard)/suppliers/page.tsx",
    "../src/app/(dashboard)/customers/page.tsx",
    "../src/app/(dashboard)/outlets/page.tsx",
    "../src/app/(dashboard)/inventory/transfers/page.tsx",
    "../src/app/(dashboard)/kds/page.tsx",
  ]) {
    const src = read(rel);
    assert.ok(
      !/return\s*\(\s*<div className="(?:p-6|p-4 sm:p-6)\s+space-y-6/.test(src),
      `${rel} masih memiliki double padding p-6 di dalam DashboardShell`
    );
  }
});

test("Global theme & KDS consistency guards: light default, layered .neo-card, CSP nonce on ThemeProvider", () => {
  const css = read("../src/app/globals.css");
  assert.match(css, /@layer components\s*\{[\s\S]*\.neo-card\s*\{[^}]*background-color:\s*var\(--card/);

  const kds = read("../src/app/(dashboard)/kds/page.tsx");
  assert.match(kds, /const \[cockpitMode,\s*setCockpitMode\]\s*=\s*useState\(false\)/);
  assert.match(kds, /data-kds-mode=/);
  assert.match(kds, /data-kds-fullscreen=/);

  const layout = read("../src/app/layout.tsx");
  assert.match(layout, /<ThemeProvider\s+nonce=\{nonce\}>/);

  const owners = read("../src/app/(dashboard)/platform/owners/page.tsx");
  assert.ok(
    !/<p\b[^>]*>(?:(?!(?:<\/p>))[\s\S])*?<StatusBadge\b/.test(owners),
    "platform/owners/page.tsx tidak boleh membungkus StatusBadge (div) di dalam <p>"
  );
});
