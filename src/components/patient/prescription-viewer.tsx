'use client'

import { useState, useEffect } from 'react';
import { Pill, Download, AlertCircle, RefreshCw } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

interface PrescriptionItemView {
  genericName: string;
  strength: string;
  dosageForm: string;
  frequency: string;
  durationDays: number;
  instructions?: string;
}

interface StoredPrescriptionView {
  id: string;
  createdAt: number;
  consultMode: string;
  diagnosisNotes: string;
  digitalSignatureHash?: string;
  printableHtml?: string;
  practitioner: {
    name: string;
    registrationNumber: string;
    medicalCouncil: string;
  };
  medications: PrescriptionItemView[];
}

export function PrescriptionViewer({ patientId }: { patientId?: string }) {
  const [prescriptions, setPrescriptions] = useState<StoredPrescriptionView[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  const loadPrescriptions = () => {
    setLoading(true);
    setError(null);
    setReloadNonce((n) => n + 1);
  };

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    async function run() {
      try {
        const qs = patientId ? `?patientId=${encodeURIComponent(patientId)}` : '';
        const res = await fetch(`/api/clinical/prescriptions${qs}`, { signal: controller.signal });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.error || `Failed to load prescriptions (${res.status})`);
        }
        const data = await res.json();
        if (active) setPrescriptions(data.prescriptions || []);
      } catch (err: unknown) {
        if (err instanceof Error && err.name === 'AbortError') return;
        if (active) setError(err instanceof Error ? err.message : 'Unable to fetch prescriptions.');
      } finally {
        if (active) setLoading(false);
      }
    }
    void run();
    return () => {
      active = false;
      controller.abort();
    };
  }, [patientId, reloadNonce]);

  const handleDownload = (rx: StoredPrescriptionView) => {
    if (!rx.printableHtml) return;
    const blob = new Blob([rx.printableHtml], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${rx.id}-prescription.html`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <Card className="bg-card border border-border rounded-xl text-foreground font-sans">
      <CardHeader className="pb-3 border-b border-border">
        <CardTitle className="text-[15px] font-medium text-foreground flex items-center gap-2">
          <Pill className="w-4 h-4 text-primary" strokeWidth={1.5} />
          <span>Digital e-prescriptions &amp; care plans</span>
        </CardTitle>
        <CardDescription className="text-[12px] text-muted-foreground">
          Registered Medical Practitioner prescriptions issued under NMC Telemedicine Guidelines 2020.
        </CardDescription>
      </CardHeader>

      <CardContent className="pt-4 space-y-3 text-xs">
        {loading ? (
          <div className="space-y-2">
            {[1, 2].map((n) => (
              <div key={n} className="h-24 rounded-xl bg-secondary animate-pulse border border-border" />
            ))}
          </div>
        ) : error ? (
          <div className="p-4 rounded-xl bg-destructive/10 border border-destructive/30 text-destructive space-y-2">
            <div className="flex items-center gap-2 font-medium">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
            <Button size="sm" variant="outline" onClick={() => void loadPrescriptions()} className="text-xs border-border bg-card text-foreground">
              <RefreshCw className="w-3.5 h-3.5 mr-1.5" /> Retry
            </Button>
          </div>
        ) : prescriptions.length === 0 ? (
          <div className="p-6 text-center rounded-xl border border-dashed border-border bg-background space-y-1.5">
            <Pill className="w-6 h-6 text-muted-foreground mx-auto opacity-60" strokeWidth={1.5} />
            <p className="font-medium text-foreground text-[13px]">No active prescriptions yet</p>
            <p className="text-[12px] text-muted-foreground max-w-md mx-auto">
              When your Registered Medical Practitioner issues a digital prescription during tele-consultation, it appears here securely.
            </p>
          </div>
        ) : (
          prescriptions.map((rx) => (
            <div key={rx.id} className="p-4 bg-background border border-border rounded-xl space-y-2.5">
              <div className="flex justify-between items-start gap-2 min-w-0">
                <div className="min-w-0">
                  <div className="text-foreground font-medium text-[14px] truncate">
                    {rx.medications.map((m) => `${m.genericName} ${m.strength}`).join(', ')}
                  </div>
                  <div className="text-[11px] font-mono text-muted-foreground mt-0.5 truncate">
                    {rx.practitioner.name} ({rx.practitioner.registrationNumber}) · {new Date(rx.createdAt).toLocaleDateString('en-IN')}
                  </div>
                </div>
                <span className="px-2 py-0.5 bg-[#16A34A]/10 text-[#15803D] dark:text-[#4ADE80] border border-[#16A34A]/25 text-[11px] font-mono rounded-md shrink-0">
                  Signed Rx
                </span>
              </div>

              <div className="text-muted-foreground text-[12px] space-y-1 border-t border-border pt-2.5">
                <div>Clinical note: <span className="font-medium text-foreground">{rx.diagnosisNotes}</span></div>
                {rx.medications.map((m, idx) => (
                  <div key={idx} className="font-mono text-[11px]">
                    {m.genericName} ({m.dosageForm}): {m.frequency} · {m.durationDays} days
                  </div>
                ))}
              </div>

              <Button
                size="sm"
                variant="outline"
                onClick={() => handleDownload(rx)}
                disabled={!rx.printableHtml}
                className="w-full h-9 border-border bg-card text-xs text-foreground hover:bg-secondary mt-1"
              >
                <Download className="w-3.5 h-3.5 mr-1.5 text-primary" /> Download NMC format Rx
              </Button>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}
