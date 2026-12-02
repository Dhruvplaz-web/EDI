import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getVerifiedSession } from '@/lib/auth/session';
import { logServerAudit, type AuditAction } from '@/lib/telemetry/server-audit-logger';

const CLIENT_TO_SERVER_ACTION: Record<string, AuditAction> = {
  VIEW_RECORD: 'RECORD_VIEWED',
  EXPORT_TELEMETRY: 'EXPORT_DATA',
  ISSUE_PRESCRIPTION: 'RECORD_VIEWED',
  DISPATCH_EMS: 'EMERGENCY_BREAK_GLASS_ACTIVATED',
  PEER_INVITE: 'RECORD_VIEWED',
  SAVE_SOAP_NOTE: 'GENERATE_SOAP',
  GENERATE_AI_SCRIBE: 'GENERATE_SOAP',
  MASKING_ALERT_ACK: 'PHI_ACCESS',
};

const clientAuditSchema = z.object({
  action: z.string().min(1),
  patientId: z.string().optional(),
  details: z.union([z.string().max(1000), z.record(z.string(), z.unknown())]).optional(),
});

export async function POST(req: NextRequest) {
  const session = await getVerifiedSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await req.json();
    const parsed = clientAuditSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid audit payload' }, { status: 400 });
    }

    const mappedAction = CLIENT_TO_SERVER_ACTION[parsed.data.action] || 'PHI_ACCESS';

    // Always derive actorId, actorRole, and orgId strictly from verified session
    const record = await logServerAudit({
      actorId: session.uid,
      actorRole: session.role,
      orgId: session.orgId,
      action: mappedAction,
      patientId: parsed.data.patientId,
      details: {
        clientEvent: parsed.data.action,
        summary: parsed.data.details,
      },
    });

    return NextResponse.json({ success: true, recordHash: record.recordHash });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to log audit event';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
