'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { SAAS_PLANS, PlanTier } from '@/lib/stripe/plans';
import { Activity, Check, Shield, Zap, Building2, ArrowRight, X } from 'lucide-react';
import { ThemeToggle } from '@/components/theme-toggle';

export default function PricingPage() {
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'annual'>('annual');
  const [selectedSeats, setSelectedSeats] = useState<Record<PlanTier, number>>({
    starter: 1,
    professional: 5,
    enterprise: 20,
  });

  return (
    <div className="min-h-screen bg-background text-foreground font-sans flex flex-col justify-between">
      {/* Header Navigation */}
      <header className="border-b border-border bg-card/90 backdrop-blur-sm sticky top-0 z-30">
        <div className="max-w-[1200px] mx-auto px-6 h-14 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5 text-foreground shrink-0">
            <span className="w-7 h-7 rounded-md bg-foreground text-background flex items-center justify-center shrink-0">
              <Activity className="w-4 h-4" strokeWidth={1.5} />
            </span>
            <span className="text-[16px] font-medium tracking-[-0.01em] whitespace-nowrap">Praxis AI</span>
          </Link>

          <div className="flex items-center gap-3 sm:gap-5 text-[14px]">
            <Link href="/" className="hidden sm:inline text-muted-foreground hover:text-foreground transition-colors duration-150 whitespace-nowrap">
              Overview
            </Link>
            <Link href="/crisis" className="hidden md:inline text-destructive hover:underline whitespace-nowrap">
              Crisis line 14416
            </Link>
            <Link
              href="/login"
              className="text-muted-foreground hover:text-foreground transition-colors duration-150 whitespace-nowrap"
            >
              Sign in
            </Link>
            <ThemeToggle variant="icon" />
            <a
              href="#pricing-cards"
              className="h-9 px-3.5 sm:px-4 rounded-lg bg-foreground text-background hover:opacity-90 text-[13px] font-medium inline-flex items-center transition-opacity duration-150 whitespace-nowrap"
            >
              Select plan
            </a>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero */}
        <section className="pt-16 pb-12 px-6 max-w-[1040px] mx-auto text-left md:text-center space-y-5">
          <p className="text-[12px] font-mono text-muted-foreground">
            Clinic &amp; Hospital Plans · Mumbai Data Residency (asia-south1)
          </p>
          <h1 className="text-[36px] sm:text-[44px] lg:text-[50px] font-medium tracking-[-0.03em] leading-[1.08] text-foreground max-w-3xl md:mx-auto">
            Per-clinician plans built for Indian psychiatric practices
          </h1>
          <p className="text-[17px] text-muted-foreground max-w-2xl md:mx-auto leading-[1.55]">
            Equip your clinic with WebRTC consultation rooms, NMC-compliant e-prescriptions, structured intake, and optional IEC research-mode telemetry.
          </p>

          {/* Quiet Tax & Pilot Note */}
          <p className="text-[12px] font-mono text-muted-foreground max-w-2xl md:mx-auto">
            18% GST applies under SAC 998313. Domestic INR Razorpay UPI Autopay and e-NACH billing run in pilot alongside international Stripe USD invoicing.
          </p>

          {/* Billing Cycle Segmented Control */}
          <div className="pt-2">
            <div className="inline-flex items-center p-1 rounded-lg bg-secondary border border-border">
              <button
                type="button"
                onClick={() => setBillingCycle('monthly')}
                className={`h-8 px-4 rounded-md text-[13px] font-medium transition-colors duration-150 ${
                  billingCycle === 'monthly'
                    ? 'bg-card text-foreground shadow-xs'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                Monthly
              </button>
              <button
                type="button"
                onClick={() => setBillingCycle('annual')}
                className={`h-8 px-4 rounded-md text-[13px] font-medium inline-flex items-center gap-2 transition-colors duration-150 ${
                  billingCycle === 'annual'
                    ? 'bg-card text-foreground shadow-xs'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <span>Annual</span>
                <span className="text-[11px] font-mono text-[#16A34A]">Save 20%</span>
              </button>
            </div>
          </div>
        </section>

        {/* Pricing Cards */}
        <section id="pricing-cards" className="max-w-[1200px] mx-auto px-6 pb-20">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {(['starter', 'professional', 'enterprise'] as PlanTier[]).map((tierKey) => {
              const plan = SAAS_PLANS[tierKey];
              const isRecommended = tierKey === 'professional';
              const seatPriceUsd =
                billingCycle === 'annual' ? plan.pricePerSeatAnnual : plan.pricePerSeatMonthly;
              const monthlyTotalUsd = seatPriceUsd * selectedSeats[tierKey];

              return (
                <div
                  key={tierKey}
                  className={`rounded-2xl bg-card border p-6 flex flex-col justify-between transition-colors duration-150 ${
                    isRecommended
                      ? 'border-primary shadow-[0_8px_24px_rgba(29,78,216,0.08)]'
                      : 'border-border'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <div>
                        <h2 className="text-[18px] font-medium text-foreground">{plan.name}</h2>
                        {isRecommended && (
                          <span className="text-[11px] font-mono text-primary mt-0.5 block">
                            Recommended for clinics
                          </span>
                        )}
                      </div>
                      {tierKey === 'starter' && <Zap className="w-4 h-4 text-muted-foreground mt-1 shrink-0" strokeWidth={1.5} />}
                      {tierKey === 'professional' && <Shield className="w-4 h-4 text-primary mt-1 shrink-0" strokeWidth={1.5} />}
                      {tierKey === 'enterprise' && <Building2 className="w-4 h-4 text-muted-foreground mt-1 shrink-0" strokeWidth={1.5} />}
                    </div>

                    <p className="text-[13px] text-muted-foreground min-h-[40px] mb-6 leading-relaxed">
                      {plan.tagline}
                    </p>

                    <div className="mb-6 pb-6 border-b border-border">
                      <div className="flex items-baseline gap-1.5">
                        <span className="text-[30px] font-medium tracking-tight tabular-nums text-foreground">
                          ${seatPriceUsd}
                        </span>
                        <span className="text-[13px] text-muted-foreground">/ clinician / mo</span>
                      </div>
                      <div className="mt-2 flex items-center justify-between text-[12px] text-muted-foreground tabular-nums">
                        <span>Estimated total: ${monthlyTotalUsd}/mo</span>
                        <span>{plan.trialDays}-day trial</span>
                      </div>
                      <p className="text-[12px] text-muted-foreground mt-1">
                        {billingCycle === 'annual' ? 'Billed annually' : 'Billed monthly'} · +18% GST (SAC {plan.sacCode}) in India
                      </p>
                    </div>

                    {/* Seat Configurator */}
                    <div className="mb-6">
                      <div className="flex justify-between items-center text-[13px] mb-2">
                        <label htmlFor={`seats-${tierKey}`} className="text-muted-foreground">
                          Clinician seats
                        </label>
                        <span className="tabular-nums font-mono font-medium text-foreground">
                          {selectedSeats[tierKey]} {selectedSeats[tierKey] === 1 ? 'seat' : 'seats'}
                        </span>
                      </div>
                      <input
                        id={`seats-${tierKey}`}
                        type="range"
                        min={1}
                        max={plan.maxSeats === 9999 ? 100 : plan.maxSeats}
                        value={selectedSeats[tierKey]}
                        onChange={(e) =>
                          setSelectedSeats({
                            ...selectedSeats,
                            [tierKey]: Number(e.target.value),
                          })
                        }
                        className="w-full h-1.5 bg-secondary rounded-lg appearance-none cursor-pointer accent-primary"
                      />
                      <div className="flex justify-between text-[11px] font-mono text-muted-foreground tabular-nums mt-1.5">
                        <span>1</span>
                        <span>{plan.maxSeats === 9999 ? 'Unlimited' : `${plan.maxSeats} max`}</span>
                      </div>
                    </div>

                    {/* Capabilities List */}
                    <div className="space-y-2.5 mb-8">
                      <p className="text-[12px] text-muted-foreground">Included capabilities</p>
                      {plan.features.map((feat, i) => (
                        <div key={i} className="flex items-start gap-2.5 text-[13px]">
                          {feat.included ? (
                            <Check className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5" strokeWidth={1.5} />
                          ) : (
                            <X className="w-4 h-4 text-muted-foreground/40 shrink-0 mt-0.5" strokeWidth={1.5} />
                          )}
                          <span className={feat.included ? 'text-foreground' : 'text-muted-foreground'}>
                            {feat.name}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div>
                    <Link
                      href={`/login?mode=signup&tier=${tierKey}&seats=${selectedSeats[tierKey]}`}
                      className={`w-full h-10 px-4 rounded-lg text-[13px] font-medium inline-flex items-center justify-center gap-2 transition-colors duration-150 active:scale-[0.98] ${
                        isRecommended
                          ? 'bg-primary hover:bg-primary/90 text-primary-foreground'
                          : 'bg-foreground hover:opacity-90 text-background'
                      }`}
                    >
                      <span>Start {plan.trialDays}-day trial</span>
                      <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
                    </Link>
                    <p className="text-center text-[11px] text-muted-foreground mt-2.5">
                      Razorpay Subscriptions or Stripe International
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </main>

      {/* Compliance Footer */}
      <footer className="border-t border-border bg-card py-8 px-6">
        <div className="max-w-[1200px] mx-auto flex flex-col md:flex-row items-start md:items-center justify-between gap-4 text-[12px] text-muted-foreground">
          <div className="flex items-center flex-wrap gap-2">
            <span className="font-medium text-foreground">Praxis AI (India)</span>
            <span>·</span>
            <span>DPDP Act 2023</span>
            <span>·</span>
            <span>Telemedicine Practice Guidelines 2020 (NMC/MoHFW)</span>
            <span>·</span>
            <span>CDSCO SaMD / ICMR RUO Gating</span>
            <span>·</span>
            <span className="text-[#B45309] font-medium">REQUIRES LAWYER &amp; CA REVIEW</span>
          </div>
          <p>© {new Date().getFullYear()} Praxis AI</p>
        </div>
      </footer>
    </div>
  );
}
