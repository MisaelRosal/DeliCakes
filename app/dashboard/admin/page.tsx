import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { logoutAction } from "@/app/actions/auth";
import { getAdminProducts } from "@/app/actions/products";
import { getSpecialOrders } from "@/app/actions/special-orders";
import { listClosures } from "@/app/actions/closures";
import { listUsers } from "@/app/actions/users";
import { AdminPanel } from "@/app/dashboard/admin/admin-panel";

export default async function AdminPage() {
  const session = await getSessionUser();
  if (!session) redirect("/login");
  if (session.role !== "ADMIN") redirect("/dashboard/empleado?error=access-denied");

  const [products, specialOrders, closures, users] = await Promise.all([
    getAdminProducts(),
    getSpecialOrders(),
    listClosures(),
    listUsers(),
  ]);

  return (
    <AdminPanel
      userName={session.name}
      currentUserId={session.id}
      products={products}
      specialOrders={specialOrders}
      closures={closures}
      users={users}
      logoutAction={logoutAction}
    />
  );
}
