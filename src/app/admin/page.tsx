import { requireStaffContext } from "@/modules/auth/queries";
import { AdminDashboard } from "@/components/dashboard/admin-dashboard";
import { getAdminDashboardData } from "@/modules/dashboard/queries";

export default async function AdminHomePage() {
  await requireStaffContext();
  const data = await getAdminDashboardData();

  return <AdminDashboard data={data} />;
}
