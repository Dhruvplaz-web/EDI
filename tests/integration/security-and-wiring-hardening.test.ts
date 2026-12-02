import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NextRequest } from 'next/server';
import { proxy } from '@/proxy';
import { createSignedSessionToken } from '@/lib/auth/session';
import { GET as consentGET, POST as consentPOST, DELETE as consentDELETE } from '@/app/api/dpdp/consent/route';
import { GET as rightsGET, POST as rightsPOST } from '@/app/api/dpdp/rights/route';
import { GET as practitionerGET, POST as practitionerPOST, PATCH as practitionerPATCH } from '@/app/api/clinical/practitioner/route';
import { GET as prescriptionsGET, POST as prescriptionsPOST } from '@/app/api/clinical/prescriptions/route';
import { GET as recordGET, PATCH as recordPATCH } from '@/app/api/clinical/records/[id]/route';
import { POST as sosPOST } from '@/app/api/crisis/sos/route';
import { GET as appointmentsGET, POST as appointmentsPOST } from '@/app/api/appointments/route';
import { POST as razorpayCheckoutPOST } from '@/app/api/razorpay/checkout/route';
import { POST as auditLogPOST } from '@/app/api/audit/log/route';
import { AcousticSignalAnalyzer } from '@/lib/telemetry/acoustic-analyzer';

let currentMockCookies: Record<string, string> = {};

vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) => {
      const val = currentMockCookies[name];
      return val !== undefined ? { value: val } : undefined;
    },
    set: vi.fn(),
    delete: vi.fn(),
  }),
}));

async function authenticateAs(uid: string, role: 'patient' | 'clinician' | 'billing_admin' | 'super_admin', orgId = 'org_alpha') {
  const token = await createSignedSessionToken({ uid, role, orgId });
  currentMockCookies = { session: token };
  return token;
}

describe('Security, IDOR, API Wiring & DSP Hardening', () => {
  const originalCronSecret = process.env.CRON_SECRET;

  beforeEach(() => {
    currentMockCookies = {};
    process.env.CRON_SECRET = 'test_cron_secret_32_bytes_minimum_value';
  });

  afterEach(() => {
    process.env.CRON_SECRET = originalCronSecret;
  });

  describe('Middleware Proxy Fail-Closed Boundaries', () => {
    it('blocks unauthenticated requests to /api/dpdp/consent and /api/dpdp/rights with 401', async () => {
      const resConsent = await proxy(new NextRequest('https://praxis-ai.health/api/dpdp/consent'));
      const resRights = await proxy(new NextRequest('https://praxis-ai.health/api/dpdp/rights'));
      expect(resConsent.status).toBe(401);
      expect(resRights.status).toBe(401);
    });

    it('rejects /api/cron/* without valid Bearer CRON_SECRET and allows matching Bearer token', async () => {
      const missingRes = await proxy(new NextRequest('https://praxis-ai.health/api/cron/retention'));
      expect(missingRes.status).toBe(401);

      const wrongRes = await proxy(
        new NextRequest('https://praxis-ai.health/api/cron/retention', {
          headers: { authorization: 'Bearer wrong_secret' },
        })
      );
      expect(wrongRes.status).toBe(401);

      const validRes = await proxy(
        new NextRequest('https://praxis-ai.health/api/cron/audit-export', {
          headers: { authorization: `Bearer ${process.env.CRON_SECRET}` },
        })
      );
      expect(validRes.status).toBe(200);
    });
  });

  describe('DPDP Consent & Data Principal Rights IDOR Enforcement', () => {
    it('rejects unauthenticated GET requests with 401', async () => {
      const res1 = await consentGET(new NextRequest('https://localhost/api/dpdp/consent?patientId=pat_1'));
      const res2 = await rightsGET(new NextRequest('https://localhost/api/dpdp/rights?patientId=pat_1'));
      expect(res1.status).toBe(401);
      expect(res2.status).toBe(401);
    });

    it('blocks cross-patient consent/rights access (IDOR) and supports self access + export + withdrawal', async () => {
      await authenticateAs('pat_alice', 'patient', 'org_alpha');

      const idorConsent = await consentGET(
        new NextRequest('https://localhost/api/dpdp/consent?patientId=pat_bob&orgId=org_alpha')
      );
      expect(idorConsent.status).toBe(403);

      const idorRights = await rightsGET(
        new NextRequest('https://localhost/api/dpdp/rights?patientId=pat_bob&orgId=org_alpha')
      );
      expect(idorRights.status).toBe(403);

      const grantRes = await consentPOST(
        new NextRequest('https://localhost/api/dpdp/consent', {
          method: 'POST',
          body: JSON.stringify({
            patientId: 'pat_alice',
            orgId: 'org_alpha',
            purposes: ['telehealth_video', 'ai_clinical_documentation'],
            language: 'hi',
          }),
        })
      );
      expect(grantRes.status).toBe(200);

      const exportRes = await rightsPOST(
        new NextRequest('https://localhost/api/dpdp/rights', {
          method: 'POST',
          body: JSON.stringify({
            patientId: 'pat_alice',
            orgId: 'org_alpha',
            type: 'access_export',
          }),
        })
      );
      const exportJson = await exportRes.json();
      expect(exportRes.status).toBe(200);
      expect(exportJson.exportBundle.patientId).toBe('pat_alice');
      expect(exportJson.exportBundle.exportContents.activeConsents?.[0]?.language).toBe('hi');

      const revokeRes = await consentDELETE(
        new NextRequest('https://localhost/api/dpdp/consent', {
          method: 'DELETE',
          body: JSON.stringify({ patientId: 'pat_alice', orgId: 'org_alpha' }),
        })
      );
      expect(revokeRes.status).toBe(200);
    });
  });

  describe('Practitioner Registry, HMAC E-Prescriptions & Clinical Records', () => {
    it('enforces org isolation on practitioner profiles and issues HMAC-SHA256 signed e-prescriptions', async () => {
      await authenticateAs('doc_alpha_1', 'clinician', 'org_alpha');

      const regRes = await practitionerPOST(
        new NextRequest('https://localhost/api/clinical/practitioner', {
          method: 'POST',
          body: JSON.stringify({
            name: 'Dr. Ananya Deshmukh',
            email: 'ananya@clinic.in',
            practitionerType: 'psychiatrist',
            registrationNumber: 'MMC-2020-54321',
            medicalCouncil: 'Maharashtra Medical Council',
            registrationYear: 2020,
          }),
        })
      );
      expect(regRes.status).toBe(200);

      await authenticateAs('admin_alpha', 'super_admin', 'org_alpha');
      const verifyRes = await practitionerPATCH(
        new NextRequest('https://localhost/api/clinical/practitioner', {
          method: 'PATCH',
          body: JSON.stringify({ practitionerUid: 'doc_alpha_1', status: 'verified' }),
        })
      );
      expect(verifyRes.status).toBe(200);

      // Cross-tenant clinician cannot inspect doc_alpha_1 profile
      await authenticateAs('doc_beta', 'clinician', 'org_beta');
      const crossOrgRes = await practitionerGET(
        new NextRequest('https://localhost/api/clinical/practitioner?uid=doc_alpha_1')
      );
      expect(crossOrgRes.status).toBe(403);

      // Verified psychiatrist issues prescription
      await authenticateAs('doc_alpha_1', 'clinician', 'org_alpha');
      const rxRes = await prescriptionsPOST(
        new NextRequest('https://localhost/api/clinical/prescriptions', {
          method: 'POST',
          body: JSON.stringify({
            consultationId: 'consult_rx_01',
            consultMode: 'video',
            consultType: 'follow_up',
            patient: { id: 'pat_rx_1', name: 'Rohan Kulkarni', ageYears: 31, sex: 'male' },
            diagnosisNotes: 'Generalized Anxiety Disorder - follow-up stable',
            medications: [
              {
                genericName: 'Escitalopram',
                dosageForm: 'tablet',
                strength: '10 mg',
                frequency: '1-0-0',
                durationDays: 30,
                totalQuantity: 30,
              },
            ],
          }),
        })
      );
      const rxJson = await rxRes.json();
      expect(rxRes.status).toBe(200);
      expect(rxJson.prescription.digitalSignatureHash).toMatch(/^HMAC-SHA256:[a-f0-9]{24}$/);
      expect(rxJson.printableHtml).toContain('MMC-2020-54321');

      // Patient retrieves only their own prescriptions
      await authenticateAs('pat_rx_1', 'patient', 'org_alpha');
      const patListRes = await prescriptionsGET(
        new NextRequest('https://localhost/api/clinical/prescriptions?patientId=pat_rx_1')
      );
      const patListJson = await patListRes.json();
      expect(patListRes.status).toBe(200);
      expect(patListJson.prescriptions).toHaveLength(1);

      const patIdorRes = await prescriptionsGET(
        new NextRequest('https://localhost/api/clinical/prescriptions?patientId=pat_other')
      );
      expect(patIdorRes.status).toBe(403);
    });

    it('persists clinical record edits via PATCH /api/clinical/records/[id] and blocks patient role', async () => {
      await authenticateAs('pat_rec_1', 'patient', 'org_alpha');
      const patDenied = await recordGET(new NextRequest('https://localhost/api/clinical/records/pat_rec_1'), {
        params: Promise.resolve({ id: 'pat_rec_1' }),
      });
      expect(patDenied.status).toBe(403);

      await authenticateAs('doc_alpha_1', 'clinician', 'org_alpha');
      const patchRes = await recordPATCH(
        new NextRequest('https://localhost/api/clinical/records/pat_rec_1', {
          method: 'PATCH',
          body: JSON.stringify({
            hpiNotes: 'Patient reports improved sleep latency after CBT-I week 2.',
            assessmentPlan: 'Continue CBT-I sleep restriction and follow-up in 14 days.',
          }),
        }),
        { params: Promise.resolve({ id: 'pat_rec_1' }) }
      );
      expect(patchRes.status).toBe(200);

      const getRes = await recordGET(new NextRequest('https://localhost/api/clinical/records/pat_rec_1'), {
        params: Promise.resolve({ id: 'pat_rec_1' }),
      });
      const getJson = await getRes.json();
      expect(getRes.status).toBe(200);
      expect(getJson.notes?.hpiNotes).toContain('improved sleep latency');
    });
  });

  describe('Crisis SOS, Appointments, Razorpay Checkout & Audit Log APIs', () => {
    it('returns verified India helplines on unauthenticated SOS and persists authenticated escalation', async () => {
      const unauthSos = await sosPOST(new NextRequest('https://localhost/api/crisis/sos', { method: 'POST' }));
      const unauthJson = await unauthSos.json();
      expect(unauthSos.status).toBe(401);
      expect(
        Array.isArray(unauthJson.helplines) &&
          unauthJson.helplines.some((h: { number: string }) => h.number.includes('14416'))
      ).toBe(true);

      await authenticateAs('pat_sos', 'patient', 'org_alpha');
      const authSos = await sosPOST(
        new NextRequest('https://localhost/api/crisis/sos', {
          method: 'POST',
          body: JSON.stringify({ patientName: 'Aarav' }),
        })
      );
      const authJson = await authSos.json();
      expect(authSos.status).toBe(200);
      expect(authJson.triageScore).toBe(10);
      expect(authJson.sosId).toMatch(/^sos_/);
    });

    it('creates and queries patient appointments via /api/appointments', async () => {
      await authenticateAs('pat_appt_1', 'patient', 'org_alpha');

      const createRes = await appointmentsPOST(
        new NextRequest('https://localhost/api/appointments', {
          method: 'POST',
          body: JSON.stringify({
            specialistName: 'Dr. Meera Iyer',
            date: '2026-12-01',
            timeSlot: '11:30 AM',
          }),
        })
      );
      expect(createRes.status).toBe(200);

      const listRes = await appointmentsGET();
      const listJson = await listRes.json();
      expect(listRes.status).toBe(200);
      expect(listJson.appointments.some((a: { specialistName: string }) => a.specialistName === 'Dr. Meera Iyer')).toBe(true);
    });

    it('enforces billing role and computes GST breakdown on /api/razorpay/checkout', async () => {
      await authenticateAs('doc_alpha_1', 'clinician', 'org_alpha');
      const forbiddenRes = await razorpayCheckoutPOST(
        new NextRequest('https://localhost/api/razorpay/checkout', {
          method: 'POST',
          body: JSON.stringify({ tier: 'professional', seats: 5, billingCycle: 'monthly' }),
        })
      );
      expect(forbiddenRes.status).toBe(403);

      await authenticateAs('bill_1', 'billing_admin', 'org_alpha');
      const okRes = await razorpayCheckoutPOST(
        new NextRequest('https://localhost/api/razorpay/checkout', {
          method: 'POST',
          body: JSON.stringify({
            tier: 'professional',
            seats: 5,
            billingCycle: 'monthly',
            customerStateCode: '27',
          }),
        })
      );
      const okJson = await okRes.json();
      expect(okRes.status).toBe(200);
      expect(okJson.subscription.currency).toBe('INR');
      expect(okJson.gstBreakdown.supplyType).toBe('INTRA_STATE');
      expect(okJson.gstBreakdown.totalAmount).toBeGreaterThan(okJson.gstBreakdown.subtotal);
    });

    it('records hash-chained server audit events from /api/audit/log', async () => {
      const unauthAudit = await auditLogPOST(
        new NextRequest('https://localhost/api/audit/log', {
          method: 'POST',
          body: JSON.stringify({ action: 'VIEW_RECORD', patientId: 'pat_1' }),
        })
      );
      expect(unauthAudit.status).toBe(401);

      await authenticateAs('doc_alpha_1', 'clinician', 'org_alpha');
      const okAudit = await auditLogPOST(
        new NextRequest('https://localhost/api/audit/log', {
          method: 'POST',
          body: JSON.stringify({ action: 'SAVE_SOAP_NOTE', patientId: 'pat_1', details: 'Signed SOAP note' }),
        })
      );
      const okJson = await okAudit.json();
      expect(okAudit.status).toBe(200);
      expect(okJson.recordHash).toMatch(/^[a-f0-9]{64}$/);
    });
  });

  describe('DSP Safety Invariants', () => {
    it('never returns NaN from detectPitchYIN on constant DC or zero-energy frames', () => {
      const analyzer = new AcousticSignalAnalyzer(48000);
      const dcFrame = new Float32Array(2048).fill(0.25);
      const zeroFrame = new Float32Array(2048).fill(0);

      const dcPitch = analyzer.detectPitchYIN(dcFrame);
      const zeroPitch = analyzer.detectPitchYIN(zeroFrame);

      expect(Number.isNaN(dcPitch)).toBe(false);
      expect(Number.isNaN(zeroPitch)).toBe(false);
      expect(dcPitch).toBe(0);
      expect(zeroPitch).toBe(0);
    });
  });
});
