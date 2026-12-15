"use client";

import { useActionState, useEffect, useState } from "react";
import {
  createSpecialOrder,
  paySpecialOrder,
  advanceSpecialOrder,
  settleSpecialOrder,
  updateSpecialOrder,
  cancelSpecialOrder,
  type SpecialActionResult,
} from "@/app/actions/special-orders";
import { formatDateTime, formatMoney } from "@/lib/data";
import { FeedbackBanner, useActionFeedback, useTransientFeedback } from "@/components/transient-feedback";

const empty: SpecialActionResult = { ok: false };

const inputCls =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100";
const labelCls = "block text-xs font-medium text-slate-500 dark:text-slate-400";
const primaryBtn =
  "rounded-lg bg-slate-900 px-3 py-1.5 text-sm font-semibold text-white transition hover:bg-slate-700 disabled:opacity-50 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-200";
const secondaryBtn =
  "rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-600 transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800";
const dangerBtn =
  "rounded-lg border border-red-200 px-3 py-1.5 text-sm font-medium text-red-600 transition hover:bg-red-50 disabled:opacity-50 dark:border-red-900 dark:text-red-400 dark:hover:bg-red-950";

const STATUS_BADGE: Record<string, string> = {
  CONFIRMED: "bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-400",
  IN_PRODUCTION: "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-400",
  READY: "bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-400",
  DELIVERED: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400",
  CANCELLED: "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400",
};

const STATUS_LABELS: Record<string, string> = {
  CONFIRMED: "Confirmado",
  IN_PRODUCTION: "En producción",
  READY: "Listo",
  DELIVERED: "Entregado",
  CANCELLED: "Cancelado",
};

const METHOD_OPTIONS: Array<{ value: string; label: string }> = [
  { value: "CASH", label: "Efectivo" },
  { value: "CARD", label: "Tarjeta" },
  { value: "TRANSFER", label: "Transferencia" },
];

const PAYMENT_KIND_LABELS: Record<string, string> = {
  DEPOSIT: "Anticipo",
  PARTIAL_PAYMENT: "Abono",
  FINAL_PAYMENT: "Pago final",
};

type SpecialOrderLite = Awaited<
  ReturnType<typeof import("@/app/actions/special-orders").getSpecialOrders>
>[number];

export function SpecialOrdersPanel({
  orders,
  canManage,
}: {
  orders: SpecialOrderLite[];
  canManage: boolean;
}) {
  const [showCreate, setShowCreate] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [updatedOrderId, setUpdatedOrderId] = useState<string | null>(null);

  const [createState, createAction, createPending] = useActionState(createSpecialOrder, empty);
  const [payState, payAction, payPending] = useActionState(paySpecialOrder, empty);
  const [advanceState, advanceAction, advancePending] = useActionState(advanceSpecialOrder, empty);
  const [settleState, settleAction, settlePending] = useActionState(settleSpecialOrder, empty);
  const [updateState, updateAction, updatePending] = useActionState(updateSpecialOrder, empty);
  const [cancelState, cancelAction, cancelPending] = useActionState(cancelSpecialOrder, empty);
  const { feedback, show, clear } = useTransientFeedback();

  useActionFeedback(createState, show);
  useActionFeedback(payState, show);
  useActionFeedback(advanceState, show);
  useActionFeedback(settleState, show);
  useActionFeedback(updateState, show);
  useActionFeedback(cancelState, show);

  useEffect(() => {
    if (
      createPending ||
      payPending ||
      advancePending ||
      settlePending ||
      updatePending ||
      cancelPending
    ) {
      clear();
    }
  }, [
    createPending,
    payPending,
    advancePending,
    settlePending,
    updatePending,
    cancelPending,
    clear,
  ]);

  return (
    <div className="space-y-5">
      <section className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold">Pedidos especiales (encargos)</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Ambos roles crean y cobran; solo ADMIN edita o cancela
            </p>
          </div>
          <button type="button" onClick={() => setShowCreate((v) => !v)} className={primaryBtn}>
            {showCreate ? "Ocultar formulario" : "Nuevo encargo"}
          </button>
        </div>

        {showCreate ? (
          <form
            action={createAction}
            className="mt-4 grid gap-3 rounded-lg border border-slate-100 bg-slate-50 p-4 sm:grid-cols-2 dark:border-slate-800 dark:bg-slate-800/40"
          >
            <label className={labelCls}>
              Cliente
              <input name="clientName" className={`${inputCls} mt-1`} required />
            </label>
            <label className={labelCls}>
              Contacto (teléfono/redes)
              <input name="contact" className={`${inputCls} mt-1`} required />
            </label>
            <label className={labelCls}>
              Fecha de entrega
              <input name="deliveryDate" type="date" className={`${inputCls} mt-1`} required />
            </label>
            <label className={labelCls}>
              Precio total
              <input
                name="totalPrice"
                type="number"
                step="0.01"
                min="0.01"
                placeholder="0.00"
                className={`${inputCls} mt-1`}
                required
              />
            </label>
            <label className={labelCls}>
              Anticipo (opcional)
              <input
                name="deposit"
                type="number"
                step="0.01"
                min="0"
                placeholder="0.00"
                defaultValue="0"
                className={`${inputCls} mt-1`}
              />
            </label>
            <label className={labelCls}>
              Método del anticipo
              <select name="depositMethod" defaultValue="CASH" className={`${inputCls} mt-1`}>
                {METHOD_OPTIONS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
            </label>
            <label className={`${labelCls} sm:col-span-2`}>
              Especificaciones
              <textarea name="specs" rows={3} className={`${inputCls} mt-1`} required />
            </label>
            <div className="sm:col-span-2">
              <button type="submit" disabled={createPending} className={primaryBtn}>
                {createPending ? "Guardando..." : "Crear encargo"}
              </button>
            </div>
            {createState.ok ? (
              <p className="sm:col-span-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-400">
                Encargo creado.
              </p>
            ) : null}
          </form>
        ) : null}

        <FeedbackBanner feedback={feedback} onClose={clear} className="mt-3" />
      </section>

      {orders.length === 0 ? (
        <section className="rounded-xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-400 dark:border-slate-800 dark:bg-slate-900">
          Sin encargos registrados.
        </section>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => {
            const isActive = order.status !== "DELIVERED" && order.status !== "CANCELLED";
            const canSettle = order.status === "READY";
            const nextLabel =
              order.status === "CONFIRMED"
                ? "Iniciar producción"
                : order.status === "IN_PRODUCTION"
                  ? "Marcar listo"
                  : null;
            const editing = editingId === order.id;

            return (
              <section
                key={order.id}
                className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-semibold">{order.clientName}</h3>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_BADGE[order.status] ?? ""}`}
                      >
                        {STATUS_LABELS[order.status] ?? order.status}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      {order.contact} · Entrega {formatDateTime(order.deliveryDate)} · Creado{" "}
                      {formatDateTime(order.createdAt)}
                    </p>
                    {!editing ? (
                      <p className="mt-2 whitespace-pre-wrap text-sm text-slate-600 dark:text-slate-300">
                        {order.specs}
                      </p>
                    ) : null}
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-slate-500">Total</p>
                    <p className="text-lg font-bold tabular-nums">{formatMoney(order.totalPrice)}</p>
                    <p className="text-xs text-slate-500">Pagado {formatMoney(order.paidAmount)}</p>
                    <p
                      className={`text-sm font-semibold tabular-nums ${
                        order.balance > 0
                          ? "text-amber-600 dark:text-amber-400"
                          : "text-emerald-600 dark:text-emerald-400"
                      }`}
                    >
                      Saldo {formatMoney(order.balance)}
                    </p>
                  </div>
                </div>

                {editing && canManage ? (
                  <form
                    action={updateAction}
                    onSubmit={() => setUpdatedOrderId(order.id)}
                    className="mt-4 grid gap-3 rounded-lg border border-slate-100 bg-slate-50 p-4 sm:grid-cols-2 dark:border-slate-800 dark:bg-slate-800/40"
                  >
                    <input type="hidden" name="orderId" value={order.id} />
                    <label className={labelCls}>
                      Fecha de entrega
                      <input
                        name="deliveryDate"
                        type="date"
                        defaultValue={order.deliveryDate.slice(0, 10)}
                        className={`${inputCls} mt-1`}
                        required
                      />
                    </label>
                    <label className={labelCls}>
                      Precio total
                      <input
                        name="totalPrice"
                        type="number"
                        step="0.01"
                        min={order.paidAmount}
                        defaultValue={order.totalPrice}
                        className={`${inputCls} mt-1`}
                        required
                      />
                    </label>
                    <label className={`${labelCls} sm:col-span-2`}>
                      Especificaciones
                      <textarea
                        name="specs"
                        rows={3}
                        defaultValue={order.specs}
                        className={`${inputCls} mt-1`}
                        required
                      />
                    </label>
                    <div className="flex gap-2 sm:col-span-2">
                      <button type="submit" disabled={updatePending} className={primaryBtn}>
                        {updatePending ? "..." : "Guardar cambios"}
                      </button>
                      <button type="button" onClick={() => setEditingId(null)} className={secondaryBtn}>
                        {updateState.ok && !updatePending && updatedOrderId === order.id
                          ? "Cerrar edición"
                          : "Cancelar edición"}
                      </button>
                    </div>
                    {updateState.ok && !updatePending && updatedOrderId === order.id ? (
                      <p role="status" className="sm:col-span-2 text-sm text-emerald-700 dark:text-emerald-400">
                        Cambios guardados correctamente.
                      </p>
                    ) : null}
                  </form>
                ) : null}

                {order.payments.length > 0 ? (
                  <ul className="mt-3 space-y-1 border-t border-slate-100 pt-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                    {order.payments.map((p) => (
                      <li key={p.id}>
                        {formatDateTime(p.createdAt)} · {PAYMENT_KIND_LABELS[p.kind] ?? "Pago"} ·{" "}
                        {METHOD_OPTIONS.find((m) => m.value === p.method)?.label ?? p.method} ·{" "}
                        <span className="font-semibold text-slate-700 dark:text-slate-200">
                          {formatMoney(p.amount)}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : null}

                {isActive && !editing ? (
                  <div className="mt-4 flex flex-wrap items-end gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
                    <form action={payAction} className="flex flex-wrap items-end gap-2">
                      <input type="hidden" name="orderId" value={order.id} />
                      <label className={`${labelCls} w-32`}>
                        Abono
                        <input
                          name="amount"
                          type="number"
                          step="0.01"
                          min="0.01"
                          placeholder="0.00"
                          className={`${inputCls} mt-1`}
                          required
                        />
                      </label>
                      <label className={`${labelCls} w-36`}>
                        Método
                        <select name="method" defaultValue="CASH" className={`${inputCls} mt-1`}>
                          {METHOD_OPTIONS.map((m) => (
                            <option key={m.value} value={m.value}>
                              {m.label}
                            </option>
                          ))}
                        </select>
                      </label>
                      <button type="submit" disabled={payPending} className={secondaryBtn}>
                        {payPending ? "..." : "Registrar abono"}
                      </button>
                    </form>

                    {nextLabel ? (
                      <form action={advanceAction}>
                        <input type="hidden" name="orderId" value={order.id} />
                        <button type="submit" disabled={advancePending} className={primaryBtn}>
                          {advancePending ? "..." : nextLabel}
                        </button>
                      </form>
                    ) : null}

                    {canSettle ? (
                      <form action={settleAction} className="flex flex-wrap items-end gap-2">
                        <input type="hidden" name="orderId" value={order.id} />
                        <label className={`${labelCls} w-36`}>
                          Cobro final (si hay saldo)
                          <select name="settleMethod" defaultValue="CASH" className={`${inputCls} mt-1`}>
                            {METHOD_OPTIONS.map((m) => (
                              <option key={m.value} value={m.value}>
                                {m.label}
                              </option>
                            ))}
                          </select>
                        </label>
                        <button
                          type="submit"
                          disabled={settlePending}
                          className={`${order.balance > 0 ? primaryBtn : secondaryBtn}`}
                        >
                          {settlePending
                            ? "..."
                            : order.balance > 0
                              ? `Entregar y cobrar ${formatMoney(order.balance)}`
                              : "Entregar"}
                        </button>
                      </form>
                    ) : null}

                    {canManage ? (
                      <div className="ml-auto flex flex-col items-end gap-1">
                        <button
                          type="button"
                          onClick={() => setEditingId(order.id)}
                          className={secondaryBtn}
                        >
                          Editar
                        </button>
                        <form action={cancelAction}>
                          <input type="hidden" name="orderId" value={order.id} />
                          {order.paidAmount > 0 ? (
                            <label className="flex cursor-pointer items-center gap-2 text-xs text-red-600 dark:text-red-400">
                              <input
                                type="checkbox"
                                name="confirmRefund"
                                className="h-4 w-4 rounded border-red-300"
                              />
                              Confirmo reembolso en efectivo
                            </label>
                          ) : null}
                          <button type="submit" disabled={cancelPending} className={`${dangerBtn} mt-1 block`}>
                            {cancelPending ? "..." : "Cancelar encargo"}
                          </button>
                        </form>
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
