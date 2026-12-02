import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getVerifiedSession } from '@/lib/auth/session';
import { assertSameOrg } from '@/lib/auth/tenant';
import { hasPermission } from '@/lib/config/permissions';
import { fsGetDoc, fsSetDoc, safeDocId } from '@/lib/firebase/hybrid-store';
import { patientService } from '@/lib/firebase/patient-service';
import { listPrescriptionsForPatient, generatePrescriptionHtml } from '@/lib/clinical/prescription-engine';
import { logServerAudit } from '@/lib/telemetry/server-audit-logger';

export interface LabOrderItem {
  id: string;
  testName: string;
  priority: 'routine' | 'urgent';
  status: 'ordered' | 'completed';
  orderedAt: number;
  notes?: string;
}

export interface ScreeningFollowUpItem {
  id: string;
  scale: 'PHQ-9' | 'GAD-7';
  score: number;
  recordedAt: number;
}

interface ClinicalNotesRecord {
  patientId: string;
  orgId: string;
  hpiNotes: string;
  assessmentPlan: string;
  labOrders?: LabOrderItem[];
  screenings?: ScreeningFollowUpItem[];
  updatedAt: number;
  updatedBy: string;
}

const inMemoryClinicalRecords = new Map<string, ClinicalNotesRecord>();

const labOrderSchema = z.object({
  id: z.string().min(1),
  testName: z.string().min(2).max(200),
  priority: z.enum(['routine', 'urgent']),
  status: z.enum(['ordered', 'completed']),
  orderedAt: z.number(),
  notes: z.string().max(500).optional(),
});

const screeningSchema = z.object({
  id: z.string().min(1),
  scale: z.enum(['PHQ-9', 'GAD-7']),
  score: z.number().min(0).max(27),
  recordedAt: z.number(),
});

const updateRecordSchema = z.object({
  hpiNotes: z.string().min(1).max(20000),
  assessmentPlan: z.string().min(1).max(20000),
  labOrders: z.array(labOrderSchema).max(50).optional(),
  screenings: z.array(screeningSchema).max(50).optional(),
});

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getVerifiedSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized: Valid session required.' }, { status: 401 });
  }

  if (!['clinician', 'clinical_director', 'specialist', 'nurse', 'medical_assistant', 'super_admin'].includes(session.role)) {
    return NextResponse.json({ error: 'Forbidden: Clinical role required.' }, { status: 403 });
  }

  const { id: patientId } = await context.params;
  const patient = await patientService.getPatientById(patientId, session.orgId);

  try {
    await assertSameOrg(session, patient?.orgId || session.orgId, patientId);
  } catch (err: unknown) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Forbidden' }, { status: 403 });
  }

  const docKey = safeDocId(session.orgId, patientId);
  const notes =
    inMemoryClinicalRecords.get(docKey) ||
    (await fsGetDoc<ClinicalNotesRecord>('clinical_records', docKey)) ||
    null;

  if (notes) {
    inMemoryClinicalRecords.set(docKey, notes);
  }

  const prescriptions = await listPrescriptionsForPatient(patientId, session.orgId);

  await logServerAudit({
    actorId: session.uid,
    actorRole: session.role,
    orgId: session.orgId,
    action: 'RECORD_VIEWED',
    patientId,
    details: { route: '/api/clinical/records/[id]' },
  });

  return NextResponse.json({
    success: true,
    patient,
    notes,
    prescriptions: prescriptions.map((rx) => ({
      ...rx,
      printableHtml: generatePrescriptionHtml(rx),
    })),
  });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getVerifiedSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized: Valid session required.' }, { status: 401 });
  }

  if (!hasPermission(session.role, 'write_standard_notes')) {
    return NextResponse.json({ error: 'Forbidden: Role lacks write_standard_notes permission.' }, { status: 403 });
  }

  const { id: patientId } = await context.params;

  try {
    const body = await req.json();
    const parsed = updateRecordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid record payload', details: parsed.error.format() }, { status: 400 });
    }

    const patient = await patientService.getPatientById(patientId, session.orgId);
    await assertSameOrg(session, patient?.orgId || session.orgId, patientId);

    const docKey = safeDocId(session.orgId, patientId);
    const existing = inMemoryClinicalRecords.get(docKey);

    const record: ClinicalNotesRecord = {
      patientId,
      orgId: session.orgId,
      hpiNotes: parsed.data.hpiNotes,
      assessmentPlan: parsed.data.assessmentPlan,
      labOrders: parsed.data.labOrders ?? existing?.labOrders ?? [],
      screenings: parsed.data.screenings ?? existing?.screenings ?? [],
      updatedAt: Date.now(),
      updatedBy: session.uid,
    };

    inMemoryClinicalRecords.set(docKey, record);
    await fsSetDoc('clinical_records', docKey, record as unknown as Record<string, unknown>, true);

    await logServerAudit({
      actorId: session.uid,
      actorRole: session.role,
      orgId: session.orgId,
      action: 'GENERATE_SOAP',
      patientId,
      details: {
        actionType: 'CLINICAL_RECORD_UPDATED',
        hpiLength: record.hpiNotes.length,
        labOrdersCount: record.labOrders?.length || 0,
      },
    });

    return NextResponse.json({ success: true, notes: record });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to save clinical record';
    const status = msg.includes('Forbidden') ? 403 : 500;
    return NextResponse.json({ error: msg }, { status });
  }
}
