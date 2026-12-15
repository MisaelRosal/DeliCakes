"use client";

import { useActionState, useState } from "react";
import { useRouter } from "next/navigation";
import {
  createProduct,
  updateProduct,
  deleteProduct,
  addStockBatch,
  type ProductFormState,
  type StockBatchState,
} from "@/app/actions/products";
import { formatMoney, type ProductItem } from "@/lib/data";

const emptyState: ProductFormState = {};
const emptyBatch: StockBatchState = {};
const emptyForm = { name: "", cost: "", price: "", stock: "", minStock: "" };

const inputCls =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:border-slate-500";
const labelCls = "block text-xs font-medium text-slate-500 dark:text-slate-400";
const primaryBtn =
  "rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-700 disabled:opacity-50 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-200";
const ghostBtn =
  "rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800";
const dangerBtn =
  "rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-red-700";

export function InventoryTable({ products }: { products: ProductItem[] }) {
  const router = useRouter();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [createForm, setCreateForm] = useState(emptyForm);
  const [deleteResult, setDeleteResult] = useState<ProductFormState>({});
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [createState, createFormAction, createPending] = useActionState(createProduct, emptyState);
  const [updateState, updateFormAction, updatePending] = useActionState(updateProduct, emptyState);
  const [batchState, batchFormAction, batchPending] = useActionState(addStockBatch, emptyBatch);

  async function handleDelete(formData: FormData) {
    const id = (formData.get("id") ?? "").toString();
    setDeletingId(id);
    const result = await deleteProduct(formData);
    setDeleteResult(result ?? {});
    setDeletingId(null);
    if (!result?.error) router.refresh();
  }

  const message =
    createState.success ??
    updateState.success ??
    batchState.success ??
    undefined;
  const error =
    createState.error ?? updateState.error ?? batchState.error ?? deleteResult.error ?? undefined;
  const deleteSuccess = deleteResult.success;

  return (
    <div className="space-y-5">
      <section className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="mb-1 text-sm font-semibold">Carga de producción del día</h2>
        <p className="mb-4 text-xs text-slate-500 dark:text-slate-400">
          Solo ADMIN registra entradas de stock. Las cantidades quedan en el cierre de hoy (added_stock).
        </p>
        <form action={batchFormAction} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {products.map((product) => (
              <label key={product.id} className={`${labelCls} flex items-center justify-between gap-2`}>
                <span className="truncate">{product.name}</span>
                <input
                  name={`qty_${product.id}`}
                  type="number"
                  min="0"
                  step="1"
                  placeholder="0"
                  className={`${inputCls} w-24 shrink-0`}
                />
              </label>
            ))}
          </div>
          {products.length === 0 ? (
            <p className="text-xs text-slate-400">Crea productos primero.</p>
          ) : (
            <button type="submit" disabled={batchPending} className={primaryBtn}>
              {batchPending ? "Cargando..." : "Cargar producción"}
            </button>
          )}
        </form>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="mb-1 text-sm font-semibold">Nuevo producto</h2>
        <p className="mb-4 text-xs text-slate-500 dark:text-slate-400">
          Registra nombre, costo, precio de venta, stock inicial y stock mínimo.
        </p>
        <form
          action={async (formData) => {
            setCreateForm(emptyForm);
            await createFormAction(formData);
          }}
          className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5"
        >
          <label className={`${labelCls} sm:col-span-2 lg:col-span-1`}>
            Nombre
            <input
              name="name"
              placeholder="Pastel de chocolate"
              value={createForm.name}
              onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })}
              className={`${inputCls} mt-1`}
              required
            />
          </label>
          <label className={labelCls}>
            Costo
            <input
              name="cost"
              type="number"
              step="0.01"
              min="0"
              placeholder="0.00"
              value={createForm.cost}
              onChange={(e) => setCreateForm({ ...createForm, cost: e.target.value })}
              className={`${inputCls} mt-1`}
              required
            />
          </label>
          <label className={labelCls}>
            Precio de venta
            <input
              name="price"
              type="number"
              step="0.01"
              min="0.01"
              placeholder="0.00"
              value={createForm.price}
              onChange={(e) => setCreateForm({ ...createForm, price: e.target.value })}
              className={`${inputCls} mt-1`}
              required
            />
          </label>
          <label className={labelCls}>
            Stock inicial
            <input
              name="stock"
              type="number"
              min="0"
              placeholder="0"
              value={createForm.stock}
              onChange={(e) => setCreateForm({ ...createForm, stock: e.target.value })}
              className={`${inputCls} mt-1`}
              required
            />
          </label>
          <label className={labelCls}>
            Stock mínimo
            <input
              name="minStock"
              type="number"
              min="0"
              placeholder="0"
              value={createForm.minStock}
              onChange={(e) => setCreateForm({ ...createForm, minStock: e.target.value })}
              className={`${inputCls} mt-1`}
              required
            />
          </label>
          <div className="sm:col-span-2 lg:col-span-5">
            <button type="submit" disabled={createPending} className={primaryBtn}>
              {createPending ? "Agregando..." : "Agregar producto"}
            </button>
          </div>
        </form>
      </section>

      {message ? (
        <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-400">
          {message}
        </p>
      ) : null}
      {deleteSuccess ? (
        <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-400">
          {deleteSuccess}
        </p>
      ) : null}
      {error ? (
        <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-400">
          {error}
        </p>
      ) : null}

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-200 px-4 py-3 dark:border-slate-800">
          <h2 className="text-sm font-semibold">Catálogo ({products.length})</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="px-4 py-2.5 font-medium">Producto</th>
                <th className="px-4 py-2.5 font-medium">Costo</th>
                <th className="px-4 py-2.5 font-medium">Precio</th>
                <th className="px-4 py-2.5 font-medium">Stock</th>
                <th className="px-4 py-2.5 font-medium">Mín.</th>
                <th className="px-4 py-2.5 font-medium">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {products.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-sm text-slate-400">
                    Sin productos. Agrega el primero con el formulario superior.
                  </td>
                </tr>
              ) : (
                products.map((product) => {
                  const low = product.stock <= product.minStock;
                  const editing = editingId === product.id;

                  return (
                    <tr
                      key={product.id}
                      className="border-b border-slate-100 last:border-0 dark:border-slate-800/60"
                    >
                      <td className="px-4 py-3 font-medium">
                        {editing ? (
                          <input
                            form={`edit-${product.id}`}
                            name="name"
                            defaultValue={product.name}
                            className={inputCls}
                            required
                          />
                        ) : (
                          product.name
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                        {editing ? (
                          <input
                            form={`edit-${product.id}`}
                            name="cost"
                            type="number"
                            step="0.01"
                            min="0"
                            defaultValue={product.cost}
                            className={`${inputCls} w-28`}
                            required
                          />
                        ) : (
                          formatMoney(product.cost)
                        )}
                      </td>
                      <td className="px-4 py-3 font-semibold">
                        {editing ? (
                          <input
                            form={`edit-${product.id}`}
                            name="price"
                            type="number"
                            step="0.01"
                            min="0.01"
                            defaultValue={product.price}
                            className={`${inputCls} w-28`}
                            required
                          />
                        ) : (
                          formatMoney(product.price)
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {editing ? (
                          <input
                            form={`edit-${product.id}`}
                            name="stock"
                            type="number"
                            min="0"
                            defaultValue={product.stock}
                            className={`${inputCls} w-20`}
                            required
                          />
                        ) : (
                          <span
                            className={`inline-flex min-w-8 justify-center rounded-full px-2 py-0.5 text-xs font-semibold ${
                              low
                                ? "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-400"
                                : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                            }`}
                          >
                            {product.stock}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-500 dark:text-slate-400">
                        {editing ? (
                          <input
                            form={`edit-${product.id}`}
                            name="minStock"
                            type="number"
                            min="0"
                            defaultValue={product.minStock}
                            className={`${inputCls} w-20`}
                            required
                          />
                        ) : (
                          product.minStock
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <form
                          id={`edit-${product.id}`}
                          action={editing ? updateFormAction : undefined}
                          className="hidden"
                        >
                          <input type="hidden" name="id" value={product.id} />
                        </form>
                        <div className="flex flex-wrap gap-1.5">
                          {editing ? (
                            <>
                              <button
                                type="submit"
                                form={`edit-${product.id}`}
                                disabled={updatePending}
                                className={primaryBtn}
                                style={{ padding: "6px 12px", fontSize: "12px" }}
                              >
                                {updatePending ? "..." : "Guardar"}
                              </button>
                              <button type="button" onClick={() => setEditingId(null)} className={ghostBtn}>
                                Cancelar
                              </button>
                            </>
                          ) : (
                            <>
                              <button type="button" onClick={() => setEditingId(product.id)} className={ghostBtn}>
                                Editar
                              </button>
                              <form
                                action={handleDelete}
                                onSubmit={(event) => {
                                  if (!window.confirm(`¿Eliminar el producto ${product.name}?`)) event.preventDefault();
                                }}
                              >
                                <input type="hidden" name="id" value={product.id} />
                                <button type="submit" disabled={deletingId === product.id} className={dangerBtn}>
                                  {deletingId === product.id ? "Eliminando..." : "Eliminar"}
                                </button>
                              </form>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
