import { getVerifiedSession } from "@/lib/auth/session"
import { hasPermission } from "@/lib/config/permissions"
import { AdminUsersClient } from "./client"

export default async function AdminUsersPage() {
  const session = await getVerifiedSession()
  const role = session?.role

  const canManageRoles = hasPermission(role, "manage_rbac_assignments")
  const canViewLogs = hasPermission(role, "view_system_audit_logs")

  return <AdminUsersClient canManageRoles={canManageRoles} canViewLogs={canViewLogs} />
}
