import { NextRequest, NextResponse } from 'next/server';
import {
  submitDpdpRequest,
  listDpdpRequestsForOrgAsync,
  listDpdpRequestsForPatientAsync,
  updateDpdpRequestStatus,
  processErasureRequest,
  generateDataExportBundle,
  registerNominee,
  DpdpRequestType,
  DpdpRequestStatus,
  NominatedRepresentative,
} from '@/lib/dpdp/data-principal-rights';
import { validateNoAadhaar } from '@/lib/privacy/masking';
import { getVerifiedSession } from '@/lib/auth/session';
import { assertSameOrg } from '@/lib/auth/tenant';

export async function GET(req: NextRequest) {
  const session = await getVerifiedSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized: Valid session required.' }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const orgId = searchParams.get('orgId') || session.orgId;
  const patientId = searchParams.get('patientId');
  const status = searchParams.get('status') as DpdpRequestStatus | null;

  if (session.role === 'patient' || session.role === 'guardian') {
    const targetPatient = patientId || session.uid;
    if (targetPatient !== session.uid) {
      return NextResponse.json({ error: 'Forbidden: Cross-patient DPDP request access denied.' }, { status: 403 });
    }
    const list = await listDpdpRequestsForPatientAsync(targetPatient);
    return NextResponse.json({ success: true, requests: list });
  }

  try {
    await assertSameOrg(session, orgId, patientId || undefined);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Forbidden';
    return NextResponse.json({ error: msg }, { status: 403 });
  }

  if (patientId) {
    const list = (await listDpdpRequestsForPatientAsync(patientId)).filter((r) => r.orgId === orgId);
    return NextResponse.json({ success: true, requests: list });
  }

  const list = await listDpdpRequestsForOrgAsync(orgId, status || undefined);
  return NextResponse.json({ success: true, requests: list });
}

export async function POST(req: NextRequest) {
  try {
    const session = await getVerifiedSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized: Valid session required.' }, { status: 401 });
    }

    const body = await req.json();
    const { patientId: reqPatientId, orgId: reqOrgId, type, details } = body;
    const patientId = reqPatientId || session.uid;
    const orgId = reqOrgId || session.orgId;

    if (!type) {
      return NextResponse.json(
        { error: 'type is required.' },
        { status: 400 }
      );
    }

    if ((session.role === 'patient' || session.role === 'guardian') && patientId !== session.uid) {
      return NextResponse.json({ error: 'Forbidden: Cannot submit DPDP requests for another patient.' }, { status: 403 });
    }

    await assertSameOrg(session, orgId, patientId);

    // Zero-Aadhaar Defense Check
    const aadhaarCheck = validateNoAadhaar(body);
    if (!aadhaarCheck.isValid) {
      return NextResponse.json(
        { error: aadhaarCheck.error, code: 'AADHAAR_PROHIBITED' },
        { status: 400 }
      );
    }

    // Special Handling: Right to Access / Machine-readable Data Export
    if (type === 'access_export') {
      const exportBundle = await generateDataExportBundle(patientId, orgId);
      const request = await submitDpdpRequest({
        patientId,
        orgId,
        type: 'access_export',
        details: { exportGenerated: true, ...details },
      });
      return NextResponse.json({
        success: true,
        request,
        exportBundle,
      });
    }

    // Special Handling: Right to Erasure with Statutory Legal Hold Check
    if (type === 'erasure') {
      const erasureResult = await processErasureRequest({ patientId, orgId });
      const request = await submitDpdpRequest({
        patientId,
        orgId,
        type: 'erasure',
        details: { ...details, ...erasureResult },
      });
      return NextResponse.json({
        success: true,
        request,
        erasureResult,
      });
    }

    // Special Handling: Nominated Representative Registration
    if (type === 'nominee') {
      const nominee = await registerNominee({
        patientId,
        orgId,
        nominee: details as NominatedRepresentative,
      });
      const request = await submitDpdpRequest({
        patientId,
        orgId,
        type: 'nominee',
        details: { nomineeRegistered: true, nomineeName: nominee.name },
      });
      return NextResponse.json({
        success: true,
        request,
        nominee,
      });
    }

    // Standard Request (Correction, Grievance)
    const request = await submitDpdpRequest({
      patientId,
      orgId,
      type: type as DpdpRequestType,
      details: details || {},
    });

    return NextResponse.json({ success: true, request });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Internal server error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await getVerifiedSession();
    if (!session || !['super_admin', 'clinic_manager', 'compliance_officer'].includes(session.role)) {
      return NextResponse.json(
        { error: 'Unauthorized: Only clinical administrators can update DPDP request status.' },
        { status: 403 }
      );
    }

    const body = await req.json();
    const { requestId, status, resolutionNotes } = body;

    if (!requestId || !status) {
      return NextResponse.json(
        { error: 'requestId and status are required.' },
        { status: 400 }
      );
    }

    const updated = await updateDpdpRequestStatus({
      requestId,
      actorId: session.uid,
      actorRole: session.role,
      status: status as DpdpRequestStatus,
      resolutionNotes,
    });

    if (!updated) {
      return NextResponse.json({ error: 'Request not found.' }, { status: 404 });
    }

    return NextResponse.json({ success: true, request: updated });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Internal server error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
