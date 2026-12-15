"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { verifyPassword, setSession, clearSession, requireRole, hashPassword, type Role } from "@/lib/auth";

export type AuthState = { error?: string };

export async function loginAction(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const email = (formData.get("email") ?? "").toString().trim().toLowerCase();
  const password = (formData.get("password") ?? "").toString();

  if (!email || !password) {
    return { error: "Ingresa correo y contraseña." };
  }

  if (!process.env.DATABASE_URL) {
    return { error: "DATABASE_URL no configurado. Revisa tu archivo .env." };
  }

  if (!process.env.AUTH_SECRET) {
    return { error: "AUTH_SECRET no configurado en el servidor. Revisa tu archivo .env." };
  }

  try {
    const user = await db.user.findUnique({ where: { email } });

    if (!user || !(await verifyPassword(password, user.password))) {
      return { error: "Credenciales incorrectas." };
    }

    await setSession({
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role === "ADMIN" ? "ADMIN" : "EMPLOYEE",
    });

    redirect(user.role === "ADMIN" ? "/dashboard/admin" : "/dashboard/empleado");
  } catch (err) {
    if (err && typeof err === "object" && "digest" in err) throw err;
    return { error: "No se pudo conectar a la base de datos. Verifica DATABASE_URL y que PostgreSQL esté activo." };
  }
}

export async function logoutAction(): Promise<void> {
  await clearSession();
  redirect("/login");
}

export type UserFormState = { error?: string; success?: string };

export async function createUser(_prev: UserFormState, formData: FormData): Promise<UserFormState> {
  await requireRole("ADMIN");

  const name = (formData.get("name") ?? "").toString().trim();
  const email = (formData.get("email") ?? "").toString().trim().toLowerCase();
  const password = (formData.get("password") ?? "").toString();
  const role = ((formData.get("role") ?? "EMPLOYEE").toString().toUpperCase() === "ADMIN"
    ? "ADMIN"
    : "EMPLOYEE") as Role;

  if (!name || !email || !password) {
    return { error: "Nombre, correo y contraseña son obligatorios." };
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { error: "Correo con formato inválido." };
  }

  if (password.length < 4) {
    return { error: "La contraseña debe tener al menos 4 caracteres." };
  }

  if (!process.env.DATABASE_URL) {
    return { error: "DATABASE_URL no configurado." };
  }

  const exists = await db.user.findUnique({ where: { email } });
  if (exists) {
    return { error: "Ya existe un usuario con ese correo." };
  }

  await db.user.create({
    data: {
      name,
      email,
      password: await hashPassword(password),
      role,
    },
  });

  revalidatePath("/dashboard/admin");
  return { success: `Usuario ${name} creado correctamente.` };
}

export async function deleteUser(_prev: UserFormState, formData: FormData): Promise<UserFormState> {
  const current = await requireRole("ADMIN");

  const id = (formData.get("id") ?? "").toString();
  if (!id) return { error: "No se encontró el usuario que quieres eliminar." };
  if (id === current.id) return { error: "No puedes eliminar tu propio usuario." };

  if (!process.env.DATABASE_URL) return { error: "DATABASE_URL no configurado." };

  try {
    await db.user.delete({ where: { id } });
  } catch {
    return { error: "No se pudo eliminar el usuario. Puede tener registros asociados." };
  }

  revalidatePath("/dashboard/admin");
  return { success: "Usuario eliminado correctamente." };
}
