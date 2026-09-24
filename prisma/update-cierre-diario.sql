-- DeliCakes - Migración: Cierre Diario de Inventario (reemplaza POS en tiempo real)
-- Ejecuta en tu PostgreSQL existente.

BEGIN;

-- 1) Renombrar rol EMPLEADO -> EMPLOYEE
ALTER TYPE "public"."Role" RENAME VALUE 'EMPLEADO' TO 'EMPLOYEE';

-- 2) Eliminar FK/columnas que apuntan a tablas POS a eliminar
ALTER TABLE "public"."OrderPayment" DROP CONSTRAINT IF EXISTS "OrderPayment_sessionId_fkey";
ALTER TABLE "public"."OrderPayment" DROP COLUMN IF EXISTS "sessionId";

-- Agregar columna de trazabilidad al cierre (antes de la FK)
ALTER TABLE "public"."OrderPayment" ADD COLUMN IF NOT EXISTS "closureId" TEXT;

ALTER TABLE "public"."Transaction" DROP CONSTRAINT IF EXISTS "Transaction_orderId_fkey";
ALTER TABLE "public"."Transaction" DROP CONSTRAINT IF EXISTS "Transaction_sessionId_fkey";
ALTER TABLE "public"."Transaction" DROP CONSTRAINT IF EXISTS "Transaction_specialOrderId_fkey";

ALTER TABLE "public"."OrderItem" DROP CONSTRAINT IF EXISTS "OrderItem_orderId_fkey";
ALTER TABLE "public"."OrderItem" DROP CONSTRAINT IF EXISTS "OrderItem_productId_fkey";

ALTER TABLE "public"."Order" DROP CONSTRAINT IF EXISTS "Order_userId_fkey";

ALTER TABLE "public"."CashCutSession" DROP CONSTRAINT IF EXISTS "CashCutSession_openedById_fkey";

-- 3) Eliminar tablas POS
DROP TABLE IF EXISTS "public"."OrderItem" CASCADE;
DROP TABLE IF EXISTS "public"."Order" CASCADE;
DROP TABLE IF EXISTS "public"."Transaction" CASCADE;
DROP TABLE IF EXISTS "public"."CashCutSession" CASCADE;

-- 4) Eliminar enums huérfanos
DROP TYPE IF EXISTS "public"."PaymentMethod" CASCADE;
DROP TYPE IF EXISTS "public"."OrderStatus" CASCADE;
DROP TYPE IF EXISTS "public"."CashSessionStatus" CASCADE;
DROP TYPE IF EXISTS "public"."TransactionType" CASCADE;

-- 5) Nuevo enum de estado de cierre
DO $$ BEGIN
  CREATE TYPE "public"."ClosureStatus" AS ENUM ('DRAFT', 'SUBMITTED', 'APPROVED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- 6) Tabla DailyClosure
CREATE TABLE IF NOT EXISTS "public"."DailyClosure" (
    "id" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "status" "public"."ClosureStatus" NOT NULL DEFAULT 'DRAFT',
    "openingCash" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "countedCash" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "countedCards" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "countedTransfers" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "totalExpenses" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "expenses" TEXT NOT NULL DEFAULT '[]',
    "theoreticalSales" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "totalOrderIncome" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "expectedMoney" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "difference" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "submittedById" TEXT,
    "submittedAt" TIMESTAMP(3),
    "approvedById" TEXT,
    "approvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DailyClosure_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "DailyClosure_date_key" UNIQUE ("date")
);

-- 7) Tabla DailyClosureItem
CREATE TABLE IF NOT EXISTS "public"."DailyClosureItem" (
    "id" TEXT NOT NULL,
    "closureId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "addedStock" INTEGER NOT NULL DEFAULT 0,
    "initialStock" INTEGER NOT NULL DEFAULT 0,
    "wasteStock" INTEGER NOT NULL DEFAULT 0,
    "finalCounted" INTEGER NOT NULL DEFAULT 0,
    "soldUnits" INTEGER NOT NULL DEFAULT 0,
    "unitPrice" DECIMAL(10,2) NOT NULL DEFAULT 0,

    CONSTRAINT "DailyClosureItem_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "DailyClosureItem_closureId_productId_key" UNIQUE ("closureId", "productId"),
    CONSTRAINT "DailyClosureItem_addedStock_check" CHECK ("addedStock" >= 0),
    CONSTRAINT "DailyClosureItem_initialStock_check" CHECK ("initialStock" >= 0),
    CONSTRAINT "DailyClosureItem_wasteStock_check" CHECK ("wasteStock" >= 0),
    CONSTRAINT "DailyClosureItem_finalCounted_check" CHECK ("finalCounted" >= 0),
    CONSTRAINT "DailyClosureItem_balance_check"
        CHECK ("finalCounted" + "wasteStock" <= "initialStock" + "addedStock")
);

-- 8) Índices
CREATE INDEX IF NOT EXISTS "DailyClosure_status_idx" ON "public"."DailyClosure"("status");
CREATE INDEX IF NOT EXISTS "DailyClosure_date_idx" ON "public"."DailyClosure"("date");
CREATE INDEX IF NOT EXISTS "DailyClosureItem_productId_idx" ON "public"."DailyClosureItem"("productId");

-- 9) FKs
DO $$ BEGIN
  ALTER TABLE "public"."DailyClosure" ADD CONSTRAINT "DailyClosure_submittedById_fkey"
    FOREIGN KEY ("submittedById") REFERENCES "public"."User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "public"."DailyClosure" ADD CONSTRAINT "DailyClosure_approvedById_fkey"
    FOREIGN KEY ("approvedById") REFERENCES "public"."User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "public"."DailyClosureItem" ADD CONSTRAINT "DailyClosureItem_closureId_fkey"
    FOREIGN KEY ("closureId") REFERENCES "public"."DailyClosure"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "public"."DailyClosureItem" ADD CONSTRAINT "DailyClosureItem_productId_fkey"
    FOREIGN KEY ("productId") REFERENCES "public"."Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "public"."OrderPayment" ADD CONSTRAINT "OrderPayment_closureId_fkey"
    FOREIGN KEY ("closureId") REFERENCES "public"."DailyClosure"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- 10) Constraint: anticipo nunca mayor al total del encargo
ALTER TABLE "public"."SpecialOrder" DROP CONSTRAINT IF EXISTS "SpecialOrder_paidAmount_check";
ALTER TABLE "public"."SpecialOrder"
  ADD CONSTRAINT "SpecialOrder_paidAmount_check" CHECK ("paidAmount" <= "totalPrice");

-- 11) Quitar relación vieja SpecialOrder -> Transaction (si existía en Prisma client no afecta SQL)
-- (Transaction ya fue eliminada)

COMMIT;
