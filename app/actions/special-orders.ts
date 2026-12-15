"use server";

import { revalidatePath } from "next/cache";
import { Prisma, CashMethod, OrderPaymentKind, SpecialOrderStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { requireSession, requireRole } from "@/lib/auth";

export type SpecialActionResult = { ok: boolean; error?: string };

export type PaymentView = {
  id: string;
  amount: number;
  method: CashMethod;
  kind: OrderPaymentKind;
  createdAt: string;
};

export type SpecialOrderView = {
  id: string;
  clientName: string;
  contact: string;
  deliveryDate: string;
  specs: string;
  totalPrice: number;
  paidAmount: number;
  balance: number;
  status: SpecialOrderStatus;
  createdAt: string;
  payments: PaymentView[];
};

function normalizeCashMethod(value: FormDataEntryValue | null | undefined): CashMethod {
  const raw = (value ?? "CASH").toString().toUpperCase();
  if (raw === "CARD" || raw === "TARJETA") return "CARD";
  if (raw === "TRANSFER" || raw === "TRANSFERENCIA") return "TRANSFER";
  return "CASH";
}

function serializeSpecialOrder(order: {
  id: string;
  clientName: string;
  contact: string;
  deliveryDate: Date;
  specs: string;
  totalPrice: Prisma.Decimal | number;
  paidAmount: Prisma.Decimal | number;
  status: SpecialOrderStatus;
  createdAt: Date;
  payments: Array<{
    id: string;
    amount: Prisma.Decimal | number;
    method: CashMethod;
    kind: OrderPaymentKind;
    createdAt: Date;
  }>;
}): SpecialOrderView {
  const totalPrice = Number(order.totalPrice);
  const paidAmount = Number(order.paidAmount);
  return {
    id: order.id,
    clientName: order.clientName,
    contact: order.contact,
    deliveryDate: order.deliveryDate.toISOString(),
    specs: order.specs,
    totalPrice,
    paidAmount,
    balance: Math.round((totalPrice - paidAmount) * 100) / 100,
    status: order.status,
    createdAt: order.createdAt.toISOString(),
    payments: order.payments.map((p) => ({
      id: p.id,
      amount: Number(p.amount),
      method: p.method,
      kind: p.kind,
      createdAt: p.createdAt.toISOString(),
    })),
  };
}

export async function getSpecialOrders(): Promise<SpecialOrderView[]> {
  await requireSession();

  if (!process.env.DATABASE_URL) return [];

  try {
    const orders = await db.specialOrder.findMany({
      include: { payments: { orderBy: { createdAt: "desc" } } },
      orderBy: [{ status: "asc" }, { deliveryDate: "asc" }],
    });
    return orders.map(serializeSpecialOrder);
  } catch {
    return [];
  }
}

export async function createSpecialOrder(
  _prev: SpecialActionResult,
  formData: FormData,
): Promise<SpecialActionResult> {
  const session = await requireSession();

  const clientName = (formData.get("clientName") ?? "").toString().trim();
  const contact = (formData.get("contact") ?? "").toString().trim();
  const deliveryDateRaw = (formData.get("deliveryDate") ?? "").toString();
  const specs = (formData.get("specs") ?? "").toString().trim();
  const totalPrice = Number(formData.get("totalPrice") ?? 0);
  const deposit = Number(formData.get("deposit") ?? 0);

  if (!clientName || !contact) return { ok: false, error: "Cliente y contacto son obligatorios." };
  if (!deliveryDateRaw) return { ok: false, error: "Fecha de entrega obligatoria." };
  if (!specs) return { ok: false, error: "Describe las especificaciones del encargo." };
  if (!Number.isFinite(totalPrice) || totalPrice <= 0) return { ok: false, error: "Precio total inválido." };
  if (!Number.isFinite(deposit) || deposit < 0) return { ok: false, error: "Anticipo inválido." };
  if (deposit > totalPrice) return { ok: false, error: "El anticipo no puede superar el precio total." };

  const delivery = new Date(deliveryDateRaw);
  if (Number.isNaN(delivery.getTime())) return { ok: false, error: "Fecha inválida." };

  if (!process.env.DATABASE_URL) return { ok: false, error: "DATABASE_URL no configurado." };

  try {
    await db.$transaction(async (tx) => {
      const order = await tx.specialOrder.create({
        data: {
          clientName,
          contact,
          deliveryDate: delivery,
          specs,
          totalPrice: new Prisma.Decimal(totalPrice.toFixed(2)),
          paidAmount: new Prisma.Decimal(deposit.toFixed(2)),
          status: "CONFIRMED",
          createdById: session.id,
        },
      });

      if (deposit > 0) {
        const method = normalizeCashMethod(formData.get("depositMethod"));
        await tx.orderPayment.create({
          data: {
            specialOrderId: order.id,
            amount: new Prisma.Decimal(deposit.toFixed(2)),
            method,
            kind: "DEPOSIT",
          },
        });
      }
    });
  } catch {
    return { ok: false, error: "No se pudo crear el encargo." };
  }

  revalidatePath("/dashboard/admin");
  revalidatePath("/dashboard/empleado");
  return { ok: true };
}

export async function updateSpecialOrder(
  _prev: SpecialActionResult,
  formData: FormData,
): Promise<SpecialActionResult> {
  await requireRole("ADMIN");

  const orderId = (formData.get("orderId") ?? "").toString();
  const deliveryDateRaw = (formData.get("deliveryDate") ?? "").toString();
  const totalPrice = Number(formData.get("totalPrice") ?? 0);
  const specs = (formData.get("specs") ?? "").toString().trim();

  if (!orderId) return { ok: false, error: "Encargo no encontrado." };
  if (!deliveryDateRaw) return { ok: false, error: "Fecha de entrega obligatoria." };
  if (!Number.isFinite(totalPrice) || totalPrice <= 0) return { ok: false, error: "Precio total inválido." };
  if (!specs) return { ok: false, error: "Las especificaciones son obligatorias." };

  const delivery = new Date(deliveryDateRaw);
  if (Number.isNaN(delivery.getTime())) return { ok: false, error: "Fecha inválida." };

  if (!process.env.DATABASE_URL) return { ok: false, error: "DATABASE_URL no configurado." };

  try {
    const order = await db.specialOrder.findUnique({ where: { id: orderId } });
    if (!order) return { ok: false, error: "Encargo no encontrado." };
    if (order.status === "DELIVERED" || order.status === "CANCELLED") {
      return { ok: false, error: "No se puede editar un encargo entregado o cancelado." };
    }

    const paid = Number(order.paidAmount);
    if (totalPrice < paid) {
      return { ok: false, error: `El total no puede ser menor al anticipo registrado (${paid.toFixed(2)}).` };
    }

    await db.specialOrder.update({
      where: { id: orderId },
      data: {
        deliveryDate: delivery,
        totalPrice: new Prisma.Decimal(totalPrice.toFixed(2)),
        specs,
      },
    });
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "No se pudo actualizar el encargo." };
  }

  revalidatePath("/dashboard/admin");
  revalidatePath("/dashboard/empleado");
  return { ok: true };
}

export async function paySpecialOrder(
  _prev: SpecialActionResult,
  formData: FormData,
): Promise<SpecialActionResult> {
  await requireSession();

  const orderId = (formData.get("orderId") ?? "").toString();
  const amount = Number(formData.get("amount") ?? 0);
  const method = normalizeCashMethod(formData.get("method"));

  if (!orderId) return { ok: false, error: "Encargo no encontrado." };
  if (!Number.isFinite(amount) || amount <= 0) return { ok: false, error: "Monto de abono inválido." };

  if (!process.env.DATABASE_URL) return { ok: false, error: "DATABASE_URL no configurado." };

  try {
    await db.$transaction(async (tx) => {
      const order = await tx.specialOrder.findUnique({ where: { id: orderId } });
      if (!order) throw new Error("Encargo no encontrado.");
      if (order.status === "CANCELLED" || order.status === "DELIVERED") {
        throw new Error("No se aceptan pagos en encargos cancelados o entregados.");
      }

      const balance = Number(order.totalPrice) - Number(order.paidAmount);
      if (amount - balance > 0.001) {
        throw new Error(`El abono excede el saldo pendiente (${balance.toFixed(2)}).`);
      }

      const newPaid = Math.round((Number(order.paidAmount) + amount) * 100) / 100;
      const kind: OrderPaymentKind =
        newPaid >= Number(order.totalPrice) - 0.001 ? "FINAL_PAYMENT" : "PARTIAL_PAYMENT";

      await tx.orderPayment.create({
        data: {
          specialOrderId: order.id,
          amount: new Prisma.Decimal(amount.toFixed(2)),
          method,
          kind,
        },
      });

      await tx.specialOrder.update({
        where: { id: order.id },
        data: { paidAmount: { increment: new Prisma.Decimal(amount.toFixed(2)) } },
      });
    });
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "No se pudo registrar el abono." };
  }

  revalidatePath("/dashboard/admin");
  revalidatePath("/dashboard/empleado");
  return { ok: true };
}

const STATUS_FLOW: Record<string, SpecialOrderStatus | null> = {
  CONFIRMED: "IN_PRODUCTION",
  IN_PRODUCTION: "READY",
  READY: null,
  DELIVERED: null,
  CANCELLED: null,
};

export async function advanceSpecialOrder(
  _prev: SpecialActionResult,
  formData: FormData,
): Promise<SpecialActionResult> {
  await requireSession();

  const orderId = (formData.get("orderId") ?? "").toString();
  if (!orderId) return { ok: false, error: "Encargo no encontrado." };

  if (!process.env.DATABASE_URL) return { ok: false, error: "DATABASE_URL no configurado." };

  try {
    const order = await db.specialOrder.findUnique({ where: { id: orderId } });
    if (!order) return { ok: false, error: "Encargo no encontrado." };

    const next = STATUS_FLOW[order.status];
    if (!next) return { ok: false, error: "Este encargo no tiene siguiente estado." };

    await db.specialOrder.update({ where: { id: orderId }, data: { status: next } });
  } catch {
    return { ok: false, error: "No se pudo actualizar el estado." };
  }

  revalidatePath("/dashboard/admin");
  revalidatePath("/dashboard/empleado");
  return { ok: true };
}

export async function settleSpecialOrder(
  _prev: SpecialActionResult,
  formData: FormData,
): Promise<SpecialActionResult> {
  await requireSession();

  const orderId = (formData.get("orderId") ?? "").toString();
  const settleMethod = normalizeCashMethod(formData.get("settleMethod"));

  if (!orderId) return { ok: false, error: "Encargo no encontrado." };

  if (!process.env.DATABASE_URL) return { ok: false, error: "DATABASE_URL no configurado." };

  try {
    await db.$transaction(async (tx) => {
      const order = await tx.specialOrder.findUnique({ where: { id: orderId } });
      if (!order) throw new Error("Encargo no encontrado.");
      if (order.status === "CANCELLED") throw new Error("No se puede entregar un encargo cancelado.");
      if (order.status === "DELIVERED") throw new Error("El encargo ya fue entregado.");
      if (order.status !== "READY") {
        throw new Error("El encargo debe estar en estado READY para entregarlo.");
      }

      const balance = Math.round((Number(order.totalPrice) - Number(order.paidAmount)) * 100) / 100;

      if (balance > 0) {
        await tx.orderPayment.create({
          data: {
            specialOrderId: order.id,
            amount: new Prisma.Decimal(balance.toFixed(2)),
            method: settleMethod,
            kind: "FINAL_PAYMENT",
          },
        });

        await tx.specialOrder.update({
          where: { id: order.id },
          data: {
            status: "DELIVERED",
            paidAmount: new Prisma.Decimal(Number(order.totalPrice).toFixed(2)),
          },
        });
      } else {
        await tx.specialOrder.update({
          where: { id: order.id },
          data: { status: "DELIVERED" },
        });
      }
    });
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "No se pudo entregar el encargo." };
  }

  revalidatePath("/dashboard/admin");
  revalidatePath("/dashboard/empleado");
  return { ok: true };
}

export async function cancelSpecialOrder(
  _prev: SpecialActionResult,
  formData: FormData,
): Promise<SpecialActionResult> {
  await requireRole("ADMIN");

  const orderId = (formData.get("orderId") ?? "").toString();
  if (!orderId) return { ok: false, error: "Encargo no encontrado." };

  if (!process.env.DATABASE_URL) return { ok: false, error: "DATABASE_URL no configurado." };

  try {
    const order = await db.specialOrder.findUnique({
      where: { id: orderId },
      include: { payments: true },
    });

    if (!order) return { ok: false, error: "Encargo no encontrado." };
    if (order.status === "DELIVERED") return { ok: false, error: "No se puede cancelar un encargo entregado." };
    if (order.status === "CANCELLED") return { ok: false, error: "El encargo ya estaba cancelado." };

    if (order.payments.length > 0) {
      const paid = order.payments.reduce((sum, p) => sum + Number(p.amount), 0);
      const confirmed = formData.get("confirmRefund");
      if (!confirmed) {
        return {
          ok: false,
          error: `Este encargo tiene anticipos por ${paid.toFixed(2)}. Marca "Confirmo reembolso en efectivo" para cancelar (los pagos se conservan para auditoría).`,
        };
      }
    }

    await db.specialOrder.update({
      where: { id: orderId },
      data: { status: "CANCELLED" },
    });
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "No se pudo cancelar el encargo." };
  }

  revalidatePath("/dashboard/admin");
  revalidatePath("/dashboard/empleado");
  return { ok: true };
}
