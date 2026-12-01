-- Kunci idempotensi penjualan harus unik PER TENANT, bukan unik global.
--
-- Sebelumnya kunci ini unik global (`sales_idempotencyKey_key`). Akibatnya
-- tenant kedua yang memakai kunci milik tenant pertama selalu ditolak dengan
-- pelanggaran constraint P2002 selamanya, sementara lookup idempotensi dibatasi
-- per-tenant (storeId) sehingga tidak menemukan barisnya - handler lalu membalas
-- 400 "Nomor transaksi bentrok" yang SALAH menjelaskan sebabnya.
--
-- Ganti indeks unik global dengan indeks unik komposit (storeId, idempotencyKey).
-- Pada PostgreSQL, storeId NULL (baris legacy pra-tenant-scoping) diperlakukan
-- sebagai nilai berbeda satu sama lain, sehingga beberapa baris NULL boleh
-- berdampingan - perilaku ini disengaja: jalur checkout selalu mengisi storeId
-- (lihat resolveTenantScope), jadi celah NULL tidak pernah menghasilkan duplikat
-- kunci pada operasi nyata.
DROP INDEX IF EXISTS "sales_idempotencyKey_key";

CREATE UNIQUE INDEX IF NOT EXISTS "sales_storeId_idempotencyKey_key"
  ON "sales"("storeId", "idempotencyKey");
