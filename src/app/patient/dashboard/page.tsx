import { getVerifiedSession } from "@/lib/auth/session"
import { hasPermission } from "@/lib/config/permissions"
import { PatientDashboardClient } from "./client"

export default async function PatientDashboardPage({
  searchParams,
}: {
  searchParams?: Promise<{ tab?: string }>
}) {
  const session = await getVerifiedSession()
  const resolvedSearchParams = searchParams ? await searchParams : {}
  const role = session?.role

  const canViewPHR = hasPermission(role, "view_own_phr")

  return (
    <PatientDashboardClient
      role={role}
      canViewPHR={canViewPHR}
      patientUid={session?.uid}
      orgId={session?.orgId}
      initialTab={resolvedSearchParams.tab || "overview"}
    />
  )
}
