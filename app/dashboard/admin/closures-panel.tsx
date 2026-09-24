"use client";

import { useRouter } from "next/navigation";
import { approveDailyClosure, type ClosureResultView } from "@/app/actions/closures";
import { CLOSURE_STATUS_LABELS, formatDate, formatMoney } from "@/lib/data";

const STATUS_BADGE: Record<string, string> = {
  SUBMITTED: "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-400",
  APPROVED: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400",
  DRAFT: "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400",
};

export function ClosuresPanel({ closures }: { closures: ClosureResultView[] }) {
  const router = useRouter();

  async function handleApprove(formData: FormData) {
    await approveDailyClosure(formData);
    router.refresh();
  }

  if (closures.length === 0) {
    return (
      <p className="rounded-xl border border-slate-200 bg-white px-4 py-8 text-center text-sm text-slate-400 dark:border-slate-800 dark:bg-slate-900">
        Aún no hay cierres enviados.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      {closures.map((closure) => (
        <section
          key={closure.id}
          className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base font-semibold">{formatDate(closure.date)}</h3>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_BADGE[closure.status] ?? ""}`}
                >
                  {CLOSURE_STATUS_LABELS[closure.status] ?? closure.status}
                </span>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                    closure.differenceLabel === "EXACTO"
                      ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400"
                      : closure.differenceLabel === "SOBRANTE"
                        ? "bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-400"
                        : "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-400"
                  }`}
                >
                  {closure.differenceLabel}{" "}
                  {closure.difference !== 0
                    ? formatMoney(Math.abs(closure.difference))
                    : ""}
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Enviado{closure.submittedByName ? ` por ${closure.submittedByName}` : ""}
                {closure.submittedAt ? ` · ${formatDate(closure.submittedAt)}` : ""}
                {closure.approvedByName
                  ? ` · Aprobado por ${closure.approvedByName}`
                  : ""}
              </p>
            </div>
            {closure.status === "SUBMITTED" ? (
              <form action={handleApprove}>
                <input type="hidden" name="id" value={closure.id} />
                <button
                  type="submit"
                  className="rounded-lg bg-slate-900 px-3 py-1.5 text-sm font-semibold text-white transition hover:bg-slate-700 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-200"
                >
                  Aprobar cierre
                </button>
              </form>
            ) : null}
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-lg border border-slate-100 p-3 dark:border-slate-800">
              <p className="text-xs text-slate-500">Apertura</p>
              <p className="font-semibold tabular-nums">{formatMoney(closure.openingCash)}</p>
            </div>
            <div className="rounded-lg border border-slate-100 p-3 dark:border-slate-800">
              <p className="text-xs text-slate-500">Ventas teóricas</p>
              <p className="font-semibold tabular-nums">{formatMoney(closure.theoreticalSales)}</p>
            </div>
            <div className="rounded-lg border border-slate-100 p-3 dark:border-slate-800">
              <p className="text-xs text-slate-500">Ingresos encargos</p>
              <p className="font-semibold tabular-nums">{formatMoney(closure.totalOrderIncome)}</p>
            </div>
            <div className="rounded-lg border border-slate-100 p-3 dark:border-slate-800">
              <p className="text-xs text-slate-500">Dinero esperado</p>
              <p className="font-semibold tabular-nums">{formatMoney(closure.expectedMoney)}</p>
            </div>
            <div className="rounded-lg border border-slate-100 p-3 dark:border-slate-800">
              <p className="text-xs text-slate-500">Contado (efectivo+tarjeta+transf.)</p>
              <p className="font-semibold tabular-nums">
                {formatMoney(closure.countedCash + closure.countedCards + closure.countedTransfers)}
              </p>
            </div>
            <div className="rounded-lg border border-slate-100 p-3 dark:border-slate-800">
              <p className="text-xs text-slate-500">Gastos</p>
              <p className="font-semibold tabular-nums">{formatMoney(closure.totalExpenses)}</p>
            </div>
            <div className="rounded-lg border border-slate-100 p-3 dark:border-slate-800 sm:col-span-2">
              <p className="text-xs text-slate-500">Diferencia</p>
              <p
                className={`text-lg font-bold tabular-nums ${
                  closure.difference === 0
                    ? "text-emerald-600 dark:text-emerald-400"
                    : closure.difference > 0
                      ? "text-sky-600 dark:text-sky-400"
                      : "text-red-600 dark:text-red-400"
                }`}
              >
                {closure.difference > 0 ? "+" : ""}
                {formatMoney(closure.difference)} ({closure.differenceLabel})
              </p>
            </div>
          </div>

          {closure.expenses.length > 0 ? (
            <ul className="mt-3 space-y-1 border-t border-slate-100 pt-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
              {closure.expenses.map((e, i) => (
                <li key={i}>
                  {e.concept} · <span className="font-semibold">{formatMoney(e.amount)}</span>
                </li>
              ))}
            </ul>
          ) : null}

          <details className="mt-3">
            <summary className="cursor-pointer text-xs font-medium text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200">
              Detalle de inventario ({closure.items.length} productos)
            </summary>
            <div className="mt-2 overflow-x-auto">
              <table className="min-w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                    <th className="px-2 py-1.5 font-medium">Producto</th>
                    <th className="px-2 py-1.5 font-medium">Inicial</th>
                    <th className="px-2 py-1.5 font-medium">+Prod.</th>
                    <th className="px-2 py-1.5 font-medium">Merma</th>
                    <th className="px-2 py-1.5 font-medium">Final</th>
                    <th className="px-2 py-1.5 font-medium">Vendidos</th>
                    <th className="px-2 py-1.5 font-medium">Importe</th>
                  </tr>
                </thead>
                <tbody>
                  {closure.items.map((item) => (
                    <tr key={item.productId} className="border-b border-slate-100 last:border-0 dark:border-slate-800/60">
                      <td className="px-2 py-1.5 font-medium">{item.productName}</td>
                      <td className="px-2 py-1.5 tabular-nums">{item.initialStock}</td>
                      <td className="px-2 py-1.5 tabular-nums">{item.addedStock}</td>
                      <td className="px-2 py-1.5 tabular-nums">{item.wasteStock}</td>
                      <td className="px-2 py-1.5 tabular-nums">{item.finalCounted}</td>
                      <td className="px-2 py-1.5 tabular-nums">{item.soldUnits}</td>
                      <td className="px-2 py-1.5 font-semibold tabular-nums">
                        {formatMoney(item.soldUnits * item.unitPrice)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </section>
      ))}
    </div>
  );
}
