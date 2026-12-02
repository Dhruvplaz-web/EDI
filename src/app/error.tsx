'use client'

import { useEffect } from 'react'
import Link from 'next/link'
import { AlertTriangle, RefreshCw, Home, PhoneCall } from 'lucide-react'

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error('[AppErrorBoundary]', error.name, error.digest ?? 'no-digest')
  }, [error])

  return (
    <div className="min-h-screen bg-background text-foreground flex items-center justify-center p-6 font-sans">
      <div className="w-full max-w-lg rounded-xl border border-border bg-card p-8 shadow-sm space-y-6">
        <div className="flex items-start gap-4">
          <div className="h-10 w-10 rounded-lg bg-destructive/10 border border-destructive/25 flex items-center justify-center shrink-0">
            <AlertTriangle className="h-5 w-5 text-destructive" aria-hidden="true" />
          </div>
          <div className="min-w-0 space-y-1">
            <p className="text-[11px] font-mono uppercase tracking-wider text-muted-foreground">
              Fault Recovery Boundary
            </p>
            <h1 className="text-lg font-medium tracking-tight text-foreground">
              Something went wrong loading this view
            </h1>
            <p className="text-sm text-muted-foreground leading-relaxed">
              We isolated this view error so your clinical session and saved work remain protected.
            </p>
            {error.digest && (
              <p className="text-xs font-mono text-muted-foreground pt-1">
                Reference ID: {error.digest}
              </p>
            )}
          </div>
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
            href="/"
            className="inline-flex items-center gap-2 rounded-lg border border-border bg-background px-4 py-2 text-xs font-medium text-foreground hover:bg-secondary"
          >
            <Home className="h-4 w-4" aria-hidden="true" />
            Return Home
          </Link>
          <Link
            href="/crisis"
            className="inline-flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-2 text-xs font-medium text-destructive hover:bg-destructive/15"
          >
            <PhoneCall className="h-4 w-4" aria-hidden="true" />
            24/7 Crisis Support
          </Link>
        </div>
      </div>
    </div>
  )
}
