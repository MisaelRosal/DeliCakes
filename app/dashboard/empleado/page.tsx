import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { logoutAction } from "@/app/actions/auth";
import { getEmployeeProducts } from "@/app/actions/products";
import { getSpecialOrders } from "@/app/actions/special-orders";
import { getClosureFormData } from "@/app/actions/closures";
import { ClosureForm } from "@/app/dashboard/empleado/closure-form";
import { SpecialOrdersPanel } from "@/app/dashboard/admin/special-orders-panel";
import { ThemeToggle } from "@/components/theme-toggle";
import { formatMoney } from "@/lib/data";

export default async function EmpleadoPage({
  searchParams,
}: PageProps<"/dashboard/empleado">) {
  const session = await getSessionUser();
  if (!session) redirect("/login");

  const params = await searchParams;
  const accessDenied = params.error === "access-denied";

  const [products, specialOrders, closureData] = await Promise.all([
    getEmployeeProducts(),
    getSpecialOrders(),
    getClosureFormData(),
  ]);

  return (
    <div className="min-h-screen bg-slate-50 p-4 text-slate-900 dark:bg-slate-950 dark:text-slate-100 md:p-6">
      <div className="mx-auto flex max-w-7xl flex-col gap-6">
        <header className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-900 text-sm font-bold text-white dark:bg-white dark:text-slate-900">
              D
            </span>
            <div>
              <p className="text-sm font-semibold">DeliCakes</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Cierre y encargos · {session.name}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              {session.role === "ADMIN" ? "Administrador" : "Empleado"}
            </span>
            <ThemeToggle />
            <form action={logoutAction}>
              <button className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800">
                Salir
              </button>
            </form>
          </div>
        </header>

        {accessDenied ? (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-400">
            Acceso denegado: tu rol no tiene permiso para entrar al panel de administración.
          </div>
        ) : null}

        <ClosureForm data={closureData} />

        <SpecialOrdersPanel orders={specialOrders} canManage={session.role === "ADMIN"} />

        <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="mb-1 text-sm font-semibold">Catálogo (solo lectura)</h3>
          <p className="mb-4 text-xs text-slate-400">
            Sin costos ni márgenes · rojo = stock bajo
          </p>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {products.map((product) => {
              const low = product.stock <= product.minStock;
              return (
                <div
                  key={product.id}
                  className="flex items-center justify-between rounded-lg border border-slate-100 p-3 dark:border-slate-800"
                >
                  <div>
                    <p className="text-sm font-medium">{product.name}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Mín: {product.minStock} · {formatMoney(product.price)}
                    </p>
                  </div>
                  <span
                    className={
                      low
                        ? "rounded-full bg-red-100 px-2.5 py-1 text-xs font-semibold text-red-700 dark:bg-red-950 dark:text-red-400"
                        : "rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                    }
                  >
                    {product.stock}
                  </span>
                </div>
              );
            })}
            {products.length === 0 ? (
              <p className="text-sm text-slate-400 sm:col-span-2 lg:col-span-3">
                No hay productos en el catálogo.
              </p>
            ) : null}
          </div>
        </section>
      </div>
    </div>
  );
}
