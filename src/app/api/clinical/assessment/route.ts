import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getVerifiedSession } from '@/lib/auth/session';
import { assertSameOrg } from '@/lib/auth/tenant';
import { fsQuery, fsSetDoc, safeDocId } from '@/lib/firebase/hybrid-store';
import { logServerAudit } from '@/lib/telemetry/server-audit-logger';
import {
  synthesizeMultimodalAssessmentReport,
  type MultimodalAssessmentReport,
  type TurnAssessmentInput,
} from '@/lib/telemetry/behavioral-kinesics';

const CLINICAL_ROLES = [
  'clinician',
  'clinical_director',
  'nurse',
  'specialist',
  'medical_assistant',
  'super_admin',
] as const;

const acousticFrameSchema = z.object({
  timestamp: z.number(),
  pitchHz: z.number().min(0).max(1000),
  isVoiced: z.boolean(),
  rmsEnergy: z.number().min(0).max(10),
  jitterPercent: z.number().min(0).max(30),
  shimmerPercent: z.number().min(0).max(50),
  pitchVariance: z.number().min(0).max(300),
  isFlatAffect: z.boolean(),
  acousticStressScore: z.number().min(0).max(10),
  estimatedNoiseFloorRms: z.number().min(0).max(5).default(0.005),
  snrDb: z.number().min(-60).max(120).default(24),
  isLowSNR: z.boolean().default(false),
});

const visionFrameSchema = z.object({
  timestamp: z.number(),
  blendshapes: z.record(z.string(), z.number()),
  headPose: z.object({
    pitchDeg: z.number(),
    yawDeg: z.number(),
    rollDeg: z.number(),
    isPoseCentered: z.boolean(),
  }),
  upperBodyMotionEnergy: z.number().min(0).max(1),
  faceOcclusionRatio: z.number().min(0).max(1),
  landmarksDetected: z.boolean(),
});

const turnSchema = z.object({
  turnIndex: z.number().int().min(0).max(10),
  domain: z.enum([
    'rapport_baseline',
    'mood_energy',
    'anxiety_somatic',
    'cognitive_focus',
    'future_protective',
  ]),
  agentPrompt: z.string().min(1).max(2000),
  transcript: z.string().max(10000),
  promptEndedAtMs: z.number(),
  turnEndedAtMs: z.number(),
  acousticFrames: z.array(acousticFrameSchema).max(1000),
  visionFrames: z.array(visionFrameSchema).max(1000),
});

const createAssessmentSchema = z.object({
  patientId: z.string().min(1).max(120).optional(),
  consentGiven: z.literal(true),
  fastTrackDemo: z.boolean().optional(),
  turns: z.array(turnSchema).min(1).max(6),
});

// In-memory store keyed by `${orgId}:${patientId}` for seamless local/offline continuity
const inMemoryAssessments = new Map<string, MultimodalAssessmentReport[]>();

function getStoreKey(orgId: string, patientId: string): string {
  return `${orgId}:${patientId}`;
}

export async function POST(req: NextRequest) {
  const session = await getVerifiedSession();
  if (!session) {
    return NextResponse.json(
      { error: 'Unauthorized: Valid cryptographically signed session required.' },
      { status: 401 }
    );
  }

  const isPatientRole = session.role === 'patient' || session.role === 'guardian';
  const isClinicalRole = (CLINICAL_ROLES as readonly string[]).includes(session.role);

  if (!isPatientRole && !isClinicalRole) {
    return NextResponse.json(
      { error: 'Forbidden: Insufficient permissions to submit multimodal assessment.' },
      { status: 403 }
    );
  }

  try {
    const body = await req.json();
    const parsed = createAssessmentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid multimodal assessment payload.', details: parsed.error.format() },
        { status: 400 }
      );
    }

    // Derive target patientId strictly from verified session for patients/guardians
    const targetPatientId = isPatientRole
      ? session.uid
      : parsed.data.patientId || session.uid;

    if (isClinicalRole) {
      await assertSameOrg(session, session.orgId, targetPatientId);
    }

    const assessmentId = `ASSESS-${Date.now()}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;

    const report = synthesizeMultimodalAssessmentReport({
      assessmentId,
      patientId: targetPatientId,
      orgId: session.orgId,
      turns: parsed.data.turns as TurnAssessmentInput[],
      fastTrackDemo: parsed.data.fastTrackDemo,
      consentVerified: parsed.data.consentGiven,
      nowMs: Date.now(),
    });

    const storeKey = getStoreKey(session.orgId, targetPatientId);
    const existing = inMemoryAssessments.get(storeKey) || [];
    inMemoryAssessments.set(storeKey, [report, ...existing].slice(0, 20));

    const docId = safeDocId(session.orgId, targetPatientId, assessmentId);
    await fsSetDoc(
      'clinical_assessments',
      docId,
      report as unknown as Record<string, unknown>,
      true
    );

    await logServerAudit({
      actorId: session.uid,
      actorRole: session.role,
      orgId: session.orgId,
      action: 'INTAKE_SUBMITTED',
      patientId: targetPatientId,
      details: {
        type: 'MULTIMODAL_ASSESSMENT',
        assessmentId: report.assessmentId,
        riskStratification: report.riskStratification,
        fusedSeverityScore: report.fusedSeverityScore,
        crisisFlagged: report.crisisFlagged,
        fastTrackDemo: report.fastTrackDemo,
      },
    });

    return NextResponse.json({
      success: true,
      assessment: report,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to synthesize multimodal assessment';
    const status = msg.includes('Forbidden') ? 403 : 500;
    return NextResponse.json({ error: msg }, { status });
  }
}

export async function GET(req: NextRequest) {
  const session = await getVerifiedSession();
  if (!session) {
    return NextResponse.json(
      { error: 'Unauthorized: Valid cryptographically signed session required.' },
      { status: 401 }
    );
  }

  const requestedPatientId = req.nextUrl.searchParams.get('patientId');
  const isPatientRole = session.role === 'patient' || session.role === 'guardian';
  const isClinicalRole = (CLINICAL_ROLES as readonly string[]).includes(session.role);

  if (!isPatientRole && !isClinicalRole) {
    return NextResponse.json(
      { error: 'Forbidden: Role lacks clinical assessment read permission.' },
      { status: 403 }
    );
  }

  if (isPatientRole && requestedPatientId && requestedPatientId !== session.uid) {
    return NextResponse.json(
      { error: 'Forbidden: Patients may only access their own multimodal assessments.' },
      { status: 403 }
    );
  }

  const targetPatientId = isPatientRole ? session.uid : requestedPatientId || session.uid;

  try {
    if (isClinicalRole) {
      await assertSameOrg(session, session.orgId, targetPatientId);
    }

    const storeKey = getStoreKey(session.orgId, targetPatientId);
    const memoryList = inMemoryAssessments.get(storeKey) || [];
    const firestoreList = await fsQuery<MultimodalAssessmentReport>(
      'clinical_assessments',
      [
        ['orgId', '==', session.orgId],
        ['patientId', '==', targetPatientId],
      ],
      { orderByField: 'createdAt', direction: 'desc', limitCount: 10 }
    );

    const dedupedMap = new Map<string, MultimodalAssessmentReport>();
    for (const item of [...memoryList, ...firestoreList]) {
      if (item && item.assessmentId) {
        dedupedMap.set(item.assessmentId, item);
      }
    }

    const assessments = Array.from(dedupedMap.values()).sort((a, b) => b.createdAt - a.createdAt);

    await logServerAudit({
      actorId: session.uid,
      actorRole: session.role,
      orgId: session.orgId,
      action: 'PHI_ACCESS',
      patientId: targetPatientId,
      details: {
        route: '/api/clinical/assessment',
        returnedCount: assessments.length,
      },
    });

    return NextResponse.json({
      success: true,
      assessments,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to load multimodal assessments';
    const status = msg.includes('Forbidden') ? 403 : 500;
    return NextResponse.json({ error: msg }, { status });
  }
}
