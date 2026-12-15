"use client";

import { useActionState, useState } from "react";
import { useRouter } from "next/navigation";
import { createUser, deleteUser, type UserFormState } from "@/app/actions/auth";
import type { AdminUser } from "@/app/actions/users";

const emptyState: UserFormState = {};

const inputCls =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100";
const labelCls = "block text-xs font-medium text-slate-500 dark:text-slate-400";

export function UsersPanel({ users, currentUserId }: { users: AdminUser[]; currentUserId: string }) {
  const router = useRouter();
  const [form, setForm] = useState({ name: "", email: "", password: "", role: "EMPLOYEE" });
  const [state, formAction, pending] = useActionState(createUser, emptyState);
  const [deleteState, deleteAction, deletePending] = useActionState(deleteUser, emptyState);

  return (
    <div className="space-y-5">
      <section className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="mb-1 text-sm font-semibold">Crear usuario</h2>
        <p className="mb-4 text-xs text-slate-500 dark:text-slate-400">
          Los empleados creados aquí podrán iniciar sesión en el cierre diario y encargos.
        </p>
        <form
          action={async (formData) => {
            setForm({ name: "", email: "", password: "", role: "EMPLOYEE" });
            await formAction(formData);
            router.refresh();
          }}
          className="grid gap-3 sm:grid-cols-2"
        >
          <label className={labelCls}>
            Nombre
            <input
              name="name"
              placeholder="Ana Torres"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className={`${inputCls} mt-1`}
              required
            />
          </label>
          <label className={labelCls}>
            Correo
            <input
              name="email"
              type="email"
              placeholder="empleado@delicakes.com"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className={`${inputCls} mt-1`}
              required
            />
          </label>
          <label className={labelCls}>
            Contraseña
            <input
              name="password"
              type="password"
              placeholder="Mínimo 4 caracteres"
              minLength={4}
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              className={`${inputCls} mt-1`}
              required
            />
          </label>
          <label className={labelCls}>
            Rol
            <select
              name="role"
              value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value })}
              className={`${inputCls} mt-1`}
            >
              <option value="EMPLOYEE">Empleado</option>
              <option value="ADMIN">Administrador</option>
            </select>
          </label>
          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={pending}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-700 disabled:opacity-50 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-200"
            >
              {pending ? "Creando..." : "Crear usuario"}
            </button>
          </div>
        </form>

        {state.error ? (
          <p className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-400">
            {state.error}
          </p>
        ) : null}
        {state.success ? (
          <p className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-400">
            {state.success}
          </p>
        ) : null}
      </section>

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-200 px-4 py-3 dark:border-slate-800">
          <h2 className="text-sm font-semibold">Usuarios ({users.length})</h2>
        </div>
        {deleteState.error ? (
          <p role="alert" className="border-b border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-400">
            {deleteState.error}
          </p>
        ) : null}
        {deleteState.success ? (
          <p role="status" className="border-b border-emerald-200 bg-emerald-50 px-4 py-2 text-sm text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-400">
            {deleteState.success}
          </p>
        ) : null}
        <div className="overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="px-4 py-2.5 font-medium">Nombre</th>
                <th className="px-4 py-2.5 font-medium">Correo</th>
                <th className="px-4 py-2.5 font-medium">Rol</th>
                <th className="px-4 py-2.5 font-medium">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {users.map((user) => (
                <tr key={user.id} className="border-b border-slate-100 last:border-0 dark:border-slate-800/60">
                  <td className="px-4 py-3 font-medium">{user.name}</td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{user.email}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                        user.role === "ADMIN"
                          ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900"
                          : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                      }`}
                    >
                      {user.role === "ADMIN" ? "Admin" : "Empleado"}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    {user.id === currentUserId ? (
                      <span className="text-xs text-slate-400">Tú</span>
                    ) : (
                      <form
                        action={deleteAction}
                        onSubmit={(event) => {
                          if (!window.confirm(`¿Eliminar al usuario ${user.name}?`)) event.preventDefault();
                        }}
                      >
                        <input type="hidden" name="id" value={user.id} />
                        <button
                          type="submit"
                          disabled={deletePending}
                          className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-medium text-red-600 transition hover:bg-red-50 dark:border-red-900 dark:text-red-400 dark:hover:bg-red-950"
                        >
                          {deletePending ? "Eliminando..." : "Eliminar"}
                        </button>
                      </form>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
