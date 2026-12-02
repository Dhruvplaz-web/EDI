import React from 'react';
import Link from 'next/link';
import { Shield, ArrowLeft, CheckCircle2, AlertTriangle, Building2 } from 'lucide-react';
import { ThemeToggle } from '@/components/theme-toggle';

export const metadata = {
  title: 'Sub-Processors & Data Fiduciary Architecture | Praxis AI',
  description: 'Authorized sub-processors, Indian data residency locations, and DPDP Data Processing Agreement (DPA) structure.',
};

const SUBPROCESSORS = [
  {
    name: 'Google Cloud Platform (GCP) India',
    entity: 'Google Cloud India Pvt. Ltd.',
    location: 'Mumbai (asia-south1) & Delhi (asia-south2), India',
    service: 'Database (Cloud Firestore), Object Storage, Cloud Compute, Session Management',
    dpaStatus: 'Direct DPA Executed (India Data Residency Guaranteed)',
    phiRisk: 'Controlled Health Data & Encrypted Consult Metadata',
  },
  {
    name: 'Razorpay Software Private Limited',
    entity: 'Razorpay Software Pvt. Ltd.',
    location: 'Bengaluru, Karnataka, India',
    service: 'INR Subscription Billing, UPI Autopay, e-NACH Mandates, Credit/Debit Cards',
    dpaStatus: 'Merchant DPA Executed (Zero Health Data Transmitted)',
    phiRisk: 'Commercial SaaS Billing Only — No Clinical Data',
  },
  {
    name: 'TRAI DLT SMS & Notification Gateways',
    entity: 'Telecom Regulatory Authority of India (TRAI) Approved DLT Partners',
    location: 'India (Domestic Telecom Infrastructure)',
    service: 'Transactional OTP Delivery & Consult Reminders (Registered DLT Headers)',
    dpaStatus: 'DLT Enterprise Agreement Executed',
    phiRisk: 'Strictly No Clinical Notes or Diagnostic Details in SMS/WhatsApp Text',
  },
  {
    name: 'Functional Error Telemetry (Sentry)',
    entity: 'Functional Error Monitoring Desk',
    location: 'EU / US (Zero PHI Egress via Client-Side Scrubber)',
    service: 'Application Crash & Unhandled Exception Telemetry',
    dpaStatus: 'DPA with Strict PII/PHI Scrubber Active',
    phiRisk: 'All Names, Phones, Emails, Aadhaar, and SOAP Text Redacted Before Egress',
  },
  {
    name: 'Stripe, Inc.',
    entity: 'Stripe Payments Singapore / US',
    location: 'Singapore / USA',
    service: 'Cross-Border International Customer Billing (Non-INR)',
    dpaStatus: 'Standard DPA Executed',
    phiRisk: 'Financial Billing Only — Zero Indian Patient Health Data',
  },
];

export default function SubprocessorsPage() {
  return (
    <div className="min-h-screen bg-background text-foreground font-sans">
      <header className="border-b border-border bg-card/90 backdrop-blur-sm sticky top-0 z-30">
        <div className="max-w-5xl mx-auto px-6 h-14 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors">
            <ArrowLeft className="w-4 h-4" strokeWidth={1.5} />
            <span className="text-[13px] font-medium">Back to Home</span>
          </Link>
          <div className="flex items-center gap-3">
            <div className="hidden sm:flex items-center gap-2">
              <Shield className="w-4 h-4 text-primary" strokeWidth={1.5} />
              <span className="font-medium text-[13px]">Praxis AI Compliance Desk</span>
            </div>
            <ThemeToggle variant="pill" />
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-6 py-12">
        <div className="space-y-4 mb-10">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-accent border border-primary/20 text-accent-foreground text-xs font-medium">
            <Building2 className="w-3.5 h-3.5" strokeWidth={1.5} />
            <span>DPDP Act 2023 § 8 Statutory Transparency</span>
          </div>
          <h1 className="text-[28px] sm:text-[32px] font-medium tracking-[-0.02em] text-foreground">
            Authorized Sub-Processors &amp; Data Architecture
          </h1>
          <p className="text-muted-foreground max-w-3xl leading-relaxed text-[14px]">
            Under the Digital Personal Data Protection (DPDP) Act 2023, the clinical healthcare provider functions as the{' '}
            <strong className="text-foreground">Data Fiduciary</strong>, and Praxis AI acts as the{' '}
            <strong className="text-foreground">Data Processor</strong>. This register identifies all authorized third-party sub-processors engaged in delivering our tele-psychiatry platform. (REQUIRES LAWYER REVIEW)
          </p>
        </div>

        <div className="p-5 mb-8 rounded-xl bg-card border border-border space-y-2.5">
          <h2 className="text-[14px] font-medium text-foreground flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#16A34A]" strokeWidth={1.5} />
            <span>Fiduciary-Processor Contractual Guarantees (§ 8 DPDP Act)</span>
          </h2>
          <p className="text-[13px] text-muted-foreground leading-relaxed">
            Praxis AI executes a binding <strong className="text-foreground">Data Processing Agreement (DPA)</strong> with every client clinic. Personal health records are hosted strictly in Google Cloud India regions (Mumbai/Delhi) under server-enforced fail-closed residency gates.
          </p>
        </div>

        <div className="overflow-x-auto rounded-xl border border-border bg-card">
          <table className="w-full text-left text-[13px]">
            <thead className="bg-secondary/60 border-b border-border text-muted-foreground uppercase tracking-wider text-[11px] font-medium">
              <tr>
                <th className="py-3.5 px-4">Sub-Processor</th>
                <th className="py-3.5 px-4">Entity &amp; Jurisdiction</th>
                <th className="py-3.5 px-4">Service Provided</th>
                <th className="py-3.5 px-4">Data Residency / Safeguard</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-foreground">
              {SUBPROCESSORS.map((sub, idx) => (
                <tr key={idx} className="hover:bg-secondary/30 transition-colors">
                  <td className="py-4 px-4 font-medium">{sub.name}</td>
                  <td className="py-4 px-4 text-muted-foreground">
                    {sub.entity}
                    <br />
                    <span className="text-[11px] font-mono">{sub.location}</span>
                  </td>
                  <td className="py-4 px-4 text-muted-foreground">{sub.service}</td>
                  <td className="py-4 px-4">
                    <span className="inline-block px-2 py-0.5 rounded bg-secondary text-foreground border border-border text-[11px] font-mono mb-1">
                      {sub.dpaStatus}
                    </span>
                    <p className="text-[11px] text-muted-foreground">{sub.phiRisk}</p>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-8 p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-800 dark:text-amber-300 text-xs flex items-start gap-3">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            <strong>Sub-Processor Modification Notice:</strong> Data Fiduciaries will be notified at least 30 calendar days prior to the engagement of any new sub-processor, with the statutory right to object or withdraw under the DPA. All sub-processors are audited annually for ISO 27001 / SOC 2 standards. (REQUIRES LAWYER REVIEW)
          </p>
        </div>
      </main>
    </div>
  );
}
