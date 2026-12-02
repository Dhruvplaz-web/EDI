import Link from 'next/link'
import { FileQuestion, Home, LogIn, PhoneCall } from 'lucide-react'
import { ThemeToggle } from '@/components/theme-toggle'

export default function NotFound() {
  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col justify-between p-6 font-sans">
      <div className="max-w-4xl w-full mx-auto flex justify-end">
        <ThemeToggle variant="pill" />
      </div>
      <div className="flex-1 flex items-center justify-center">
        <div className="w-full max-w-md rounded-xl border border-border bg-card p-8 shadow-sm space-y-6">
          <div className="flex items-start gap-4">
            <div className="h-10 w-10 rounded-lg bg-secondary border border-border flex items-center justify-center shrink-0">
              <FileQuestion className="h-5 w-5 text-foreground" aria-hidden="true" />
            </div>
            <div className="min-w-0 space-y-1">
              <p className="text-[11px] font-mono uppercase tracking-wider text-muted-foreground">
                404 · Route Not Found
              </p>
              <h1 className="text-lg font-medium text-foreground">
                Page could not be found
              </h1>
              <p className="text-sm text-muted-foreground leading-relaxed">
                The requested workspace page or clinical record route does not exist or may have moved.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-4 border-t border-border">
            <Link
              href="/"
              className="inline-flex items-center gap-2 rounded-lg bg-foreground px-4 py-2 text-xs font-medium text-background hover:opacity-90"
            >
              <Home className="h-4 w-4" aria-hidden="true" />
              Home
            </Link>
            <Link
              href="/login"
              className="inline-flex items-center gap-2 rounded-lg border border-border bg-background px-4 py-2 text-xs font-medium text-foreground hover:bg-secondary"
            >
              <LogIn className="h-4 w-4" aria-hidden="true" />
              Sign In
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
      <div className="h-8" />
    </div>
  )
}
