import { getVerifiedSession } from "@/lib/auth/session"
import { hasPermission } from "@/lib/config/permissions"
import { getPractitionerProfileAsync } from "@/lib/clinical/practitioner-registry"
import { TriageBoardClient } from "./client"

export default async function ClinicalQueuePage() {
  const session = await getVerifiedSession()
  const role = session?.role
  const canWriteNotes = hasPermission(role, "write_standard_notes")
  const practitioner = session?.uid ? await getPractitionerProfileAsync(session.uid) : null

  return (
    <div className="flex-1 overflow-auto p-4 lg:p-6">
      <TriageBoardClient
        role={role}
        canWriteNotes={canWriteNotes}
        clinicianUid={session?.uid}
        orgId={session?.orgId}
        clinicianName={practitioner?.name || (session?.uid ? `Clinician (${session.uid})` : "Attending Clinician")}
        clinicianSubtitle={
          practitioner
            ? `${practitioner.medicalCouncil} • Reg: ${practitioner.registrationNumber}`
            : `Org: ${session?.orgId || "org_praxis_demo"}`
        }
      />
    </div>
  )
}
