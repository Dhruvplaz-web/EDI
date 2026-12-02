'use client'

import { useState, useEffect } from 'react';
import { AlertOctagon, PhoneCall, MapPin, User, ShieldAlert, X, CheckCircle2, Phone } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';

interface EmergencyEscalationModalProps {
  patientId?: string;
  patientName: string;
  patientPhone: string;
  emergencyContact: { name: string; relation: string; phone: string };
  locationAddress: string;
  onClose: () => void;
}

export function EmergencyEscalationModal({
  patientId = 'PAT-101',
  patientName,
  patientPhone,
  emergencyContact,
  locationAddress,
  onClose
}: EmergencyEscalationModalProps) {
  const [dispatching, setDispatching] = useState(false);
  const [dispatched, setDispatched] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleDispatchEMS = async () => {
    setDispatching(true);
    try {
      const res = await fetch('/api/crisis/sos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          patientId,
          patientName,
          reason: `Clinician SOS escalation initiated · Address: ${locationAddress}`,
        }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error || 'Crisis endpoint unavailable');
      }
      setDispatched(true);
      toast.success(`Crisis escalation recorded for ${patientName}.`);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Unable to reach SOS endpoint — dial 112 directly.');
    } finally {
      setDispatching(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="ems-modal-title"
      className="fixed inset-0 z-50 bg-foreground/40 backdrop-blur-sm flex items-center justify-center p-4 font-sans"
    >
      <Card className="w-full max-w-lg bg-card border-2 border-destructive text-foreground shadow-xl">
        <CardHeader className="border-b border-border pb-4">
          <div className="flex justify-between items-start gap-3">
            <div className="flex items-center gap-2.5">
              <AlertOctagon className="w-5 h-5 text-destructive shrink-0" strokeWidth={1.75} />
              <div>
                <CardTitle id="ems-modal-title" className="text-[16px] font-medium text-foreground">
                  Crisis &amp; Emergency Escalation (India 112)
                </CardTitle>
                <CardDescription className="text-[12px] text-muted-foreground">
                  Audit-logged escalation notice and verified local emergency contact summary.
                </CardDescription>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close escalation modal"
              className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </CardHeader>

        <CardContent className="p-5 space-y-3.5 text-xs">
          {dispatched ? (
            <div className="p-4 rounded-xl bg-destructive/10 border border-destructive/30 space-y-3">
              <div className="flex items-center gap-2 font-medium text-destructive text-[13px]">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Escalation audit logged for {patientName}</span>
              </div>
              <p className="text-foreground/90 leading-relaxed">
                Place immediate voice call via ERSS 112 or coordinate directly with the emergency contact below. Automated software alerts do not substitute for direct medical dispatch.
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                <a href="tel:112" className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-destructive text-white font-medium">
                  <Phone className="w-3.5 h-3.5" /> Dial 112 (ERSS)
                </a>
                <a href="tel:14416" className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-border bg-background text-foreground font-medium">
                  <Phone className="w-3.5 h-3.5" /> Tele-MANAS (14416)
                </a>
              </div>
            </div>
          ) : (
            <>
              <div className="p-3.5 bg-background rounded-xl border border-border space-y-1 font-mono">
                <div className="text-foreground font-medium flex items-center gap-1.5 text-[13px] font-sans">
                  <User className="w-4 h-4 text-destructive" /> Patient: {patientName}
                </div>
                <div className="text-muted-foreground">Direct phone: {patientPhone}</div>
              </div>

              <div className="p-3.5 bg-background rounded-xl border border-border space-y-1 font-mono">
                <div className="text-foreground font-medium flex items-center gap-1.5 text-[13px] font-sans">
                  <MapPin className="w-4 h-4 text-destructive" /> Registered location
                </div>
                <div className="text-muted-foreground">{locationAddress}</div>
              </div>

              <div className="p-3.5 bg-background rounded-xl border border-border space-y-1 font-mono">
                <div className="text-foreground font-medium flex items-center gap-1.5 text-[13px] font-sans">
                  <PhoneCall className="w-4 h-4 text-destructive" /> Nominated Rep / Emergency Contact
                </div>
                <div className="text-muted-foreground">
                  {emergencyContact.name} ({emergencyContact.relation}) — {emergencyContact.phone}
                </div>
              </div>
            </>
          )}

          <div className="pt-2 flex justify-end gap-2.5">
            <Button variant="outline" onClick={onClose} className="border-border text-foreground text-xs h-9">
              {dispatched ? 'Done' : 'Cancel'}
            </Button>
            {!dispatched && (
              <Button
                onClick={() => void handleDispatchEMS()}
                disabled={dispatching}
                className="bg-destructive hover:opacity-90 text-white font-medium h-9 px-5 text-xs"
              >
                <ShieldAlert className="w-4 h-4 mr-1.5" />
                {dispatching ? 'Logging Escalation...' : 'Log Escalation & Activate Protocol'}
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
