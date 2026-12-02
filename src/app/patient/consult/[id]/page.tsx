import { getVerifiedSession } from "@/lib/auth/session"
import { PatientConsultClient } from "./client"

export default async function PatientConsultPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await getVerifiedSession()
  const resolvedParams = await params

  return (
    <PatientConsultClient
      consultId={resolvedParams.id}
      patientUid={session?.uid}
      orgId={session?.orgId}
    />
  )
}
