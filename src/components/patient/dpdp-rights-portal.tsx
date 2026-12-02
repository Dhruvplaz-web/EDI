'use client';

import React, { useState, useEffect } from 'react';
import { Shield, Download, FileWarning, Trash2, UserPlus, CheckCircle2, RefreshCw, AlertCircle } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';

interface DpdpRequestView {
  id: string;
  type: 'access_export' | 'correction' | 'erasure' | 'grievance' | 'nominee';
  status: string;
  submittedAt: number;
  dueDate: number;
  details?: Record<string, unknown>;
}

export function DpdpRightsPortal({
  patientId,
  orgId,
}: {
  patientId: string;
  orgId: string;
}) {
  const [requests, setRequests] = useState<DpdpRequestView[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  // Correction / Grievance state
  const [requestKind, setRequestKind] = useState<'correction' | 'grievance'>('correction');
  const [requestNote, setRequestNote] = useState('');

  // Nominated Representative (MHA 2017 § 14 / DPDP § 14)
  const [nomineeName, setNomineeName] = useState('');
  const [nomineeRelation, setNomineeRelation] = useState('Spouse / Family');
  const [nomineePhone, setNomineePhone] = useState('+91 ');

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    async function load() {
      try {
        const res = await fetch(
          `/api/dpdp/rights?patientId=${encodeURIComponent(patientId)}&orgId=${encodeURIComponent(orgId)}`,
          { signal: controller.signal }
        );
        if (!res.ok) {
          const d = await res.json().catch(() => ({}));
          throw new Error(d.error || `Unable to load DPDP requests (${res.status})`);
        }
        const data = await res.json();
        if (active) setRequests(data.requests || []);
      } catch (err: unknown) {
        if (err instanceof Error && err.name === 'AbortError') return;
        if (active) setError(err instanceof Error ? err.message : 'Unable to fetch privacy log');
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
      controller.abort();
    };
  }, [patientId, orgId, reloadNonce]);

  const submitRight = async (type: DpdpRequestView['type'], details: Record<string, unknown>) => {
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch('/api/dpdp/rights', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ patientId, orgId, type, details }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || `Request failed (${res.status})`);
      }

      if (type === 'access_export' && data.exportBundle) {
        const blob = new Blob([JSON.stringify(data.exportBundle, null, 2)], {
          type: 'application/json;charset=utf-8',
        });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `dpdp-data-export-${patientId}-${Date.now()}.json`;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        toast.success('DPDP data bundle exported and logged.');
      } else if (type === 'erasure' && data.erasureResult) {
        toast.success(
          data.erasureResult.legalHold
            ? 'Erasure evaluated: telemetry purged; statutory 3-year clinical hold applies (NMC 2020).'
            : 'Erasure request submitted and logged.'
        );
      } else {
        toast.success(`DPDP request (${type}) registered cleanly.`);
      }

      setReloadNonce((n) => n + 1);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to submit DPDP request';
      setError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 font-sans">
      <Card className="bg-card border border-border rounded-xl">
        <CardHeader className="pb-3 border-b border-border">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="text-[16px] font-medium text-foreground flex items-center gap-2">
                <Shield className="w-4 h-4 text-primary" strokeWidth={1.5} />
                <span>Data Principal Rights (DPDP Act 2023 § 11–14)</span>
              </CardTitle>
              <CardDescription className="text-[13px] text-muted-foreground mt-0.5">
                Export your clinical telemetry bundle, request record correction, or register a Nominated Representative.
              </CardDescription>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                setLoading(true);
                setReloadNonce((n) => n + 1);
              }}
              className="h-8 text-xs border-border"
            >
              <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
            </Button>
          </div>
        </CardHeader>

        <CardContent className="pt-5 space-y-6">
          {error && (
            <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/30 text-destructive text-[12px] flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Quick Action Row: Portability Export + Statutory Erasure Check */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl border border-border bg-background space-y-3">
              <div className="text-[13px] font-medium text-foreground flex items-center gap-2">
                <Download className="w-4 h-4 text-primary" strokeWidth={1.5} />
                <span>Right to Access &amp; Portability (§ 11)</span>
              </div>
              <p className="text-[12px] text-muted-foreground leading-relaxed">
                Generate a machine-readable JSON copy of consent records, active prescriptions, and DPDP disclosures.
              </p>
              <Button
                type="button"
                size="sm"
                disabled={submitting}
                onClick={() => void submitRight('access_export', { channel: 'patient_portal' })}
                className="w-full h-9 bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-medium"
              >
                <Download className="w-3.5 h-3.5 mr-1.5" /> Download JSON Data Bundle
              </Button>
            </div>

            <div className="p-4 rounded-xl border border-border bg-background space-y-3">
              <div className="text-[13px] font-medium text-foreground flex items-center gap-2">
                <Trash2 className="w-4 h-4 text-destructive" strokeWidth={1.5} />
                <span>Right to Erasure Check (§ 12)</span>
              </div>
              <p className="text-[12px] text-muted-foreground leading-relaxed">
                Clear non-mandatory telemetry while preserving statutory 3-year clinical audit records under NMC 2020.
              </p>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={submitting}
                onClick={() => void submitRight('erasure', { reason: 'Patient erasure request via portal' })}
                className="w-full h-9 border-destructive/40 text-destructive hover:bg-destructive/10 text-xs font-medium"
              >
                <Trash2 className="w-3.5 h-3.5 mr-1.5" /> Submit Erasure Evaluation
              </Button>
            </div>
          </div>

          {/* Correction / Grievance Form */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!requestNote.trim()) return;
              void submitRight(requestKind, { description: requestNote.trim() });
              setRequestNote('');
            }}
            className="p-4 rounded-xl border border-border bg-background space-y-3"
          >
            <div className="text-[13px] font-medium text-foreground flex items-center gap-2">
              <FileWarning className="w-4 h-4 text-primary" strokeWidth={1.5} />
              <span>Correction &amp; Grievance Redressal (§ 12–13)</span>
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <select
                value={requestKind}
                onChange={(e) => setRequestKind(e.target.value as 'correction' | 'grievance')}
                aria-label="DPDP request type"
                className="h-9 rounded-lg border border-input bg-card px-3 text-[12px] text-foreground sm:w-52"
              >
                <option value="correction">Demographic / Record Correction</option>
                <option value="grievance">Privacy / Grievance Officer Notice</option>
              </select>
              <input
                type="text"
                value={requestNote}
                onChange={(e) => setRequestNote(e.target.value)}
                placeholder="Describe correction or grievance (do not enter Aadhaar)..."
                className="flex-1 h-9 rounded-lg border border-input bg-card px-3 text-[12px] text-foreground"
                required
              />
              <Button
                type="submit"
                size="sm"
                disabled={submitting || !requestNote.trim()}
                className="h-9 bg-foreground text-background hover:opacity-90 text-xs font-medium shrink-0"
              >
                Submit Request
              </Button>
            </div>
          </form>

          {/* Nominated Representative (MHA 2017 § 14 & DPDP § 14) */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!nomineeName.trim()) return;
              void submitRight('nominee', {
                nominee: {
                  name: nomineeName.trim(),
                  relationship: nomineeRelation,
                  phone: nomineePhone.trim(),
                  registeredAt: Date.now(),
                },
              });
              setNomineeName('');
            }}
            className="p-4 rounded-xl border border-border bg-background space-y-3"
          >
            <div className="text-[13px] font-medium text-foreground flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-primary" strokeWidth={1.5} />
              <span>Nominated Representative Registration (MHA 2017 § 14 &amp; DPDP § 14)</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                value={nomineeName}
                onChange={(e) => setNomineeName(e.target.value)}
                placeholder="Nominee full name"
                className="h-9 rounded-lg border border-input bg-card px-3 text-[12px] text-foreground"
                required
              />
              <input
                type="text"
                value={nomineeRelation}
                onChange={(e) => setNomineeRelation(e.target.value)}
                placeholder="Relationship"
                className="h-9 rounded-lg border border-input bg-card px-3 text-[12px] text-foreground"
                required
              />
              <input
                type="tel"
                value={nomineePhone}
                onChange={(e) => setNomineePhone(e.target.value)}
                placeholder="+91 98XXXXXXXX"
                className="h-9 rounded-lg border border-input bg-card px-3 text-[12px] font-mono text-foreground"
                required
              />
            </div>
            <Button
              type="submit"
              size="sm"
              variant="outline"
              disabled={submitting || !nomineeName.trim()}
              className="h-8 text-xs font-medium border-border"
            >
              Register Nominated Representative
            </Button>
          </form>

          {/* Request Audit History */}
          <div className="space-y-2">
            <div className="text-[12px] font-medium text-muted-foreground">Submitted DPDP Audit Log</div>
            {loading ? (
              <div className="h-16 rounded-lg bg-secondary animate-pulse" />
            ) : requests.length === 0 ? (
              <div className="p-5 text-center border border-dashed border-border rounded-lg text-[12px] text-muted-foreground">
                No DPDP Data Principal requests submitted yet.
              </div>
            ) : (
              <div className="border border-border rounded-lg divide-y divide-border overflow-hidden">
                {requests.map((r) => (
                  <div key={r.id} className="px-4 py-2.5 bg-background flex items-center justify-between text-[12px] gap-3">
                    <div className="min-w-0">
                      <span className="font-mono font-medium text-foreground uppercase">{r.type}</span>
                      <span className="text-muted-foreground ml-2 font-mono text-[11px]">{r.id}</span>
                    </div>
                    <span className="inline-flex items-center gap-1 text-[11px] font-mono text-[#15803D] dark:text-[#4ADE80] shrink-0">
                      <CheckCircle2 className="w-3 h-3" /> {r.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
