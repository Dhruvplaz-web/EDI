import Link from 'next/link';
import { Activity, ArrowRight, PhoneCall, Shield, Video, FileText } from 'lucide-react';
import { ThemeToggle } from '@/components/theme-toggle';

export default function HomePage() {
  const isDevLoginEnabled =
    process.env.NODE_ENV !== 'production' && process.env.ENABLE_DEV_LOGIN !== 'false';

  const clinicianHref = isDevLoginEnabled
    ? '/api/dev-login?role=clinician'
    : '/login?redirect=/clinical/queue';
  const patientHref = isDevLoginEnabled
    ? '/api/dev-login?role=patient'
    : '/login?redirect=/patient/dashboard';
  const opsHref = isDevLoginEnabled
    ? '/api/dev-login?role=billing_admin'
    : '/login?redirect=/operations/dashboard';

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col justify-between font-sans">
      {/* Navigation */}
      <header className="border-b border-border bg-card/90 backdrop-blur-sm sticky top-0 z-30">
        <div className="max-w-[1200px] mx-auto px-6 h-14 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5 text-foreground">
            <span className="w-7 h-7 rounded-md bg-foreground text-background flex items-center justify-center shrink-0">
              <Activity className="w-4 h-4" strokeWidth={1.5} />
            </span>
            <span className="text-[16px] font-medium tracking-[-0.01em]">Praxis AI</span>
          </Link>

          <nav className="flex items-center gap-6 text-[14px]" aria-label="Primary navigation">
            <Link
              href="/patient/intake"
              className="hidden sm:inline text-muted-foreground hover:text-foreground transition-colors duration-150"
            >
              Patient check-in
            </Link>
            <Link
              href="/pricing"
              className="hidden sm:inline text-muted-foreground hover:text-foreground transition-colors duration-150"
            >
              Pricing
            </Link>
            <Link
              href="/crisis"
              className="hidden md:inline-flex items-center gap-1.5 text-destructive hover:opacity-80 transition-opacity duration-150"
            >
              <PhoneCall className="w-3.5 h-3.5" strokeWidth={1.5} />
              <span>Crisis line 14416</span>
            </Link>
            <Link
              href="/login"
              className="text-muted-foreground hover:text-foreground transition-colors duration-150 whitespace-nowrap"
            >
              Sign in
            </Link>
            <ThemeToggle variant="icon" />
            <Link
              href={clinicianHref}
              className="h-9 px-4 rounded-lg bg-foreground text-background hover:opacity-90 text-[13px] font-medium inline-flex items-center gap-2 transition-opacity duration-150 active:scale-[0.98] whitespace-nowrap"
            >
              <span>Clinician portal</span>
            </Link>
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1">
        {/* Asymmetric Hero + Live Product Preview */}
        <section className="max-w-[1200px] mx-auto px-6 pt-16 pb-16 lg:pt-24 lg:pb-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            {/* Hero Copy (Left) */}
            <div className="lg:col-span-6 space-y-6 text-left">
              <p className="text-[12px] font-mono text-muted-foreground">
                NMC Telemedicine Guidelines 2020 · DPDP Act 2023 (India)
              </p>

              <h1 className="text-[40px] sm:text-[48px] lg:text-[54px] font-medium tracking-[-0.03em] leading-[1.05] text-foreground">
                Tele-psychiatry backed by local vocal and facial telemetry
              </h1>

              <p className="text-[17px] sm:text-[18px] leading-[1.55] text-muted-foreground max-w-[32rem]">
                An encrypted consultation workspace for registered psychiatrists and patients in India. Acoustic prosody and facial tension are computed on-device without streaming raw media externally.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Link
                  href={clinicianHref}
                  className="h-11 px-5 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 text-[14px] font-medium inline-flex items-center gap-2 transition-colors duration-150 active:scale-[0.98]"
                >
                  <span>Open clinician queue</span>
                  <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
                </Link>
                <Link
                  href="/patient/intake"
                  className="h-11 px-5 rounded-lg border border-border bg-card text-foreground hover:bg-secondary text-[14px] font-medium inline-flex items-center transition-colors duration-150 active:scale-[0.98]"
                >
                  <span>Start patient check-in</span>
                </Link>
              </div>
            </div>

            {/* Product Preview Moment (Right) */}
            <div className="lg:col-span-6">
              <div className="rounded-2xl border border-border bg-card shadow-[0_8px_24px_rgba(31,27,22,0.06)] overflow-hidden">
                {/* Preview Window Bar */}
                <div className="min-h-11 px-4 sm:px-5 py-2 border-b border-border bg-secondary/50 flex flex-wrap items-center justify-between gap-2 text-[12px]">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-2 h-2 rounded-full bg-primary shrink-0" aria-hidden="true" />
                    <span className="font-medium text-foreground truncate">Consultation · PAT-101</span>
                  </div>
                  <span className="font-mono text-muted-foreground tabular-nums shrink-0">On-device DSP · 240 ms</span>
                </div>

                <div className="p-5 sm:p-6 space-y-5">
                  {/* Telemetry Moment: Real Calibrated Waveform + Comparison */}
                  <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-border pb-4">
                    <div>
                      <p className="text-[12px] text-muted-foreground">Observed vocal vs baseline index</p>
                      <p className="text-[28px] font-medium tracking-tight tabular-nums text-foreground mt-1 whitespace-nowrap">
                        7.4 <span className="text-[14px] text-muted-foreground font-normal">/ 10 strain</span>
                      </p>
                    </div>
                    <div className="text-right font-mono text-[12px] tabular-nums">
                      <p className="text-primary font-medium">+1.82σ vs check-in</p>
                      <p className="text-muted-foreground mt-0.5">PHQ-9 self-report: 9/27</p>
                    </div>
                  </div>

                  {/* SVG Calibration Trace (One Bright Element carrying Signal Cobalt) */}
                  <div className="rounded-xl border border-border bg-background p-4 space-y-3">
                    <div className="flex items-center justify-between text-[12px] font-mono text-muted-foreground tabular-nums">
                      <span>Prosodic pitch stability (F0)</span>
                      <span>Mean 118 Hz · Jitter 0.68%</span>
                    </div>
                    <svg
                      viewBox="0 0 420 96"
                      className="w-full h-24 overflow-visible"
                      role="img"
                      aria-label="Vocal pitch calibration trace showing divergence during session follow-up"
                    >
                      <line x1="0" y1="24" x2="420" y2="24" stroke="currentColor" strokeOpacity="0.08" strokeDasharray="3 3" />
                      <line x1="0" y1="52" x2="420" y2="52" stroke="currentColor" strokeOpacity="0.08" strokeDasharray="3 3" />
                      <line x1="0" y1="80" x2="420" y2="80" stroke="currentColor" strokeOpacity="0.08" strokeDasharray="3 3" />
                      {/* Neutral baseline */}
                      <path
                        d="M 0 56 C 55 54, 95 58, 150 55 C 210 52, 265 56, 325 53 C 365 51, 395 54, 420 53"
                        fill="none"
                        stroke="#7B7266"
                        strokeWidth="1.5"
                        strokeDasharray="4 4"
                      />
                      {/* Calibrated Cobalt Observed Signal */}
                      <path
                        d="M 0 60 C 48 64, 88 46, 138 42 C 190 38, 224 22, 272 20 C 322 18, 360 32, 420 26"
                        fill="none"
                        stroke="#1D4ED8"
                        strokeWidth="2.25"
                        strokeLinecap="round"
                      />
                      <circle cx="272" cy="20" r="4" fill="#1D4ED8" />
                    </svg>
                    <div className="flex items-center justify-between text-[11px] font-mono text-muted-foreground">
                      <span>00:00 intake</span>
                      <span>04:30 symptom probing</span>
                      <span>09:00 follow-up</span>
                    </div>
                  </div>

                  {/* Case Summary Row */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1 text-[13px]">
                    <div className="min-w-0">
                      <p className="font-medium text-foreground truncate">
                        Aarav Kulkarni · 34y male · Follow-up consult
                      </p>
                      <p className="text-muted-foreground truncate mt-0.5">
                        Pitch flattening noted around sleep history; draft SOAP ready for review.
                      </p>
                    </div>
                    <span className="font-mono text-[11px] px-2.5 py-1 rounded-md border border-border bg-secondary text-foreground shrink-0">
                      ICD-11 6B00
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Workspaces Index (Aligned 4-Row Grid, Varied Hierarchy) */}
        <section className="border-t border-border bg-card/50 py-14">
          <div className="max-w-[1200px] mx-auto px-6 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
              <h2 className="text-[22px] font-medium tracking-[-0.02em] text-foreground">
                Role-scoped clinical workspaces
              </h2>
              <p className="text-[13px] text-muted-foreground">
                Strict tenant and DPDP consent boundaries enforced per session cookie
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                {
                  href: clinicianHref,
                  icon: Activity,
                  title: 'Clinician queue',
                  desc: 'Prioritized intake scores, WebRTC video rooms, and NMC e-prescriptions',
                },
                {
                  href: '/patient/intake',
                  icon: Video,
                  title: 'Patient check-in',
                  desc: 'Guided symptom intake, breathing tools, and optional baseline calibration',
                },
                {
                  href: patientHref,
                  icon: Shield,
                  title: 'Patient portal',
                  desc: 'Consent ledger, appointment booking, and signed digital prescriptions',
                },
                {
                  href: opsHref,
                  icon: FileText,
                  title: 'Clinic operations',
                  desc: 'Room occupancy, Razorpay INR tax invoices, and audit verification',
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.title}
                    href={item.href}
                    className="group p-5 rounded-xl border border-border bg-card hover:border-foreground/25 transition-colors duration-150 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-3">
                      <Icon className="w-4 h-4 text-primary" strokeWidth={1.5} />
                      <h3 className="text-[15px] font-medium text-foreground flex items-center justify-between gap-2">
                        <span>{item.title}</span>
                        <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:text-foreground transition-colors duration-150" strokeWidth={1.5} />
                      </h3>
                      <p className="text-[13px] text-muted-foreground leading-relaxed">{item.desc}</p>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        </section>

        {/* Architecture Specification (Asymmetric 2-Column) */}
        <section className="border-t border-border py-14">
          <div className="max-w-[1200px] mx-auto px-6 grid grid-cols-1 lg:grid-cols-12 gap-10">
            <div className="lg:col-span-5 space-y-3">
              <h2 className="text-[22px] font-medium tracking-[-0.02em] text-foreground">
                Edge signal processing with zero raw media retention
              </h2>
              <p className="text-[14px] text-muted-foreground leading-relaxed">
                AudioWorklet pitch perturbation and facial landmark cadence execute inside the clinician or patient browser. Cloud endpoints handle encrypted clinical notes, audit trails, and statutory records in Mumbai (asia-south1).
              </p>
            </div>

            <div className="lg:col-span-7 divide-y divide-border border-y border-border">
              {[
                {
                  num: '01',
                  title: 'Local acoustic analysis',
                  detail: 'YIN fundamental frequency, jitter, and shimmer extraction in AudioWorklet',
                  metric: '0 bytes raw audio upload',
                },
                {
                  num: '02',
                  title: 'Facial landmark cadence',
                  detail: 'MediaPipe brow and lip tension ratios sampled at 15 fps behind DPDP consent',
                  metric: 'p95 < 5 ms cycle',
                },
                {
                  num: '03',
                  title: 'Tamper-evident clinical records',
                  detail: 'HMAC-SHA256 e-prescription seals and hash-chained server audit entries',
                  metric: '3-year IMC hold',
                },
              ].map((spec) => (
                <div key={spec.num} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-baseline gap-4 min-w-0">
                    <span className="font-mono text-[12px] text-muted-foreground tabular-nums shrink-0">
                      {spec.num}
                    </span>
                    <div className="min-w-0">
                      <p className="text-[14px] font-medium text-foreground">{spec.title}</p>
                      <p className="text-[13px] text-muted-foreground">{spec.detail}</p>
                    </div>
                  </div>
                  <span className="font-mono text-[12px] text-primary tabular-nums shrink-0 sm:pl-4">
                    {spec.metric}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-border bg-card py-8 px-6">
        <div className="max-w-[1200px] mx-auto space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[13px]">
            <p className="font-medium text-foreground">© 2026 Praxis AI · Clinical Tele-Psychiatry (India)</p>
            <div className="flex flex-wrap items-center gap-5 text-muted-foreground">
              <Link href="/compliance" className="hover:text-foreground transition-colors duration-150">
                Compliance
              </Link>
              <Link href="/pricing" className="hover:text-foreground transition-colors duration-150">
                Pricing
              </Link>
              <Link href="/crisis" className="text-destructive hover:underline">
                Crisis support (14416)
              </Link>
            </div>
          </div>
          <p className="text-[12px] text-muted-foreground leading-relaxed max-w-4xl">
            Statutory notice: Praxis AI supports registered medical practitioners under Telemedicine Practice Guidelines 2020 (NMC/MoHFW), DPDP Act 2023, and ICMR AI Ethical Framework. Investigational features operate only in IEC-approved Research Mode. Not for autonomous diagnosis or prescribing. (REQUIRES DOCTOR REVIEW)
          </p>
        </div>
      </footer>
    </div>
  );
}
