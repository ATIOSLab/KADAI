-- Additive, non-destructive migration:
-- 1. Store.featureConfig: per-tenant modular capability overrides (nullable JSONB).
-- 2. Sale historical tax & service charge snapshots (nullable columns; existing rows untouched).
-- 3. Outlet safe opt-in tax/service charge defaults for NEW outlets only (existing rows untouched).

ALTER TABLE "stores" ADD COLUMN IF NOT EXISTS "featureConfig" JSONB;

ALTER TABLE "sales" ADD COLUMN IF NOT EXISTS "taxTypeSnapshot" TEXT;
ALTER TABLE "sales" ADD COLUMN IF NOT EXISTS "taxRateSnapshot" DECIMAL(5,2);
ALTER TABLE "sales" ADD COLUMN IF NOT EXISTS "taxInclusiveSnapshot" BOOLEAN;
ALTER TABLE "sales" ADD COLUMN IF NOT EXISTS "serviceChargeRateSnapshot" DECIMAL(5,2);

ALTER TABLE "outlets" ALTER COLUMN "taxType" SET DEFAULT 'NONE';
ALTER TABLE "outlets" ALTER COLUMN "taxRate" SET DEFAULT 0;
ALTER TABLE "outlets" ALTER COLUMN "serviceChargeRate" SET DEFAULT 0;
