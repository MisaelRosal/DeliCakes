"use server";

import { requireRole } from "@/lib/auth";
import { db } from "@/lib/db";

export type AdminUser = {
  id: string;
  name: string;
  email: string;
  role: "ADMIN" | "EMPLOYEE";
  createdAt: string;
};

export async function listUsers(): Promise<AdminUser[]> {
  await requireRole("ADMIN");

  if (!process.env.DATABASE_URL) return [];

  try {
    const users = await db.user.findMany({ orderBy: { createdAt: "asc" } });
    return users.map((user) => ({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      createdAt: user.createdAt.toISOString(),
    }));
  } catch {
    return [];
  }
}
