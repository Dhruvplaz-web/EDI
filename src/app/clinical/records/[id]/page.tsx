import { getVerifiedSession } from "@/lib/auth/session"
import { hasPermission } from "@/lib/config/permissions"
import { ClinicalRecordClient } from "./client"

export default async function ClinicalRecordPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await getVerifiedSession()
  const role = session?.role
  const resolvedParams = await params

  const canWriteNotes = hasPermission(role, "write_standard_notes")
  const canPrescribe = hasPermission(role, "prescribe_standard_medication")
  const canOrderLabs = hasPermission(role, "order_diagnostics")

  return (
    <ClinicalRecordClient
      patientId={resolvedParams.id}
      orgId={session?.orgId}
      canWriteNotes={canWriteNotes}
      canPrescribe={canPrescribe}
      canOrderLabs={canOrderLabs}
    />
  )
}
