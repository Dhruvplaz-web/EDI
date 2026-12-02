import { getVerifiedSession } from "@/lib/auth/session"
import { hasPermission } from "@/lib/config/permissions"
import { OperationsDashboardClient } from "./client"

export default async function OperationsDashboardPage() {
  const session = await getVerifiedSession()
  const role = session?.role

  const canViewBilling = hasPermission(role, "view_hospital_billing_data")

  return <OperationsDashboardClient role={role} canViewBilling={canViewBilling} />
}
