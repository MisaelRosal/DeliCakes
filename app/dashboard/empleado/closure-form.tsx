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
const sectionCls =
  "rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900";
const sectionTitleCls =
  "text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400";

type ExpenseRow = { concept: string; amount: string };

type CashFields = {
  openingCash: string;
  cashSales: string;
  cardSales: string;
  transferSales: string;
  cashWithdrawals: string;
  countedCash: string;
  countedCards: string;
  countedTransfers: string;
  observations: string;
};

function toAmount(value: string): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function differenceLabel(value: number): "Cuadrado" | "Sobrante" | "Faltante" {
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

function Stat({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: string;
}) {
  return (
    <div className="rounded-lg border border-slate-100 p-3 dark:border-slate-800">
      <p className="text-xs text-slate-500 dark:text-slate-400">{label}</p>
      <p className={`font-semibold tabular-nums ${tone ?? ""}`}>{value}</p>
    </div>
  );
}

export function ClosureForm({ data }: { data: ClosureFormData }) {
  const router = useRouter();
  const [counts, setCounts] = useState<Record<string, { final: string; waste: string }>>({});
  const [expenses, setExpenses] = useState<ExpenseRow[]>([{ concept: "", amount: "" }]);
  const [cash, setCash] = useState<CashFields>({
    openingCash: "0",
    cashSales: "",
    cardSales: "",
    transferSales: "",
    cashWithdrawals: "0",
    countedCash: "",
    countedCards: "",
    countedTransfers: "",
    observations: "",
  });

  const [state, formAction, pending] = useActionState(submitDailyClosure, empty);

  if (data.alreadyClosed && data.todayResult) {
    const r = data.todayResult;
    const countedTotal = round2(r.countedCash + r.countedCards + r.countedTransfers);
    return (
      <section className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-900 dark:bg-emerald-950">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-sm font-semibold text-emerald-800 dark:text-emerald-200">
              Cierre de {r.date} enviado ({r.status === "APPROVED" ? "aprobado" : "pendiente de aprobación"})
            </p>
            <p className="mt-1 text-xs text-emerald-700 dark:text-emerald-300">
              Apertura {formatMoney(r.openingCash)} · Ventas declaradas{" "}
              {formatMoney(r.cashSales + r.cardSales + r.transferSales)} · Ventas teóricas{" "}
              {formatMoney(r.theoreticalSales)} · Esperado {formatMoney(r.expectedMoney)}
            </p>
          </div>
          <span
            className={`rounded-full px-3 py-1 text-sm font-bold ${
              r.arqueoCaptured
                ? r.differenceLabel === "EXACTO"
                  ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900 dark:text-emerald-300"
                  : r.differenceLabel === "SOBRANTE"
                    ? "bg-sky-100 text-sky-700 dark:bg-sky-900 dark:text-sky-300"
                    : "bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300"
                : "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-300"
            }`}
          >
            {r.arqueoCaptured
              ? `${differenceLabel(r.difference)}${r.difference !== 0 ? ` ${formatMoney(Math.abs(r.difference))}` : ""}`
              : "Arqueo pendiente"}
          </span>
        </div>

        <div className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
          <Stat label="Ventas en efectivo" value={formatMoney(r.cashSales)} />
          <Stat label="Ventas con tarjeta" value={formatMoney(r.cardSales)} />
          <Stat label="Ventas por transferencia" value={formatMoney(r.transferSales)} />
          <Stat label="Gastos pagados en efectivo" value={formatMoney(r.totalExpenses)} />
          <Stat label="Anticipos en efectivo" value={formatMoney(r.cashOrderDeposits)} />
          <Stat label="Abonos en efectivo" value={formatMoney(r.cashOrderPayments)} />
          <Stat label="Encargos con tarjeta" value={formatMoney(r.cardOrderIncome)} />
          <Stat label="Encargos por transferencia" value={formatMoney(r.transferOrderIncome)} />
          <Stat label="Retiros de efectivo" value={formatMoney(r.cashWithdrawals)} />
          <Stat
            label="Diferencia de ventas (declarado vs teórico)"
            value={signedMoney(r.salesDifference)}
            tone={differenceColor(r.salesDifference)}
          />
        </div>

        <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
          <Stat label="Efectivo esperado" value={formatMoney(r.expectedCash)} />
          <Stat label="Tarjeta esperada" value={formatMoney(r.expectedCards)} />
          <Stat label="Transferencia esperada" value={formatMoney(r.expectedTransfers)} />
          <Stat label="Total esperado" value={formatMoney(r.expectedMoney)} />
          <Stat label="Efectivo contado" value={formatMoney(r.countedCash)} />
          <Stat label="Tarjeta contada" value={formatMoney(r.countedCards)} />
          <Stat label="Transferencia contada" value={formatMoney(r.countedTransfers)} />
          <Stat label="Total contado" value={formatMoney(countedTotal)} />
          <Stat
            label="Diferencia en efectivo"
            value={`${signedMoney(r.cashDifference)} (${differenceLabel(r.cashDifference)})`}
            tone={differenceColor(r.cashDifference)}
          />
          <Stat
            label="Diferencia en tarjeta"
            value={`${signedMoney(r.cardDifference)} (${differenceLabel(r.cardDifference)})`}
            tone={differenceColor(r.cardDifference)}
          />
          <Stat
            label="Diferencia en transferencia"
            value={`${signedMoney(r.transferDifference)} (${differenceLabel(r.transferDifference)})`}
            tone={differenceColor(r.transferDifference)}
          />
          <Stat
            label="Diferencia total"
            value={`${signedMoney(r.difference)} (${differenceLabel(r.difference)})`}
            tone={differenceColor(r.difference)}
          />
        </div>

        {r.observations ? (
          <p className="mt-3 rounded-lg border border-emerald-200 bg-white/60 px-3 py-2 text-xs text-emerald-900 dark:border-emerald-900 dark:bg-emerald-900/40 dark:text-emerald-200">
            <span className="font-semibold">Observaciones:</span> {r.observations}
          </p>
        ) : null}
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

  function setCashField(field: keyof CashFields, value: string) {
    setCash((prev) => ({ ...prev, [field]: value }));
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

  const countsComplete = data.products.every((p) => getCount(p.productId).final !== "");
  const theoreticalSales = round2(
    data.products.reduce((sum, p) => {
      const c = getCount(p.productId);
      const final = Math.max(0, Math.floor(Number(c.final || 0)));
      const waste = Math.max(0, Math.floor(Number(c.waste || 0)));
      const sold = Math.max(0, p.initialStock + p.addedStock - waste - final);
      return sum + sold * p.unitPrice;
    }, 0),
  );

  const expensesTotal = round2(expenses.reduce((sum, row) => sum + toAmount(row.amount), 0));
  const openingCash = toAmount(cash.openingCash);
  const cashSales = toAmount(cash.cashSales);
  const cardSales = toAmount(cash.cardSales);
  const transferSales = toAmount(cash.transferSales);
  const cashWithdrawals = toAmount(cash.cashWithdrawals);
  const declaredSales = round2(cashSales + cardSales + transferSales);
  const salesDifference = round2(declaredSales - theoreticalSales);

  const expectedCash = round2(
    openingCash +
      cashSales +
      data.orderIncome.cashDeposits +
      data.orderIncome.cashPayments -
      expensesTotal -
      cashWithdrawals,
  );
  const expectedCards = round2(cardSales + data.orderIncome.cardIncome);
  const expectedTransfers = round2(transferSales + data.orderIncome.transferIncome);
  const expectedMoney = round2(expectedCash + expectedCards + expectedTransfers);

  const countedCash = toAmount(cash.countedCash);
  const countedCards = toAmount(cash.countedCards);
  const countedTransfers = toAmount(cash.countedTransfers);
  const countedTotal = round2(countedCash + countedCards + countedTransfers);

  const cashDifference = round2(countedCash - expectedCash);
  const cardDifference = round2(countedCards - expectedCards);
  const transferDifference = round2(countedTransfers - expectedTransfers);
  const difference = round2(cashDifference + cardDifference + transferDifference);

  return (
    <section className={sectionCls}>
      <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold">Cierre diario · {data.date}</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Inventario, movimientos de dinero y arqueo de caja del turno.
          </p>
        </div>
        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
          Arqueo obligatorio al enviar
        </span>
      </div>

      {data.previousDayMissing ? (
        <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-300">
          No hay un cierre anterior completado. Para esta prueba, se tomará el stock actual como inventario inicial.
        </p>
      ) : null}

      <form
        action={async (formData) => {
          formData.set("items", buildItemsJson());
          await formAction(formData);
          router.refresh();
        }}
        className="mt-4 space-y-6"
      >
        <div className="rounded-xl border border-slate-200 dark:border-slate-800">
          <div className="border-b border-slate-200 px-4 py-3 dark:border-slate-800">
            <p className={sectionTitleCls}>1. Cierre de inventario</p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Vendidos = inicial + producción - merma - final. La venta teórica usa el precio del producto.
            </p>
          </div>
          <div className="overflow-x-auto p-4">
            <table className="min-w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="px-3 py-2 font-medium">Producto</th>
                  <th className="px-3 py-2 font-medium">Inicial</th>
                  <th className="px-3 py-2 font-medium">+Producción</th>
                  <th className="px-3 py-2 font-medium">Merma</th>
                  <th className="px-3 py-2 font-medium">Final (vitrina)</th>
                  <th className="px-3 py-2 font-medium">Vendidos</th>
                  <th className="px-3 py-2 font-medium">Venta teórica</th>
                </tr>
              </thead>
              <tbody>
                {data.products.map((p) => {
                  const c = getCount(p.productId);
                  const final = Math.max(0, Math.floor(Number(c.final || 0)));
                  const waste = Math.max(0, Math.floor(Number(c.waste || 0)));
                  const sold = Math.max(0, p.initialStock + p.addedStock - waste - final);
                  const hasFinal = c.final !== "";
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
                      <td className="px-3 py-2 tabular-nums text-slate-500">
                        {hasFinal ? sold : "—"}
                      </td>
                      <td className="px-3 py-2 tabular-nums text-slate-500">
                        {hasFinal ? formatMoney(round2(sold * p.unitPrice)) : "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {data.products.length === 0 ? (
              <p className="mt-2 text-xs text-slate-400">No hay productos en el catálogo.</p>
            ) : null}
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-sm dark:bg-slate-800/40">
              <span className="font-medium text-slate-600 dark:text-slate-300">Venta teórica total</span>
              <span className="font-bold tabular-nums">
                {countsComplete ? formatMoney(theoreticalSales) : "Captura el conteo final"}
              </span>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800">
          <div className="border-b border-slate-200 px-4 py-3 dark:border-slate-800">
            <p className={sectionTitleCls}>2. Movimientos de dinero</p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Captura las ventas de mostrador por método de pago. Los anticipos y abonos de encargos se toman
              automáticamente de los pagos registrados hoy y no deben incluirse otra vez aquí.
            </p>
          </div>
          <div className="grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-4">
            <label className={labelCls}>
              Fondo inicial de caja
              <input
                name="openingCash"
                type="number"
                step="0.01"
                min="0"
                value={cash.openingCash}
                onChange={(e) => setCashField("openingCash", e.target.value)}
                className={`${inputCls} mt-1`}
                required
              />
            </label>
            <label className={labelCls}>
              Ventas en efectivo (mostrador)
              <input
                name="cashSales"
                type="number"
                step="0.01"
                min="0"
                placeholder="0.00"
                value={cash.cashSales}
                onChange={(e) => setCashField("cashSales", e.target.value)}
                className={`${inputCls} mt-1`}
                required
              />
            </label>
            <label className={labelCls}>
              Ventas con tarjeta
              <input
                name="cardSales"
                type="number"
                step="0.01"
                min="0"
                placeholder="0.00"
                value={cash.cardSales}
                onChange={(e) => setCashField("cardSales", e.target.value)}
                className={`${inputCls} mt-1`}
                required
              />
            </label>
            <label className={labelCls}>
              Ventas por transferencia
              <input
                name="transferSales"
                type="number"
                step="0.01"
                min="0"
                placeholder="0.00"
                value={cash.transferSales}
                onChange={(e) => setCashField("transferSales", e.target.value)}
                className={`${inputCls} mt-1`}
                required
              />
            </label>
            <label className={labelCls}>
              Retiros de efectivo
              <input
                name="cashWithdrawals"
                type="number"
                step="0.01"
                min="0"
                value={cash.cashWithdrawals}
                onChange={(e) => setCashField("cashWithdrawals", e.target.value)}
                className={`${inputCls} mt-1`}
              />
            </label>
            <div className="sm:col-span-2 xl:col-span-3">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Cobros de encargos registrados hoy (automático) ·{" "}
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  Total {formatMoney(data.orderIncome.total)}
                </span>
              </p>
              <div className="mt-1 grid gap-2 text-xs sm:grid-cols-2 xl:grid-cols-4">
                <div className="rounded-lg border border-slate-100 p-2 dark:border-slate-800">
                  <p className="text-slate-500">Anticipos efectivo</p>
                  <p className="font-semibold tabular-nums">{formatMoney(data.orderIncome.cashDeposits)}</p>
                </div>
                <div className="rounded-lg border border-slate-100 p-2 dark:border-slate-800">
                  <p className="text-slate-500">Abonos efectivo</p>
                  <p className="font-semibold tabular-nums">{formatMoney(data.orderIncome.cashPayments)}</p>
                </div>
                <div className="rounded-lg border border-slate-100 p-2 dark:border-slate-800">
                  <p className="text-slate-500">Tarjeta</p>
                  <p className="font-semibold tabular-nums">{formatMoney(data.orderIncome.cardIncome)}</p>
                </div>
                <div className="rounded-lg border border-slate-100 p-2 dark:border-slate-800">
                  <p className="text-slate-500">Transferencia</p>
                  <p className="font-semibold tabular-nums">{formatMoney(data.orderIncome.transferIncome)}</p>
                </div>
              </div>
              <p className="mt-2 text-xs text-slate-400">
                Si un encargo descuenta inventario, su venta puede aparecer también en la venta teórica. La
                diferencia de ventas sirve para detectarlo.
              </p>
            </div>
          </div>

          <div className="border-t border-slate-100 p-4 dark:border-slate-800">
            <div className="mb-2 flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Gastos pagados en efectivo
                </p>
                <p className="text-xs text-slate-400">Se descuentan del efectivo esperado.</p>
              </div>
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
            <p className="mt-2 text-right text-xs text-slate-500 dark:text-slate-400">
              Total gastos: <span className="font-semibold">{formatMoney(expensesTotal)}</span>
            </p>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800">
          <div className="border-b border-slate-200 px-4 py-3 dark:border-slate-800">
            <p className={sectionTitleCls}>3. Arqueo de caja</p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Efectivo esperado = fondo inicial + ventas en efectivo + anticipos y abonos en efectivo - gastos -
              retiros. Cuenta físicamente el efectivo y registra también tarjeta y transferencia.
            </p>
          </div>

          <div className="grid gap-2 p-4 sm:grid-cols-2 xl:grid-cols-4">
            <Stat label="Efectivo esperado" value={formatMoney(expectedCash)} />
            <Stat label="Tarjeta esperada" value={formatMoney(expectedCards)} />
            <Stat label="Transferencia esperada" value={formatMoney(expectedTransfers)} />
            <Stat label="Total esperado" value={formatMoney(expectedMoney)} />
          </div>

          <div className="grid gap-3 px-4 pb-4 sm:grid-cols-3">
            <label className={labelCls}>
              Efectivo contado
              <input
                name="countedCash"
                type="number"
                step="0.01"
                min="0"
                placeholder="0.00"
                value={cash.countedCash}
                onChange={(e) => setCashField("countedCash", e.target.value)}
                className={`${inputCls} mt-1`}
                required
              />
            </label>
            <label className={labelCls}>
              Tarjeta contada (vouchers/terminal)
              <input
                name="countedCards"
                type="number"
                step="0.01"
                min="0"
                placeholder="0.00"
                value={cash.countedCards}
                onChange={(e) => setCashField("countedCards", e.target.value)}
                className={`${inputCls} mt-1`}
                required
              />
            </label>
            <label className={labelCls}>
              Transferencia contada
              <input
                name="countedTransfers"
                type="number"
                step="0.01"
                min="0"
                placeholder="0.00"
                value={cash.countedTransfers}
                onChange={(e) => setCashField("countedTransfers", e.target.value)}
                className={`${inputCls} mt-1`}
                required
              />
            </label>
          </div>

          <div className="grid gap-2 px-4 pb-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-lg border border-slate-100 p-3 dark:border-slate-800">
              <p className="text-xs text-slate-500">Diferencia en efectivo</p>
              <p className={`font-semibold tabular-nums ${differenceColor(cashDifference)}`}>
                {signedMoney(cashDifference)} ({differenceLabel(cashDifference)})
              </p>
            </div>
            <div className="rounded-lg border border-slate-100 p-3 dark:border-slate-800">
              <p className="text-xs text-slate-500">Diferencia en tarjeta</p>
              <p className={`font-semibold tabular-nums ${differenceColor(cardDifference)}`}>
                {signedMoney(cardDifference)} ({differenceLabel(cardDifference)})
              </p>
            </div>
            <div className="rounded-lg border border-slate-100 p-3 dark:border-slate-800">
              <p className="text-xs text-slate-500">Diferencia en transferencia</p>
              <p className={`font-semibold tabular-nums ${differenceColor(transferDifference)}`}>
                {signedMoney(transferDifference)} ({differenceLabel(transferDifference)})
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/40">
              <p className="text-xs text-slate-500">Diferencia total</p>
              <p className={`text-lg font-bold tabular-nums ${differenceColor(difference)}`}>
                {signedMoney(difference)} ({differenceLabel(difference)})
              </p>
            </div>
          </div>

          <div className="grid gap-3 px-4 pb-4 sm:grid-cols-2">
            <div className="rounded-lg border border-slate-100 p-3 text-xs dark:border-slate-800">
              <p className="text-slate-500">Total contado</p>
              <p className="font-semibold tabular-nums">{formatMoney(countedTotal)}</p>
            </div>
            <div className="rounded-lg border border-slate-100 p-3 text-xs dark:border-slate-800">
              <p className="text-slate-500">Ventas declaradas vs ventas teóricas</p>
              <p className={`font-semibold tabular-nums ${differenceColor(salesDifference)}`}>
                {countsComplete
                  ? `${signedMoney(salesDifference)} (${differenceLabel(salesDifference)})`
                  : "Captura el conteo final para comparar"}
              </p>
            </div>
          </div>

          <div className="px-4 pb-4">
            <label className={labelCls}>
              Observaciones del arqueo (opcional)
              <textarea
                name="observations"
                rows={2}
                placeholder="Ej. faltante de $5, se revisará con el administrador."
                value={cash.observations}
                onChange={(e) => setCashField("observations", e.target.value)}
                className={`${inputCls} mt-1`}
              />
            </label>
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              Un faltante o sobrante no bloquea el cierre: queda registrado para revisión del administrador.
            </p>
          </div>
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
