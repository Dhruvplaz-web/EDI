import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getVerifiedSession } from '@/lib/auth/session';
import { fsSetDoc, fsQuery } from '@/lib/firebase/hybrid-store';
import { logServerAudit } from '@/lib/telemetry/server-audit-logger';

export interface AppointmentRecord {
  id: string;
  orgId: string;
  patientId: string;
  specialistName: string;
  date: string;
  timeSlot: string;
  roomId: string;
  status: 'scheduled' | 'completed' | 'cancelled';
  createdAt: number;
}

const inMemoryAppointments = new Map<string, AppointmentRecord>();

const createApptSchema = z.object({
  specialistName: z.string().min(2),
  date: z.string().min(4),
  timeSlot: z.string().min(2),
});

export async function GET() {
  const session = await getVerifiedSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const filters: Array<[string, FirebaseFirestore.WhereFilterOp, unknown]> = [['orgId', '==', session.orgId]];
  if (session.role === 'patient' || session.role === 'guardian') {
    filters.push(['patientId', '==', session.uid]);
  }

  const fromDb = await fsQuery<AppointmentRecord>('appointments', filters, {
    orderByField: 'createdAt',
    direction: 'desc',
    limitCount: 50,
  });

  if (fromDb.length > 0) {
    return NextResponse.json({ success: true, appointments: fromDb });
  }

  const fallback = Array.from(inMemoryAppointments.values())
    .filter((a) => a.orgId === session.orgId && (session.role !== 'patient' || a.patientId === session.uid))
    .sort((a, b) => b.createdAt - a.createdAt);

  return NextResponse.json({ success: true, appointments: fallback });
}

export async function POST(req: NextRequest) {
  const session = await getVerifiedSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await req.json();
    const parsed = createApptSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid appointment payload' }, { status: 400 });
    }

    const id = `appt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const roomId = `room-${parsed.data.date.replace(/-/g, '')}-${id.slice(-4)}`;

    const record: AppointmentRecord = {
      id,
      orgId: session.orgId,
      patientId: session.uid,
      specialistName: parsed.data.specialistName,
      date: parsed.data.date,
      timeSlot: parsed.data.timeSlot,
      roomId,
      status: 'scheduled',
      createdAt: Date.now(),
    };

    inMemoryAppointments.set(id, record);
    await fsSetDoc('appointments', id, record as unknown as Record<string, unknown>, true);

    await logServerAudit({
      actorId: session.uid,
      actorRole: session.role,
      orgId: session.orgId,
      action: 'RECORD_VIEWED',
      patientId: session.uid,
      details: { actionType: 'APPOINTMENT_SCHEDULED', appointmentId: id, date: record.date },
    });

    return NextResponse.json({ success: true, appointment: record });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to schedule appointment' },
      { status: 500 }
    );
  }
}
