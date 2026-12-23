import { redirect } from "next/navigation";
import { getDefaultRouteForRole } from "@/lib/permissions/guards";
import { getCurrentAuthContext } from "@/modules/auth/queries";

export default async function Home() {
  const context = await getCurrentAuthContext();
  if (!context) redirect("/login");
  if (context.profile.status !== "active") redirect("/login?error=account_inactive");
  redirect(getDefaultRouteForRole(context.profile.role));
}
