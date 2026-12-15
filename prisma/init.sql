-- DeliCakes - Bloque SQL completo para PostgreSQL (Cierre Diario + Encargos)
-- Ejecuta este script en tu base de datos (psql, pgAdmin, DBeaver, etc.)

-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "public"."Role" AS ENUM ('ADMIN', 'EMPLOYEE');

-- CreateEnum
CREATE TYPE "public"."CashMethod" AS ENUM ('CASH', 'CARD', 'TRANSFER');

-- CreateEnum
CREATE TYPE "public"."OrderPaymentKind" AS ENUM ('DEPOSIT', 'PARTIAL_PAYMENT', 'FINAL_PAYMENT');

-- CreateEnum
CREATE TYPE "public"."SpecialOrderStatus" AS ENUM ('CONFIRMED', 'IN_PRODUCTION', 'READY', 'DELIVERED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "public"."ClosureStatus" AS ENUM ('DRAFT', 'SUBMITTED', 'APPROVED');

-- CreateTable
CREATE TABLE "public"."User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "password" TEXT NOT NULL,
    "role" "public"."Role" NOT NULL DEFAULT 'EMPLOYEE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."Product" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "cost" DECIMAL(10,2) NOT NULL,
    "price" DECIMAL(10,2) NOT NULL,
    "stock" INTEGER NOT NULL DEFAULT 0,
    "minStock" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Product_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."DailyClosure" (
    "id" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "status" "public"."ClosureStatus" NOT NULL DEFAULT 'DRAFT',
    "openingCash" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "cashSales" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "cardSales" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "transferSales" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "cashWithdrawals" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "countedCash" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "countedCards" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "countedTransfers" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "totalExpenses" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "expenses" TEXT NOT NULL DEFAULT '[]',
    "theoreticalSales" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "totalOrderIncome" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "cashOrderDeposits" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "cashOrderPayments" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "cardOrderIncome" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "transferOrderIncome" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "expectedCash" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "expectedCards" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "expectedTransfers" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "expectedMoney" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "cashDifference" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "cardDifference" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "transferDifference" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "difference" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "salesDifference" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "observations" TEXT NOT NULL DEFAULT '',
    "arqueoCaptured" BOOLEAN NOT NULL DEFAULT false,
    "submittedById" TEXT,
    "submittedAt" TIMESTAMP(3),
    "approvedById" TEXT,
    "approvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DailyClosure_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "DailyClosure_date_key" UNIQUE ("date")
);

-- CreateTable
CREATE TABLE "public"."DailyClosureItem" (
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

-- CreateTable
CREATE TABLE "public"."SpecialOrder" (
    "id" TEXT NOT NULL,
    "clientName" TEXT NOT NULL,
    "contact" TEXT NOT NULL,
    "deliveryDate" TIMESTAMP(3) NOT NULL,
    "specs" TEXT NOT NULL,
    "totalPrice" DECIMAL(10,2) NOT NULL,
    "paidAmount" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "status" "public"."SpecialOrderStatus" NOT NULL DEFAULT 'CONFIRMED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdById" TEXT,

    CONSTRAINT "SpecialOrder_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "SpecialOrder_paidAmount_check" CHECK ("paidAmount" <= "totalPrice")
);

-- CreateTable
CREATE TABLE "public"."OrderPayment" (
    "id" TEXT NOT NULL,
    "specialOrderId" TEXT NOT NULL,
    "amount" DECIMAL(10,2) NOT NULL,
    "method" "public"."CashMethod" NOT NULL,
    "kind" "public"."OrderPaymentKind" NOT NULL DEFAULT 'PARTIAL_PAYMENT',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "closureId" TEXT,

    CONSTRAINT "OrderPayment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "public"."User"("email");
CREATE INDEX "DailyClosure_status_idx" ON "public"."DailyClosure"("status");
CREATE INDEX "DailyClosure_date_idx" ON "public"."DailyClosure"("date");
CREATE INDEX "DailyClosureItem_productId_idx" ON "public"."DailyClosureItem"("productId");
CREATE INDEX "SpecialOrder_status_idx" ON "public"."SpecialOrder"("status");
CREATE INDEX "SpecialOrder_deliveryDate_idx" ON "public"."SpecialOrder"("deliveryDate");
CREATE INDEX "OrderPayment_specialOrderId_idx" ON "public"."OrderPayment"("specialOrderId");
CREATE INDEX "OrderPayment_createdAt_idx" ON "public"."OrderPayment"("createdAt");
CREATE INDEX "OrderPayment_closureId_idx" ON "public"."OrderPayment"("closureId");

-- AddForeignKey
ALTER TABLE "public"."DailyClosure" ADD CONSTRAINT "DailyClosure_submittedById_fkey" FOREIGN KEY ("submittedById") REFERENCES "public"."User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "public"."DailyClosure" ADD CONSTRAINT "DailyClosure_approvedById_fkey" FOREIGN KEY ("approvedById") REFERENCES "public"."User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "public"."DailyClosureItem" ADD CONSTRAINT "DailyClosureItem_closureId_fkey" FOREIGN KEY ("closureId") REFERENCES "public"."DailyClosure"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "public"."DailyClosureItem" ADD CONSTRAINT "DailyClosureItem_productId_fkey" FOREIGN KEY ("productId") REFERENCES "public"."Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "public"."SpecialOrder" ADD CONSTRAINT "SpecialOrder_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "public"."User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "public"."OrderPayment" ADD CONSTRAINT "OrderPayment_specialOrderId_fkey" FOREIGN KEY ("specialOrderId") REFERENCES "public"."SpecialOrder"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "public"."OrderPayment" ADD CONSTRAINT "OrderPayment_closureId_fkey" FOREIGN KEY ("closureId") REFERENCES "public"."DailyClosure"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Seed: usuario administrador (email: admin@admin123.com / password: admin)
INSERT INTO "public"."User" ("id", "email", "name", "password", "role", "updatedAt")
VALUES (
    'admin-seed-0001',
    'admin@admin123.com',
    'Administrador',
    '$2b$10$l7lOxA5Y320GWHmQGqU5d.ysrDoOk8uVPaFFa6.Fc.WIXNdOX12bS',
    'ADMIN',
    NOW()
)
ON CONFLICT ("email") DO NOTHING;

-- Seed: productos de ejemplo (opcional)
INSERT INTO "public"."Product" ("id", "name", "cost", "price", "stock", "minStock", "updatedAt") VALUES
('seed-prod-0001', 'Pastel de Chocolate', 120.00, 250.00, 10, 4, NOW()),
('seed-prod-0002', 'Cupcake Vainilla', 35.00, 80.00, 18, 8, NOW()),
('seed-prod-0003', 'Cheesecake Fresa', 110.00, 240.00, 7, 5, NOW()),
('seed-prod-0004', 'Brownie con Nuez', 60.00, 120.00, 14, 6, NOW()),
('seed-prod-0005', 'Muffin Blueberry', 45.00, 95.00, 3, 5, NOW())
ON CONFLICT ("id") DO NOTHING;
