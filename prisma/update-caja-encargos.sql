-- DeliCakes - Migración: Cierre Diario de Caja + Pedidos Especiales
-- Ejecuta en tu PostgreSQL existente (NO borra tablas previas).

-- CreateEnum
CREATE TYPE "public"."CashSessionStatus" AS ENUM ('OPEN', 'CLOSED');

-- CreateEnum
CREATE TYPE "public"."CashMethod" AS ENUM ('CASH', 'CARD', 'TRANSFER');

-- CreateEnum
CREATE TYPE "public"."TransactionType" AS ENUM ('SALE', 'PAYMENT', 'EXPENSE');

-- CreateEnum
CREATE TYPE "public"."SpecialOrderStatus" AS ENUM ('CONFIRMED', 'IN_PRODUCTION', 'READY', 'DELIVERED', 'CANCELLED');

-- CreateTable
CREATE TABLE "public"."CashCutSession" (
    "id" TEXT NOT NULL,
    "status" "public"."CashSessionStatus" NOT NULL DEFAULT 'OPEN',
    "openingCash" DECIMAL(10,2) NOT NULL,
    "countedCash" DECIMAL(10,2),
    "countedCard" DECIMAL(10,2),
    "countedTransfer" DECIMAL(10,2),
    "expectedCash" DECIMAL(10,2),
    "expectedCard" DECIMAL(10,2),
    "expectedTransfer" DECIMAL(10,2),
    "difference" DECIMAL(10,2),
    "openedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "closedAt" TIMESTAMP(3),
    "openedById" TEXT,

    CONSTRAINT "CashCutSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."Transaction" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "type" "public"."TransactionType" NOT NULL,
    "method" "public"."CashMethod" NOT NULL,
    "amount" DECIMAL(10,2) NOT NULL,
    "concept" TEXT,
    "reversed" BOOLEAN NOT NULL DEFAULT false,
    "orderId" TEXT,
    "specialOrderId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Transaction_pkey" PRIMARY KEY ("id")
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

    CONSTRAINT "SpecialOrder_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."OrderPayment" (
    "id" TEXT NOT NULL,
    "specialOrderId" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "amount" DECIMAL(10,2) NOT NULL,
    "method" "public"."CashMethod" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OrderPayment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CashCutSession_status_idx" ON "public"."CashCutSession"("status");

-- CreateIndex
CREATE INDEX "CashCutSession_openedAt_idx" ON "public"."CashCutSession"("openedAt");

-- CreateIndex
CREATE UNIQUE INDEX "Transaction_orderId_key" ON "public"."Transaction"("orderId");

-- CreateIndex
CREATE INDEX "Transaction_sessionId_idx" ON "public"."Transaction"("sessionId");

-- CreateIndex
CREATE INDEX "Transaction_createdAt_idx" ON "public"."Transaction"("createdAt");

-- CreateIndex
CREATE INDEX "Transaction_specialOrderId_idx" ON "public"."Transaction"("specialOrderId");

-- CreateIndex
CREATE INDEX "SpecialOrder_status_idx" ON "public"."SpecialOrder"("status");

-- CreateIndex
CREATE INDEX "SpecialOrder_deliveryDate_idx" ON "public"."SpecialOrder"("deliveryDate");

-- CreateIndex
CREATE INDEX "OrderPayment_specialOrderId_idx" ON "public"."OrderPayment"("specialOrderId");

-- CreateIndex
CREATE INDEX "OrderPayment_sessionId_idx" ON "public"."OrderPayment"("sessionId");

-- AddForeignKey
ALTER TABLE "public"."CashCutSession" ADD CONSTRAINT "CashCutSession_openedById_fkey" FOREIGN KEY ("openedById") REFERENCES "public"."User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Transaction" ADD CONSTRAINT "Transaction_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "public"."CashCutSession"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Transaction" ADD CONSTRAINT "Transaction_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "public"."Order"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Transaction" ADD CONSTRAINT "Transaction_specialOrderId_fkey" FOREIGN KEY ("specialOrderId") REFERENCES "public"."SpecialOrder"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."SpecialOrder" ADD CONSTRAINT "SpecialOrder_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "public"."User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."OrderPayment" ADD CONSTRAINT "OrderPayment_specialOrderId_fkey" FOREIGN KEY ("specialOrderId") REFERENCES "public"."SpecialOrder"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."OrderPayment" ADD CONSTRAINT "OrderPayment_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "public"."CashCutSession"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
