'use client'

import { useEffect } from 'react'
import Link from 'next/link'
import { AlertCircle, RefreshCw, ArrowLeft } from 'lucide-react'

export default function ClinicalPortalError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error('[ClinicalPortalError]', error.name, error.digest ?? 'no-digest')
  }, [error])

  return (
    <div className="min-h-screen bg-background text-foreground flex items-center justify-center p-6 font-sans">
      <div className="w-full max-w-lg rounded-xl border border-border bg-card p-8 shadow-sm space-y-6">
        <div className="flex items-start gap-4">
          <div className="h-10 w-10 rounded-lg bg-accent border border-primary/20 flex items-center justify-center shrink-0">
            <AlertCircle className="h-5 w-5 text-primary" aria-hidden="true" />
          </div>
          <div className="min-w-0 space-y-1">
            <p className="text-[11px] font-mono uppercase tracking-wider text-muted-foreground">
              Clinical Workspace · Fault Isolation
            </p>
            <h1 className="text-lg font-medium text-foreground">
              Unable to render this clinical workspace view
            </h1>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Any unsaved SOAP note drafts remain isolated. Retry loading the view or return to the triage queue.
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
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-xs font-medium text-primary-foreground hover:bg-primary/90"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Retry View
          </button>
          <Link
            href="/clinical/queue"
            className="inline-flex items-center gap-2 rounded-lg border border-border bg-background px-4 py-2 text-xs font-medium text-foreground hover:bg-secondary"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Triage Queue
          </Link>
        </div>
      </div>
    </div>
  )
}
