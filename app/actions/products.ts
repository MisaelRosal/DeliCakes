"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { requireRole, requireSession } from "@/lib/auth";
import type { ProductItem } from "@/lib/data";

export type ProductFormState = { error?: string; success?: string };

function parseProductForm(formData: FormData) {
  const id = (formData.get("id") ?? "").toString();
  const name = (formData.get("name") ?? "").toString().trim();
  const cost = Number(formData.get("cost") ?? 0);
  const price = Number(formData.get("price") ?? 0);
  const stock = Math.floor(Number(formData.get("stock") ?? 0));
  const minStock = Math.floor(Number(formData.get("minStock") ?? 0));
  return { id, name, cost, price, stock, minStock };
}

function validateProduct({
  name,
  cost,
  price,
  stock,
  minStock,
}: ReturnType<typeof parseProductForm>): string | null {
  if (!name) return "El nombre es obligatorio.";
  if (!Number.isFinite(cost) || cost < 0) return "Costo inválido.";
  if (!Number.isFinite(price) || price <= 0) return "Precio de venta inválido.";
  if (!Number.isFinite(stock) || stock < 0) return "Stock inválido.";
  if (!Number.isFinite(minStock) || minStock < 0) return "Stock mínimo inválido.";
  return null;
}

export async function createProduct(_prev: ProductFormState, formData: FormData): Promise<ProductFormState> {
  await requireRole("ADMIN");

  const data = parseProductForm(formData);
  const error = validateProduct(data);
  if (error) return { error };

  if (!process.env.DATABASE_URL) return { error: "DATABASE_URL no configurado." };

  await db.product.create({
    data: {
      name: data.name,
      cost: new Prisma.Decimal(data.cost.toFixed(2)),
      price: new Prisma.Decimal(data.price.toFixed(2)),
      stock: data.stock,
      minStock: data.minStock,
    },
  });

  revalidatePath("/dashboard/admin");
  revalidatePath("/dashboard/empleado");
  return { success: `Producto "${data.name}" creado.` };
}

export async function updateProduct(_prev: ProductFormState, formData: FormData): Promise<ProductFormState> {
  await requireRole("ADMIN");

  const data = parseProductForm(formData);
  if (!data.id) return { error: "Producto no encontrado." };

  const error = validateProduct(data);
  if (error) return { error };

  if (!process.env.DATABASE_URL) return { error: "DATABASE_URL no configurado." };

  try {
    await db.product.update({
      where: { id: data.id },
      data: {
        name: data.name,
        cost: new Prisma.Decimal(data.cost.toFixed(2)),
        price: new Prisma.Decimal(data.price.toFixed(2)),
        stock: data.stock,
        minStock: data.minStock,
      },
    });
  } catch {
    return { error: "No se pudo actualizar el producto." };
  }

  revalidatePath("/dashboard/admin");
  revalidatePath("/dashboard/empleado");
  return { success: `Producto "${data.name}" actualizado.` };
}

export async function deleteProduct(formData: FormData): Promise<ProductFormState> {
  await requireRole("ADMIN");

  const id = (formData.get("id") ?? "").toString();
  if (!id) return { error: "Producto no encontrado." };

  if (!process.env.DATABASE_URL) return { error: "DATABASE_URL no configurado." };

  try {
    await db.product.delete({ where: { id } });
  } catch {
    return { error: "No se puede eliminar: el producto tiene movimientos de cierre asociados." };
  }

  revalidatePath("/dashboard/admin");
  revalidatePath("/dashboard/empleado");
  return { success: "Producto eliminado." };
}

export async function getAdminProducts(): Promise<ProductItem[]> {
  await requireRole("ADMIN");

  if (!process.env.DATABASE_URL) return [];

  try {
    const products = await db.product.findMany({ orderBy: { name: "asc" } });
    return products.map((product) => ({
      id: product.id,
      name: product.name,
      cost: Number(product.cost),
      price: Number(product.price),
      stock: product.stock,
      minStock: product.minStock,
    }));
  } catch {
    return [];
  }
}

export async function getEmployeeProducts(): Promise<
  Array<Pick<ProductItem, "id" | "name" | "price" | "stock" | "minStock">>
> {
  await requireSession();

  if (!process.env.DATABASE_URL) return [];

  try {
    const products = await db.product.findMany({ orderBy: { name: "asc" } });
    return products.map((product) => ({
      id: product.id,
      name: product.name,
      price: Number(product.price),
      stock: product.stock,
      minStock: product.minStock,
    }));
  } catch {
    return [];
  }
}

export type StockBatchState = { error?: string; success?: string };

export async function addStockBatch(_prev: StockBatchState, formData: FormData): Promise<StockBatchState> {
  await requireRole("ADMIN");

  const entries: Array<{ productId: string; qty: number }> = [];
  for (const [key, value] of formData.entries()) {
    if (!key.startsWith("qty_")) continue;
    const productId = key.slice(4);
    const qty = Math.floor(Number(value));
    if (productId && Number.isFinite(qty) && qty > 0) {
      entries.push({ productId, qty });
    }
  }

  if (entries.length === 0) {
    return { error: "Indica al menos un producto con cantidad mayor a 0." };
  }

  if (!process.env.DATABASE_URL) return { error: "DATABASE_URL no configurado." };

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  try {
    await db.$transaction(async (tx) => {
      const existing = await tx.dailyClosure.findUnique({ where: { date: today } });

      if (existing && existing.status !== "DRAFT") {
        throw new Error("El cierre de hoy ya fue enviado: no se puede cargar más producción.");
      }

      const closure =
        existing ??
        (await tx.dailyClosure.create({
          data: { date: today, status: "DRAFT" },
        }));

      for (const entry of entries) {
        const product = await tx.product.findUnique({ where: { id: entry.productId } });
        if (!product) throw new Error("Uno de los productos ya no existe.");

        const item = await tx.dailyClosureItem.findUnique({
          where: { closureId_productId: { closureId: closure.id, productId: entry.productId } },
        });

        if (item) {
          await tx.dailyClosureItem.update({
            where: { id: item.id },
            data: { addedStock: { increment: entry.qty } },
          });
        } else {
          await tx.dailyClosureItem.create({
            data: {
              closureId: closure.id,
              productId: entry.productId,
              addedStock: entry.qty,
            },
          });
        }

        await tx.product.update({
          where: { id: entry.productId },
          data: { stock: { increment: entry.qty } },
        });
      }
    });
  } catch (err) {
    return { error: err instanceof Error ? err.message : "No se pudo cargar el stock." };
  }

  revalidatePath("/dashboard/admin");
  revalidatePath("/dashboard/empleado");
  return { success: `Producción cargada: ${entries.length} producto(s).` };
}
