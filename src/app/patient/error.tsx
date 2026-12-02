'use client'

import { useEffect } from 'react'
import Link from 'next/link'
import { HeartHandshake, RefreshCw, PhoneCall } from 'lucide-react'

export default function PatientPortalError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error('[PatientPortalError]', error.name, error.digest ?? 'no-digest')
  }, [error])

  return (
    <div className="min-h-screen bg-background text-foreground flex items-center justify-center p-6 font-sans">
      <div className="w-full max-w-lg rounded-xl border border-border bg-card p-8 shadow-sm space-y-6">
        <div className="flex items-start gap-4">
          <div className="h-10 w-10 rounded-lg bg-[#16A34A]/10 border border-[#16A34A]/25 flex items-center justify-center shrink-0">
            <HeartHandshake className="h-5 w-5 text-[#15803D]" aria-hidden="true" />
          </div>
          <div className="min-w-0 space-y-1">
            <p className="text-[11px] font-mono uppercase tracking-wider text-muted-foreground">
              Patient Portal · Safe Recovery
            </p>
            <h1 className="text-lg font-medium text-foreground">
              We hit a temporary snag loading your page
            </h1>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Your appointments, prescriptions, and DPDP consent settings are safe. Retry loading or reach 24/7 crisis support if you need immediate care.
            </p>
          </div>
        </div>

        <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-xs text-destructive">
          Immediate support: Tele-MANAS <strong className="font-semibold">14416</strong> or Kiran{' '}
          <strong className="font-semibold">1800-599-0019</strong> (24/7 across India).
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-4 border-t border-border">
          <button
            type="button"
            onClick={reset}
            className="inline-flex items-center gap-2 rounded-lg bg-foreground px-4 py-2 text-xs font-medium text-background hover:opacity-90"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Try Again
          </button>
          <Link
            href="/patient/dashboard"
            className="inline-flex items-center gap-2 rounded-lg border border-border bg-background px-4 py-2 text-xs font-medium text-foreground hover:bg-secondary"
          >
            Patient Dashboard
          </Link>
          <Link
            href="/crisis"
            className="inline-flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-2 text-xs font-medium text-destructive hover:bg-destructive/15"
          >
            <PhoneCall className="h-4 w-4" aria-hidden="true" />
            Crisis Help
          </Link>
        </div>
      </div>
    </div>
  )
}
