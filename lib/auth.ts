import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";

export type Role = "ADMIN" | "EMPLOYEE";

export type SessionUser = {
  id: string;
  email: string;
  name: string;
  role: Role;
};

const cookieOptions = {
  httpOnly: true,
  path: "/",
  sameSite: "lax" as const,
};

export function decodeSession(value?: string): SessionUser | null {
  if (!value) return null;

  try {
    const parsed = JSON.parse(value) as Partial<SessionUser>;
    if (!parsed.email || !parsed.role) return null;

    return {
      id: parsed.id ?? "guest",
      email: parsed.email,
      name: parsed.name ?? "Usuario",
      role: parsed.role === "ADMIN" ? "ADMIN" : "EMPLOYEE",
    };
  } catch {
    return null;
  }
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  return decodeSession(cookieStore.get("session")?.value);
}

export async function setSession(user: SessionUser): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set("session", JSON.stringify(user), cookieOptions);
}

export async function clearSession(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete("session");
}

export async function requireSession(): Promise<SessionUser> {
  const user = await getSessionUser();

  if (!user) {
    redirect("/login");
  }

  return user;
}

export async function requireRole(role: Role): Promise<SessionUser> {
  const user = await requireSession();

  if (user.role !== role) {
    redirect(role === "ADMIN" ? "/dashboard/admin" : "/dashboard/empleado");
  }

  if (!process.env.DATABASE_URL) {
    return user;
  }

  try {
    const dbUser = await db.user.findUnique({ where: { id: user.id } });

    if (!dbUser || dbUser.role !== role) {
      redirect(role === "ADMIN" ? "/dashboard/admin" : "/dashboard/empleado");
    }
  } catch (err) {
    if (err && typeof err === "object" && "digest" in err) throw err;
  }

  return user;
}

export async function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, 10);
}
