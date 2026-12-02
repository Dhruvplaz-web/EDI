'use client'

import { useEffect } from 'react'

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error('[GlobalErrorBoundary]', error.name, error.digest ?? 'no-digest')
  }, [error])

  return (
    <html lang="en">
      <body className="min-h-screen bg-[#FBFBF9] text-[#111111] flex items-center justify-center p-6 font-sans antialiased">
        <main className="w-full max-w-lg rounded-xl border border-[#E4E4E7] bg-white p-8 shadow-sm space-y-6">
          <div className="space-y-2">
            <p className="text-[11px] font-mono uppercase tracking-wider text-[#71717A]">
              Praxis AI · Application Recovery
            </p>
            <h1 className="text-lg font-semibold text-[#111111]">
              Unexpected application error
            </h1>
            <p className="text-sm text-[#52525B] leading-relaxed">
              The interface encountered an unexpected problem. You can reload safely, or reach immediate mental health crisis support anytime.
            </p>
            {error.digest && (
              <p className="text-xs font-mono text-[#71717A]">
                Reference ID: {error.digest}
              </p>
            )}
          </div>

          <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-4 text-xs text-[#991B1B]">
            If you or someone nearby needs urgent clinical help in India, call Tele-MANAS at{' '}
            <strong className="font-semibold">14416</strong> or Kiran at{' '}
            <strong className="font-semibold">1800-599-0019</strong> (24/7, free).
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={reset}
              className="rounded-lg bg-[#111111] px-4 py-2 text-xs font-medium text-white hover:bg-[#27272A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0066FF] focus-visible:ring-offset-2"
            >
              Reload Application
            </button>
            <a
              href="/crisis"
              className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-4 py-2 text-xs font-medium text-[#DC2626] hover:bg-[#FEE2E2]"
            >
              Open Crisis Lifeline
            </a>
          </div>
        </main>
      </body>
    </html>
  )
}
