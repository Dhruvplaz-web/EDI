"use client"

import { useState, useEffect } from "react"
import { FileText, Save, Stethoscope, Pill, Beaker, ArrowLeft, AlertTriangle, Download, RefreshCw, Plus, Brain, Eye } from "lucide-react"
import Link from "next/link"
import { toast } from "sonner"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { BENCHMARK_PATIENTS } from "@/lib/firebase/patient-service"
import { PatientProfile } from "@/lib/firebase/schema"
import { ThemeToggle } from "@/components/theme-toggle"
import type { MultimodalAssessmentReport } from "@/lib/telemetry/behavioral-kinesics"

interface PrescriptionView {
  id: string;
  createdAt: number;
  diagnosisNotes: string;
  printableHtml?: string;
  medications: Array<{
    genericName: string;
    strength: string;
    frequency: string;
    durationDays: number;
  }>;
}

interface LabOrderItem {
  id: string;
  testName: string;
  priority: 'routine' | 'urgent';
  status: 'ordered' | 'completed';
  orderedAt: number;
  notes?: string;
}

interface ScreeningFollowUpItem {
  id: string;
  scale: 'PHQ-9' | 'GAD-7';
  score: number;
  recordedAt: number;
}

const STANDARD_LAB_PANELS = [
  'TSH & Thyroid Profile (Baseline Psych)',
  'CBC + LFT / Renal Panel (Mood Stabilizer Safety)',
  'Vitamin B12 & 25-OH Vitamin D3',
  'ECG (QTc Interval Monitoring)',
  'Serum Lithium / Valproate Trough Level',
];

export function ClinicalRecordClient({
  patientId,
  orgId,
  canWriteNotes,
  canPrescribe,
  canOrderLabs,
}: {
  patientId: string;
  orgId?: string;
  canWriteNotes: boolean;
  canPrescribe: boolean;
  canOrderLabs: boolean;
}) {
  const fallbackPatient = BENCHMARK_PATIENTS.find(p => p.id === patientId) || BENCHMARK_PATIENTS[0]
  const [patient, setPatient] = useState<PatientProfile>(fallbackPatient)
  const [hpiNotes, setHpiNotes] = useState(
    `Patient ${fallbackPatient.fullName} (${fallbackPatient.age}y ${fallbackPatient.gender}) presents with clinical indicators consistent with ${fallbackPatient.primaryDiagnosis}. Baseline PHQ-9: ${fallbackPatient.baselinePHQ9}/27, GAD-7: ${fallbackPatient.baselineGAD7}/21. Chief complaint: ${fallbackPatient.chiefComplaint || 'Longitudinal monitoring'}. Medical history: ${fallbackPatient.medicalHistory?.join(', ') || 'None reported'}.`
  )
  const [assessmentPlan, setAssessmentPlan] = useState(
    `Primary Assessment: ${fallbackPatient.primaryDiagnosis} (${fallbackPatient.icd11Code}). Telemedicine assessment under NMC Practice Guidelines 2020.`
  )
  const [prescriptions, setPrescriptions] = useState<PrescriptionView[]>([])
  const [labOrders, setLabOrders] = useState<LabOrderItem[]>([])
  const [screenings, setScreenings] = useState<ScreeningFollowUpItem[]>([])
  const [assessments, setAssessments] = useState<MultimodalAssessmentReport[]>([])
  const [assessmentsLoading, setAssessmentsLoading] = useState(true)

  const [newLabTest, setNewLabTest] = useState(STANDARD_LAB_PANELS[0])
  const [newLabPriority, setNewLabPriority] = useState<'routine' | 'urgent'>('routine')
  const [newScale, setNewScale] = useState<'PHQ-9' | 'GAD-7'>('PHQ-9')
  const [newScaleScore, setNewScaleScore] = useState<number>(fallbackPatient.baselinePHQ9)

  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [reloadNonce, setReloadNonce] = useState(0)

  const loadRecord = () => {
    setLoading(true)
    setLoadError(null)
    setReloadNonce((n) => n + 1)
  }

  useEffect(() => {
    const controller = new AbortController()
    let active = true
    async function run() {
      try {
        const res = await fetch(`/api/clinical/records/${encodeURIComponent(patientId)}`, { signal: controller.signal })
        if (!res.ok) {
          const err = await res.json().catch(() => ({}))
          throw new Error(err.error || `Failed to load medical record (${res.status})`)
        }
        const data = await res.json()
        if (!active) return
        if (data.patient) {
          setPatient(data.patient)
        }
        if (data.notes) {
          setHpiNotes(data.notes.hpiNotes)
          setAssessmentPlan(data.notes.assessmentPlan)
          setLabOrders(data.notes.labOrders || [])
          setScreenings(data.notes.screenings || [])
        } else if (data.patient) {
          const p: PatientProfile = data.patient
          setHpiNotes(
            `Patient ${p.fullName} (${p.age}y ${p.gender}) presents with clinical indicators consistent with ${p.primaryDiagnosis}. Baseline PHQ-9: ${p.baselinePHQ9}/27, GAD-7: ${p.baselineGAD7}/21.`
          )
          setAssessmentPlan(
            `Primary Assessment: ${p.primaryDiagnosis} (${p.icd11Code}). Telemedicine assessment under NMC Practice Guidelines 2020.`
          )
        }
        setPrescriptions(data.prescriptions || [])

        try {
          const assessRes = await fetch(
            `/api/clinical/assessment?patientId=${encodeURIComponent(patientId)}`,
            { signal: controller.signal }
          )
          if (assessRes.ok && active) {
            const assessData = await assessRes.json().catch(() => ({}))
            if (Array.isArray(assessData.assessments)) {
              setAssessments(assessData.assessments)
            }
          }
        } catch {
          // Non-blocking optional assessment fetch
        } finally {
          if (active) setAssessmentsLoading(false)
        }
      } catch (err: unknown) {
        if (err instanceof Error && err.name === 'AbortError') return
        if (active) setLoadError(err instanceof Error ? err.message : 'Unable to fetch medical record')
      } finally {
        if (active) {
          setLoading(false)
          setAssessmentsLoading(false)
        }
      }
    }
    void run()
    return () => {
      active = false
      controller.abort()
    }
  }, [patientId, reloadNonce])

  const persistRecord = async (nextLabs = labOrders, nextScreenings = screenings) => {
    setSaving(true)
    try {
      const res = await fetch(`/api/clinical/records/${encodeURIComponent(patientId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          hpiNotes,
          assessmentPlan,
          labOrders: nextLabs,
          screenings: nextScreenings,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(data.error || `Save failed (${res.status})`)
      }
      toast.success('Clinical record saved and audit-logged.')
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to save clinical record')
    } finally {
      setSaving(false)
    }
  }

  const handleAddLabOrder = () => {
    const nextOrder: LabOrderItem = {
      id: `lab_${Date.now()}`,
      testName: newLabTest,
      priority: newLabPriority,
      status: 'ordered',
      orderedAt: Date.now(),
    }
    const nextLabs = [nextOrder, ...labOrders]
    setLabOrders(nextLabs)
    void persistRecord(nextLabs, screenings)
  }

  const handleToggleLabStatus = (labId: string) => {
    const nextLabs = labOrders.map((l) =>
      l.id === labId ? { ...l, status: (l.status === 'ordered' ? 'completed' : 'ordered') as 'ordered' | 'completed' } : l
    )
    setLabOrders(nextLabs)
    void persistRecord(nextLabs, screenings)
  }

  const handleAddScreening = () => {
    const clampedScore = Math.max(0, Math.min(newScale === 'PHQ-9' ? 27 : 21, Number(newScaleScore) || 0))
    const nextEntry: ScreeningFollowUpItem = {
      id: `scr_${Date.now()}`,
      scale: newScale,
      score: clampedScore,
      recordedAt: Date.now(),
    }
    const nextScreenings = [nextEntry, ...screenings]
    setScreenings(nextScreenings)
    void persistRecord(labOrders, nextScreenings)
  }

  const handleDownloadRx = (rx: PrescriptionView) => {
    if (!rx.printableHtml) return
    const blob = new Blob([rx.printableHtml], { type: 'text/html;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `${rx.id}.html`
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  return (
    <div className="min-h-screen w-full flex flex-col bg-background text-foreground font-sans">
      {/* Sticky Header */}
      <header className="bg-card/90 backdrop-blur-sm border-b border-border px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between z-10 shrink-0 gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href="/clinical/queue"
            className="h-9 w-9 inline-flex items-center justify-center hover:bg-secondary rounded-lg transition-colors text-muted-foreground hover:text-foreground shrink-0"
            aria-label="Back to triage queue"
          >
            <ArrowLeft className="w-4 h-4" strokeWidth={1.5} />
          </Link>
          <div className="min-w-0">
            <h1 className="text-[18px] font-medium flex items-center gap-2 flex-wrap tracking-tight text-foreground">
              <span className="truncate">{patient.fullName}</span>
              <span className="text-[11px] font-mono bg-secondary border border-border px-2 py-0.5 rounded text-muted-foreground">{patient.id}</span>
              <span className="text-[11px] font-mono bg-accent text-accent-foreground px-2 py-0.5 rounded border border-primary/20">{patient.icd11Code}</span>
            </h1>
            <p className="text-[13px] text-muted-foreground truncate">
              {patient.age}y · {patient.gender} · {patient.primaryDiagnosis} {orgId ? `· ${orgId}` : ''}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <ThemeToggle variant="icon" />
          <Link
            href={`/clinical/consult/${patient.id}`}
            className="h-9 bg-destructive hover:opacity-90 text-white px-3.5 rounded-lg font-medium transition-opacity flex items-center gap-2 text-[13px] whitespace-nowrap"
          >
            <Stethoscope className="w-4 h-4" strokeWidth={1.5} />
            <span>Start consult</span>
          </Link>
          {canWriteNotes && (
            <button
              type="button"
              onClick={() => void persistRecord()}
              disabled={saving}
              className="h-9 bg-primary hover:bg-primary/90 text-primary-foreground px-3.5 rounded-lg font-medium transition-colors flex items-center gap-2 text-[13px] disabled:opacity-60 whitespace-nowrap"
            >
              {saving ? <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <Save className="w-4 h-4" strokeWidth={1.5} />}
              <span>{saving ? 'Saving...' : 'Save record'}</span>
            </button>
          )}
        </div>
      </header>

      {/* Main EHR Body */}
      <div className="flex-1 overflow-auto p-4 sm:p-6 lg:p-8">
        <div className="max-w-5xl mx-auto space-y-6">
          {loadError && (
            <div className="p-4 rounded-xl bg-destructive/10 border border-destructive/30 text-destructive text-[13px] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{loadError}</span>
              </div>
              <button
                type="button"
                onClick={() => void loadRecord()}
                className="inline-flex items-center gap-1.5 px-3 py-1 bg-card border border-border rounded-lg font-medium text-foreground text-xs"
              >
                <RefreshCw className="w-3 h-3" /> Retry
              </button>
            </div>
          )}

          {/* Vitals Summary Strip */}
          <div className="bg-card border border-border rounded-xl p-4 flex flex-wrap gap-6">
            <div>
              <p className="text-[11px] font-mono text-muted-foreground mb-0.5 uppercase tracking-wider">PHQ-9 baseline</p>
              <p className="font-medium text-[18px] tabular-nums text-foreground">{patient.baselinePHQ9} / 27</p>
            </div>
            <div className="w-px bg-border" />
            <div>
              <p className="text-[11px] font-mono text-muted-foreground mb-0.5 uppercase tracking-wider">GAD-7 baseline</p>
              <p className="font-medium text-[18px] tabular-nums text-foreground">{patient.baselineGAD7} / 21</p>
            </div>
            <div className="w-px bg-border" />
            <div>
              <p className="text-[11px] font-mono text-muted-foreground mb-0.5 uppercase tracking-wider">Status</p>
              <p className="font-medium text-[18px] text-primary">{patient.status}</p>
            </div>
          </div>

          {/* Saved Multimodal AI Assessment Summary */}
          {!assessmentsLoading && assessments.length > 0 && (
            <div className="bg-card border border-primary/25 rounded-xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
                <div className="flex items-center gap-2 min-w-0">
                  <Brain className="w-4 h-4 text-primary shrink-0" strokeWidth={1.5} />
                  <h3 className="text-[15px] font-medium text-foreground">
                    Latest Multimodal AI Assessment
                  </h3>
                  <span className="text-[11px] font-mono text-muted-foreground">
                    {assessments[0].assessmentId}
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`px-2 py-0.5 rounded text-[11px] font-mono uppercase ${
                      assessments[0].riskStratification === 'high_crisis'
                        ? 'bg-destructive/15 text-destructive'
                        : assessments[0].riskStratification === 'elevated'
                          ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                          : 'bg-primary/15 text-primary'
                    }`}
                  >
                    {assessments[0].riskStratification.replace('_', ' ')}
                  </span>
                  <span className="text-[13px] font-mono font-medium tabular-nums text-foreground">
                    Severity {assessments[0].fusedSeverityScore.toFixed(1)}/10
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-[12px] font-mono tabular-nums">
                <div className="p-3 rounded-lg bg-background border border-border">
                  <span className="text-muted-foreground flex items-center gap-1">
                    <Eye className="w-3 h-3" /> Eye Contact
                  </span>
                  <span className="text-[14px] font-medium text-foreground mt-0.5 block">
                    {Math.round(assessments[0].summaryBiomarkers.eyeContactRatio * 100)}% · Gaze Av.{' '}
                    {assessments[0].summaryBiomarkers.gazeAversionPercent}%
                  </span>
                </div>
                <div className="p-3 rounded-lg bg-background border border-border">
                  <span className="text-muted-foreground block">Vocal / Hesitation</span>
                  <span className="text-[14px] font-medium text-foreground mt-0.5 block">
                    {assessments[0].summaryBiomarkers.meanResponseLatencyMs}ms ·{' '}
                    {assessments[0].summaryBiomarkers.totalVoiceBreaks} breaks
                  </span>
                </div>
                <div className="p-3 rounded-lg bg-background border border-border">
                  <span className="text-muted-foreground block">Kinesics / Adaptors</span>
                  <span className="text-[14px] font-medium text-foreground mt-0.5 block capitalize">
                    {assessments[0].summaryBiomarkers.dominantMotorState.replace(/_/g, ' ')} (
                    {assessments[0].summaryBiomarkers.handToFaceEvents})
                  </span>
                </div>
                <div className="p-3 rounded-lg bg-background border border-border">
                  <span className="text-muted-foreground block">Masking D(t)</span>
                  <span className="text-[14px] font-medium text-foreground mt-0.5 block">
                    {assessments[0].summaryBiomarkers.discrepancyD} · Masked Smile{' '}
                    {Math.round(assessments[0].summaryBiomarkers.maskedSmileRatio * 100)}%
                  </span>
                </div>
              </div>

              <p className="text-[12px] text-muted-foreground leading-relaxed">
                {assessments[0].xaiReasoning}
              </p>
            </div>
          )}

          <Tabs defaultValue="notes" className="w-full">
            <TabsList className="grid w-full grid-cols-3 max-w-lg mb-6 bg-secondary border border-border p-1 rounded-lg">
              <TabsTrigger value="notes" className="flex items-center gap-1.5 text-[12px] sm:text-[13px]">
                <FileText className="w-3.5 h-3.5" strokeWidth={1.5} /> Clinical notes
              </TabsTrigger>
              <TabsTrigger value="rx" className="flex items-center gap-1.5 text-[12px] sm:text-[13px]">
                <Pill className="w-3.5 h-3.5" strokeWidth={1.5} /> Prescriptions ({prescriptions.length})
              </TabsTrigger>
              <TabsTrigger value="labs" className="flex items-center gap-1.5 text-[12px] sm:text-[13px]">
                <Beaker className="w-3.5 h-3.5" strokeWidth={1.5} /> Labs &amp; screening
              </TabsTrigger>
            </TabsList>

            <TabsContent value="notes" className="focus-visible:outline-none">
              {loading ? (
                <div className="space-y-4">
                  <div className="h-48 rounded-xl bg-secondary animate-pulse" />
                  <div className="h-36 rounded-xl bg-secondary animate-pulse" />
                </div>
              ) : (
                <div className="grid lg:grid-cols-3 gap-6">
                  <div className="lg:col-span-2 space-y-6">
                    <div className="bg-card border border-border rounded-xl p-6">
                      <h3 className="font-medium text-[15px] text-foreground mb-3">Chief complaint &amp; HPI</h3>
                      <textarea
                        disabled={!canWriteNotes}
                        value={hpiNotes}
                        onChange={(e) => setHpiNotes(e.target.value)}
                        className="w-full min-h-[200px] p-3.5 rounded-lg bg-background border border-input text-foreground text-[13px] leading-relaxed focus:ring-2 focus:ring-ring focus:outline-none disabled:opacity-60 resize-y"
                        placeholder={canWriteNotes ? "Enter History of Present Illness..." : "Read-only mode."}
                      />
                    </div>
                    <div className="bg-card border border-border rounded-xl p-6">
                      <h3 className="font-medium text-[15px] text-foreground mb-3">Assessment &amp; plan</h3>
                      <textarea
                        disabled={!canWriteNotes}
                        value={assessmentPlan}
                        onChange={(e) => setAssessmentPlan(e.target.value)}
                        className="w-full min-h-[150px] p-3.5 rounded-lg bg-background border border-input text-foreground text-[13px] leading-relaxed focus:ring-2 focus:ring-ring focus:outline-none disabled:opacity-60 resize-y"
                        placeholder={canWriteNotes ? "Enter diagnosis and treatment plan..." : "Read-only mode."}
                      />
                    </div>
                  </div>
                  <div>
                    <div className="bg-accent/60 border border-primary/20 rounded-xl p-5 sticky top-6 space-y-3">
                      <h3 className="font-medium text-foreground text-[14px]">Assigned diagnostic codes</h3>
                      <div className="flex justify-between items-center bg-card p-3 rounded-lg border border-border text-[12px] gap-2">
                        <span className="font-medium text-foreground">{patient.icd11Code} · {patient.primaryDiagnosis}</span>
                        <span className="text-[10px] bg-primary/10 text-primary px-2 py-0.5 rounded font-mono font-medium shrink-0">Primary</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </TabsContent>

            <TabsContent value="rx" className="focus-visible:outline-none">
              <div className="bg-card border border-border rounded-xl p-6">
                <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
                  <h3 className="font-medium text-[16px] text-foreground">Issued e-prescriptions</h3>
                  {canPrescribe && (
                    <Link href={`/clinical/consult/${patient.id}?tab=eprescribe`} className="text-xs font-medium text-primary hover:underline">
                      + Issue new Rx in consult room
                    </Link>
                  )}
                </div>
                {!canPrescribe && (
                  <div className="bg-amber-500/10 border border-amber-500/30 p-4 rounded-lg mb-6 text-[13px] text-amber-800 dark:text-amber-300 flex items-start gap-3">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <p>Your security clearance does not permit authoring new prescriptions. You may view active records only.</p>
                  </div>
                )}

                {prescriptions.length === 0 ? (
                  <div className="p-8 text-center border border-dashed border-border rounded-lg text-[13px] text-muted-foreground">
                    No prescriptions issued yet for {patient.fullName}.
                  </div>
                ) : (
                  <div className="border border-border rounded-lg overflow-x-auto">
                    <table className="w-full text-[13px] text-left">
                      <thead className="bg-secondary/60 text-muted-foreground font-medium border-b border-border text-[12px]">
                        <tr>
                          <th className="px-4 py-3">Medication</th>
                          <th className="px-4 py-3">Schedule &amp; duration</th>
                          <th className="px-4 py-3">Date</th>
                          <th className="px-4 py-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {prescriptions.map((rx) => (
                          <tr key={rx.id} className="hover:bg-secondary/30">
                            <td className="px-4 py-3 font-medium text-foreground">
                              {rx.medications.map((m) => `${m.genericName} ${m.strength}`).join(', ')}
                            </td>
                            <td className="px-4 py-3 text-muted-foreground">
                              {rx.medications.map((m) => `${m.frequency} (${m.durationDays}d)`).join('; ')}
                            </td>
                            <td className="px-4 py-3 text-muted-foreground font-mono text-[12px]">
                              {new Date(rx.createdAt).toLocaleDateString('en-IN')}
                            </td>
                            <td className="px-4 py-3 text-right">
                              <button
                                type="button"
                                onClick={() => handleDownloadRx(rx)}
                                className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                              >
                                <Download className="w-3.5 h-3.5" /> HTML Rx
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </TabsContent>

            <TabsContent value="labs" className="focus-visible:outline-none space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Lab Diagnostic Orders */}
                <div className="bg-card border border-border rounded-xl p-6 space-y-4">
                  <div>
                    <h3 className="font-medium text-[15px] text-foreground">Diagnostic lab orders</h3>
                    <p className="text-[12px] text-muted-foreground mt-0.5">
                      Order metabolic/pharmacotherapy panels (TSH, Lithium level, ECG QTc) and track completion.
                    </p>
                  </div>

                  {canOrderLabs && (
                    <div className="flex flex-wrap gap-2">
                      <select
                        value={newLabTest}
                        onChange={(e) => setNewLabTest(e.target.value)}
                        aria-label="Select lab test panel"
                        className="flex-1 min-w-[180px] h-9 rounded-lg border border-input bg-background px-3 text-[12px] text-foreground"
                      >
                        {STANDARD_LAB_PANELS.map((panel) => (
                          <option key={panel} value={panel}>{panel}</option>
                        ))}
                      </select>
                      <select
                        value={newLabPriority}
                        onChange={(e) => setNewLabPriority(e.target.value as 'routine' | 'urgent')}
                        aria-label="Order priority"
                        className="h-9 rounded-lg border border-input bg-background px-2.5 text-[12px] text-foreground"
                      >
                        <option value="routine">Routine</option>
                        <option value="urgent">Urgent</option>
                      </select>
                      <button
                        type="button"
                        onClick={handleAddLabOrder}
                        className="h-9 px-3.5 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground text-[12px] font-medium inline-flex items-center gap-1.5"
                      >
                        <Plus className="w-3.5 h-3.5" /> Order lab
                      </button>
                    </div>
                  )}

                  {labOrders.length === 0 ? (
                    <div className="p-6 text-center border border-dashed border-border rounded-lg text-[12px] text-muted-foreground">
                      No diagnostic panels ordered for {patient.fullName} yet.
                    </div>
                  ) : (
                    <div className="divide-y divide-border border border-border rounded-lg overflow-hidden">
                      {labOrders.map((order) => (
                        <div key={order.id} className="p-3 bg-background flex items-center justify-between gap-3 text-[12px]">
                          <div className="min-w-0">
                            <p className="font-medium text-foreground truncate">{order.testName}</p>
                            <p className="text-[11px] text-muted-foreground font-mono">
                              {order.priority.toUpperCase()} · {new Date(order.orderedAt).toLocaleDateString('en-IN')}
                            </p>
                          </div>
                          <button
                            type="button"
                            disabled={!canOrderLabs}
                            onClick={() => handleToggleLabStatus(order.id)}
                            className={`px-2.5 py-1 rounded-md text-[11px] font-mono border transition-colors ${
                              order.status === 'completed'
                                ? 'bg-[#16A34A]/10 text-[#15803D] dark:text-[#4ADE80] border-[#16A34A]/30'
                                : 'bg-secondary text-foreground border-border'
                            }`}
                          >
                            {order.status}
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Psychometric Follow-Up Screenings */}
                <div className="bg-card border border-border rounded-xl p-6 space-y-4">
                  <div>
                    <h3 className="font-medium text-[15px] text-foreground">Longitudinal psychometric follow-up</h3>
                    <p className="text-[12px] text-muted-foreground mt-0.5">
                      Log standardized PHQ-9 (0–27) and GAD-7 (0–21) follow-up checkpoints.
                    </p>
                  </div>

                  {canWriteNotes && (
                    <div className="flex flex-wrap gap-2">
                      <select
                        value={newScale}
                        onChange={(e) => setNewScale(e.target.value as 'PHQ-9' | 'GAD-7')}
                        aria-label="Screening scale"
                        className="h-9 rounded-lg border border-input bg-background px-3 text-[12px] font-mono text-foreground"
                      >
                        <option value="PHQ-9">PHQ-9 (0–27)</option>
                        <option value="GAD-7">GAD-7 (0–21)</option>
                      </select>
                      <input
                        type="number"
                        min={0}
                        max={newScale === 'PHQ-9' ? 27 : 21}
                        value={newScaleScore}
                        onChange={(e) => setNewScaleScore(Number(e.target.value))}
                        aria-label="Scale score"
                        className="w-24 h-9 rounded-lg border border-input bg-background px-3 text-[12px] font-mono text-foreground"
                      />
                      <button
                        type="button"
                        onClick={handleAddScreening}
                        className="h-9 px-3.5 rounded-lg bg-foreground hover:opacity-90 text-background text-[12px] font-medium inline-flex items-center gap-1.5"
                      >
                        <Plus className="w-3.5 h-3.5" /> Record score
                      </button>
                    </div>
                  )}

                  {screenings.length === 0 ? (
                    <div className="p-6 text-center border border-dashed border-border rounded-lg text-[12px] text-muted-foreground">
                      Baseline recorded: PHQ-9 {patient.baselinePHQ9}/27 · GAD-7 {patient.baselineGAD7}/21. Log follow-up checkpoints above.
                    </div>
                  ) : (
                    <div className="divide-y divide-border border border-border rounded-lg overflow-hidden">
                      {screenings.map((scr) => (
                        <div key={scr.id} className="p-3 bg-background flex items-center justify-between text-[12px] font-mono">
                          <span className="font-medium text-foreground">{scr.scale}</span>
                          <span className="text-primary font-medium tabular-nums">
                            {scr.score} / {scr.scale === 'PHQ-9' ? 27 : 21}
                          </span>
                          <span className="text-muted-foreground">{new Date(scr.recordedAt).toLocaleDateString('en-IN')}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  )
}
