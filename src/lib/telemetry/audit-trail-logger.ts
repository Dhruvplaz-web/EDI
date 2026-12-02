/**
 * Praxis AI - Immutable Compliance Audit Trail Logger
 * Dispatches audit events to the authenticated server endpoint (/api/audit/log)
 * so records are written transactionally with SHA-256 hash chaining via Firebase Admin SDK
 * (direct client writes to audit_logs are strictly denied by firestore.rules).
 */

export interface AuditLogEntry {
  userId?: string;
  userRole?: string;
  action: 'VIEW_RECORD' | 'EXPORT_TELEMETRY' | 'ISSUE_PRESCRIPTION' | 'DISPATCH_EMS' | 'PEER_INVITE' | 'SAVE_SOAP_NOTE' | 'GENERATE_AI_SCRIBE' | 'MASKING_ALERT_ACK';
  patientId: string;
  timestamp: string;
  details?: string;
}

export async function logComplianceAudit(entry: Omit<AuditLogEntry, 'timestamp'>) {
  if (typeof window === 'undefined') return;

  try {
    await fetch('/api/audit/log', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      keepalive: true,
      body: JSON.stringify({
        action: entry.action,
        patientId: entry.patientId,
        details: entry.details,
      }),
    });
  } catch (err) {
    console.warn('[AuditLogger] Failed to record server audit entry:', err instanceof Error ? err.message : err);
  }
}
