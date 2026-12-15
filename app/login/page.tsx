import { redirect } from "next/navigation";
import { getValidatedSessionUser } from "@/lib/auth";
import { LoginForm } from "@/app/login/login-form";

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const session = await getValidatedSessionUser();

  if (session) {
    redirect(session.role === "ADMIN" ? "/dashboard/admin" : "/dashboard/empleado");
  }

  const params = await searchParams;

  return <LoginForm expired={params.error === "session-expired"} />;
}
