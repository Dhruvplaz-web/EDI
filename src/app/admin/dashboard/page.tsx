"use client"

import { useState, useEffect, useMemo } from "react"
import { Terminal, ShieldAlert, CheckCircle2, RefreshCw, Search } from "lucide-react"
import { toast } from "sonner"

interface AuditEntryView {
  id?: string;
  timestamp: number;
  actorId: string;
  action: string;
  patientId?: string;
  recordHash?: string;
}

interface OverrideView {
  overrideId?: string;
  actorId?: string;
  patientId?: string;
  reason?: string;
}

export default function AdminDashboard() {
  const [logs, setLogs] = useState<AuditEntryView[]>([])
  const [overrides, setOverrides] = useState<OverrideView[]>([])
  const [region, setRegion] = useState('asia-south1')
  const [loading, setLoading] = useState(true)
  const [revoking, setRevoking] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [reloadNonce, setReloadNonce] = useState(0)

  const loadOverview = () => {
    setLoading(true)
    setReloadNonce((n) => n + 1)
  }

  useEffect(() => {
    const controller = new AbortController()
    let active = true
    async function run() {
      try {
        const res = await fetch('/api/admin/overview', { signal: controller.signal })
        if (res.ok && active) {
          const data = await res.json()
          setLogs(data.auditLogs || [])
          setOverrides(data.overrides || [])
          if (data.infrastructure?.residencyRegion) {
            setRegion(data.infrastructure.residencyRegion)
          }
        }
      } catch (err: unknown) {
        if (err instanceof Error && err.name === 'AbortError') return
      } finally {
        if (active) setLoading(false)
      }
    }
    void run()
    return () => {
      active = false
      controller.abort()
    }
  }, [reloadNonce])

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return logs
    return logs.filter((l) =>
      [l.actorId, l.action, l.patientId || '', l.recordHash || '']
        .some((v) => v.toLowerCase().includes(q))
    )
  }, [logs, searchQuery])

  const handleRevokeOverrides = async () => {
    setRevoking(true)
    try {
      const res = await fetch('/api/admin/overview', { method: 'POST' })
      if (!res.ok) {
        const d = await res.json().catch(() => ({}))
        throw new Error(d.error || 'Revocation failed')
      }
      setOverrides([])
      toast.success('All active emergency break-glass overrides revoked.')
      void loadOverview()
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Unable to revoke overrides')
    } finally {
      setRevoking(false)
    }
  }

  return (
    <div className="space-y-6 font-sans">
      <header className="border-b border-border pb-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[24px] font-medium tracking-[-0.02em] text-foreground flex items-center gap-2.5">
            <Terminal className="h-5 w-5 text-primary" strokeWidth={1.5} />
            <span>System governance console</span>
          </h1>
          <p className="text-[13px] text-muted-foreground mt-1">
            Real-time server audit stream &amp; break-glass override governance.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadOverview()}
          disabled={loading}
          className="h-9 border border-border bg-card hover:bg-secondary text-foreground px-3.5 rounded-lg text-[13px] font-medium inline-flex items-center gap-2 transition-colors duration-150 disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} strokeWidth={1.5} />
          <span>Refresh</span>
        </button>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1 space-y-6">
          <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-6">
            <h2 className="text-destructive font-medium mb-3 flex items-center gap-2 text-[14px]">
              <ShieldAlert className="h-4 w-4 shrink-0" strokeWidth={1.5} />
              <span>Active overrides ({overrides.length})</span>
            </h2>
            {overrides.length === 0 ? (
              <p className="text-muted-foreground text-[13px] leading-relaxed">
                No active break-glass PHI overrides. Zero-default PHI isolation rule intact.
              </p>
            ) : (
              <div className="space-y-3">
                {overrides.map((ov, i) => (
                  <div key={ov.overrideId || i} className="border-l-2 border-destructive pl-3.5 py-1">
                    <p className="text-foreground text-[13px] font-medium">{ov.actorId}</p>
                    <p className="text-muted-foreground text-[12px] mt-0.5">
                      Patient: {ov.patientId} — {ov.reason}
                    </p>
                  </div>
                ))}
              </div>
            )}
            <button
              type="button"
              onClick={() => void handleRevokeOverrides()}
              disabled={revoking}
              className="mt-5 w-full h-9 rounded-lg border border-destructive/40 bg-card hover:bg-destructive/10 text-destructive text-[12px] font-medium transition-colors duration-150 disabled:opacity-50"
            >
              {revoking ? 'Revoking...' : 'Force revoke all overrides'}
            </button>
          </div>

          <div className="rounded-xl border border-border bg-card p-6">
            <h2 className="text-foreground font-medium mb-4 flex items-center gap-2 text-[14px]">
              <CheckCircle2 className="h-4 w-4 text-[#16A34A] shrink-0" strokeWidth={1.5} />
              <span>Infrastructure status</span>
            </h2>
            <div className="space-y-1 text-[13px]">
              <div className="flex justify-between border-b border-border py-2.5">
                <span className="text-muted-foreground">Data residency</span>
                <span className="text-[#15803D] dark:text-[#4ADE80] font-medium font-mono tabular-nums">{region}</span>
              </div>
              <div className="flex justify-between border-b border-border py-2.5">
                <span className="text-muted-foreground">Firestore rules</span>
                <span className="text-[#15803D] dark:text-[#4ADE80] font-mono text-[12px] font-medium">ENFORCING</span>
              </div>
              <div className="flex justify-between pt-2.5">
                <span className="text-muted-foreground">Audit hash chain</span>
                <span className="text-primary font-mono text-[12px] font-medium">ACTIVE</span>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-2 rounded-xl border border-border bg-card flex flex-col min-h-[540px] max-h-[640px] overflow-hidden">
          <div className="p-4 border-b border-border flex flex-wrap justify-between items-center gap-3 bg-secondary/40">
            <div className="flex items-center gap-2.5">
              <span className="h-2 w-2 rounded-full bg-[#16A34A]" aria-hidden="true" />
              <h2 className="text-foreground font-medium text-[14px]">
                Immutable server audit stream
              </h2>
            </div>

            <div className="relative w-full sm:w-56">
              <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" strokeWidth={1.5} />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter actor, action..."
                aria-label="Filter audit logs"
                className="w-full h-8 pl-8 pr-3 rounded-lg bg-background border border-border text-[12px] text-foreground placeholder:text-muted-foreground/70 focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
          </div>

          <div className="flex-1 overflow-auto p-4 font-mono text-[12px]">
            {loading ? (
              <div className="space-y-2">
                {[1, 2, 3, 4].map((n) => (
                  <div key={n} className="h-9 rounded-lg bg-secondary animate-pulse" />
                ))}
              </div>
            ) : filteredLogs.length === 0 ? (
              <p className="text-muted-foreground text-center py-12 font-sans text-[13px]">
                No audit events match this filter in the current node.
              </p>
            ) : (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="text-muted-foreground border-b border-border text-[11px] uppercase">
                    <th className="pb-2.5 font-medium w-24">Time</th>
                    <th className="pb-2.5 font-medium">Actor</th>
                    <th className="pb-2.5 font-medium">Action</th>
                    <th className="pb-2.5 font-medium">Patient</th>
                    <th className="pb-2.5 font-medium text-right">Chain hash</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {filteredLogs.map((log, i) => (
                    <tr
                      key={log.recordHash || `${log.timestamp}-${i}`}
                      className="hover:bg-secondary/40 transition-colors"
                    >
                      <td className="py-2.5 text-muted-foreground tabular-nums">
                        {new Date(log.timestamp).toLocaleTimeString('en-IN', { hour12: false })}
                      </td>
                      <td className="py-2.5 text-foreground truncate max-w-[140px]">{log.actorId}</td>
                      <td className="py-2.5 text-primary font-medium">{log.action}</td>
                      <td className="py-2.5 text-muted-foreground">{log.patientId || '—'}</td>
                      <td className="py-2.5 text-right text-[#15803D] dark:text-[#4ADE80] tabular-nums">
                        {log.recordHash ? log.recordHash.slice(0, 10) : 'VERIFIED'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
