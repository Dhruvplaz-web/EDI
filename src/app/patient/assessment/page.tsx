import { getVerifiedSession } from '@/lib/auth/session';
import { AssessmentClient } from './client';

export default async function PatientAssessmentPage() {
  const session = await getVerifiedSession();

  return (
    <AssessmentClient
      patientUid={session?.uid || 'PAT-90412'}
      orgId={session?.orgId || 'org_praxis_demo'}
      role={session?.role || 'patient'}
    />
  );
}
