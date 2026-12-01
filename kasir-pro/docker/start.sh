#!/bin/sh
set -eu

node ./docker/wait-for-db.cjs

echo "Applying Prisma schema (versioned, non-destructive)..."
if [ -d prisma/migrations ] && [ -n "$(ls -A prisma/migrations 2>/dev/null)" ]; then
  # Baseline HANYA jika database sudah memiliki tabel lama ("stores") namun belum
  # memiliki tabel "_prisma_migrations". Pada database kosong/fresh deploy atau
  # disaster recovery, 0_baseline HARUS dijalankan penuh oleh migrate deploy.
  NEEDS_BASELINE="$(node -e '
    const { PrismaClient } = require("@prisma/client");
    const prisma = new PrismaClient();
    (async () => {
      const rows = await prisma.$queryRawUnsafe(
        "SELECT to_regclass(\x27public.stores\x27) AS stores_tbl, to_regclass(\x27public._prisma_migrations\x27) AS mig_tbl"
      );
      const r = rows[0] || {};
      process.stdout.write(r.stores_tbl && !r.mig_tbl ? "yes" : "no");
    })()
      .catch(() => process.stdout.write("no"))
      .finally(() => prisma.$disconnect().catch(() => {}));
  ')"
  if [ "$NEEDS_BASELINE" = "yes" ]; then
    echo "Existing pre-migration schema detected -> marking 0_baseline as applied..."
    npx prisma migrate resolve --applied 0_baseline
  fi
  npx prisma migrate deploy
else
  # Belum ada migrasi berversi: bootstrap aman (gagal keras alih-alih menghapus data).
  npx prisma db push --skip-generate
fi

# Seed klaster demo HANYA bila diminta eksplisit (SEED_DEMO_ON_START=true).
# Sebelumnya blok ini berjalan tanpa syarat di setiap start container sehingga
# tenant/produk/user demo masuk ke database PRODUKSI setiap deploy/restart.
if [ "${SEED_DEMO_ON_START:-false}" = "true" ]; then
  echo "SEED_DEMO_ON_START=true -> running multi-vertical demo clusters seed..."
  node prisma/seed-demo-clusters.js || echo "Demo seed completed with warnings/skipped"
else
  echo "Demo clusters seed skipped (SEED_DEMO_ON_START != true)."
fi

if [ "${RUN_SEED_ON_START:-false}" = "true" ] || [ "${SEED_ON_START:-false}" = "true" ]; then
  echo "RUN_SEED_ON_START=true -> running minimal seed"
  npm run db:seed
fi

if [ -n "${TELEGRAM_WEBHOOK_SECRET:-}" ] && [ -n "${APP_BASE_URL:-}" ]; then
  echo "Syncing Telegram webhook..."
  npm run bot:webhook:sync || echo "Telegram webhook sync skipped/failed; app will continue."
fi

exec npm run start -- --hostname 0.0.0.0 --port "${PORT:-3000}"
