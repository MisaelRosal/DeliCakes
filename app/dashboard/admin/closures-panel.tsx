"use client";

import { useActionState } from "react";
import { useRouter } from "next/navigation";
import {
  approveDailyClosure,
  deleteDailyClosure,
  type ClosureActionState,
  type ClosureResultView,
} from "@/app/actions/closures";
import { CLOSURE_STATUS_LABELS, formatDate, formatMoney } from "@/lib/data";

const emptyDeleteState: ClosureActionState = {};

const STATUS_BADGE: Record<string, string> = {
  SUBMITTED: "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-400",
  APPROVED: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400",
  DRAFT: "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400",
};

function differenceLabel(value: number): string {
  if (value === 0) return "Cuadrado";
  return value > 0 ? "Sobrante" : "Faltante";
}

function differenceColor(value: number): string {
  if (value === 0) return "text-emerald-600 dark:text-emerald-400";
  return value > 0 ? "text-sky-600 dark:text-sky-400" : "text-red-600 dark:text-red-400";
}

function signedMoney(value: number): string {
  return `${value > 0 ? "+" : ""}${formatMoney(value)}`;
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <div className="rounded-lg border border-slate-100 p-3 dark:border-slate-800">
      <p className="text-xs text-slate-500">{label}</p>
      <p className={`font-semibold tabular-nums ${tone ?? ""}`}>{value}</p>
    </div>
  );
}

export function ClosuresPanel({ closures }: { closures: ClosureResultView[] }) {
  const router = useRouter();
  const [deleteState, deleteAction, deletePending] = useActionState(deleteDailyClosure, emptyDeleteState);

  async function handleApprove(formData: FormData) {
    await approveDailyClosure(formData);
    router.refresh();
  }

  if (closures.length === 0 && !deleteState.error && !deleteState.success) {
    return (
      <p className="rounded-xl border border-slate-200 bg-white px-4 py-8 text-center text-sm text-slate-400 dark:border-slate-800 dark:bg-slate-900">
        Aún no hay cierres enviados.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      {deleteState.error ? (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-400">
          {deleteState.error}
        </p>
      ) : null}
      {deleteState.success ? (
        <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-400">
          {deleteState.success}
        </p>
      ) : null}
      {closures.length === 0 ? (
        <p className="rounded-xl border border-slate-200 bg-white px-4 py-8 text-center text-sm text-slate-400 dark:border-slate-800 dark:bg-slate-900">
          Aún no hay cierres enviados.
        </p>
      ) : null}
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
                    closure.arqueoCaptured
                      ? closure.differenceLabel === "EXACTO"
                        ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400"
                        : closure.differenceLabel === "SOBRANTE"
                          ? "bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-400"
                          : "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-400"
                      : "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-400"
                  }`}
                >
                  {closure.arqueoCaptured
                    ? `${differenceLabel(closure.difference)}${closure.difference !== 0 ? ` ${formatMoney(Math.abs(closure.difference))}` : ""}`
                    : "Arqueo pendiente"}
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
            <div className="ml-auto flex shrink-0 flex-wrap gap-2">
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
              <form
                action={deleteAction}
                onSubmit={(event) => {
                  if (
                    !window.confirm(
                      `¿Eliminar el cierre del ${formatDate(closure.date)}? Se restaurará el stock y se desvincularán sus pagos.`,
                    )
                  ) {
                    event.preventDefault();
                  }
                }}
              >
                <input type="hidden" name="id" value={closure.id} />
                <button
                  type="submit"
                  disabled={deletePending}
                  className="rounded-lg bg-red-600 px-3 py-1.5 text-sm font-semibold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {deletePending ? "Eliminando..." : "Eliminar cierre"}
                </button>
              </form>
            </div>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Stat label="Apertura" value={formatMoney(closure.openingCash)} />
            <Stat label="Ventas efectivo" value={formatMoney(closure.cashSales)} />
            <Stat label="Ventas tarjeta" value={formatMoney(closure.cardSales)} />
            <Stat label="Ventas transferencia" value={formatMoney(closure.transferSales)} />
            <Stat label="Anticipos efectivo" value={formatMoney(closure.cashOrderDeposits)} />
            <Stat label="Abonos efectivo" value={formatMoney(closure.cashOrderPayments)} />
            <Stat label="Encargos tarjeta" value={formatMoney(closure.cardOrderIncome)} />
            <Stat label="Encargos transferencia" value={formatMoney(closure.transferOrderIncome)} />
            <Stat label="Gastos en efectivo" value={formatMoney(closure.totalExpenses)} />
            <Stat label="Retiros de efectivo" value={formatMoney(closure.cashWithdrawals)} />
            <Stat label="Ventas teóricas" value={formatMoney(closure.theoreticalSales)} />
            <Stat
              label="Diferencia de ventas (declarado vs teórico)"
              value={signedMoney(closure.salesDifference)}
              tone={differenceColor(closure.salesDifference)}
            />
          </div>

          <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Stat label="Efectivo esperado" value={formatMoney(closure.expectedCash)} />
            <Stat label="Tarjeta esperada" value={formatMoney(closure.expectedCards)} />
            <Stat label="Transferencia esperada" value={formatMoney(closure.expectedTransfers)} />
            <Stat label="Total esperado" value={formatMoney(closure.expectedMoney)} />
            {closure.arqueoCaptured ? (
              <>
                <Stat label="Efectivo contado" value={formatMoney(closure.countedCash)} />
                <Stat label="Tarjeta contada" value={formatMoney(closure.countedCards)} />
                <Stat label="Transferencia contada" value={formatMoney(closure.countedTransfers)} />
                <Stat
                  label="Total contado"
                  value={formatMoney(
                    closure.countedCash + closure.countedCards + closure.countedTransfers,
                  )}
                />
                <Stat
                  label="Diferencia en efectivo"
                  value={`${signedMoney(closure.cashDifference)} (${differenceLabel(closure.cashDifference)})`}
                  tone={differenceColor(closure.cashDifference)}
                />
                <Stat
                  label="Diferencia en tarjeta"
                  value={`${signedMoney(closure.cardDifference)} (${differenceLabel(closure.cardDifference)})`}
                  tone={differenceColor(closure.cardDifference)}
                />
                <Stat
                  label="Diferencia en transferencia"
                  value={`${signedMoney(closure.transferDifference)} (${differenceLabel(closure.transferDifference)})`}
                  tone={differenceColor(closure.transferDifference)}
                />
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/40">
                  <p className="text-xs text-slate-500">Diferencia total</p>
                  <p className={`text-lg font-bold tabular-nums ${differenceColor(closure.difference)}`}>
                    {signedMoney(closure.difference)} ({differenceLabel(closure.difference)})
                  </p>
                </div>
              </>
            ) : (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 dark:border-amber-900 dark:bg-amber-950 sm:col-span-2">
                <p className="text-xs text-amber-800 dark:text-amber-300">Arqueo final</p>
                <p className="font-semibold text-amber-800 dark:text-amber-300">No capturado</p>
              </div>
            )}
          </div>

          {closure.observations ? (
            <p className="mt-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600 dark:border-slate-700 dark:bg-slate-800/40 dark:text-slate-300">
              <span className="font-semibold">Observaciones:</span> {closure.observations}
            </p>
          ) : null}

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
