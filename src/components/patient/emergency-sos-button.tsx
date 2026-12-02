'use client'

import { useState } from 'react';
import { ShieldAlert, AlertTriangle, Phone } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface EmergencySOSButtonProps {
  patientId: string;
  patientName: string;
}

export function EmergencySOSButton({ patientId, patientName }: EmergencySOSButtonProps) {
  const [confirming, setConfirming] = useState(false);
  const [triggered, setTriggered] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleTriggerSOS = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/crisis/sos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ patientId, patientName }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Could not reach server alert service.');
      }

      setTriggered(true);
      setConfirming(false);
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error
          ? `${err.message} Please dial 14416 (Tele-MANAS) or 112 directly.`
          : 'Alert failed. Please dial 14416 (Tele-MANAS) or 112 directly.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="font-sans space-y-2">
      {triggered ? (
        <div className="p-4 bg-destructive/10 border-2 border-destructive rounded-xl text-foreground text-xs space-y-2.5">
          <div className="font-semibold text-destructive flex items-center text-[13px]">
            <AlertTriangle className="w-4 h-4 mr-2 shrink-0" /> Urgent Crisis SOS Signal Broadcasted
          </div>
          <p className="text-foreground/90 leading-relaxed">
            Your session has been elevated to Triage Index 10.0 (Top Priority). A clinician will connect shortly. Protected under MHA 2017 § 19 confidentiality.
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            <a href="tel:14416" className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-destructive text-white font-medium text-xs">
              <Phone className="w-3.5 h-3.5" /> Call Tele-MANAS (14416)
            </a>
            <a href="tel:18005990019" className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-card border border-border text-foreground font-medium text-xs">
              <Phone className="w-3.5 h-3.5" /> Call KIRAN (1800-599-0019)
            </a>
            <a href="tel:112" className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-card border border-border text-foreground font-medium text-xs">
              <Phone className="w-3.5 h-3.5" /> Emergency 112
            </a>
          </div>
        </div>
      ) : confirming ? (
        <div className="p-4 bg-destructive/10 border border-destructive/40 rounded-xl space-y-3 text-xs">
          <p className="font-medium text-foreground">
            Confirm immediate crisis escalation to the clinical triage team?
          </p>
          {errorMsg && <p className="text-destructive font-medium">{errorMsg}</p>}
          <div className="flex flex-wrap gap-2">
            <Button
              onClick={handleTriggerSOS}
              disabled={loading}
              className="bg-destructive hover:opacity-90 text-white text-xs font-medium h-8"
            >
              {loading ? 'Broadcasting...' : 'Yes, escalate now'}
            </Button>
            <Button
              variant="outline"
              onClick={() => { setConfirming(false); setErrorMsg(null); }}
              className="text-xs bg-card border-border text-foreground h-8"
            >
              Cancel
            </Button>
            <a href="tel:14416" className="inline-flex items-center gap-1 px-3 h-8 rounded-md border border-border bg-card text-destructive font-medium text-xs">
              <Phone className="w-3.5 h-3.5" /> Dial 14416
            </a>
          </div>
        </div>
      ) : (
        <Button
          onClick={() => setConfirming(true)}
          disabled={loading}
          className="w-full h-11 bg-destructive hover:opacity-90 text-white font-medium text-xs rounded-xl tracking-wide uppercase"
        >
          <ShieldAlert className="w-4 h-4 mr-2" />
          Emergency Crisis SOS Escalation
        </Button>
      )}
    </div>
  );
}
