import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import {
  planSubscriptionRevert,
  planCommissionRevert,
  shiftMonths,
  type SettleReversalSnapshot,
} from "../src/lib/billing-refund-plan";

const here = dirname(fileURLToPath(import.meta.url));
const repo = join(here, "..");
const read = (rel: string) => readFileSync(join(repo, rel), "utf8");

// ---------------------------------------------------------------------------
// KD-3 (a): langganan dikembalikan ke keadaan semula + periode dikoreksi.
// ---------------------------------------------------------------------------

const LAMA = new Date("2026-01-15T08:00:00.000Z");
const BAYAR = new Date("2026-06-01T10:00:00.000Z");

test("KD-3a SETTLE menciptakan langganan -> refund membatalkannya (keadaan semula)", () => {
  // Snapshot: sebelum SETTLE tidak ada langganan aktif.
  const snapshot: SettleReversalSnapshot = { storeTierBefore: "FREE", subscriptionBefore: null };
  const created = {
    id: "sub-baru",
    startedAt: BAYAR, // dibuat oleh SETTLE
    expiresAt: shiftMonths(BAYAR, 1),
  };

  const plan = planSubscriptionRevert(snapshot, created, BAYAR, "MONTHLY");
  assert.equal(plan.kind, "cancel-created");
  if (plan.kind === "cancel-created") {
    assert.equal(plan.subscriptionId, "sub-baru");
    assert.equal(plan.startedAt.getTime(), BAYAR.getTime());
  }
});

test("KD-3a SETTLE memperpanjang langganan -> refund memulihkan tier/cycle/status/periode persis", () => {
  const snapshot: SettleReversalSnapshot = {
    storeTierBefore: "PRO_BUSINESS",
    subscriptionBefore: {
      id: "sub-lama",
      tier: "PRO_BUSINESS",
      cycle: "MONTHLY",
      status: "ACTIVE",
      startedAt: LAMA.toISOString(),
      expiresAt: "2026-06-15T08:00:00.000Z",
    },
  };
  // Setelah SETTLE: expiresAt diperpanjang 1 bulan -> 2026-07-15.
  const diperpanjang = {
    id: "sub-lama",
    startedAt: LAMA,
    expiresAt: new Date("2026-07-15T08:00:00.000Z"),
  };

  const plan = planSubscriptionRevert(snapshot, diperpanjang, BAYAR, "MONTHLY");
  assert.equal(plan.kind, "restore");
  if (plan.kind === "restore") {
    assert.equal(plan.subscriptionId, "sub-lama");
    assert.equal(plan.tier, "PRO_BUSINESS");
    assert.equal(plan.cycle, "MONTHLY");
    assert.equal(plan.status, "ACTIVE");
    // Periode dikoreksi kembali persis ke sebelum SETTLE.
    assert.equal(plan.expiresAt?.toISOString(), "2026-06-15T08:00:00.000Z");
  }
});

test("KD-3a tanpa snapshot: langganan yang baru dibuat (startedAt ~ paidAt) dibatalkan", () => {
  const dibuat = { id: "sub-x", startedAt: BAYAR, expiresAt: shiftMonths(BAYAR, 3) };
  const plan = planSubscriptionRevert(null, dibuat, BAYAR, "QUARTERLY");
  assert.equal(plan.kind, "cancel-created");
});

test("KD-3a tanpa snapshot: perpanjangan -> periode dikoreksi (dikurangi 1 siklus)", () => {
  const lama = {
    id: "sub-y",
    startedAt: LAMA, // jauh dari paidAt -> bukan dibuat SETTLE
    expiresAt: new Date("2026-07-15T08:00:00.000Z"),
  };
  const plan = planSubscriptionRevert(null, lama, BAYAR, "MONTHLY");
  assert.equal(plan.kind, "rollback-period");
  if (plan.kind === "rollback-period") {
    assert.equal(plan.expiresAt.toISOString(), "2026-06-15T08:00:00.000Z");
    assert.equal(
      plan.expiresAt.getTime(),
      shiftMonths(lama.expiresAt, -1).getTime(),
      "perpanjangan 1 bulan dibalik dengan mengurangi 1 bulan"
    );
  }
});

test("KD-3a tidak ada langganan tertaut -> tidak ada yang dibalik", () => {
  assert.equal(planSubscriptionRevert(null, null, BAYAR, "MONTHLY").kind, "none");
  assert.equal(
    planSubscriptionRevert({ storeTierBefore: null, subscriptionBefore: null }, null, BAYAR, "MONTHLY")
      .kind,
    "none"
  );
});

// ---------------------------------------------------------------------------
// KD-3 (b): komisi mitra dibalik lewat entri kompensasi, tanpa hapus baris.
// ---------------------------------------------------------------------------

test("KD-3b tanpa lead -> tidak ada pembalikan komisi", () => {
  assert.equal(
    planCommissionRevert({ referralLeadId: null, commissionEarned: 49800, invoiceAmount: 249000, lead: null })
      .applies,
    false
  );
  assert.equal(
    planCommissionRevert({
      referralLeadId: "lead-1",
      commissionEarned: 0,
      invoiceAmount: 249000,
      lead: { commissionEarned: 0, subscriptionAmount: 0 },
    }).applies,
    false
  );
});

test("KD-3b komisi dibalik: earned & subscription ternetralkan, kompensasi = komisi tagihan", () => {
  const plan = planCommissionRevert({
    referralLeadId: "lead-1",
    commissionEarned: 49800, // 20% x 249000
    invoiceAmount: 249000,
    lead: { commissionEarned: 49800, subscriptionAmount: 249000 },
  });
  assert.equal(plan.applies, true);
  if (plan.applies) {
    assert.equal(plan.earnedAfter, 0);
    assert.equal(plan.subscriptionAfter, 0);
    assert.equal(plan.compensation, 49800);
  }
});

test("KD-3b fail-aman: nilai mitra tidak boleh jadi negatif walau dibalik berulang", () => {
  // Refund kedua (lead sudah 0) TIDAK boleh membuat angka negatif.
  const kedua = planCommissionRevert({
    referralLeadId: "lead-1",
    commissionEarned: 49800,
    invoiceAmount: 249000,
    lead: { commissionEarned: 0, subscriptionAmount: 0 },
  });
  assert.equal(kedua.applies, true);
  if (kedua.applies) {
    assert.equal(kedua.earnedAfter, 0);
    assert.equal(kedua.subscriptionAfter, 0);
    assert.ok(kedua.earnedAfter >= 0 && kedua.subscriptionAfter >= 0);
  }
});

// ---------------------------------------------------------------------------
// KD-3 (c) + idempotensi + fail-aman: dipastikan lewat kawat (wiring) server.
// ---------------------------------------------------------------------------

test("route billing mengarahkan REFUND ke refundInvoice (bukan sekadar update status)", () => {
  const route = read("src/app/api/billing/invoices/[id]/route.ts");
  assert.match(route, /import \{ refundInvoice \}/);
  assert.match(route, /validated\.action === "REFUND"/);
  assert.match(route, /refundInvoice\(\{/);
  // Refund tak lagi hanya menulis status REFUNDED tanpa pembalikan.
  assert.doesNotMatch(route, /action === "FAIL" \? "FAILED" : "REFUNDED"/);
  // Pesan idempoten yang dijanjikan.
  assert.match(route, /sudah di-refund sebelumnya/);
});

test("refundInvoice idempoten & fail-aman (klaim atomik status SETTLED)", () => {
  const mod = read("src/lib/billing-refund.ts");
  // Klaim atomik: updateMany bersyarat status SETTLED -> hanya satu pembalikan.
  assert.match(mod, /updateMany\(/);
  assert.match(mod, /where: \{ id: invoice\.id, status: "SETTLED" \}/);
  assert.match(mod, /claimed\.count !== 1/);
  // Fail-aman untuk tagihan yang belum pernah dilunasi.
  assert.match(mod, /invoice\.status !== "SETTLED"/);
  assert.match(mod, /INVOICE_NOT_SETTLED/);
});

test("KD-3c aksi refund dicatat di activity log", () => {
  const mod = read("src/lib/billing-refund.ts");
  assert.match(mod, /activityLog\.create\(/);
  assert.match(mod, /INVOICE_REFUNDED/);
});

test("KD-3b entri kompensasi: baris komisi asli tetap, ada entri lawan (negatif)", () => {
  const mod = read("src/lib/referral-engine.ts");
  assert.match(mod, /export async function reverseInvoiceReferral/);
  assert.match(mod, /referralPayout\.create\(/);
  assert.match(mod, /amount: Number\(args\.commissionAmount\) \* -1/);
  assert.match(mod, /KOMPENSASI-\$\{args\.invoiceNumber\}/);
  // Nilai berjalan dikoreksi, bukan dihapus.
  assert.match(mod, /commissionEarned: earnedAfter/);
});

test("settleInvoice mencatat snapshot pembalikan saat pelunasan", () => {
  const mod = read("src/lib/billing-service.ts");
  assert.match(mod, /actorUserId\?: string \| null/);
  assert.match(mod, /action: "INVOICE_SETTLED"/);
  assert.match(mod, /reversal: \{/);
  assert.match(mod, /subscriptionBefore:/);
  assert.match(mod, /storeTierBefore:/);
});
