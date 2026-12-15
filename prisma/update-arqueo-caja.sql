-- DeliCakes - Migración: Arqueo de caja completo
-- Ejecuta en tu PostgreSQL existente. No borra datos.

BEGIN;

-- 1) Tipo de movimiento de pago de encargo (anticipo, abono o pago final)
DO $$ BEGIN
  CREATE TYPE "public"."OrderPaymentKind" AS ENUM ('DEPOSIT', 'PARTIAL_PAYMENT', 'FINAL_PAYMENT');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- 2) Nuevos campos del cierre diario
ALTER TABLE "public"."DailyClosure"
  ADD COLUMN IF NOT EXISTS "cashSales" DECIMAL(10,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "cardSales" DECIMAL(10,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "transferSales" DECIMAL(10,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "cashWithdrawals" DECIMAL(10,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "cashOrderDeposits" DECIMAL(10,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "cashOrderPayments" DECIMAL(10,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "cardOrderIncome" DECIMAL(10,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "transferOrderIncome" DECIMAL(10,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "expectedCash" DECIMAL(10,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "expectedCards" DECIMAL(10,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "expectedTransfers" DECIMAL(10,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "cashDifference" DECIMAL(10,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "cardDifference" DECIMAL(10,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "transferDifference" DECIMAL(10,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "salesDifference" DECIMAL(10,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "observations" TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS "arqueoCaptured" BOOLEAN NOT NULL DEFAULT false;

-- 3) Tipo de movimiento en los pagos de encargos
ALTER TABLE "public"."OrderPayment"
  ADD COLUMN IF NOT EXISTS "kind" "public"."OrderPaymentKind" NOT NULL DEFAULT 'PARTIAL_PAYMENT';

-- 4) Heurística: el pago creado junto con el encargo era el anticipo
UPDATE "public"."OrderPayment" p
SET "kind" = 'DEPOSIT'
FROM "public"."SpecialOrder" o
WHERE p."specialOrderId" = o."id"
  AND p."kind" = 'PARTIAL_PAYMENT'
  AND ABS(EXTRACT(EPOCH FROM (p."createdAt" - o."createdAt"))) < 5;

-- 5) Cierres históricos: conservar el arqueo que ya tenían
UPDATE "public"."DailyClosure"
SET
  "arqueoCaptured" = ("countedCash" + "countedCards" + "countedTransfers") > 0,
  "expectedCash" = "expectedMoney",
  "cashDifference" = "difference"
WHERE "arqueoCaptured" = false
  AND ("countedCash" + "countedCards" + "countedTransfers") > 0;

COMMIT;
