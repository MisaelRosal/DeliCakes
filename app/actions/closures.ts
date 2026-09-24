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

export type ClosureResultView = {
  id: string;
  date: string;
  status: "DRAFT" | "SUBMITTED" | "APPROVED";
  openingCash: number;
  countedCash: number;
  countedCards: number;
  countedTransfers: number;
  totalExpenses: number;
  expenses: ClosureExpense[];
  theoreticalSales: number;
  totalOrderIncome: number;
  expectedMoney: number;
  difference: number;
  differenceLabel: "EXACTO" | "SOBRANTE" | "FALTANTE";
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

function serializeClosure(closure: {
  id: string;
  date: Date;
  status: "DRAFT" | "SUBMITTED" | "APPROVED";
  openingCash: Prisma.Decimal | number;
  countedCash: Prisma.Decimal | number;
  countedCards: Prisma.Decimal | number;
  countedTransfers: Prisma.Decimal | number;
  totalExpenses: Prisma.Decimal | number;
  expenses: string;
  theoreticalSales: Prisma.Decimal | number;
  totalOrderIncome: Prisma.Decimal | number;
  expectedMoney: Prisma.Decimal | number;
  difference: Prisma.Decimal | number;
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
    countedCash: Number(closure.countedCash),
    countedCards: Number(closure.countedCards),
    countedTransfers: Number(closure.countedTransfers),
    totalExpenses: Number(closure.totalExpenses),
    expenses,
    theoreticalSales: Number(closure.theoreticalSales),
    totalOrderIncome: Number(closure.totalOrderIncome),
    expectedMoney: Number(closure.expectedMoney),
    difference,
    differenceLabel: diffLabel,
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
  const empty: ClosureFormData = {
    date: toLocalDateKey(today),
    alreadyClosed: false,
    previousDayMissing: false,
    todayResult: null,
    products: [],
  };

  if (!process.env.DATABASE_URL) return empty;

  try {
    const [products, todayClosure, yesterdayClosure] = await Promise.all([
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
      products: products.map((p) => ({
        productId: p.id,
        name: p.name,
        unitPrice: Number(p.price),
        initialStock: initialByProduct.get(p.id) ?? 0,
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
  const countedCash = Number(formData.get("countedCash") ?? 0);
  const countedCards = Number(formData.get("countedCards") ?? 0);
  const countedTransfers = Number(formData.get("countedTransfers") ?? 0);

  if (![openingCash, countedCash, countedCards, countedTransfers].every((n) => Number.isFinite(n) && n >= 0)) {
    return { error: "Montos de caja inválidos." };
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

      const prev = await tx.dailyClosure.findUnique({
        where: { date: yesterday },
        select: { status: true },
      });
      if (!prev || prev.status === "DRAFT") {
        throw new Error(
          "El cierre del día anterior no está completado. Cierra ayer antes de enviar el de hoy (o contacta al administrador).",
        );
      }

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

        const initialStock = initialMap.get(input.productId) ?? 0;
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
        select: { amount: true },
      });
      const totalOrderIncome = round2(payments.reduce((sum, p) => sum + Number(p.amount), 0));

      const expectedMoney = round2(
        openingCash + theoreticalSales + totalOrderIncome - totalExpenses,
      );
      const countedTotal = round2(countedCash + countedCards + countedTransfers);
      const difference = round2(countedTotal - expectedMoney);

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
          countedCash: new Prisma.Decimal(countedCash.toFixed(2)),
          countedCards: new Prisma.Decimal(countedCards.toFixed(2)),
          countedTransfers: new Prisma.Decimal(countedTransfers.toFixed(2)),
          totalExpenses: new Prisma.Decimal(totalExpenses.toFixed(2)),
          expenses: JSON.stringify(expenses),
          theoreticalSales: new Prisma.Decimal(theoreticalSales.toFixed(2)),
          totalOrderIncome: new Prisma.Decimal(totalOrderIncome.toFixed(2)),
          expectedMoney: new Prisma.Decimal(expectedMoney.toFixed(2)),
          difference: new Prisma.Decimal(difference.toFixed(2)),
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
