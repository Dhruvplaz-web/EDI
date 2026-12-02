import { NextRequest, NextResponse } from 'next/server';
import {
  createEPrescription,
  generatePrescriptionHtml,
  listPrescriptionsForPatient,
  classifyDrugCategory,
  ConsultMode,
  ConsultType,
  PrescriptionItem,
} from '@/lib/clinical/prescription-engine';
import { getVerifiedSession } from '@/lib/auth/session';
import { assertSameOrg } from '@/lib/auth/tenant';

export async function GET(req: NextRequest) {
  const session = await getVerifiedSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized: Valid session required.' }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const requestedPatientId = searchParams.get('patientId') || session.uid;

  if (session.role === 'patient' || session.role === 'guardian') {
    if (requestedPatientId !== session.uid) {
      return NextResponse.json({ error: 'Forbidden: Patients may only access their own prescriptions.' }, { status: 403 });
    }
  } else if (!['clinician', 'specialist', 'clinical_director', 'nurse', 'medical_assistant', 'super_admin'].includes(session.role)) {
    return NextResponse.json({ error: 'Forbidden: Insufficient permissions.' }, { status: 403 });
  } else {
    try {
      await assertSameOrg(session, session.orgId, requestedPatientId);
    } catch (err: unknown) {
      return NextResponse.json({ error: err instanceof Error ? err.message : 'Forbidden' }, { status: 403 });
    }
  }

  const prescriptions = await listPrescriptionsForPatient(requestedPatientId, session.orgId);
  return NextResponse.json({
    success: true,
    prescriptions: prescriptions.map((rx) => ({
      ...rx,
      printableHtml: generatePrescriptionHtml(rx),
    })),
  });
}

export async function POST(req: NextRequest) {
  try {
    const session = await getVerifiedSession();
    if (!session || !['clinician', 'specialist', 'clinical_director', 'super_admin'].includes(session.role)) {
      return NextResponse.json({ error: 'Unauthorized: Clinician authentication required.' }, { status: 401 });
    }

    const body = await req.json();
    const {
      consultationId,
      consultMode,
      consultType,
      patient,
      diagnosisNotes,
      medications,
      followUpAdvice,
      clinicInfo,
    } = body;

    if (!consultationId || !patient || !diagnosisNotes || !Array.isArray(medications) || medications.length === 0) {
      return NextResponse.json(
        { error: 'consultationId, patient, diagnosisNotes, and at least one medication are required.' },
        { status: 400 }
      );
    }

    // Normalize flexible patient and medication fields safely while preserving statutory classification
    const normalizedPatient = {
      id: String(patient.id || 'PAT-UNKNOWN'),
      name: String(patient.name || 'Confidential Patient'),
      ageYears: Number(patient.ageYears ?? patient.age ?? 30),
      sex: (['male', 'female', 'other'].includes(String(patient.sex ?? patient.gender).toLowerCase())
        ? String(patient.sex ?? patient.gender).toLowerCase()
        : 'other') as 'male' | 'female' | 'other',
      address: patient.address,
    };

    const normalizedMeds: PrescriptionItem[] = medications.map((m: Record<string, unknown>) => {
      const genericName = String(m.genericName || m.name || 'Unspecified Medication');
      return {
        genericName,
        brandName: m.brandName ? String(m.brandName) : undefined,
        dosageForm: (m.dosageForm as PrescriptionItem['dosageForm']) || 'tablet',
        strength: String(m.strength || m.dosage || 'As prescribed'),
        frequency: String(m.frequency || '1-0-0'),
        durationDays: Number(m.durationDays || 14),
        totalQuantity: Number(m.totalQuantity || m.durationDays || 14),
        instructions: m.instructions ? String(m.instructions) : undefined,
        drugCategory: classifyDrugCategory(genericName),
      };
    });

    const rx = await createEPrescription({
      practitionerUid: session.uid,
      consultationId,
      orgId: session.orgId,
      consultMode: (consultMode as ConsultMode) || 'video',
      consultType: (consultType as ConsultType) || 'first_consultation',
      patient: normalizedPatient,
      diagnosisNotes,
      medications: normalizedMeds,
      followUpAdvice,
      clinicInfo,
    });

    const html = generatePrescriptionHtml(rx);

    return NextResponse.json({
      success: true,
      prescription: rx,
      printableHtml: html,
      statutoryTag: 'REQUIRES LAWYER REVIEW • REQUIRES DOCTOR REVIEW',
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Internal server error';
    const status =
      message.includes('UNAUTHORIZED_FOR_PSYCHOLOGISTS') ||
      message.includes('PROHIBITED') ||
      message.includes('PRACTITIONER_NOT_VERIFIED') ||
      message.includes('PRACTITIONER_PROFILE_NOT_FOUND') ||
      message.includes('VIDEO_REQUIRED_FOR_LIST_A')
        ? 403
        : 400;

    return NextResponse.json({ error: message }, { status });
  }
}
