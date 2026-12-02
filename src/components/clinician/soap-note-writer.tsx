'use client'

import { useState, useEffect } from 'react';
import { FileText, Check, Copy, Loader2, Save, AlertTriangle, ShieldCheck, Microscope } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ClinicalSignalEngine } from '@/lib/telemetry/signal-engine';
import { logComplianceAudit } from '@/lib/telemetry/audit-trail-logger';
import { saveSoapDraft, loadSoapDraft, clearSoapDraft } from '@/lib/clinical/soap-draft-storage';

function stripRawTelemetryFromNote(text: string): string {
  return text
    .replace(/Real-time biometric edge telemetry[^.]*\./gi, 'Clinical mental status observation documented during tele-consultation.')
    .replace(/Sustained eyebrow contraction rate[^.]*\./gi, '')
    .replace(/Eyelid occlusion blink rate[^.]*\./gi, '')
    .replace(/Elevated vocal acoustic jitter[^.]*\./gi, '')
    .replace(/Marked vocal prosodic flattening[^.]*\./gi, '')
    .replace(/Acoustic Jitter[^.\n]*[.\n]?/gi, '')
    .replace(/Corrugator.*$/gm, '')
    .replace(/Incongruence Metric D\(t\):.*$/gm, '')
    .replace(/CRITICAL: Cross-modal discrepancy[^.]*\./gi, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

interface SOAPNoteWriterProps {
  patientName: string;
  patientId?: string;
  clinicianLabel?: string;
  primaryDiagnosis?: string;
  subjectiveScore: number;
  emaStress: number;
  rFrown: number;
  rBlink: number;
  discrepancyAlert: boolean;
  discrepancyD?: number;
  speechJitter?: number;
  isFlatAffect?: boolean;
  sessionTranscript?: string;
  attentionWeights?: {
    visual: number;
    acoustic: number;
    linguistic: number;
  };
  patientConsentToken?: string;
  isResearchMode?: boolean;
  ethicsRef?: string;
  onSaveSOAP?: (soap: { subjective: string; objective: string; assessment: string; plan: string }, isResearchNote: boolean) => void;
}

export function SOAPNoteWriter({
  patientName,
  patientId = 'PAT-UNKNOWN',
  clinicianLabel = 'Attending Registered Medical Practitioner',
  primaryDiagnosis = 'Major Depressive Disorder / General Anxiety',
  subjectiveScore,
  emaStress,
  rFrown,
  rBlink,
  discrepancyAlert,
  discrepancyD = 0.0,
  speechJitter = 0.8,
  isFlatAffect = false,
  sessionTranscript = '',
  patientConsentToken,
  attentionWeights = { visual: 0.33, acoustic: 0.34, linguistic: 0.33 },
  isResearchMode = false,
  ethicsRef = 'IEC/NIMHANS/2026/042',
  onSaveSOAP
}: SOAPNoteWriterProps) {
  const signalEngine = new ClinicalSignalEngine();
  const baselineDraft = signalEngine.generateSOAPNote(
    patientName,
    subjectiveScore,
    emaStress,
    rFrown,
    rBlink,
    discrepancyAlert,
    speechJitter,
    isFlatAffect
  );

  if (sessionTranscript && sessionTranscript.trim()) {
    baselineDraft.subjective += `\n\nLive Consultation Dialogue Record:\n${sessionTranscript.trim()}`;
  }

  // In non-research mode, strip raw biomarker metrics from the default objective and assessment note
  if (!isResearchMode) {
    baselineDraft.objective = stripRawTelemetryFromNote(baselineDraft.objective);
    baselineDraft.assessment = stripRawTelemetryFromNote(baselineDraft.assessment);
  }

  const [soap, setSoap] = useState(() => {
    if (patientId) {
      const loaded = loadSoapDraft(patientId);
      if (loaded && (loaded.subjective || loaded.objective || loaded.assessment || loaded.plan)) {
        return loaded as typeof baselineDraft;
      }
    }
    return baselineDraft;
  });
  const [copied, setCopied] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const [saveAsResearch, setSaveAsResearch] = useState(isResearchMode);
  const [scribeBadge, setScribeBadge] = useState<string | null>(null);
  const [consentError, setConsentError] = useState<string | null>(null);

  // Autosave draft to sessionStorage on change
  useEffect(() => {
    if (!patientId) return;
    saveSoapDraft(patientId, soap);
  }, [soap, patientId]);

  const handleGenerateAISoap = async () => {
    setIsGenerating(true);
    setConsentError(null);
    try {
      const res = await fetch('/api/clinical/generate-soap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          patientId,
          patientName,
          primaryDiagnosis,
          sessionTranscript,
          subjectiveScore,
          emaStress: isResearchMode ? emaStress : undefined,
          rFrown: isResearchMode ? rFrown : undefined,
          rBlink: isResearchMode ? rBlink : undefined,
          speechJitter: isResearchMode ? speechJitter : undefined,
          isFlatAffect: isResearchMode ? isFlatAffect : undefined,
          discrepancyAlert: isResearchMode ? discrepancyAlert : false,
          discrepancyD: isResearchMode ? discrepancyD : undefined,
          attentionWeights: isResearchMode ? attentionWeights : undefined,
          patientConsentToken,
        })
      });

      if (res.ok) {
        const data = await res.json();
        if (data.soap) {
          setSoap(data.soap);
          setScribeBadge(data.generatedBy || "AI Clinical Scribe");
          void logComplianceAudit({
            action: 'GENERATE_AI_SCRIBE',
            patientId,
            details: `Auto-generated clinical SOAP note via ${data.generatedBy} (${data.isResearchNote ? 'Research Note' : 'Standard Clinical'})`
          });
        }
      } else {
        const errData = await res.json().catch(() => ({}));
        if (res.status === 403 && errData.code === 'PATIENT_CONSENT_REQUIRED') {
          setConsentError("Patient biometric & telemetry consent has not been granted under DPDP Act 2023. Documentation cannot be auto-generated.");
        } else if (res.status === 403 && errData.code === 'FEATURE_DISABLED_AI_NOTE_DRAFTING') {
          setConsentError("AI Note Drafting is disabled for this organization under CDSCO/ICMR guidelines. Requires recorded Institutional Ethics Committee (IEC) approval.");
        } else {
          setConsentError(errData.error || `Failed to generate AI SOAP note (HTTP ${res.status}).`);
        }
      }
    } catch (err) {
      setConsentError(err instanceof Error ? `Network error: ${err.message}` : "Network error generating SOAP note.");
      console.warn("AI scribe generation network error:", err);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCopy = () => {
    const formattedText = `CLINICAL SOAP NOTE - PRAXIS AI TELE-PSYCHIATRY (INDIA)
PATIENT: ${patientName} (${patientId})
PRIMARY DIAGNOSIS: ${primaryDiagnosis}
TIMESTAMP: ${new Date().toISOString()}
RECORD TYPE: ${saveAsResearch ? 'RESEARCH NOTE (NOT FOR CLINICAL DECISION)' : 'OFFICIAL MEDICAL RECORD'}
${saveAsResearch ? `ETHICS REF: ${ethicsRef}\n` : ''}
SUBJECTIVE (S):
${soap.subjective}

OBJECTIVE (O):
${soap.objective}

ASSESSMENT (A):
${soap.assessment}

PLAN (P):
${soap.plan}

---
Generated with Praxis AI Clinical Documentation. Designed to support Registered Medical Practitioners. REQUIRES DOCTOR REVIEW.`;

    navigator.clipboard.writeText(formattedText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSaveAndSign = () => {
    setIsSaved(true);
    if (patientId) {
      clearSoapDraft(patientId);
    }

    // Cleanse objective & assessment notes if saving as official record without research protocol
    const finalSoap = { ...soap };
    if (!saveAsResearch) {
      finalSoap.objective = stripRawTelemetryFromNote(finalSoap.objective);
      finalSoap.assessment = stripRawTelemetryFromNote(finalSoap.assessment);
    }

    void logComplianceAudit({
      action: 'SAVE_SOAP_NOTE',
      patientId,
      details: `Digitally signed and archived psychiatric SOAP note for ${patientName} (Type: ${saveAsResearch ? 'Research Note' : 'Official Medical Record'})`
    });

    if (onSaveSOAP) {
      onSaveSOAP(finalSoap, saveAsResearch);
    }

    setTimeout(() => setIsSaved(false), 3000);
  };

  return (
    <Card className="bg-card border border-border rounded-xl text-foreground font-sans flex flex-col">
      <CardHeader className="flex flex-col md:flex-row md:items-center justify-between pb-4 gap-3 shrink-0 border-b border-border">
        <div>
          <div className="flex items-center flex-wrap gap-2">
            <CardTitle className="text-[16px] font-medium text-foreground flex items-center">
              <FileText className="w-4 h-4 mr-2 text-primary" strokeWidth={1.5} /> Clinical Psychiatric Scribe
            </CardTitle>
            {scribeBadge && (
              <span className="px-2 py-0.5 bg-accent text-accent-foreground text-[10px] font-mono font-medium rounded-md border border-primary/20">
                {scribeBadge}
              </span>
            )}
            {isResearchMode && (
              <span className="px-2 py-0.5 bg-amber-500/10 text-amber-700 dark:text-amber-300 text-[10px] font-mono font-medium rounded-md border border-amber-500/30 flex items-center gap-1">
                <Microscope className="w-3 h-3" /> Research Mode Active
              </span>
            )}
          </div>
          <CardDescription className="text-xs text-muted-foreground mt-0.5">
            Structured clinical documentation assisting registered psychiatrists under Indian Telemedicine Guidelines.
          </CardDescription>

          {isResearchMode ? (
            <div className="mt-2 p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-800 dark:text-amber-200 text-xs font-mono">
              <strong>Research use only. Not for diagnosis or treatment decisions.</strong> (IEC Protocol: {ethicsRef})
            </div>
          ) : (
            <div className="mt-2 p-2.5 rounded-lg bg-background border border-border text-muted-foreground text-xs">
              Standard Clinical Mode: Raw biometric telemetry numbers are strictly isolated from the legal medical record.
            </div>
          )}

          {consentError && (
            <div className="mt-2.5 p-2.5 rounded-md bg-destructive/10 border border-destructive/30 text-destructive text-xs flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{consentError}</span>
            </div>
          )}
        </div>

        <div className="flex items-center flex-wrap gap-2">
          {isResearchMode && (
            <div className="flex items-center gap-1 bg-secondary p-1 rounded-lg text-xs font-medium border border-border">
              <button
                type="button"
                onClick={() => setSaveAsResearch(false)}
                className={`px-2 py-1 rounded text-[11px] transition-colors ${!saveAsResearch ? 'bg-card text-foreground font-medium shadow-xs' : 'text-muted-foreground'}`}
              >
                Official Record
              </button>
              <button
                type="button"
                onClick={() => setSaveAsResearch(true)}
                className={`px-2 py-1 rounded text-[11px] transition-colors ${saveAsResearch ? 'bg-amber-500/20 text-amber-800 dark:text-amber-200 font-medium' : 'text-muted-foreground'}`}
              >
                Research Note
              </button>
            </div>
          )}

          <Button
            size="sm"
            onClick={handleGenerateAISoap}
            disabled={isGenerating}
            className="bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-medium rounded-lg h-8"
          >
            {isGenerating ? (
              <><Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" /> Synthesizing note...</>
            ) : (
              <><FileText className="w-3.5 h-3.5 mr-1.5" strokeWidth={1.5} /> Draft SOAP note</>
            )}
          </Button>

          <Button size="sm" variant="outline" onClick={handleCopy} className="border-border bg-background text-foreground hover:bg-secondary text-xs h-8">
            {copied ? <Check className="w-3.5 h-3.5 mr-1 text-[#16A34A]" /> : <Copy className="w-3.5 h-3.5 mr-1" />}
            {copied ? 'Copied' : 'Copy'}
          </Button>

          <Button
            size="sm"
            onClick={handleSaveAndSign}
            className="bg-foreground hover:opacity-90 text-background text-xs font-medium h-8"
          >
            {isSaved ? <Check className="w-3.5 h-3.5 mr-1 text-[#16A34A]" /> : <Save className="w-3.5 h-3.5 mr-1" />}
            {isSaved ? 'Signed & Saved' : saveAsResearch ? 'Save as Research Note' : 'Sign & Save Official Record'}
          </Button>
        </div>
      </CardHeader>

      <CardContent className="space-y-4 text-xs pt-4 flex-1">
        {isResearchMode && discrepancyAlert && (
          <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-xl text-amber-800 dark:text-amber-200 flex items-center justify-between text-xs gap-2">
            <span className="flex items-center font-medium">
              <AlertTriangle className="w-4 h-4 mr-2 shrink-0" />
              Investigational Discrepancy Flag: Involuntary acoustic/facial metrics disagree with verbal self-report.
            </span>
            <span className="font-mono text-[11px] font-medium bg-amber-500/20 px-2 py-0.5 rounded tabular-nums shrink-0">
              D(t) = {discrepancyD.toFixed(1)}
            </span>
          </div>
        )}

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="text-[11px] font-medium text-primary uppercase tracking-wider">Subjective (S)</label>
            <span className="text-[10px] text-muted-foreground font-mono">Patient narrative, chief complaint, dialogue</span>
          </div>
          <textarea
            rows={3}
            value={soap.subjective}
            onChange={(e) => setSoap({ ...soap, subjective: e.target.value })}
            placeholder="Document patient statements, symptoms, and self-reported distress..."
            className="w-full p-3 bg-background border border-input rounded-xl text-foreground focus:outline-none focus:ring-2 focus:ring-ring font-mono text-xs resize-y"
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="text-[11px] font-medium text-primary uppercase tracking-wider">Objective (O)</label>
            <span className="text-[10px] text-muted-foreground font-mono">
              {saveAsResearch ? 'Experimental bio-acoustic & kinematic tensors (RUO)' : 'Mental status examination & clinical observation'}
            </span>
          </div>
          <textarea
            rows={4}
            value={soap.objective}
            onChange={(e) => setSoap({ ...soap, objective: e.target.value })}
            placeholder="Document clinical observations, affect, speech rate, psychomotor activity..."
            className="w-full p-3 bg-background border border-input rounded-xl text-foreground focus:outline-none focus:ring-2 focus:ring-ring font-mono text-xs resize-y"
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="text-[11px] font-medium text-primary uppercase tracking-wider">Assessment (A)</label>
            <span className="text-[10px] text-muted-foreground font-mono">Clinical formulation, ICD-11 diagnosis</span>
          </div>
          <textarea
            rows={3}
            value={soap.assessment}
            onChange={(e) => setSoap({ ...soap, assessment: e.target.value })}
            placeholder="Synthesize diagnostic impression and psychiatric formulation..."
            className="w-full p-3 bg-background border border-input rounded-xl text-foreground focus:outline-none focus:ring-2 focus:ring-ring font-mono text-xs resize-y"
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="text-[11px] font-medium text-primary uppercase tracking-wider">Plan (P)</label>
            <span className="text-[10px] text-muted-foreground font-mono">Interventions, pharmacotherapy, follow-up schedule</span>
          </div>
          <textarea
            rows={3}
            value={soap.plan}
            onChange={(e) => setSoap({ ...soap, plan: e.target.value })}
            placeholder="Document clinical management steps, therapeutic homework, and follow-up..."
            className="w-full p-3 bg-background border border-input rounded-xl text-foreground focus:outline-none focus:ring-2 focus:ring-ring font-mono text-xs resize-y"
          />
        </div>

        <div className="pt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground font-mono border-t border-border">
          <span className="flex items-center">
            <ShieldCheck className="w-3.5 h-3.5 mr-1.5 text-[#16A34A]" />
            Immutable DPDP Act 2023 / NMC 2020 audit log entry created on digital signature
          </span>
          <span>
            {clinicianLabel}
          </span>
        </div>
      </CardContent>
    </Card>
  );
}
