"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { requireRole, requireSession } from "@/lib/auth";

export type ClosureActionState = { error?: string; success?: string };

export type ClosureItemView = {
  productId: string;
  productName: string;
  unitPrice: number;
  initialStock: number;
  addedStock: number;
  wasteStock: number;
  finalCounted: number;
  soldUnits: number;
};

export type ClosureExpense = { concept: string; amount: number };

export type ClosureOrderIncome = {
  cashDeposits: number;
  cashPayments: number;
  cardIncome: number;
  transferIncome: number;
  total: number;
};

export type ClosureResultView = {
  id: string;
  date: string;
  status: "DRAFT" | "SUBMITTED" | "APPROVED";
  openingCash: number;
  cashSales: number;
  cardSales: number;
  transferSales: number;
  cashWithdrawals: number;
  countedCash: number;
  countedCards: number;
  countedTransfers: number;
  totalExpenses: number;
  expenses: ClosureExpense[];
  theoreticalSales: number;
  totalOrderIncome: number;
  cashOrderDeposits: number;
  cashOrderPayments: number;
  cardOrderIncome: number;
  transferOrderIncome: number;
  expectedCash: number;
  expectedCards: number;
  expectedTransfers: number;
  expectedMoney: number;
  cashDifference: number;
  cardDifference: number;
  transferDifference: number;
  difference: number;
  differenceLabel: "EXACTO" | "SOBRANTE" | "FALTANTE";
  salesDifference: number;
  observations: string;
  arqueoCaptured: boolean;
  submittedAt: string | null;
  approvedAt: string | null;
  submittedByName: string | null;
  approvedByName: string | null;
  items: ClosureItemView[];
};

export type ClosureFormData = {
  date: string;
  alreadyClosed: boolean;
  previousDayMissing: boolean;
  todayResult: ClosureResultView | null;
  orderIncome: ClosureOrderIncome;
  products: Array<{
    productId: string;
    name: string;
    unitPrice: number;
    initialStock: number;
    addedStock: number;
  }>;
};

function toLocalDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function startOfLocalDay(offsetDays = 0): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + offsetDays);
  return d;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function emptyOrderIncome(): ClosureOrderIncome {
  return {
    cashDeposits: 0,
    cashPayments: 0,
    cardIncome: 0,
    transferIncome: 0,
    total: 0,
  };
}

function summarizeOrderIncome(
  payments: Array<{
    amount: Prisma.Decimal | number;
    method: "CASH" | "CARD" | "TRANSFER";
    kind: "DEPOSIT" | "PARTIAL_PAYMENT" | "FINAL_PAYMENT";
  }>,
): ClosureOrderIncome {
  const summary = emptyOrderIncome();

  for (const payment of payments) {
    const amount = Number(payment.amount);
    if (!Number.isFinite(amount)) continue;

    if (payment.method === "CASH") {
      if (payment.kind === "DEPOSIT") summary.cashDeposits += amount;
      else summary.cashPayments += amount;
    } else if (payment.method === "CARD") {
      summary.cardIncome += amount;
    } else {
      summary.transferIncome += amount;
    }
    summary.total += amount;
  }

  summary.cashDeposits = round2(summary.cashDeposits);
  summary.cashPayments = round2(summary.cashPayments);
  summary.cardIncome = round2(summary.cardIncome);
  summary.transferIncome = round2(summary.transferIncome);
  summary.total = round2(summary.total);
  return summary;
}

function serializeClosure(closure: {
  id: string;
  date: Date;
  status: "DRAFT" | "SUBMITTED" | "APPROVED";
  openingCash: Prisma.Decimal | number;
  cashSales: Prisma.Decimal | number;
  cardSales: Prisma.Decimal | number;
  transferSales: Prisma.Decimal | number;
  cashWithdrawals: Prisma.Decimal | number;
  countedCash: Prisma.Decimal | number;
  countedCards: Prisma.Decimal | number;
  countedTransfers: Prisma.Decimal | number;
  totalExpenses: Prisma.Decimal | number;
  expenses: string;
  theoreticalSales: Prisma.Decimal | number;
  totalOrderIncome: Prisma.Decimal | number;
  cashOrderDeposits: Prisma.Decimal | number;
  cashOrderPayments: Prisma.Decimal | number;
  cardOrderIncome: Prisma.Decimal | number;
  transferOrderIncome: Prisma.Decimal | number;
  expectedCash: Prisma.Decimal | number;
  expectedCards: Prisma.Decimal | number;
  expectedTransfers: Prisma.Decimal | number;
  expectedMoney: Prisma.Decimal | number;
  cashDifference: Prisma.Decimal | number;
  cardDifference: Prisma.Decimal | number;
  transferDifference: Prisma.Decimal | number;
  difference: Prisma.Decimal | number;
  salesDifference: Prisma.Decimal | number;
  observations: string;
  arqueoCaptured: boolean;
  submittedAt: Date | null;
  approvedAt: Date | null;
  submittedBy?: { name: string } | null;
  approvedBy?: { name: string } | null;
  items: Array<{
    productId: string;
    addedStock: number;
    initialStock: number;
    wasteStock: number;
    finalCounted: number;
    soldUnits: number;
    unitPrice: Prisma.Decimal | number;
    product: { name: string };
  }>;
}): ClosureResultView {
  let expenses: ClosureExpense[] = [];
  try {
    const parsed = JSON.parse(closure.expenses || "[]");
    if (Array.isArray(parsed)) {
      expenses = parsed
        .map((e) => ({
          concept: String((e as { concept?: unknown }).concept ?? ""),
          amount: Number((e as { amount?: unknown }).amount ?? 0),
        }))
        .filter((e) => e.concept && Number.isFinite(e.amount));
    }
  } catch {
    expenses = [];
  }

  const difference = round2(Number(closure.difference));
  const diffLabel: ClosureResultView["differenceLabel"] =
    difference === 0 ? "EXACTO" : difference > 0 ? "SOBRANTE" : "FALTANTE";

  return {
    id: closure.id,
    date: toLocalDateKey(closure.date),
    status: closure.status,
    openingCash: Number(closure.openingCash),
    cashSales: Number(closure.cashSales),
    cardSales: Number(closure.cardSales),
    transferSales: Number(closure.transferSales),
    cashWithdrawals: Number(closure.cashWithdrawals),
    countedCash: Number(closure.countedCash),
    countedCards: Number(closure.countedCards),
    countedTransfers: Number(closure.countedTransfers),
    totalExpenses: Number(closure.totalExpenses),
    expenses,
    theoreticalSales: Number(closure.theoreticalSales),
    totalOrderIncome: Number(closure.totalOrderIncome),
    cashOrderDeposits: Number(closure.cashOrderDeposits),
    cashOrderPayments: Number(closure.cashOrderPayments),
    cardOrderIncome: Number(closure.cardOrderIncome),
    transferOrderIncome: Number(closure.transferOrderIncome),
    expectedCash: Number(closure.expectedCash),
    expectedCards: Number(closure.expectedCards),
    expectedTransfers: Number(closure.expectedTransfers),
    expectedMoney: Number(closure.expectedMoney),
    cashDifference: Number(closure.cashDifference),
    cardDifference: Number(closure.cardDifference),
    transferDifference: Number(closure.transferDifference),
    difference,
    differenceLabel: diffLabel,
    salesDifference: Number(closure.salesDifference),
    observations: closure.observations,
    arqueoCaptured: closure.arqueoCaptured,
    submittedAt: closure.submittedAt?.toISOString() ?? null,
    approvedAt: closure.approvedAt?.toISOString() ?? null,
    submittedByName: closure.submittedBy?.name ?? null,
    approvedByName: closure.approvedBy?.name ?? null,
    items: closure.items.map((item) => ({
      productId: item.productId,
      productName: item.product.name,
      unitPrice: Number(item.unitPrice),
      initialStock: item.initialStock,
      addedStock: item.addedStock,
      wasteStock: item.wasteStock,
      finalCounted: item.finalCounted,
      soldUnits: item.soldUnits,
    })),
  };
}

export async function getClosureFormData(): Promise<ClosureFormData> {
  await requireSession();

  const today = startOfLocalDay(0);
  const yesterday = startOfLocalDay(-1);
  const dayEnd = new Date(today);
  dayEnd.setHours(23, 59, 59, 999);

  const empty: ClosureFormData = {
    date: toLocalDateKey(today),
    alreadyClosed: false,
    previousDayMissing: false,
    todayResult: null,
    orderIncome: emptyOrderIncome(),
    products: [],
  };

  if (!process.env.DATABASE_URL) return empty;

  try {
    const [products, todayClosure, yesterdayClosure, dayPayments] = await Promise.all([
      db.product.findMany({ orderBy: { name: "asc" } }),
      db.dailyClosure.findUnique({
        where: { date: today },
        include: {
          items: { include: { product: true } },
          submittedBy: true,
          approvedBy: true,
        },
      }),
      db.dailyClosure.findUnique({
        where: { date: yesterday },
        select: { status: true },
      }),
      db.orderPayment.findMany({
        where: { createdAt: { gte: today, lte: dayEnd } },
        select: { amount: true, method: true, kind: true },
      }),
    ]);

    const previousDayMissing =
      !yesterdayClosure || yesterdayClosure.status === "DRAFT";

    const addedByProduct = new Map<string, number>();
    if (todayClosure && todayClosure.status === "DRAFT") {
      for (const item of todayClosure.items) {
        addedByProduct.set(item.productId, item.addedStock);
      }
    }

    const yesterdayItems =
      yesterdayClosure && yesterdayClosure.status !== "DRAFT"
        ? await db.dailyClosureItem.findMany({
            where: { closure: { date: yesterday, status: { in: ["SUBMITTED", "APPROVED"] } } },
            select: { productId: true, finalCounted: true },
          })
        : [];

    const initialByProduct = new Map<string, number>();
    for (const row of yesterdayItems) {
      initialByProduct.set(row.productId, row.finalCounted);
    }

    const alreadyClosed =
      todayClosure !== null && (todayClosure.status === "SUBMITTED" || todayClosure.status === "APPROVED");

    return {
      date: toLocalDateKey(today),
      alreadyClosed,
      previousDayMissing,
      todayResult: todayClosure && todayClosure.status !== "DRAFT" ? serializeClosure(todayClosure) : null,
      orderIncome: summarizeOrderIncome(dayPayments),
      products: products.map((p) => ({
        productId: p.id,
        name: p.name,
        unitPrice: Number(p.price),
        initialStock: initialByProduct.get(p.id) ?? (previousDayMissing ? p.stock : 0),
        addedStock: addedByProduct.get(p.id) ?? 0,
      })),
    };
  } catch {
    return empty;
  }
}

function parseExpenses(formData: FormData): { expenses: ClosureExpense[]; total: number } {
  const concepts = formData.getAll("expenseConcept").map((v) => v.toString().trim());
  const amounts = formData.getAll("expenseAmount").map((v) => Number(v));
  const expenses: ClosureExpense[] = [];
  let total = 0;

  for (let i = 0; i < concepts.length; i++) {
    const concept = concepts[i];
    const amount = amounts[i];
    if (!concept || !Number.isFinite(amount) || amount <= 0) continue;
    expenses.push({ concept, amount: round2(amount) });
    total += amount;
  }

  return { expenses, total: round2(total) };
}

export async function submitDailyClosure(
  _prev: ClosureActionState,
  formData: FormData,
): Promise<ClosureActionState> {
  const user = await requireSession();

  const openingCash = Number(formData.get("openingCash") ?? 0);
  const cashSales = Number(formData.get("cashSales") ?? 0);
  const cardSales = Number(formData.get("cardSales") ?? 0);
  const transferSales = Number(formData.get("transferSales") ?? 0);
  const cashWithdrawals = Number(formData.get("cashWithdrawals") ?? 0);
  const countedCash = Number(formData.get("countedCash") ?? 0);
  const countedCards = Number(formData.get("countedCards") ?? 0);
  const countedTransfers = Number(formData.get("countedTransfers") ?? 0);
  const observations = (formData.get("observations") ?? "").toString().trim().slice(0, 1000);
  const arqueoCaptured = ["countedCash", "countedCards", "countedTransfers"].every((name) =>
    formData.has(name),
  );

  const moneyFields = [
    openingCash,
    cashSales,
    cardSales,
    transferSales,
    cashWithdrawals,
    countedCash,
    countedCards,
    countedTransfers,
  ];

  if (!moneyFields.every((n) => Number.isFinite(n) && n >= 0)) {
    return { error: "Montos de caja inválidos." };
  }

  if (!arqueoCaptured) {
    return { error: "Debes capturar el arqueo de caja (efectivo, tarjeta y transferencia contados)." };
  }

  const { expenses, total: totalExpenses } = parseExpenses(formData);

  const rawItems = formData.get("items");
  let parsedItems: unknown;
  try {
    parsedItems = JSON.parse((rawItems ?? "[]").toString() || "[]");
  } catch {
    return { error: "Datos de inventario inválidos." };
  }

  if (!Array.isArray(parsedItems) || parsedItems.length === 0) {
    return { error: "Debes contar al menos un producto." };
  }

  type ItemInput = { productId: string; finalCounted: number; wasteStock: number };
  const itemInputs: ItemInput[] = [];
  for (const raw of parsedItems) {
    if (!raw || typeof raw !== "object") continue;
    const rec = raw as Record<string, unknown>;
    const productId = String(rec.productId ?? "");
    const finalCounted = Math.floor(Number(rec.finalCounted ?? 0));
    const wasteStock = Math.floor(Number(rec.wasteStock ?? 0));
    if (!productId || !Number.isFinite(finalCounted) || finalCounted < 0) continue;
    if (!Number.isFinite(wasteStock) || wasteStock < 0) continue;
    itemInputs.push({ productId, finalCounted, wasteStock });
  }

  if (itemInputs.length === 0) {
    return { error: "Datos de inventario inválidos." };
  }

  if (!process.env.DATABASE_URL) return { error: "DATABASE_URL no configurado." };

  const today = startOfLocalDay(0);
  const yesterday = startOfLocalDay(-1);

  try {
    await db.$transaction(async (tx) => {
      const existing = await tx.dailyClosure.findUnique({
        where: { date: today },
        include: { items: true },
      });

      if (existing && (existing.status === "SUBMITTED" || existing.status === "APPROVED")) {
        throw new Error("El cierre de hoy ya fue enviado.");
      }

      const previousClosure = await tx.dailyClosure.findUnique({
        where: { date: yesterday },
        select: { status: true },
      });
      const previousDayMissing = !previousClosure || previousClosure.status === "DRAFT";

      const prevItems = await tx.dailyClosureItem.findMany({
        where: { closure: { date: yesterday, status: { in: ["SUBMITTED", "APPROVED"] } } },
        select: { productId: true, finalCounted: true },
      });
      const initialMap = new Map(prevItems.map((r) => [r.productId, r.finalCounted]));

      const draftItems = new Map<string, number>();
      if (existing) {
        for (const item of existing.items) {
          draftItems.set(item.productId, item.addedStock);
        }
      }

      const productIds = itemInputs.map((i) => i.productId);
      const products = await tx.product.findMany({ where: { id: { in: productIds } } });
      const productMap = new Map(products.map((p) => [p.id, p]));

      let theoreticalSales = 0;
      const itemRows: Array<{
        productId: string;
        addedStock: number;
        initialStock: number;
        wasteStock: number;
        finalCounted: number;
        soldUnits: number;
        unitPrice: Prisma.Decimal;
      }> = [];

      for (const input of itemInputs) {
        const product = productMap.get(input.productId);
        if (!product) throw new Error("Uno de los productos ya no existe.");

        const initialStock = initialMap.get(input.productId) ?? (previousDayMissing ? product.stock : 0);
        const addedStock = draftItems.get(input.productId) ?? 0;
        const available = initialStock + addedStock;

        if (input.finalCounted + input.wasteStock > available) {
          throw new Error(
            `${product.name}: final (${input.finalCounted}) + merma (${input.wasteStock}) excede inicial (${initialStock}) + producción (${addedStock}).`,
          );
        }

        const soldUnits = available - input.wasteStock - input.finalCounted;
        const unitPrice = Number(product.price);
        theoreticalSales += soldUnits * unitPrice;

        itemRows.push({
          productId: input.productId,
          addedStock,
          initialStock,
          wasteStock: input.wasteStock,
          finalCounted: input.finalCounted,
          soldUnits,
          unitPrice: product.price,
        });
      }

      theoreticalSales = round2(theoreticalSales);

      const dayStart = today;
      const dayEnd = new Date(today);
      dayEnd.setHours(23, 59, 59, 999);

      const payments = await tx.orderPayment.findMany({
        where: { createdAt: { gte: dayStart, lte: dayEnd } },
        select: { amount: true, method: true, kind: true },
      });
      const orderIncome = summarizeOrderIncome(payments);
      const totalOrderIncome = orderIncome.total;

      const declaredSales = round2(cashSales + cardSales + transferSales);
      const salesDifference = round2(declaredSales - theoreticalSales);

      const expectedCash = round2(
        openingCash +
          cashSales +
          orderIncome.cashDeposits +
          orderIncome.cashPayments -
          totalExpenses -
          cashWithdrawals,
      );
      const expectedCards = round2(cardSales + orderIncome.cardIncome);
      const expectedTransfers = round2(transferSales + orderIncome.transferIncome);
      const expectedMoney = round2(expectedCash + expectedCards + expectedTransfers);

      const cashDifference = round2(countedCash - expectedCash);
      const cardDifference = round2(countedCards - expectedCards);
      const transferDifference = round2(countedTransfers - expectedTransfers);
      const difference = round2(cashDifference + cardDifference + transferDifference);

      const closure =
        existing ??
        (await tx.dailyClosure.create({
          data: { date: today, status: "DRAFT" },
        }));

      await tx.dailyClosureItem.deleteMany({ where: { closureId: closure.id } });
      await tx.dailyClosureItem.createMany({
        data: itemRows.map((row) => ({
          closureId: closure.id,
          ...row,
        })),
      });

      await tx.dailyClosure.update({
        where: { id: closure.id },
        data: {
          status: "SUBMITTED",
          openingCash: new Prisma.Decimal(openingCash.toFixed(2)),
          cashSales: new Prisma.Decimal(cashSales.toFixed(2)),
          cardSales: new Prisma.Decimal(cardSales.toFixed(2)),
          transferSales: new Prisma.Decimal(transferSales.toFixed(2)),
          cashWithdrawals: new Prisma.Decimal(cashWithdrawals.toFixed(2)),
          countedCash: new Prisma.Decimal(countedCash.toFixed(2)),
          countedCards: new Prisma.Decimal(countedCards.toFixed(2)),
          countedTransfers: new Prisma.Decimal(countedTransfers.toFixed(2)),
          totalExpenses: new Prisma.Decimal(totalExpenses.toFixed(2)),
          expenses: JSON.stringify(expenses),
          theoreticalSales: new Prisma.Decimal(theoreticalSales.toFixed(2)),
          totalOrderIncome: new Prisma.Decimal(totalOrderIncome.toFixed(2)),
          cashOrderDeposits: new Prisma.Decimal(orderIncome.cashDeposits.toFixed(2)),
          cashOrderPayments: new Prisma.Decimal(orderIncome.cashPayments.toFixed(2)),
          cardOrderIncome: new Prisma.Decimal(orderIncome.cardIncome.toFixed(2)),
          transferOrderIncome: new Prisma.Decimal(orderIncome.transferIncome.toFixed(2)),
          expectedCash: new Prisma.Decimal(expectedCash.toFixed(2)),
          expectedCards: new Prisma.Decimal(expectedCards.toFixed(2)),
          expectedTransfers: new Prisma.Decimal(expectedTransfers.toFixed(2)),
          expectedMoney: new Prisma.Decimal(expectedMoney.toFixed(2)),
          cashDifference: new Prisma.Decimal(cashDifference.toFixed(2)),
          cardDifference: new Prisma.Decimal(cardDifference.toFixed(2)),
          transferDifference: new Prisma.Decimal(transferDifference.toFixed(2)),
          difference: new Prisma.Decimal(difference.toFixed(2)),
          salesDifference: new Prisma.Decimal(salesDifference.toFixed(2)),
          observations,
          arqueoCaptured: true,
          submittedById: user.id,
          submittedAt: new Date(),
        },
      });

      for (const row of itemRows) {
        await tx.product.update({
          where: { id: row.productId },
          data: { stock: row.finalCounted },
        });
      }

      await tx.orderPayment.updateMany({
        where: {
          createdAt: { gte: dayStart, lte: dayEnd },
          closureId: null,
        },
        data: { closureId: closure.id },
      });
    });
  } catch (err) {
    return { error: err instanceof Error ? err.message : "No se pudo enviar el cierre." };
  }

  revalidatePath("/dashboard/empleado");
  revalidatePath("/dashboard/admin");
  return { success: "Cierre enviado correctamente." };
}

export async function approveDailyClosure(formData: FormData): Promise<void> {
  await requireRole("ADMIN");

  const id = (formData.get("id") ?? "").toString();
  if (!id) return;
  if (!process.env.DATABASE_URL) return;

  const admin = await requireRole("ADMIN");

  try {
    await db.dailyClosure.update({
      where: { id },
      data: {
        status: "APPROVED",
        approvedById: admin.id,
        approvedAt: new Date(),
      },
    });
  } catch {
    // already approved or missing
  }

  revalidatePath("/dashboard/admin");
}

export async function deleteDailyClosure(
  _prev: ClosureActionState,
  formData: FormData,
): Promise<ClosureActionState> {
  await requireRole("ADMIN");

  const id = (formData.get("id") ?? "").toString().trim();
  if (!id) return { error: "No se encontró el cierre que quieres eliminar." };
  if (!process.env.DATABASE_URL) return { error: "DATABASE_URL no configurado." };

  try {
    await db.$transaction(async (tx) => {
      const closure = await tx.dailyClosure.findUnique({
        where: { id },
        include: { items: true },
      });
      if (!closure) throw new Error("El cierre ya no existe.");
      if (closure.status === "DRAFT") {
        throw new Error("Solo se pueden eliminar cierres enviados.");
      }

      const laterClosure = await tx.dailyClosure.findFirst({
        where: { date: { gt: closure.date } },
        select: { date: true },
        orderBy: { date: "asc" },
      });
      if (laterClosure) {
        throw new Error(
          `No se puede eliminar: existe un cierre posterior (${toLocalDateKey(laterClosure.date)}).`,
        );
      }

      const products = await tx.product.findMany({
        where: { id: { in: closure.items.map((item) => item.productId) } },
        select: { id: true, name: true, stock: true },
      });
      const productById = new Map(products.map((product) => [product.id, product]));

      for (const item of closure.items) {
        const product = productById.get(item.productId);
        if (!product) throw new Error("No se encontró un producto del cierre.");
        if (product.stock !== item.finalCounted) {
          throw new Error(
            `No se puede eliminar: el stock de ${product.name} cambió después de este cierre.`,
          );
        }
      }

      for (const item of closure.items) {
        await tx.product.update({
          where: { id: item.productId },
          data: { stock: item.initialStock + item.addedStock },
        });
      }

      await tx.orderPayment.updateMany({
        where: { closureId: closure.id },
        data: { closureId: null },
      });
      await tx.dailyClosure.delete({ where: { id: closure.id } });
    });
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "No se pudo eliminar el cierre.",
    };
  }

  revalidatePath("/dashboard/admin");
  revalidatePath("/dashboard/empleado");
  return { success: "Cierre eliminado y stock restaurado." };
}

export async function listClosures(): Promise<ClosureResultView[]> {
  await requireRole("ADMIN");

  if (!process.env.DATABASE_URL) return [];

  try {
    const closures = await db.dailyClosure.findMany({
      where: { status: { in: ["SUBMITTED", "APPROVED"] } },
      include: {
        items: { include: { product: true } },
        submittedBy: true,
        approvedBy: true,
      },
      orderBy: { date: "desc" },
      take: 60,
    });
    return closures.map(serializeClosure);
  } catch {
    return [];
  }
}
