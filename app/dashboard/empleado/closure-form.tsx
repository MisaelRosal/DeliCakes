"use client";

import { useActionState, useState } from "react";
import { useRouter } from "next/navigation";
import {
  submitDailyClosure,
  type ClosureActionState,
  type ClosureFormData,
} from "@/app/actions/closures";
import { formatMoney } from "@/lib/data";

const empty: ClosureActionState = {};

const inputCls =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100";
const labelCls = "block text-xs font-medium text-slate-500 dark:text-slate-400";
const ghostBtn =
  "rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800";

type ExpenseRow = { concept: string; amount: string };

export function ClosureForm({ data }: { data: ClosureFormData }) {
  const router = useRouter();
  const [counts, setCounts] = useState<Record<string, { final: string; waste: string }>>({});
  const [expenses, setExpenses] = useState<ExpenseRow[]>([{ concept: "", amount: "" }]);

  const [state, formAction, pending] = useActionState(submitDailyClosure, empty);

  if (data.alreadyClosed && data.todayResult) {
    const r = data.todayResult;
    return (
      <section className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-900 dark:bg-emerald-950">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-sm font-semibold text-emerald-800 dark:text-emerald-200">
              Cierre de {r.date} enviado ({r.status === "APPROVED" ? "aprobado" : "pendiente de aprobación"})
            </p>
            <p className="mt-1 text-xs text-emerald-700 dark:text-emerald-300">
              Ventas teóricas {formatMoney(r.theoreticalSales)} · Encargos {formatMoney(r.totalOrderIncome)} ·
              Esperado {formatMoney(r.expectedMoney)}
            </p>
          </div>
          <span
            className={`rounded-full px-3 py-1 text-sm font-bold ${
              r.differenceLabel === "EXACTO"
                ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900 dark:text-emerald-300"
                : r.differenceLabel === "SOBRANTE"
                  ? "bg-sky-100 text-sky-700 dark:bg-sky-900 dark:text-sky-300"
                  : "bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300"
            }`}
          >
            {r.differenceLabel}
            {r.difference !== 0 ? ` ${formatMoney(Math.abs(r.difference))}` : ""}
          </span>
        </div>
        <div className="mt-3 grid gap-2 sm:grid-cols-3 text-xs text-emerald-800 dark:text-emerald-200">
          <p>
            Contado: {formatMoney(r.countedCash + r.countedCards + r.countedTransfers)}
          </p>
          <p>Gastos: {formatMoney(r.totalExpenses)}</p>
          <p>
            Diferencia:{" "}
            <strong>
              {r.difference > 0 ? "+" : ""}
              {formatMoney(r.difference)}
            </strong>
          </p>
        </div>
      </section>
    );
  }

  function getCount(productId: string) {
    return counts[productId] ?? { final: "", waste: "" };
  }

  function setCount(productId: string, field: "final" | "waste", value: string) {
    setCounts((prev) => ({
      ...prev,
      [productId]: { ...getCount(productId), [field]: value },
    }));
  }

  function buildItemsJson(): string {
    const items = data.products
      .map((p) => {
        const c = getCount(p.productId);
        return {
          productId: p.productId,
          finalCounted: Math.max(0, Math.floor(Number(c.final || 0))),
          wasteStock: Math.max(0, Math.floor(Number(c.waste || 0))),
        };
      })
      .filter((item) => Number.isFinite(item.finalCounted) && Number.isFinite(item.wasteStock));
    return JSON.stringify(items);
  }

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold">Cierre diario · {data.date}</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            El initial de cada producto viene del final del cierre de ayer. Cuenta vitrina y merma.
          </p>
        </div>
        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
          Arqueo al enviar
        </span>
      </div>

      {data.previousDayMissing ? (
        <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-300">
          Alerta: el cierre del día anterior no está completado. El initial de hoy será 0 para todos los
          productos. Contacta al administrador si esto no es correcto.
        </p>
      ) : null}

      <form
        action={async (formData) => {
          formData.set("items", buildItemsJson());
          await formAction(formData);
          router.refresh();
        }}
        className="mt-4 space-y-5"
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className={labelCls}>
            Efectivo inicial (fondo)
            <input
              name="openingCash"
              type="number"
              step="0.01"
              min="0"
              placeholder="0.00"
              defaultValue="0"
              className={`${inputCls} mt-1`}
              required
            />
          </label>
          <label className={labelCls}>
            Contado: efectivo
            <input
              name="countedCash"
              type="number"
              step="0.01"
              min="0"
              placeholder="0.00"
              defaultValue="0"
              className={`${inputCls} mt-1`}
              required
            />
          </label>
          <label className={labelCls}>
            Contado: tarjetas
            <input
              name="countedCards"
              type="number"
              step="0.01"
              min="0"
              placeholder="0.00"
              defaultValue="0"
              className={`${inputCls} mt-1`}
              required
            />
          </label>
          <label className={labelCls}>
            Contado: transferencias
            <input
              name="countedTransfers"
              type="number"
              step="0.01"
              min="0"
              placeholder="0.00"
              defaultValue="0"
              className={`${inputCls} mt-1`}
              required
            />
          </label>
        </div>

        <div>
          <div className="mb-2 flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Gastos menores del turno
            </p>
            <button
              type="button"
              onClick={() => setExpenses((prev) => [...prev, { concept: "", amount: "" }])}
              className={ghostBtn}
            >
              + Gasto
            </button>
          </div>
          <div className="space-y-2">
            {expenses.map((row, index) => (
              <div key={index} className="flex gap-2">
                <input
                  name="expenseConcept"
                  placeholder="Concepto (ej. compra de leche)"
                  value={row.concept}
                  onChange={(e) =>
                    setExpenses((prev) =>
                      prev.map((r, i) => (i === index ? { ...r, concept: e.target.value } : r)),
                    )
                  }
                  className={inputCls}
                />
                <input
                  name="expenseAmount"
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="0.00"
                  value={row.amount}
                  onChange={(e) =>
                    setExpenses((prev) =>
                      prev.map((r, i) => (i === index ? { ...r, amount: e.target.value } : r)),
                    )
                  }
                  className={`${inputCls} w-32`}
                />
                {expenses.length > 1 ? (
                  <button
                    type="button"
                    onClick={() => setExpenses((prev) => prev.filter((_, i) => i !== index))}
                    className={ghostBtn}
                  >
                    ×
                  </button>
                ) : null}
              </div>
            ))}
          </div>
        </div>

        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Conteo de inventario
          </p>
          <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
            <table className="min-w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="px-3 py-2 font-medium">Producto</th>
                  <th className="px-3 py-2 font-medium">Inicial</th>
                  <th className="px-3 py-2 font-medium">+Producción</th>
                  <th className="px-3 py-2 font-medium">Merma</th>
                  <th className="px-3 py-2 font-medium">Final (vitrina)</th>
                </tr>
              </thead>
              <tbody>
                {data.products.map((p) => {
                  const c = getCount(p.productId);
                  return (
                    <tr key={p.productId} className="border-b border-slate-100 last:border-0 dark:border-slate-800/60">
                      <td className="px-3 py-2 font-medium">{p.name}</td>
                      <td className="px-3 py-2 tabular-nums text-slate-500">{p.initialStock}</td>
                      <td className="px-3 py-2 tabular-nums text-slate-500">{p.addedStock}</td>
                      <td className="px-3 py-2">
                        <input
                          type="number"
                          min="0"
                          step="1"
                          placeholder="0"
                          value={c.waste}
                          onChange={(e) => setCount(p.productId, "waste", e.target.value)}
                          className={`${inputCls} w-20`}
                        />
                      </td>
                      <td className="px-3 py-2">
                        <input
                          type="number"
                          min="0"
                          step="1"
                          placeholder="0"
                          value={c.final}
                          onChange={(e) => setCount(p.productId, "final", e.target.value)}
                          className={`${inputCls} w-24`}
                          required
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {data.products.length === 0 ? (
            <p className="mt-2 text-xs text-slate-400">No hay productos en el catálogo.</p>
          ) : null}
        </div>

        {state.error ? (
          <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-400">
            {state.error}
          </p>
        ) : null}
        {state.success ? (
          <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-400">
            {state.success} Refresca para ver el resultado.
          </p>
        ) : null}

        <button
          type="submit"
          disabled={pending || data.products.length === 0}
          className="w-full rounded-lg bg-slate-900 px-4 py-3 text-sm font-semibold text-white transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-200"
        >
          {pending ? "Enviando cierre..." : "Enviar cierre del día"}
        </button>
      </form>
    </section>
  );
}
