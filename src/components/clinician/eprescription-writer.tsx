'use client'

import { useState } from 'react';
import { Pill, CheckCircle2, ShieldCheck, AlertTriangle, Printer, Loader2 } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { logComplianceAudit } from '@/lib/telemetry/audit-trail-logger';

export interface PrescriptionData {
  patientId: string;
  patientName: string;
  icdCode: string;
  medication: string;
  dosage: string;
  refills: string;
  instructions: string;
  timestamp: string;
}

interface EPrescriptionWriterProps {
  patientName: string;
  patientId: string;
  consultationId?: string;
  patientAge?: number;
  patientGender?: string;
  canPrescribe?: boolean;
  onIssuePrescription?: (prescription: PrescriptionData) => void;
}

export function EPrescriptionWriter({
  patientName,
  patientId,
  consultationId,
  patientAge = 30,
  patientGender = 'other',
  canPrescribe = true,
  onIssuePrescription,
}: EPrescriptionWriterProps) {
  const [icdCode, setIcdCode] = useState('F41.1');
  const [medication, setMedication] = useState('Sertraline');
  const [strength, setStrength] = useState('50 mg');
  const [dosageForm, setDosageForm] = useState<'tablet' | 'capsule' | 'syrup' | 'drops' | 'cream' | 'inhaler'>('tablet');
  const [frequency, setFrequency] = useState('1-0-0 (Once daily after breakfast)');
  const [durationDays, setDurationDays] = useState(14);
  const [consultMode, setConsultMode] = useState<'video' | 'audio' | 'text'>('video');
  const [consultType, setConsultType] = useState<'first_consultation' | 'follow_up'>('first_consultation');
  const [instructions, setInstructions] = useState('Combine with daily 4-4-4-4 Box Breathing therapy.');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [issuedRx, setIssuedRx] = useState<{
    id: string;
    signatureHash?: string;
    printableHtml?: string;
  } | null>(null);

  const handleIssue = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setErrorMsg(null);

    try {
      const res = await fetch('/api/clinical/prescriptions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          consultationId: consultationId || `cons_${patientId}`,
          consultMode,
          consultType,
          patient: {
            id: patientId,
            name: patientName,
            ageYears: patientAge,
            sex: patientGender.toLowerCase().includes('female')
              ? 'female'
              : patientGender.toLowerCase().includes('male')
              ? 'male'
              : 'other',
          },
          diagnosisNotes: `${icdCode} psychiatric tele-consultation care plan`,
          medications: [
            {
              genericName: medication,
              dosageForm,
              strength,
              frequency,
              durationDays,
              totalQuantity: durationDays,
              instructions,
            },
          ],
          followUpAdvice: instructions,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(data.error || `Prescription rejected (${res.status}). Check practitioner verification and NMC rules.`);
        return;
      }

      setIssuedRx({
        id: data.prescription?.id || `rx_${Date.now()}`,
        signatureHash: data.prescription?.digitalSignatureHash,
        printableHtml: data.printableHtml,
      });

      void logComplianceAudit({
        action: 'ISSUE_PRESCRIPTION',
        patientId,
        details: `Issued NMC-compliant e-prescription for ${medication} ${strength}`,
      });

      if (onIssuePrescription) {
        onIssuePrescription({
          patientId,
          patientName,
          icdCode,
          medication: `${medication} ${strength}`,
          dosage: frequency,
          refills: '0',
          instructions,
          timestamp: new Date().toISOString(),
        });
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Network error issuing e-prescription.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePrintOrDownload = () => {
    if (!issuedRx?.printableHtml) return;
    const blob = new Blob([issuedRx.printableHtml], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${issuedRx.id}.html`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <Card className="bg-card border border-border rounded-xl text-foreground font-sans">
      <CardHeader className="pb-3 border-b border-border">
        <CardTitle className="text-[15px] font-medium text-foreground flex items-center gap-2">
          <Pill className="w-4 h-4 text-primary" strokeWidth={1.5} />
          <span>NMC 2020 compliant e-prescription writer</span>
        </CardTitle>
        <CardDescription className="text-[12px] text-muted-foreground">
          Server-enforced List O/A/B rules, Schedule X &amp; NDPS ban, and RMP verification gate.
        </CardDescription>
      </CardHeader>

      <CardContent className="pt-4 space-y-3">
        {!canPrescribe && (
          <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-lg text-amber-800 dark:text-amber-300 text-xs flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              Your role/profile is restricted from issuing prescriptions (e.g., Clinical Psychologist or non-RMP under NMC Telemedicine Guidelines 2020).
            </span>
          </div>
        )}

        {errorMsg && (
          <div className="p-3 bg-destructive/10 border border-destructive/30 rounded-lg text-destructive text-xs flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {issuedRx ? (
          <div className="p-4 bg-[#16A34A]/10 border border-[#16A34A]/25 rounded-xl space-y-2.5 text-xs">
            <div className="text-[#15803D] dark:text-[#4ADE80] font-medium flex items-center text-[13px]">
              <CheckCircle2 className="w-4 h-4 mr-1.5" /> E-Prescription persisted &amp; cryptographically sealed
            </div>
            <div className="text-foreground font-mono text-[11px] space-y-0.5">
              <div>Prescription ID: {issuedRx.id}</div>
              <div>Patient: {patientName} ({patientId})</div>
              <div>ICD-11 Code: {icdCode}</div>
              <div>Medication: {medication} {strength} ({dosageForm})</div>
              <div>Schedule: {frequency} · {durationDays} days</div>
              {issuedRx.signatureHash && (
                <div className="truncate text-[10px] text-[#15803D] dark:text-[#4ADE80]">Seal: {issuedRx.signatureHash}</div>
              )}
            </div>
            <div className="flex items-center gap-2 pt-2">
              {issuedRx.printableHtml && (
                <Button size="sm" variant="outline" onClick={handlePrintOrDownload} className="text-xs border-border bg-card text-foreground">
                  <Printer className="w-3.5 h-3.5 mr-1.5" /> Download NMC format Rx
                </Button>
              )}
              <Button size="sm" variant="ghost" onClick={() => setIssuedRx(null)} className="text-xs text-muted-foreground hover:text-foreground">
                Issue another care plan
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleIssue} className="space-y-3 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] text-muted-foreground font-medium">ICD-11 diagnostic code</label>
                <select
                  value={icdCode}
                  onChange={(e) => setIcdCode(e.target.value)}
                  className="w-full h-9 px-2.5 bg-background border border-input rounded-lg text-foreground text-xs font-mono"
                >
                  <option value="F41.1">F41.1 - Generalized Anxiety</option>
                  <option value="F32.1">F32.1 - Major Depressive Disorder</option>
                  <option value="F43.1">F43.1 - PTSD</option>
                  <option value="F51.0">F51.0 - Primary Insomnia</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] text-muted-foreground font-medium">Consult mode (NMC 2020)</label>
                <select
                  value={consultMode}
                  onChange={(e) => setConsultMode(e.target.value as 'video' | 'audio' | 'text')}
                  className="w-full h-9 px-2.5 bg-background border border-input rounded-lg text-foreground text-xs font-mono"
                >
                  <option value="video">Video (List A Permitted)</option>
                  <option value="audio">Audio Only</option>
                  <option value="text">Text Only</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] text-muted-foreground font-medium">Consult type</label>
                <select
                  value={consultType}
                  onChange={(e) => setConsultType(e.target.value as 'first_consultation' | 'follow_up')}
                  className="w-full h-9 px-2.5 bg-background border border-input rounded-lg text-foreground text-xs font-mono"
                >
                  <option value="first_consultation">First Consultation</option>
                  <option value="follow_up">Follow-Up</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] text-muted-foreground font-medium">Generic medication</label>
                <input
                  type="text"
                  value={medication}
                  onChange={(e) => setMedication(e.target.value)}
                  className="w-full h-9 px-2.5 bg-background border border-input rounded-lg text-foreground text-xs font-mono"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] text-muted-foreground font-medium">Strength</label>
                <input
                  type="text"
                  value={strength}
                  onChange={(e) => setStrength(e.target.value)}
                  className="w-full h-9 px-2.5 bg-background border border-input rounded-lg text-foreground text-xs font-mono"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] text-muted-foreground font-medium">Dosage form</label>
                <select
                  value={dosageForm}
                  onChange={(e) => setDosageForm(e.target.value as typeof dosageForm)}
                  className="w-full h-9 px-2.5 bg-background border border-input rounded-lg text-foreground text-xs font-mono"
                >
                  <option value="tablet">Tablet</option>
                  <option value="capsule">Capsule</option>
                  <option value="syrup">Syrup</option>
                  <option value="drops">Drops</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] text-muted-foreground font-medium">Dosage frequency</label>
                <input
                  type="text"
                  value={frequency}
                  onChange={(e) => setFrequency(e.target.value)}
                  className="w-full h-9 px-2.5 bg-background border border-input rounded-lg text-foreground text-xs font-mono"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] text-muted-foreground font-medium">Duration (Days)</label>
                <input
                  type="number"
                  min={1}
                  max={90}
                  value={durationDays}
                  onChange={(e) => setDurationDays(Number(e.target.value) || 1)}
                  className="w-full h-9 px-2.5 bg-background border border-input rounded-lg text-foreground text-xs font-mono"
                  required
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] text-muted-foreground font-medium">Care plan directives</label>
              <textarea
                rows={2}
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                className="w-full p-2.5 bg-background border border-input rounded-lg text-foreground text-xs"
              />
            </div>

            <Button
              type="submit"
              disabled={isSubmitting || !canPrescribe}
              className="w-full h-9 bg-primary hover:bg-primary/90 text-primary-foreground font-medium text-xs disabled:opacity-50"
            >
              {isSubmitting ? (
                <><Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> Validating NMC 2020 &amp; signing...</>
              ) : (
                <><ShieldCheck className="w-4 h-4 mr-1.5" /> Validate, seal &amp; issue e-prescription</>
              )}
            </Button>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
