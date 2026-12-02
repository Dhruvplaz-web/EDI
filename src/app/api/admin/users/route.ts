import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getVerifiedSession, RolesList, type UserRole } from '@/lib/auth/session';
import { adminAuth, adminDb } from '@/lib/firebase/server';
import { shouldUseFirestore, fsQuery, fsSetDoc } from '@/lib/firebase/hybrid-store';
import { inviteUserToOrg } from '@/app/actions/signup';
import { logServerAudit } from '@/lib/telemetry/server-audit-logger';

export interface OrgUserItem {
  id: string;
  email: string;
  role: string;
  orgId: string;
  status: string;
  lastLogin: string;
}

const DEMO_USERS: OrgUserItem[] = [
  { id: 'USR-01', email: 'clinician@praxis.in', role: 'clinician', orgId: 'org_praxis_demo', status: 'active', lastLogin: 'Active session' },
  { id: 'USR-02', email: 'nurse@praxis.in', role: 'nurse', orgId: 'org_praxis_demo', status: 'active', lastLogin: '1 hour ago' },
  { id: 'USR-03', email: 'billing@praxis.in', role: 'billing_admin', orgId: 'org_praxis_demo', status: 'active', lastLogin: '4 hours ago' },
  { id: 'USR-04', email: 'patient@praxis.in', role: 'patient', orgId: 'org_praxis_demo', status: 'active', lastLogin: '2 days ago' },
];

const inviteSchema = z.object({
  email: z.string().email(),
  role: z.enum(RolesList),
});

const roleUpdateSchema = z.object({
  uid: z.string().min(1),
  role: z.enum(RolesList),
});

function formatTimestampValue(raw: unknown): string {
  if (!raw) return 'Recently';
  if (typeof raw === 'string') {
    const parsed = Date.parse(raw);
    return Number.isNaN(parsed) ? raw : new Date(parsed).toLocaleDateString('en-IN');
  }
  if (typeof raw === 'number') return new Date(raw).toLocaleDateString('en-IN');
  if (typeof raw === 'object') {
    const obj = raw as { toDate?: () => Date; _seconds?: number; seconds?: number };
    if (typeof obj.toDate === 'function') {
      return obj.toDate().toLocaleDateString('en-IN');
    }
    const sec = obj._seconds ?? obj.seconds;
    if (typeof sec === 'number') {
      return new Date(sec * 1000).toLocaleDateString('en-IN');
    }
  }
  return 'Recently';
}

export async function GET() {
  const session = await getVerifiedSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (!['super_admin', 'it_support', 'clinic_manager'].includes(session.role)) {
    return NextResponse.json({ error: 'Forbidden: Admin access required.' }, { status: 403 });
  }

  const filters: Array<[string, FirebaseFirestore.WhereFilterOp, unknown]> =
    session.role === 'super_admin' ? [] : [['orgId', '==', session.orgId]];

  const stored = await fsQuery<Record<string, unknown>>('users', filters, { limitCount: 100 });
  if (stored.length > 0) {
    const users: OrgUserItem[] = stored.map((u) => {
      const uid = String(u.uid || u.id);
      return {
        id: uid,
        email: String(u.email || u.displayName || `${uid.slice(0, 10)}@praxis.internal`),
        role: String(u.role || 'patient'),
        orgId: String(u.orgId || session.orgId),
        status: u.emailVerified === false ? 'invited' : 'active',
        lastLogin: formatTimestampValue(u.updatedAt || u.createdAt),
      };
    });
    return NextResponse.json({ success: true, users });
  }

  return NextResponse.json({
    success: true,
    users: DEMO_USERS.map((u) => ({ ...u, orgId: session.orgId })),
  });
}

export async function POST(req: NextRequest) {
  const session = await getVerifiedSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (!['super_admin', 'clinic_manager'].includes(session.role)) {
    return NextResponse.json({ error: 'Forbidden: Only super_admin or clinic_manager can invite users.' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const parsed = inviteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid invitation payload' }, { status: 400 });
    }

    const res = await inviteUserToOrg(session, parsed.data.email, parsed.data.role as UserRole);
    if (!res.success) {
      return NextResponse.json({ error: res.error || 'Invite failed' }, { status: 400 });
    }

    await logServerAudit({
      actorId: session.uid,
      actorRole: session.role,
      orgId: session.orgId,
      action: 'RECORD_VIEWED',
      details: { actionType: 'ADMIN_USER_INVITED', email: parsed.data.email, role: parsed.data.role },
    });

    return NextResponse.json({ success: true, inviteToken: res.inviteToken });
  } catch (err: unknown) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Invite failed' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const session = await getVerifiedSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (!['super_admin', 'clinic_manager'].includes(session.role)) {
    return NextResponse.json({ error: 'Forbidden: Role modification requires super_admin or clinic_manager.' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const parsed = roleUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid role update payload' }, { status: 400 });
    }

    if (shouldUseFirestore() && adminDb) {
      await fsSetDoc('users', parsed.data.uid, { role: parsed.data.role, updatedAt: new Date().toISOString() }, true);
    }
    if (adminAuth && process.env.NODE_ENV !== 'test') {
      try {
        await adminAuth.setCustomUserClaims(parsed.data.uid, { role: parsed.data.role, orgId: session.orgId });
      } catch (err) {
        console.warn('[Admin Users] Custom claims update warning:', err instanceof Error ? err.message : err);
      }
    }

    await logServerAudit({
      actorId: session.uid,
      actorRole: session.role,
      orgId: session.orgId,
      action: 'UPDATE_FEATURE_FLAGS',
      details: { actionType: 'USER_ROLE_UPDATED', targetUid: parsed.data.uid, newRole: parsed.data.role },
    });

    return NextResponse.json({ success: true, uid: parsed.data.uid, role: parsed.data.role });
  } catch (err: unknown) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Role update failed' }, { status: 500 });
  }
}
