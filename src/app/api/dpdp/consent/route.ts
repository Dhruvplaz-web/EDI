import { NextRequest, NextResponse } from 'next/server';
import { 
  recordPatientConsent, 
  revokePatientConsent, 
  getStoredConsent, 
  ConsentPurpose,
  SupportedLanguage 
} from '@/lib/consent/consent-store';
import { validateNoAadhaar } from '@/lib/privacy/masking';
import { canMinorParticipateInConsult } from '@/lib/dpdp/guardian-consent';
import { getVerifiedSession } from '@/lib/auth/session';
import { assertSameOrg } from '@/lib/auth/tenant';

export async function GET(req: NextRequest) {
  const session = await getVerifiedSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized: Valid session required.' }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const patientId = searchParams.get('patientId') || session.uid;
  const orgId = searchParams.get('orgId') || session.orgId;

  if ((session.role === 'patient' || session.role === 'guardian') && patientId !== session.uid) {
    return NextResponse.json({ error: 'Forbidden: Patients can only access their own consent record.' }, { status: 403 });
  }

  try {
    await assertSameOrg(session, orgId, patientId);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Forbidden';
    return NextResponse.json({ error: msg }, { status: 403 });
  }

  const record = await getStoredConsent(patientId, orgId);
  return NextResponse.json({ success: true, consent: record });
}

export async function POST(req: NextRequest) {
  try {
    const session = await getVerifiedSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized: Valid session required.' }, { status: 401 });
    }

    const body = await req.json();
    const { patientId: reqPatientId, orgId: reqOrgId, purposes, language, guardianConsent, isMinor } = body;
    const patientId = reqPatientId || session.uid;
    const orgId = reqOrgId || session.orgId;

    if ((session.role === 'patient' || session.role === 'guardian') && patientId !== session.uid) {
      return NextResponse.json({ error: 'Forbidden: Cannot record consent for another patient.' }, { status: 403 });
    }

    await assertSameOrg(session, orgId, patientId);

    // Data Minimization Check: Prohibit Aadhaar numbers in any input payload
    const aadhaarCheck = validateNoAadhaar(body);
    if (!aadhaarCheck.isValid) {
      return NextResponse.json(
        { error: aadhaarCheck.error, code: 'AADHAAR_PROHIBITED' },
        { status: 400 }
      );
    }

    // Minor Protection Check: Verify guardian consent under DPDP § 9
    if (isMinor) {
      const minorCheck = canMinorParticipateInConsult({
        isMinor: true,
        hasVerifiedGuardian: Boolean(guardianConsent?.guardianId),
        guardianConsentActive: Boolean(guardianConsent?.verifiedAt),
      });

      if (!minorCheck.allowed) {
        return NextResponse.json(
          { error: minorCheck.reason, code: 'GUARDIAN_CONSENT_REQUIRED' },
          { status: 403 }
        );
      }
    }

    // Persist itemized consent
    const record = await recordPatientConsent({
      patientId,
      orgId,
      purposes,
      language: language as SupportedLanguage,
      guardianConsent,
      isMinor: Boolean(isMinor),
    });

    return NextResponse.json({ success: true, consent: record });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Internal server error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const session = await getVerifiedSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized: Valid session required.' }, { status: 401 });
    }

    const body = await req.json();
    const { patientId: reqPatientId, orgId: reqOrgId, purposesToWithdraw } = body;
    const patientId = reqPatientId || session.uid;
    const orgId = reqOrgId || session.orgId;

    if ((session.role === 'patient' || session.role === 'guardian') && patientId !== session.uid) {
      return NextResponse.json({ error: 'Forbidden: Cannot withdraw consent for another patient.' }, { status: 403 });
    }

    await assertSameOrg(session, orgId, patientId);

    await revokePatientConsent(
      patientId, 
      orgId, 
      purposesToWithdraw as ConsentPurpose[] | undefined
    );

    return NextResponse.json({
      success: true,
      message: 'Consent successfully withdrawn under DPDP Act § 6(4). Processing halted immediately.',
      withdrawnAt: new Date().toISOString(),
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Internal server error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
