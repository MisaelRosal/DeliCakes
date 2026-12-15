import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import {
  SESSION_COOKIE_NAME,
  SESSION_MAX_AGE_SECONDS,
  decodeSessionToken,
  encodeSessionToken,
  type SessionRole,
  type SessionUser,
} from "@/lib/session";

export type Role = SessionRole;
export type { SessionUser };

const cookieOptions = {
  httpOnly: true,
  path: "/",
  sameSite: "lax" as const,
  maxAge: SESSION_MAX_AGE_SECONDS,
  secure: process.env.NODE_ENV === "production",
};

export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const cookieStore = await cookies();
  return decodeSessionToken(cookieStore.get(SESSION_COOKIE_NAME)?.value);
});

export async function setSession(user: SessionUser): Promise<void> {
  const token = await encodeSessionToken(user);

  if (!token) {
    throw new Error("AUTH_SECRET no configurado. No se puede iniciar sesión.");
  }

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, cookieOptions);
}

export async function clearSession(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, "", { ...cookieOptions, maxAge: 0 });
}

async function validateSessionUser(user: SessionUser): Promise<SessionUser | null> {
  if (!process.env.DATABASE_URL) return user;

  try {
    const dbUser = await db.user.findUnique({
      where: { id: user.id },
      select: { id: true, email: true, name: true, role: true },
    });

    if (!dbUser) return null;

    return {
      id: dbUser.id,
      email: dbUser.email,
      name: dbUser.name,
      role: dbUser.role === "ADMIN" ? "ADMIN" : "EMPLOYEE",
    };
  } catch {
    // Si la base de datos falla temporalmente, se mantiene la sesión firmada.
    return user;
  }
}

/**
 * Igual que getSessionUser, pero comprueba que el usuario siga existiendo
 * en la base de datos y devuelve sus datos actuales.
 */
export const getValidatedSessionUser = cache(async (): Promise<SessionUser | null> => {
  const user = await getSessionUser();
  if (!user) return null;
  return validateSessionUser(user);
});

export async function requireSession(): Promise<SessionUser> {
  const user = await getValidatedSessionUser();

  if (!user) {
    const signedUser = await getSessionUser();
    redirect(signedUser ? "/login?error=session-expired" : "/login");
  }

  return user;
}

export async function requireRole(role: Role): Promise<SessionUser> {
  const user = await requireSession();

  if (user.role !== role) {
    redirect(
      role === "ADMIN" ? "/dashboard/empleado?error=access-denied" : "/dashboard/admin",
    );
  }

  return user;
}

export async function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, 10);
}
