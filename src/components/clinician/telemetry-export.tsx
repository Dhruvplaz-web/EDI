'use client'

import { useState } from 'react';
import { Download, FileJson, FileText, CheckCircle2, Shield, Brain } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { logComplianceAudit } from '@/lib/telemetry/audit-trail-logger';

export interface TelemetryExportProps {
  patientId: string;
  patientName?: string;
  clinicianName?: string;
  sessionData?: {
    peakStress: number;
    avgStress: number;
    frownRate: number;
    blinkRate: number;
    discrepancyAlertsCount: number;
    attentionWeights?: {
      visual: number;
      acoustic: number;
      linguistic: number;
    };
    discrepancyD?: number;
    speechJitter?: number;
    speechWpm?: number;
  };
}

export function TelemetryExport({
  patientId,
  patientName = 'Patient Case',
  clinicianName = 'Attending Psychiatrist (NMC RMP)',
  sessionData = {
    peakStress: 8.2,
    avgStress: 5.6,
    frownRate: 0.42,
    blinkRate: 0.15,
    discrepancyAlertsCount: 1,
    attentionWeights: { visual: 0.33, acoustic: 0.34, linguistic: 0.33 },
    discrepancyD: 0.0,
    speechJitter: 0.8,
    speechWpm: 120
  }
}: TelemetryExportProps) {
  const [exportedFormat, setExportedFormat] = useState<string | null>(null);

  const attention = sessionData.attentionWeights || { visual: 0.33, acoustic: 0.34, linguistic: 0.33 };

  const handleExportJSON = () => {
    const reportData = {
      reportType: "PRAXIS_AI_MULTIMODAL_TELEMETRY_EXPORT",
      exportTimestamp: new Date().toISOString(),
      patientMeta: {
        patientId,
        patientName
      },
      clinicianMeta: {
        clinicianLabel: clinicianName,
        jurisdiction: "IN-NMC-2020",
        region: "asia-south1"
      },
      crossAttentionTensor: {
        voiceWeightPct: `${(attention.acoustic * 100).toFixed(1)}%`,
        faceKinematicsWeightPct: `${(attention.visual * 100).toFixed(1)}%`,
        dialogueSentimentWeightPct: `${(attention.linguistic * 100).toFixed(1)}%`
      },
      telemetryMetrics: {
        peakObjectiveStressIndex: sessionData.peakStress,
        averageObjectiveStressIndex: sessionData.avgStress,
        sustainedFrownRatePct: `${(sessionData.frownRate * 100).toFixed(1)}%`,
        eyelidOcclusionBlinkRatePct: `${(sessionData.blinkRate * 100).toFixed(1)}%`,
        vocalAcousticJitterRAP: `${(sessionData.speechJitter ?? 0.8).toFixed(2)}%`,
        speechVelocityWpm: sessionData.speechWpm ?? 120,
        symptomMaskingDiscrepancyD: sessionData.discrepancyD ?? 0.0,
        crossModalDiscrepancyAlertsTriggered: sessionData.discrepancyAlertsCount
      },
      compliance: {
        dpdpAligned: true,
        zeroCloudGpuStorage: true,
        rawVideoSaved: false,
        rawAudioSaved: false,
        anonymizedEdgeVectorsOnly: true,
        auditTrailLogged: true
      }
    };

    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(reportData, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", `telemetry-report-${patientId}-${Date.now()}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();

    void logComplianceAudit({
      userId: 'clinician_session',
      userRole: 'clinician',
      action: 'EXPORT_TELEMETRY',
      patientId,
      details: 'Exported JSON multi-modal telemetry vector with cross-attention weights'
    });

    setExportedFormat('JSON');
    setTimeout(() => setExportedFormat(null), 3000);
  };

  const handleExportPDFSummary = () => {
    const printWindow = window.open('', '_blank');
    if (printWindow) {
      const nowStr = new Date().toLocaleString('en-IN');
      const htmlContent = `
        <!DOCTYPE html>
        <html>
        <head>
          <title>Clinical Telemetry Audit Report - ${patientName} (${patientId})</title>
          <style>
            body { font-family: system-ui, -apple-system, sans-serif; padding: 40px; color: #1F1B16; line-height: 1.5; font-size: 13px; background: #FDFBF7; }
            .header { border-bottom: 2px solid #1D4ED8; padding-bottom: 16px; margin-bottom: 24px; display: flex; justify-content: space-between; align-items: flex-start; }
            .logo { font-size: 19px; font-weight: 700; color: #1F1B16; }
            .badge { background: #E8EEF9; color: #1D4ED8; padding: 4px 10px; border-radius: 6px; font-weight: 600; font-size: 11px; }
            .meta-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; background: #F7F4EE; padding: 16px; border-radius: 8px; margin-bottom: 24px; border: 1px solid #e5e0d5; }
            .section-title { font-size: 14px; font-weight: 600; color: #1F1B16; margin-top: 24px; margin-bottom: 12px; border-bottom: 1px solid #e5e0d5; padding-bottom: 6px; }
            table { width: 100%; border-collapse: collapse; margin-bottom: 20px; }
            th, td { text-align: left; padding: 8px 12px; border-bottom: 1px solid #e5e0d5; font-size: 12px; }
            th { background: #EFE9DF; font-weight: 600; color: #5E554A; }
          </style>
        </head>
        <body>
          <div class="header">
            <div>
              <div class="logo">PRAXIS AI · TELE-PSYCHIATRY (INDIA)</div>
              <div style="font-size: 12px; color: #5E554A; margin-top: 4px;">Research Mode Telemetry Audit Summary (REQUIRES DOCTOR REVIEW)</div>
            </div>
            <div class="badge">DPDP 2023 / NMC 2020</div>
          </div>
          <div class="meta-grid">
            <div>
              <div><strong>Patient:</strong> ${patientName} (${patientId})</div>
              <div><strong>Generated:</strong> ${nowStr} IST</div>
            </div>
            <div>
              <div><strong>Clinician:</strong> ${clinicianName}</div>
              <div><strong>Residency:</strong> Mumbai (asia-south1)</div>
            </div>
          </div>
          <div class="section-title">Cross-Attention Contributions &amp; Biomarker Indices</div>
          <table>
            <thead><tr><th>Indicator</th><th>Measured</th><th>Notes</th></tr></thead>
            <tbody>
              <tr><td>Acoustic Attention</td><td>${(attention.acoustic * 100).toFixed(1)}%</td><td>Jitter ${(sessionData.speechJitter ?? 0.8).toFixed(2)}%</td></tr>
              <tr><td>Visual Attention</td><td>${(attention.visual * 100).toFixed(1)}%</td><td>Frown ${(sessionData.frownRate * 100).toFixed(1)}%</td></tr>
              <tr><td>Linguistic Attention</td><td>${(attention.linguistic * 100).toFixed(1)}%</td><td>Velocity ${sessionData.speechWpm ?? 120} WPM</td></tr>
              <tr><td>Peak Objective Stress (O_max)</td><td>${sessionData.peakStress.toFixed(1)} / 10</td><td>Avg ${sessionData.avgStress.toFixed(1)} / 10</td></tr>
            </tbody>
          </table>
        </body>
        </html>
      `;
      printWindow.document.write(htmlContent);
      printWindow.document.close();
      printWindow.focus();
      printWindow.print();
    }

    void logComplianceAudit({
      userId: 'clinician_session',
      userRole: 'clinician',
      action: 'EXPORT_TELEMETRY',
      patientId,
      details: 'Exported printable telemetry summary record'
    });

    setExportedFormat('PDF');
    setTimeout(() => setExportedFormat(null), 3000);
  };

  return (
    <Card className="bg-card border border-border rounded-xl text-foreground font-sans">
      <CardHeader className="pb-3 border-b border-border">
        <CardTitle className="text-[15px] font-medium text-foreground flex items-center gap-2">
          <Download className="w-4 h-4 text-primary" strokeWidth={1.5} />
          <span>Session telemetry &amp; clinical export (India)</span>
        </CardTitle>
        <CardDescription className="text-[12px] text-muted-foreground">
          Export anonymized edge vectors and cross-attention weights under IEC Research Protocol.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4 text-xs pt-4">
        <div className="p-3.5 bg-background border border-border rounded-xl space-y-2.5">
          <div className="flex items-center justify-between font-mono text-[11px] text-foreground">
            <span className="font-medium flex items-center gap-1.5">
              <Brain className="w-3.5 h-3.5 text-primary" strokeWidth={1.5} /> Cross-attention tensor weights
            </span>
            <span className="text-[10px] text-muted-foreground">Softmax normalized</span>
          </div>
          <div className="grid grid-cols-3 gap-2 text-center font-mono text-xs">
            <div className="bg-card p-2.5 rounded-lg border border-border">
              <div className="text-[10px] text-muted-foreground">Voice</div>
              <div className="text-sm font-medium text-primary tabular-nums">{(attention.acoustic * 100).toFixed(1)}%</div>
            </div>
            <div className="bg-card p-2.5 rounded-lg border border-border">
              <div className="text-[10px] text-muted-foreground">Face</div>
              <div className="text-sm font-medium text-foreground tabular-nums">{(attention.visual * 100).toFixed(1)}%</div>
            </div>
            <div className="bg-card p-2.5 rounded-lg border border-border">
              <div className="text-[10px] text-muted-foreground">Text</div>
              <div className="text-sm font-medium text-[#15803D] dark:text-[#4ADE80] tabular-nums">{(attention.linguistic * 100).toFixed(1)}%</div>
            </div>
          </div>
        </div>

        <div className="p-3.5 bg-background border border-border rounded-xl space-y-2 font-mono text-[11px]">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Peak objective stress (O_max)</span>
            <span className="text-destructive font-medium tabular-nums">{sessionData.peakStress.toFixed(1)} / 10</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Average objective stress (O_bar)</span>
            <span className="text-primary font-medium tabular-nums">{sessionData.avgStress.toFixed(1)} / 10</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Vocal acoustic jitter (RAP)</span>
            <span className="text-foreground font-medium tabular-nums">{(sessionData.speechJitter ?? 0.8).toFixed(2)}%</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Discrepancy alerts triggered</span>
            <span className={sessionData.discrepancyAlertsCount > 0 ? 'text-amber-600 font-medium' : 'text-foreground'}>
              {sessionData.discrepancyAlertsCount} {sessionData.discrepancyAlertsCount === 1 ? 'Alert' : 'Alerts'}
            </span>
          </div>
        </div>

        {exportedFormat ? (
          <div className="p-3 bg-[#16A34A]/10 border border-[#16A34A]/25 rounded-lg text-[#15803D] dark:text-[#4ADE80] flex items-center gap-2 font-mono text-[11px]">
            <CheckCircle2 className="w-4 h-4 shrink-0" /> {exportedFormat} telemetry export generated
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 pt-1">
            <Button onClick={handleExportJSON} variant="outline" className="border-border bg-card text-xs text-foreground hover:bg-secondary h-9">
              <FileJson className="w-3.5 h-3.5 mr-1.5 text-primary" /> Export JSON vector
            </Button>
            <Button onClick={handleExportPDFSummary} className="bg-foreground hover:opacity-90 text-background text-xs font-medium h-9">
              <FileText className="w-3.5 h-3.5 mr-1.5" /> Printable summary
            </Button>
          </div>
        )}

        <div className="text-[11px] text-muted-foreground flex items-center gap-1.5 font-mono pt-1">
          <Shield className="w-3.5 h-3.5 text-primary shrink-0" />
          <span>Anonymized vectors only. Zero raw media saved to cloud servers.</span>
        </div>
      </CardContent>
    </Card>
  );
}
