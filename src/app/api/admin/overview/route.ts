import { NextResponse } from 'next/server';
import { getVerifiedSession } from '@/lib/auth/session';
import { shouldUseFirestore, fsQuery } from '@/lib/firebase/hybrid-store';
import { adminDb } from '@/lib/firebase/server';
import { getAuditLogsForTesting, logServerAudit, type ServerAuditLogEntry } from '@/lib/telemetry/server-audit-logger';

export async function GET() {
  const session = await getVerifiedSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (!['super_admin', 'it_support', 'clinic_manager'].includes(session.role)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const orgFilters: Array<[string, FirebaseFirestore.WhereFilterOp, unknown]> =
    session.role === 'super_admin' ? [] : [['orgId', '==', session.orgId]];

  let auditLogs = await fsQuery<ServerAuditLogEntry>('audit_logs', orgFilters, {
    orderByField: 'timestamp',
    direction: 'desc',
    limitCount: 50,
  });

  if (auditLogs.length === 0) {
    auditLogs = getAuditLogsForTesting().slice(-50).reverse();
  }

  const overrides = await fsQuery<Record<string, unknown>>(
    'emergency_overrides',
    session.role === 'super_admin' ? [] : [['targetOrgId', '==', session.orgId]],
    { limitCount: 25 }
  );

  return NextResponse.json({
    success: true,
    auditLogs,
    overrides,
    infrastructure: {
      residencyRegion: process.env.DATA_REGION || 'asia-south1',
      firestoreConnected: shouldUseFirestore(),
    },
  });
}

export async function POST() {
  const session = await getVerifiedSession();
  if (!session || session.role !== 'super_admin') {
    return NextResponse.json({ error: 'Forbidden: super_admin required.' }, { status: 403 });
  }

  let revokedCount = 0;
  if (shouldUseFirestore() && adminDb) {
    try {
      const snap = await adminDb.collection('emergency_overrides').limit(100).get();
      const batch = adminDb.batch();
      for (const docSnap of snap.docs) {
        batch.delete(docSnap.ref);
        revokedCount++;
      }
      if (revokedCount > 0) await batch.commit();
    } catch (err) {
      console.warn('[Admin Overview] Override revoke warning:', err instanceof Error ? err.message : err);
    }
  }

  await logServerAudit({
    actorId: session.uid,
    actorRole: session.role,
    orgId: session.orgId,
    action: 'EMERGENCY_BREAK_GLASS_ACTIVATED',
    details: { actionType: 'FORCE_REVOKE_ALL_OVERRIDES', revokedCount },
  });

  return NextResponse.json({ success: true, revokedCount });
}
