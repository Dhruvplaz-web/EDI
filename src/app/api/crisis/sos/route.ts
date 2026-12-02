import { NextRequest, NextResponse } from 'next/server';
import { getVerifiedSession } from '@/lib/auth/session';
import { adminDb } from '@/lib/firebase/server';
import { shouldUseFirestore, fsSetDoc } from '@/lib/firebase/hybrid-store';
import { VERIFIED_INDIA_HELPLINES, MHA_PATIENT_RIGHTS } from '@/lib/clinical/emergency-workflow';
import { logServerAudit } from '@/lib/telemetry/server-audit-logger';

export async function POST(req: NextRequest) {
  const session = await getVerifiedSession();
  if (!session) {
    return NextResponse.json(
      {
        error: 'Unauthorized: Valid session required.',
        helplines: VERIFIED_INDIA_HELPLINES,
      },
      { status: 401 }
    );
  }

  try {
    const body = await req.json().catch(() => ({}));
    const patientName = typeof body.patientName === 'string' && body.patientName.trim() ? body.patientName.trim() : 'Patient';
    const patientId = session.role === 'patient' || session.role === 'guardian' ? session.uid : String(body.patientId || session.uid);

    const sosId = `sos_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const intakePayload = {
      id: sosId,
      orgId: session.orgId,
      patientId,
      patientName,
      baselineSeverityScore: 10.0,
      symptoms: 'URGENT CRISIS SOS PANIC BUTTON TRIGGERED',
      medicationChanges: 'no',
      status: 'urgent_escalation',
      timestamp: Date.now(),
      submittedAt: new Date().toISOString(),
    };

    if (shouldUseFirestore() && adminDb) {
      await fsSetDoc('intakes', sosId, intakePayload, true);
    }

    await logServerAudit({
      actorId: session.uid,
      actorRole: session.role,
      orgId: session.orgId,
      action: 'EMERGENCY_BREAK_GLASS_ACTIVATED',
      patientId,
      details: {
        sosId,
        note: 'MHA 2017 § 19 Confidential Crisis Escalation Triggered',
      },
    });

    return NextResponse.json({
      success: true,
      sosId,
      triageScore: 10.0,
      helplines: VERIFIED_INDIA_HELPLINES,
      mhaRightsNotice: MHA_PATIENT_RIGHTS.en.rights[0]?.detail || MHA_PATIENT_RIGHTS.en.title,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to dispatch crisis alert';
    return NextResponse.json(
      { error: message, helplines: VERIFIED_INDIA_HELPLINES },
      { status: 500 }
    );
  }
}
