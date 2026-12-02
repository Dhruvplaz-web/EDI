'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { signInWithEmailAndPassword } from 'firebase/auth'
import { doc, getDoc } from 'firebase/firestore'
import { auth, db } from '@/lib/firebase/client'
import { createSession } from '@/app/actions/auth'
import { purgeAllSoapDraftsOnLogoutOrIdle } from '@/lib/clinical/soap-draft-storage'
import { Activity, ShieldCheck, Lock, UserCheck, Stethoscope, User, Building2, Terminal, ArrowLeft } from 'lucide-react'
import { ThemeToggle } from '@/components/theme-toggle'

export default function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [isLoading, setIsLoading] = useState(false)

  const isDevLoginEnabled =
    process.env.NODE_ENV !== 'production' || process.env.NEXT_PUBLIC_ENABLE_DEV_LOGIN === 'true'

  // Ensure any clinical drafts are completely purged when landing on the login page
  useEffect(() => {
    purgeAllSoapDraftsOnLogoutOrIdle()
  }, [])

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    setError('')

    try {
      const userCredential = await signInWithEmailAndPassword(auth, email, password)
      const user = userCredential.user

      const userDocRef = doc(db, 'users', user.uid)
      const userDoc = await getDoc(userDocRef)

      if (!userDoc.exists()) {
        throw new Error('User profile not found in database.')
      }

      const userData = userDoc.data()
      const role = userData.role

      if (!role) {
        throw new Error('User role is not assigned.')
      }

      const idToken = await user.getIdToken()
      const sessionResult = await createSession(idToken)

      if (!sessionResult.success) {
        throw new Error('Failed to create secure session')
      }

      const rawRedirect = new URLSearchParams(window.location.search).get('redirect')
      const safeRedirect =
        rawRedirect && rawRedirect.startsWith('/') && !rawRedirect.startsWith('//') && !rawRedirect.includes(':')
          ? rawRedirect
          : '/'

      window.location.href = safeRedirect
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'An error occurred during login.'
      setError(msg)
    } finally {
      setIsLoading(false)
    }
  }

  const handleDevLogin = (role: 'patient' | 'clinician' | 'billing_admin' | 'admin' | 'super_admin') => {
    if (process.env.NODE_ENV === 'production' && process.env.NEXT_PUBLIC_ENABLE_DEV_LOGIN !== 'true') {
      return
    }
    const normalizedRole = role === 'admin' ? 'super_admin' : role
    window.location.href = `/api/dev-login?role=${normalizedRole}`
  }

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col justify-between p-6 font-sans">
      <div className="max-w-[1040px] w-full mx-auto flex items-center justify-between gap-4">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-[13px] text-muted-foreground hover:text-foreground transition-colors duration-150"
        >
          <ArrowLeft className="w-4 h-4" strokeWidth={1.5} />
          <span>Back to Praxis AI</span>
        </Link>
        <ThemeToggle variant="pill" />
      </div>

      <div className="w-full max-w-[420px] mx-auto my-8 space-y-6">
        {/* Identity Header */}
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-foreground text-background flex items-center justify-center shrink-0">
            <Activity className="w-4 h-4" strokeWidth={1.5} />
          </div>
          <div>
            <h1 className="text-[20px] font-medium tracking-[-0.02em] text-foreground leading-tight">
              Sign in to Praxis AI
            </h1>
            <p className="text-[13px] text-muted-foreground">
              Tele-psychiatry &amp; decision-support portal
            </p>
          </div>
        </div>

        {/* Auth Card */}
        <div className="bg-card border border-border rounded-2xl shadow-[0_8px_24px_rgba(31,27,22,0.05)] overflow-hidden">
          <div className="p-6 space-y-5">
            {error && (
              <div className="bg-destructive/10 border border-destructive/25 p-3 text-[12px] text-destructive rounded-lg font-mono">
                {error}
              </div>
            )}

            {/* Demo Workspace Shortcuts (Development / Enabled Pilot Only) */}
            {isDevLoginEnabled && (
              <div className="space-y-2.5">
                <p className="text-[12px] text-muted-foreground">Demo workspace access</p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleDevLogin('clinician')}
                    className="h-9 flex items-center gap-2 px-3 bg-primary hover:bg-primary/90 text-primary-foreground font-medium text-[13px] rounded-lg transition-colors duration-150 active:scale-[0.98]"
                  >
                    <Stethoscope className="w-4 h-4 shrink-0" strokeWidth={1.5} />
                    <span>Clinician</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDevLogin('patient')}
                    className="h-9 flex items-center gap-2 px-3 bg-background hover:bg-secondary border border-border rounded-lg text-foreground font-medium text-[13px] transition-colors duration-150 active:scale-[0.98]"
                  >
                    <User className="w-4 h-4 text-muted-foreground shrink-0" strokeWidth={1.5} />
                    <span>Patient</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDevLogin('billing_admin')}
                    className="h-9 flex items-center gap-2 px-3 bg-background hover:bg-secondary border border-border rounded-lg text-foreground font-medium text-[13px] transition-colors duration-150 active:scale-[0.98]"
                  >
                    <Building2 className="w-4 h-4 text-muted-foreground shrink-0" strokeWidth={1.5} />
                    <span>Operations</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDevLogin('super_admin')}
                    className="h-9 flex items-center gap-2 px-3 bg-foreground hover:opacity-90 text-background font-medium text-[13px] rounded-lg transition-opacity duration-150 active:scale-[0.98]"
                  >
                    <Terminal className="w-4 h-4 shrink-0" strokeWidth={1.5} />
                    <span>Admin console</span>
                  </button>
                </div>

                <div className="flex items-center gap-3 pt-3">
                  <div className="h-px flex-1 bg-border" />
                  <span className="text-[12px] text-muted-foreground whitespace-nowrap">
                    Or sign in with email
                  </span>
                  <div className="h-px flex-1 bg-border" />
                </div>
              </div>
            )}

            {/* Email & Password Form */}
            <form onSubmit={handleLogin} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-[13px] font-medium text-foreground block" htmlFor="email">
                  Clinical email
                </label>
                <input
                  id="email"
                  type="email"
                  placeholder="clinician@praxis.health"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={isLoading}
                  className="w-full h-10 px-3 rounded-lg bg-background border border-input text-foreground placeholder:text-muted-foreground/60 text-[14px] focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[13px] font-medium text-foreground block" htmlFor="password">
                  Password
                </label>
                <input
                  id="password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={isLoading}
                  className="w-full h-10 px-3 rounded-lg bg-background border border-input text-foreground placeholder:text-muted-foreground/60 text-[14px] focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full h-10 bg-foreground hover:opacity-90 text-background font-medium rounded-lg transition-opacity duration-150 text-[14px] disabled:opacity-60 active:scale-[0.98]"
              >
                {isLoading ? 'Authenticating...' : 'Sign in'}
              </button>
            </form>
          </div>
        </div>

        {/* Quiet Metadata */}
        <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[12px] text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-primary" strokeWidth={1.5} />
            DPDP Protected (India)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Lock className="w-4 h-4 text-primary" strokeWidth={1.5} />
            TLS encrypted
          </span>
          <span className="inline-flex items-center gap-1.5">
            <UserCheck className="w-4 h-4 text-primary" strokeWidth={1.5} />
            Local signal DSP
          </span>
        </div>
      </div>

      <div className="text-center text-[12px] text-muted-foreground">
        Urgent distress support: <Link href="/crisis" className="text-destructive hover:underline">Tele-MANAS 14416 (24/7)</Link>
      </div>
    </div>
  )
}
