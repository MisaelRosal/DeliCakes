"use client";

import { useState } from "react";
import { ThemeToggle } from "@/components/theme-toggle";
import { InventoryTable } from "@/app/dashboard/admin/inventory-table";
import { UsersPanel } from "@/app/dashboard/admin/users-panel";
import { ClosuresPanel } from "@/app/dashboard/admin/closures-panel";
import { SpecialOrdersPanel } from "@/app/dashboard/admin/special-orders-panel";
import type { AdminUser } from "@/app/actions/users";
import type { ClosureResultView } from "@/app/actions/closures";
import type { ProductItem } from "@/lib/data";

type SpecialOrderLite = Awaited<
  ReturnType<typeof import("@/app/actions/special-orders").getSpecialOrders>
>[number];

export type AdminTab = "inventario" | "cierres" | "encargos" | "usuarios";

const NAV: Array<{ id: AdminTab; label: string }> = [
  { id: "inventario", label: "Inventario" },
  { id: "cierres", label: "Cierres" },
  { id: "encargos", label: "Encargos" },
  { id: "usuarios", label: "Usuarios" },
];

export function AdminPanel({
  userName,
  currentUserId,
  products,
  specialOrders,
  closures,
  users,
  logoutAction,
}: {
  userName: string;
  currentUserId: string;
  products: ProductItem[];
  specialOrders: SpecialOrderLite[];
  closures: ClosureResultView[];
  users: AdminUser[];
  logoutAction: () => Promise<void>;
}) {
  const [tab, setTab] = useState<AdminTab>("inventario");

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/90 backdrop-blur dark:border-slate-800 dark:bg-slate-900/90">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4">
          <div className="flex items-center gap-3">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 text-sm font-bold text-white dark:bg-white dark:text-slate-900">
              D
            </span>
            <div className="leading-tight">
              <p className="text-sm font-semibold">DeliCakes</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">Administración</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden text-sm text-slate-500 dark:text-slate-400 sm:inline">{userName}</span>
            <ThemeToggle />
            <form action={logoutAction}>
              <button
                type="submit"
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Salir
              </button>
            </form>
          </div>
        </div>
      </header>

      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-6 md:flex-row">
        <nav className="flex shrink-0 gap-1 overflow-x-auto md:w-48 md:flex-col" aria-label="Secciones">
          {NAV.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`whitespace-nowrap rounded-lg px-3 py-2 text-left text-sm font-medium transition ${
                tab === item.id
                  ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900"
                  : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <main className="min-w-0 flex-1">
          {tab === "inventario" ? <InventoryTable products={products} /> : null}
          {tab === "cierres" ? <ClosuresPanel closures={closures} /> : null}
          {tab === "encargos" ? <SpecialOrdersPanel orders={specialOrders} canManage /> : null}
          {tab === "usuarios" ? <UsersPanel users={users} currentUserId={currentUserId} /> : null}
        </main>
      </div>
    </div>
  );
}
