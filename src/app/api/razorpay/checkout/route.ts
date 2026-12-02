import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getVerifiedSession } from '@/lib/auth/session';
import { RazorpayPaymentProvider } from '@/lib/payments/razorpay';
import { calculateGst } from '@/lib/payments/gst';
import { logServerAudit } from '@/lib/telemetry/server-audit-logger';

const razorpayCheckoutSchema = z.object({
  tier: z.enum(['starter', 'professional', 'enterprise']),
  seats: z.number().int().min(1).max(10000),
  billingCycle: z.enum(['monthly', 'annual']),
  customerEmail: z.string().email().optional(),
  customerStateCode: z.string().length(2).optional(),
  gstin: z.string().optional(),
});

const razorpayProvider = new RazorpayPaymentProvider();

export async function POST(req: NextRequest) {
  const session = await getVerifiedSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized: Valid session required.' }, { status: 401 });
  }

  if (!['super_admin', 'billing_admin', 'clinic_manager'].includes(session.role)) {
    return NextResponse.json({ error: 'Forbidden: Billing admin privileges required.' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const parsed = razorpayCheckoutSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid Razorpay checkout payload', details: parsed.error.format() }, { status: 400 });
    }

    const sub = await razorpayProvider.createSubscription({
      orgId: session.orgId,
      tier: parsed.data.tier,
      seats: parsed.data.seats,
      billingCycle: parsed.data.billingCycle,
      customerEmail: parsed.data.customerEmail || `${session.uid}@clinic.in`,
      customerGstin: parsed.data.gstin,
      customerStateCode: parsed.data.customerStateCode,
      currency: 'INR',
    });

    const gst = calculateGst({
      amount: sub.amount,
      customerStateCode: parsed.data.customerStateCode || '27',
    });

    await logServerAudit({
      actorId: session.uid,
      actorRole: session.role,
      orgId: session.orgId,
      action: 'RECORD_VIEWED',
      details: {
        actionType: 'RAZORPAY_SUBSCRIPTION_INITIATED',
        subscriptionId: sub.subscriptionId,
        tier: parsed.data.tier,
        seats: parsed.data.seats,
        totalWithGstInr: gst.totalAmount,
      },
    });

    return NextResponse.json({
      success: true,
      subscription: sub,
      gstBreakdown: gst,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Razorpay subscription creation failed' },
      { status: 500 }
    );
  }
}
