import { getVerifiedSession } from "@/lib/auth/session"
import { hasPermission } from "@/lib/config/permissions"
import { getPractitionerProfileAsync } from "@/lib/clinical/practitioner-registry"
import { getOrgFeatureFlags } from "@/lib/config/feature-flags"
import { ClinicalConsultClient } from "./client"

export default async function ClinicalConsultPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams?: Promise<{ tab?: string }>;
}) {
  const session = await getVerifiedSession()
  const role = session?.role
  const [resolvedParams, resolvedSearchParams] = await Promise.all([
    params,
    searchParams ?? Promise.resolve({} as { tab?: string }),
  ])

  const [practitioner, orgFlags] = await Promise.all([
    session?.uid ? getPractitionerProfileAsync(session.uid) : Promise.resolve(null),
    session?.orgId ? getOrgFeatureFlags(session.orgId) : Promise.resolve(null),
  ])

  const canWriteNotes = hasPermission(role, "write_standard_notes")
  const canPrescribe = hasPermission(role, "prescribe_standard_medication") && practitioner?.practitionerType !== "clinical_psychologist"

  return (
    <ClinicalConsultClient
      patientId={resolvedParams.id}
      canWriteNotes={canWriteNotes}
      canPrescribe={canPrescribe}
      initialTab={resolvedSearchParams.tab || "consult"}
      sessionUser={{
        uid: session?.uid || "clinician_unauthenticated",
        role: session?.role || "clinician",
        orgId: session?.orgId || "org_praxis_demo",
        name: practitioner?.name || (session?.uid ? `Clinician (${session.uid})` : "Attending Clinician"),
        subtitle: practitioner
          ? `${practitioner.medicalCouncil} • Reg: ${practitioner.registrationNumber}`
          : `${session?.role || "clinician"} • Org: ${session?.orgId || "org_praxis_demo"}`,
      }}
      orgFeatureFlags={orgFlags || undefined}
    />
  )
}
