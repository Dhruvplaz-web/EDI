"use client"

import { useState, useEffect } from "react"
import { Users, Edit, UserX, Eye, Plus, RefreshCw, AlertCircle, ShieldCheck } from "lucide-react"
import { toast } from "sonner"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"

interface ManagedUser {
  id: string;
  email: string;
  role: string;
  status: string;
  lastLogin: string;
}

interface ActorAuditEvent {
  timestamp: number;
  action: string;
  patientId?: string;
  recordHash?: string;
}

const ROLE_CAPABILITY_SUMMARY: Record<string, string[]> = {
  super_admin: ['Platform audit governance', 'Break-glass override revocation', 'Organization RBAC assignment'],
  clinician: ['Full telepsychiatry consultations', 'Standard SOAP documentation', 'List A / O e-prescriptions (with NMC check)'],
  clinical_director: ['Supervise org clinicians', 'Verify NMC/SMC credentials', 'Review clinic triage queue'],
  specialist: ['Peer telepsychiatry consults', 'Specialist prescription workflows'],
  nurse: ['Patient triage & vitals check-in', 'Standard intake assistance'],
  billing_admin: ['Razorpay / GST & Stripe billing management', 'Clinician seat provisioning'],
  clinic_manager: ['Facility operations & room allocations', 'Practitioner verification & staff invites'],
  it_support: ['System audit stream visibility', 'Residency & health inspection'],
  patient: ['Own PHR viewer', 'DPDP Act rights & consent management', 'Teleconsultation room'],
}

export function AdminUsersClient({ canManageRoles, canViewLogs }: { canManageRoles: boolean; canViewLogs: boolean }) {
  const [users, setUsers] = useState<ManagedUser[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [isProvisionOpen, setIsProvisionOpen] = useState(false)
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteRole, setInviteRole] = useState('clinician')
  const [submitting, setSubmitting] = useState(false)
  const [reloadNonce, setReloadNonce] = useState(0)

  const [inspectedUser, setInspectedUser] = useState<ManagedUser | null>(null)
  const [actorLogs, setActorLogs] = useState<ActorAuditEvent[]>([])
  const [loadingLogs, setLoadingLogs] = useState(false)

  const loadUsers = () => {
    setLoading(true)
    setError(null)
    setReloadNonce((n) => n + 1)
  }

  useEffect(() => {
    const controller = new AbortController()
    let active = true
    async function run() {
      try {
        const res = await fetch('/api/admin/users', { signal: controller.signal })
        if (!res.ok) {
          const data = await res.json().catch(() => ({}))
          throw new Error(data.error || `Failed to load users (${res.status})`)
        }
        const data = await res.json()
        if (active) setUsers(data.users || [])
      } catch (err: unknown) {
        if (err instanceof Error && err.name === 'AbortError') return
        if (active) setError(err instanceof Error ? err.message : 'Unable to fetch users')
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

  const handleInspectUser = async (user: ManagedUser) => {
    setInspectedUser(user)
    setLoadingLogs(true)
    setActorLogs([])
    try {
      const res = await fetch('/api/admin/overview')
      if (res.ok) {
        const data = await res.json()
        const allLogs: Array<ActorAuditEvent & { actorId?: string }> = data.auditLogs || []
        setActorLogs(
          allLogs
            .filter((entry) => entry.actorId === user.id || entry.actorId === user.email)
            .slice(0, 6)
        )
      }
    } catch {
      // Leave empty audit slice cleanly if offline
    } finally {
      setLoadingLogs(false)
    }
  }

  const handleSendInvite = async () => {
    if (!inviteEmail.trim()) return
    setSubmitting(true)
    try {
      const res = await fetch('/api/admin/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: inviteEmail.trim(), role: inviteRole }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(data.error || 'Invitation failed')
      }
      toast.success(`Invited ${inviteEmail} as ${inviteRole}.`)
      setUsers((prev) => [
        { id: `inv_${Date.now()}`, email: inviteEmail.trim(), role: inviteRole, status: 'invited', lastLogin: 'Just invited' },
        ...prev,
      ])
      setInviteEmail('')
      setIsProvisionOpen(false)
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to invite user')
    } finally {
      setSubmitting(false)
    }
  }

  const handleUpdateRole = async (u: ManagedUser, nextRole: string) => {
    try {
      const res = await fetch('/api/admin/users', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ uid: u.id, role: nextRole }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'Role update failed')
      setUsers((prev) => prev.map((item) => (item.id === u.id ? { ...item, role: nextRole } : item)))
      if (inspectedUser?.id === u.id) {
        setInspectedUser({ ...u, role: nextRole })
      }
      toast.success(`Updated ${u.email} role to ${nextRole}.`)
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Unable to update role')
    }
  }

  const handleCycleRole = async (u: ManagedUser) => {
    const nextRole = u.role === 'clinician' ? 'clinical_director' : u.role === 'nurse' ? 'clinician' : 'nurse'
    await handleUpdateRole(u, nextRole)
  }

  return (
    <div className="space-y-6 font-sans">
      <header className="border-b border-border pb-4 flex justify-between items-end flex-wrap gap-4">
        <div>
          <h1 className="text-[24px] font-medium tracking-[-0.02em] text-foreground flex items-center gap-2.5">
            <Users className="h-5 w-5 text-primary" strokeWidth={1.5} />
            <span>User &amp; role directory</span>
          </h1>
          <p className="text-[13px] text-muted-foreground mt-1">
            Manage clinic staff invitations, RBAC claims, and security clearances.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => void loadUsers()}
            disabled={loading}
            className="h-9 border border-border bg-card hover:bg-secondary text-foreground px-3.5 rounded-lg text-[13px] font-medium flex items-center gap-1.5 transition-colors"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} strokeWidth={1.5} />
            <span>Refresh</span>
          </button>

          {canManageRoles && (
            <Dialog open={isProvisionOpen} onOpenChange={setIsProvisionOpen}>
              <DialogTrigger render={
                <button
                  type="button"
                  className="h-9 bg-primary hover:bg-primary/90 text-primary-foreground px-4 rounded-lg font-medium text-[13px] transition-colors flex items-center gap-2"
                >
                  <Plus className="h-4 w-4" strokeWidth={1.5} />
                  <span>Provision user</span>
                </button>
              } />
              <DialogContent className="bg-card border border-border text-foreground sm:max-w-[425px]">
                <DialogHeader>
                  <DialogTitle>Provision staff user</DialogTitle>
                  <DialogDescription className="text-muted-foreground">
                    Assign an email and security role. Zero-PHI invitation dispatched server-side.
                  </DialogDescription>
                </DialogHeader>
                <div className="grid gap-4 py-4 mt-2">
                  <div className="grid gap-2">
                    <label htmlFor="email" className="text-[13px] font-medium text-foreground">Email address</label>
                    <input
                      id="email"
                      type="email"
                      value={inviteEmail}
                      onChange={(e) => setInviteEmail(e.target.value)}
                      placeholder="doctor@praxis.in"
                      className="h-10 bg-background border border-input rounded-lg px-3 text-[13px] text-foreground focus:ring-2 focus:ring-ring focus:outline-none"
                    />
                  </div>
                  <div className="grid gap-2">
                    <label htmlFor="role" className="text-[13px] font-medium text-foreground">Security role</label>
                    <select
                      id="role"
                      value={inviteRole}
                      onChange={(e) => setInviteRole(e.target.value)}
                      className="h-10 bg-background border border-input rounded-lg px-3 text-[13px] text-foreground focus:ring-2 focus:ring-ring focus:outline-none"
                    >
                      <option value="clinician">Clinician (Full Medical Access)</option>
                      <option value="clinical_director">Clinical Director (Supervision)</option>
                      <option value="specialist">Specialist (Controlled Prescriptions)</option>
                      <option value="nurse">Nurse (Triage Access)</option>
                      <option value="billing_admin">Billing Admin (Financial Data)</option>
                      <option value="clinic_manager">Clinic Manager (Operations)</option>
                      <option value="it_support">IT Support (System Audits)</option>
                    </select>
                  </div>
                </div>
                <div className="flex justify-end gap-2.5 mt-2">
                  <button
                    type="button"
                    onClick={() => setIsProvisionOpen(false)}
                    className="h-9 px-4 rounded-lg border border-border text-[13px] font-medium text-muted-foreground hover:text-foreground transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleSendInvite()}
                    disabled={submitting || !inviteEmail.trim()}
                    className="h-9 bg-primary hover:bg-primary/90 disabled:opacity-50 text-primary-foreground px-4 rounded-lg text-[13px] font-medium transition-colors"
                  >
                    {submitting ? 'Inviting...' : 'Send invite'}
                  </button>
                </div>
              </DialogContent>
            </Dialog>
          )}
        </div>
      </header>

      {error && (
        <div className="p-4 rounded-xl bg-destructive/10 border border-destructive/30 text-destructive text-[13px] flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="bg-card border border-border rounded-xl overflow-x-auto">
        <table className="w-full text-left text-[13px] text-foreground">
          <thead className="bg-secondary/50 text-[11px] uppercase font-medium text-muted-foreground border-b border-border">
            <tr>
              <th className="px-6 py-3.5">User details</th>
              <th className="px-6 py-3.5">Security role</th>
              <th className="px-6 py-3.5">Status</th>
              <th className="px-6 py-3.5">Activity</th>
              <th className="px-6 py-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {loading ? (
              <tr>
                <td colSpan={5} className="px-6 py-8 text-center text-muted-foreground">Loading organization directory...</td>
              </tr>
            ) : users.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-6 py-12 text-center text-muted-foreground">
                  <div className="flex flex-col items-center justify-center">
                    <UserX className="h-9 w-9 mb-3 opacity-30" />
                    <p>No users found in this organization.</p>
                  </div>
                </td>
              </tr>
            ) : users.map((u) => (
              <tr key={u.id} className="hover:bg-secondary/30 transition-colors">
                <td className="px-6 py-4 min-w-0">
                  <div className="font-medium text-foreground truncate">{u.email}</div>
                  <div className="text-[11px] text-muted-foreground font-mono mt-0.5 truncate">{u.id}</div>
                </td>
                <td className="px-6 py-4">
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-[12px] font-mono bg-secondary border border-border text-foreground">
                    {u.role}
                  </span>
                </td>
                <td className="px-6 py-4">
                  <span className={`inline-flex items-center gap-1.5 text-[12px] font-medium ${u.status === 'active' ? 'text-[#15803D] dark:text-[#4ADE80]' : 'text-amber-600 dark:text-amber-400'}`}>
                    <span className={`h-1.5 w-1.5 rounded-full ${u.status === 'active' ? 'bg-[#16A34A]' : 'bg-amber-500'}`} />
                    {u.status}
                  </span>
                </td>
                <td className="px-6 py-4 text-muted-foreground text-[12px]">{u.lastLogin}</td>
                <td className="px-6 py-4 text-right space-x-1.5 whitespace-nowrap">
                  {canViewLogs && (
                    <button
                      type="button"
                      onClick={() => void handleInspectUser(u)}
                      className="p-2 text-muted-foreground hover:text-foreground hover:bg-secondary rounded-lg transition-colors"
                      title="Inspect Audit Identity & Permissions"
                      aria-label={`Inspect ${u.email}`}
                    >
                      <Eye className="h-4 w-4" strokeWidth={1.5} />
                    </button>
                  )}
                  {canManageRoles && (
                    <button
                      type="button"
                      onClick={() => void handleCycleRole(u)}
                      className="p-2 text-muted-foreground hover:text-primary hover:bg-primary/10 rounded-lg transition-colors"
                      title="Cycle Security Role"
                      aria-label={`Switch role for ${u.email}`}
                    >
                      <Edit className="h-4 w-4" strokeWidth={1.5} />
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Real Audit Identity & Permissions Inspector Dialog */}
      <Dialog open={Boolean(inspectedUser)} onOpenChange={(open) => { if (!open) setInspectedUser(null) }}>
        <DialogContent className="bg-card border border-border text-foreground sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-[16px]">
              <ShieldCheck className="w-4 h-4 text-primary" strokeWidth={1.5} />
              <span>Security Clearance &amp; Audit Identity</span>
            </DialogTitle>
            <DialogDescription className="text-muted-foreground font-mono text-[12px]">
              {inspectedUser?.email} · UID: {inspectedUser?.id}
            </DialogDescription>
          </DialogHeader>

          {inspectedUser && (
            <div className="space-y-4 pt-2 text-[13px]">
              <div className="rounded-lg border border-border bg-background p-3.5 space-y-2">
                <div className="text-[11px] font-mono uppercase text-muted-foreground">Role capabilities ({inspectedUser.role})</div>
                <ul className="space-y-1 text-[12px] text-foreground list-disc list-inside">
                  {(ROLE_CAPABILITY_SUMMARY[inspectedUser.role] || ['Authenticated session access']).map((cap) => (
                    <li key={cap}>{cap}</li>
                  ))}
                </ul>
              </div>

              {canManageRoles && (
                <div className="flex items-center justify-between gap-3">
                  <label htmlFor="inspect-role-select" className="text-[12px] font-medium text-muted-foreground">
                    Assign role:
                  </label>
                  <select
                    id="inspect-role-select"
                    value={inspectedUser.role}
                    onChange={(e) => void handleUpdateRole(inspectedUser, e.target.value)}
                    className="h-9 flex-1 bg-background border border-input rounded-lg px-2.5 text-[12px] font-mono text-foreground"
                  >
                    <option value="clinician">clinician</option>
                    <option value="clinical_director">clinical_director</option>
                    <option value="specialist">specialist</option>
                    <option value="nurse">nurse</option>
                    <option value="billing_admin">billing_admin</option>
                    <option value="clinic_manager">clinic_manager</option>
                    <option value="it_support">it_support</option>
                    <option value="patient">patient</option>
                  </select>
                </div>
              )}

              <div className="space-y-2">
                <div className="text-[11px] font-mono uppercase text-muted-foreground">Recent audit trail</div>
                {loadingLogs ? (
                  <div className="h-16 rounded-lg bg-secondary animate-pulse" />
                ) : actorLogs.length === 0 ? (
                  <p className="text-[12px] text-muted-foreground border border-dashed border-border rounded-lg p-3">
                    No recorded audit events for {inspectedUser.id} in the current active node.
                  </p>
                ) : (
                  <div className="border border-border rounded-lg divide-y divide-border font-mono text-[11px] max-h-40 overflow-y-auto">
                    {actorLogs.map((ev, idx) => (
                      <div key={ev.recordHash || idx} className="px-3 py-2 flex items-center justify-between gap-2">
                        <span className="text-primary">{ev.action}</span>
                        <span className="text-muted-foreground">{new Date(ev.timestamp).toLocaleTimeString('en-IN')}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
