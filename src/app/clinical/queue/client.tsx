"use client"

import { useState, useEffect, useMemo } from "react"
import { useRouter } from "next/navigation"
import { motion, AnimatePresence } from "framer-motion"
import {
  Users, ChevronDown, ChevronUp, BrainCircuit, UserCheck, Video,
  FileText, TrendingUp, Sliders, Download, Activity, CheckCircle2
} from "lucide-react"
import { collection, query, where, orderBy, onSnapshot, doc, runTransaction } from "firebase/firestore"
import { db } from "@/lib/firebase/client"
import Link from "next/link"
import { toast } from "sonner"
import { SidebarLayout, NavItem } from "@/components/layout/sidebar-layout"
import { PredictiveRiskBoard } from "@/components/clinician/predictive-risk-board"

export interface TriageQueueItem {
  id: string;
  docId: string;
  name: string;
  age: string;
  gender: string;
  severity: 'critical' | 'urgent' | 'standard';
  score: number;
  wait: string;
  chiefComplaint: string;
  diagnosis: string;
  icdCode: string;
  au4Frown: number;
  au15Depressor: number;
  speechJitter: number;
  pitchVariance: number;
  phq9Score: number;
  gad7Score: number;
  discrepancyD: number;
  history: string[];
  xaiSummary: string;
  claimedBy: string | null;
  claimedByName: string | null;
  raw: Record<string, unknown>;
}

export function TriageBoardClient({
  role,
  canWriteNotes,
  clinicianUid = "clinician_current",
  orgId = "org_praxis_demo",
  clinicianName = "Attending Clinician",
  clinicianSubtitle = "Adult Psychiatry • NMC Registered RMP",
}: {
  role: string | undefined;
  canWriteNotes: boolean;
  clinicianUid?: string;
  orgId?: string;
  clinicianName?: string;
  clinicianSubtitle?: string;
}) {
  const router = useRouter()
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [queue, setQueue] = useState<TriageQueueItem[]>([])
  const [claimingId, setClaimingId] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState('queue')

  const clinicianNavItems: NavItem[] = [
    { id: 'queue', label: 'Triage queue', icon: Users, badge: `${queue.length}` },
    { id: 'consult', label: 'Consultation', icon: Video, badge: 'Live' },
    { id: 'soap', label: 'SOAP notes', icon: FileText },
    { id: 'eprescribe', label: 'E-prescriptions', icon: FileText },
    { id: 'analytics', label: 'Biomarker trends', icon: TrendingUp },
    { id: 'weights', label: 'Weight calibration', icon: Sliders },
    { id: 'export', label: 'Telemetry export', icon: Download },
  ];

  const handleTabChange = (tabId: string) => {
    if (tabId === 'queue') {
      setActiveTab('queue');
    } else {
      const targetPatientId = queue[0]?.id || 'PAT-99201';
      router.push(`/clinical/consult/${encodeURIComponent(targetPatientId)}?tab=${encodeURIComponent(tabId)}`);
    }
  };

  const defaultQueueItems: TriageQueueItem[] = useMemo(() => [
    {
      id: "PAT-99201",
      docId: "doc-99201",
      name: "Marcus Vance",
      age: "46",
      gender: "Male",
      severity: "critical",
      score: 9.8,
      wait: "1 min ago",
      chiefComplaint: "72 hours without sleep, hyperverbal pressured speech, grandiose telepathic beliefs",
      diagnosis: "Bipolar I Disorder, Acute Manic Episode with Psychotic Features",
      icdCode: "ICD-11: 6A60.0",
      au4Frown: 88,
      au15Depressor: 22,
      speechJitter: 4.2,
      pitchVariance: 142,
      phq9Score: 3,
      gad7Score: 19,
      discrepancyD: 5.2,
      history: ["Lithium Non-Adherence (7 days)", "Prior Psychiatric Hospitalization"],
      xaiSummary: "Pressured acoustic cadence (jitter 4.2%) fused with elevated corrugator supercilii hyperactivity (AU4: 88%). High manic psychosis risk.",
      claimedBy: null,
      claimedByName: null,
      raw: {}
    },
    {
      id: "PAT-88419",
      docId: "doc-88419",
      name: "Elena Rostova",
      age: "29",
      gender: "Female",
      severity: "critical",
      score: 9.2,
      wait: "3 mins ago",
      chiefComplaint: "Acute panic loop triggered by acoustic stimulus, flash-backs, autonomic tachycardia (132 bpm)",
      diagnosis: "Severe Post-Traumatic Stress Disorder (PTSD) with Dissociative Symptoms",
      icdCode: "ICD-11: 6B40",
      au4Frown: 76,
      au15Depressor: 94,
      speechJitter: 3.1,
      pitchVariance: 118,
      phq9Score: 21,
      gad7Score: 20,
      discrepancyD: 5.7,
      history: ["Trauma History (Military Service)", "Prazosin Refill Pending"],
      xaiSummary: "Severe acoustic-kinematic discrepancy (D=5.7). Subjective calm (S=3.0) vs Objective autonomic arousal (O_bar=8.7). Dissociation alert.",
      claimedBy: null,
      claimedByName: null,
      raw: {}
    },
    {
      id: "PAT-77304",
      docId: "doc-77304",
      name: "Dr. Arthur Pendelton",
      age: "58",
      gender: "Male",
      severity: "urgent",
      score: 7.6,
      wait: "8 mins ago",
      chiefComplaint: "Profound psychomotor retardation, early morning awakening (03:00 AM), emotional numbness for 6 weeks",
      diagnosis: "Major Depressive Disorder, Recurrent, Severe without Psychotic Symptoms",
      icdCode: "ICD-11: 6A71.3",
      au4Frown: 64,
      au15Depressor: 82,
      speechJitter: 0.8,
      pitchVariance: 24,
      phq9Score: 23,
      gad7Score: 14,
      discrepancyD: 1.4,
      history: ["Treatment-Resistant Depression", "Escitalopram 20mg daily"],
      xaiSummary: "Prosodic pitch flatness (24 Hz variance, 89% monotone index) aligning with facial AU15 depressor contraction (82%). Severe depression.",
      claimedBy: null,
      claimedByName: null,
      raw: {}
    },
    {
      id: "PAT-66185",
      docId: "doc-66185",
      name: "Priya Sharma",
      age: "22",
      gender: "Female",
      severity: "urgent",
      score: 6.4,
      wait: "12 mins ago",
      chiefComplaint: "Persistent anticipatory dread, severe neck muscle tension, agoraphobic fear of leaving home",
      diagnosis: "Generalized Anxiety Disorder (GAD) with Agoraphobia",
      icdCode: "ICD-11: 6B00",
      au4Frown: 58,
      au15Depressor: 34,
      speechJitter: 1.6,
      pitchVariance: 86,
      phq9Score: 11,
      gad7Score: 17,
      discrepancyD: 2.1,
      history: ["University Medical Leave", "CBT In Progress"],
      xaiSummary: "Sustained respiratory autonomic rate (24 bpm) and corrugator tension. Biomarker metrics confirm high autonomic anxiety.",
      claimedBy: null,
      claimedByName: null,
      raw: {}
    },
    {
      id: "PAT-55410",
      docId: "doc-55410",
      name: "David K. Miller",
      age: "37",
      gender: "Male",
      severity: "standard",
      score: 4.8,
      wait: "18 mins ago",
      chiefComplaint: "Executive dysfunction, task paralysis at work, burnout, stimulant dosage evaluation",
      diagnosis: "Attention-Deficit Hyperactivity Disorder (ADHD), Adult Combined Type",
      icdCode: "ICD-11: 6A05.2",
      au4Frown: 32,
      au15Depressor: 16,
      speechJitter: 1.1,
      pitchVariance: 62,
      phq9Score: 7,
      gad7Score: 9,
      discrepancyD: 1.2,
      history: ["Methylphenidate ER 36mg", "Workplace Accommodation Request"],
      xaiSummary: "High saccadic eye movement frequency (3.8 Hz) with moderate micro-expression volatility. Executive function evaluation queue.",
      claimedBy: null,
      claimedByName: null,
      raw: {}
    },
    {
      id: "PAT-33290",
      docId: "doc-33290",
      name: "Sofia Morales",
      age: "19",
      gender: "Female",
      severity: "standard",
      score: 3.2,
      wait: "25 mins ago",
      chiefComplaint: "University final exam stress, mild sleep onset insomnia, requesting bio-feedback breathing routines",
      diagnosis: "Adjustment Disorder with Anxious Mood",
      icdCode: "ICD-11: 6B43",
      au4Frown: 18,
      au15Depressor: 10,
      speechJitter: 0.6,
      pitchVariance: 45,
      phq9Score: 6,
      gad7Score: 7,
      discrepancyD: 0.5,
      history: ["First-Time Tele-Psychiatry Intake"],
      xaiSummary: "Low baseline stress index (3.1/10). Bio-feedback box breathing recommended prior to routine consultation.",
      claimedBy: null,
      claimedByName: null,
      raw: {}
    }
  ], []);

  useEffect(() => {
    const fallbackTimer = window.setTimeout(() => {
      setQueue(prev => (prev.length > 0 ? prev : orgId === 'org_praxis_demo' ? defaultQueueItems : []));
      setLoading(false);
    }, 650);

    try {
      const q = query(
        collection(db, "intakes"),
        where("orgId", "==", orgId),
        orderBy("baselineSeverityScore", "desc")
      );
      const unsubscribe = onSnapshot(q, (snapshot) => {
        window.clearTimeout(fallbackTimer);
        const intakesData: TriageQueueItem[] = snapshot.docs.map(docSnap => {
          const data = docSnap.data();
          return {
            id: data.patientId || docSnap.id,
            docId: docSnap.id,
            name: data.patientName || "Confidential Patient",
            age: data.age || "N/A",
            gender: data.gender || "Unspecified",
            severity: data.baselineSeverityScore >= 8 ? 'critical' : data.baselineSeverityScore >= 5 ? 'urgent' : 'standard',
            score: data.baselineSeverityScore || 5.0,
            wait: "Just now",
            chiefComplaint: data.symptoms || "No symptoms provided",
            diagnosis: data.diagnosis || "Psychiatric Assessment Pending",
            icdCode: data.icdCode || "ICD-11: 6B00",
            au4Frown: data.au4Frown || 45,
            au15Depressor: data.au15Depressor || 30,
            speechJitter: data.speechJitter || 1.2,
            pitchVariance: data.pitchVariance || 50,
            phq9Score: data.phq9Score || 10,
            gad7Score: data.gad7Score || 10,
            discrepancyD: data.discrepancyD || 1.5,
            history: data.medicationChanges === 'yes' ? ["Recent Medication Changes"] : [],
            xaiSummary: data.xaiSummary || "Multimodal AI triaging algorithm evaluated linguistic and acoustic parameters.",
            claimedBy: data.claimedBy || null,
            claimedByName: data.claimedByName || null,
            raw: data
          }
        });
        setQueue(intakesData.length > 0 ? intakesData : (orgId === 'org_praxis_demo' ? defaultQueueItems : []));
        setLoading(false);
      }, (error) => {
        window.clearTimeout(fallbackTimer);
        console.warn("Firestore intakes listener permission fallback:", error.message);
        setQueue(orgId === 'org_praxis_demo' ? defaultQueueItems : []);
        setLoading(false);
      });

      return () => {
        window.clearTimeout(fallbackTimer);
        unsubscribe();
      };
    } catch (err) {
      window.clearTimeout(fallbackTimer);
      console.warn("Firestore queue query fallback:", err);
      const t = window.setTimeout(() => {
        setQueue(orgId === 'org_praxis_demo' ? defaultQueueItems : []);
        setLoading(false);
      }, 0);
      return () => window.clearTimeout(t);
    }
  }, [defaultQueueItems, orgId]);

  const handleClaimPatient = async (patientDocId: string) => {
    setClaimingId(patientDocId);
    try {
      const intakeRef = doc(db, "intakes", patientDocId);
      await runTransaction(db, async (transaction) => {
        const docSnap = await transaction.get(intakeRef);
        if (!docSnap.exists()) throw new Error("Intake record is not stored in Firestore (demo cohort item). Enter the consultation room directly.");

        const data = docSnap.data();
        if (data.claimedBy) {
          throw new Error(`Already claimed by ${data.claimedByName || 'another clinician'}`);
        }

        transaction.update(intakeRef, {
          claimedBy: clinicianUid,
          claimedByName: clinicianName,
          claimedAt: new Date().toISOString()
        });
      });
      toast.success(`Session claimed by ${clinicianName}.`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to claim patient session';
      toast.error(msg);
    } finally {
      setClaimingId(null);
    }
  };

  return (
    <SidebarLayout
      role="clinician"
      userName={clinicianName}
      userSubtitle={clinicianSubtitle}
      navItems={clinicianNavItems}
      activeTab={activeTab}
      onTabChange={handleTabChange}
    >
      <div className="space-y-6 font-sans">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center border-b border-border pb-4 gap-3">
          <div className="text-left">
            <h1 className="text-[22px] font-medium text-foreground tracking-[-0.02em]">
              Patient care queue
            </h1>
            <p className="text-[13px] text-muted-foreground mt-0.5">
              Active patient intakes prioritized by clinical acuity and multimodal discrepancy
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className="inline-flex items-center gap-2 px-3 py-1 bg-card border border-border text-foreground text-[12px] font-mono rounded-lg tabular-nums">
              <span className="w-1.5 h-1.5 rounded-full bg-primary" aria-hidden="true" />
              {queue.length} active
            </span>
          </div>
        </div>

        <PredictiveRiskBoard />

        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map(i => (
              <div key={i} className="h-24 bg-card border border-border rounded-xl animate-pulse" />
            ))}
          </div>
        ) : queue.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-12 text-center border border-dashed border-border rounded-xl bg-card space-y-3">
            <div className="w-10 h-10 rounded-lg bg-[#16A34A]/10 text-[#16A34A] flex items-center justify-center">
              <CheckCircle2 className="w-5 h-5" strokeWidth={1.5} />
            </div>
            <h3 className="text-[16px] font-medium text-foreground">All patients triaged</h3>
            <p className="text-[13px] text-muted-foreground max-w-sm">
              No waiting patients in this clinic queue. New intakes appear here in real time.
            </p>
          </div>
        ) : (
          <div className="grid gap-3">
            {queue.map((patient) => {
              const isCritical = patient.severity === 'critical';
              const isUrgent = patient.severity === 'urgent';

              return (
                <div
                  key={patient.docId}
                  className={`border rounded-xl bg-card transition-colors duration-150 hover:border-foreground/25 ${
                    isCritical
                      ? 'border-border border-l-2 border-l-destructive'
                      : isUrgent
                        ? 'border-border border-l-2 border-l-[#D97706]'
                        : 'border-border'
                  }`}
                >
                  <div
                    className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between cursor-pointer hover:bg-secondary/35 transition-colors duration-150 gap-4 rounded-xl"
                    onClick={() => setExpandedId(expandedId === patient.id ? null : patient.id)}
                  >
                    <div className="flex items-start sm:items-center gap-4 text-left min-w-0 flex-1">
                      {/* Acuity Score Badge */}
                      <div
                        className={`flex flex-col items-center justify-center h-12 w-12 rounded-lg shrink-0 border tabular-nums ${
                          isCritical
                            ? 'bg-destructive/10 text-destructive border-destructive/25'
                            : isUrgent
                              ? 'bg-[#D97706]/10 text-[#B45309] border-[#D97706]/25'
                              : 'bg-secondary text-foreground border-border'
                        }`}
                        title="Priority Score (1.0 - 10.0)"
                      >
                        <span className="font-mono text-[14px] font-medium leading-none">{patient.score.toFixed(1)}</span>
                        <span className="text-[10px] font-mono mt-1 opacity-80">
                          {isCritical ? 'High' : isUrgent ? 'Med' : 'Std'}
                        </span>
                      </div>

                      {/* Patient Identity & Diagnosis */}
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <h2 className="font-medium text-[15px] text-foreground tracking-tight">{patient.name}</h2>
                          <span className="text-[12px] font-mono text-muted-foreground tabular-nums">
                            {patient.age}y · {patient.gender}
                          </span>
                          <span className="px-2 py-0.5 bg-background text-muted-foreground font-mono text-[11px] rounded border border-border">
                            {patient.icdCode}
                          </span>
                          <span className="text-[12px] text-muted-foreground font-mono tabular-nums">
                            {patient.wait}
                          </span>
                        </div>

                        <p className="text-[13px] font-medium text-foreground/90 mt-1">{patient.diagnosis}</p>
                        <p className="text-[13px] text-muted-foreground truncate mt-0.5">
                          {patient.chiefComplaint}
                        </p>
                      </div>
                    </div>

                    {/* Non-wrapping Single-Row Actions */}
                    <div className="flex items-center justify-between lg:justify-end gap-2 pt-3 lg:pt-0 border-t lg:border-0 border-border shrink-0">
                      <div className="flex items-center gap-2">
                        {patient.claimedByName ? (
                          <span className="h-9 px-3 text-[13px] bg-secondary text-foreground border border-border rounded-lg inline-flex items-center gap-1.5 font-medium whitespace-nowrap shrink-0">
                            <UserCheck className="w-4 h-4 text-primary shrink-0" strokeWidth={1.5} />
                            <span>Claimed</span>
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); handleClaimPatient(patient.docId); }}
                            disabled={claimingId === patient.docId}
                            className="h-9 px-3.5 bg-foreground hover:opacity-90 text-background text-[13px] font-medium rounded-lg transition-opacity duration-150 whitespace-nowrap shrink-0"
                          >
                            {claimingId === patient.docId ? "Claiming..." : "Claim session"}
                          </button>
                        )}

                        <Link
                          href={`/clinical/records/${patient.id}`}
                          onClick={(e) => e.stopPropagation()}
                          className="h-9 px-3 border border-border bg-background hover:bg-secondary text-foreground rounded-lg text-[13px] font-medium transition-colors duration-150 hidden sm:inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                          title="View medical chart"
                        >
                          <FileText className="w-4 h-4 text-muted-foreground shrink-0" strokeWidth={1.5} />
                          <span>Chart</span>
                        </Link>

                        <Link
                          href={`/clinical/consult/${patient.id}`}
                          onClick={(e) => e.stopPropagation()}
                          className="h-9 px-3.5 bg-primary hover:bg-primary/90 text-primary-foreground rounded-lg text-[13px] font-medium transition-colors duration-150 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                        >
                          <Video className="w-4 h-4 shrink-0" strokeWidth={1.5} />
                          <span>Enter room</span>
                        </Link>
                      </div>

                      <div className="p-1.5 text-muted-foreground hover:text-foreground shrink-0" aria-hidden="true">
                        {expandedId === patient.id ? (
                          <ChevronUp className="h-4 w-4" strokeWidth={1.5} />
                        ) : (
                          <ChevronDown className="h-4 w-4" strokeWidth={1.5} />
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Expanded Multimodal Assessment Details Drawer */}
                  <AnimatePresence>
                    {expandedId === patient.id && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                        className="border-t border-border bg-background/60 p-5 rounded-b-xl"
                      >
                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 text-left">
                          {/* Column 1: Observed Physical Signs */}
                          <div className="space-y-3 bg-card p-4 rounded-xl border border-border">
                            <h4 className="font-medium text-[13px] text-foreground flex items-center gap-2">
                              <BrainCircuit className="h-4 w-4 text-primary shrink-0" strokeWidth={1.5} />
                              <span>Observed physical signs</span>
                            </h4>
                            <div className="space-y-2 text-[12px] font-mono tabular-nums text-muted-foreground">
                              <div className="flex justify-between border-b border-border pb-1.5">
                                <span>Brow furrow (AU4)</span>
                                <span className="font-medium text-foreground">{patient.au4Frown}%</span>
                              </div>
                              <div className="flex justify-between border-b border-border pb-1.5">
                                <span>Lip depression (AU15)</span>
                                <span className="font-medium text-foreground">{patient.au15Depressor}%</span>
                              </div>
                              <div className="flex justify-between border-b border-border pb-1.5">
                                <span>Speech jitter</span>
                                <span className="font-medium text-foreground">{patient.speechJitter}%</span>
                              </div>
                              <div className="flex justify-between">
                                <span>Pitch range</span>
                                <span className="font-medium text-foreground">{patient.pitchVariance} Hz</span>
                              </div>
                            </div>
                          </div>

                          {/* Column 2: Questionnaire Results */}
                          <div className="space-y-3 bg-card p-4 rounded-xl border border-border">
                            <h4 className="font-medium text-[13px] text-foreground flex items-center gap-2">
                              <Activity className="h-4 w-4 text-primary shrink-0" strokeWidth={1.5} />
                              <span>Questionnaire results</span>
                            </h4>
                            <div className="space-y-2 text-[12px] font-mono tabular-nums text-muted-foreground">
                              <div className="flex justify-between border-b border-border pb-1.5">
                                <span>Depression (PHQ-9)</span>
                                <span className="font-medium text-foreground">{patient.phq9Score} / 27</span>
                              </div>
                              <div className="flex justify-between border-b border-border pb-1.5">
                                <span>Anxiety (GAD-7)</span>
                                <span className="font-medium text-foreground">{patient.gad7Score} / 21</span>
                              </div>
                              <div className="flex justify-between border-b border-border pb-1.5">
                                <span>Observed gap</span>
                                <span className={`font-medium ${patient.discrepancyD > 3.5 ? 'text-destructive' : 'text-foreground'}`}>
                                  {patient.discrepancyD.toFixed(1)} {patient.discrepancyD > 3.5 ? '(Elevated)' : ''}
                                </span>
                              </div>
                              <div className="flex justify-between">
                                <span>Prior flags</span>
                                <span className="font-medium text-foreground">{patient.history.length} flagged</span>
                              </div>
                            </div>
                          </div>

                          {/* Column 3: Clinical Summary */}
                          <div className="bg-card p-4 rounded-xl border border-border flex flex-col justify-between gap-4">
                            <div>
                              <h4 className="font-medium text-[13px] text-foreground mb-2">
                                Clinical summary
                              </h4>
                              <p className="text-[13px] text-muted-foreground leading-relaxed">
                                {patient.xaiSummary}
                              </p>
                            </div>

                            <div className="pt-3 border-t border-border flex justify-between items-center gap-2">
                              <span className="text-[12px] font-mono text-muted-foreground">Verified chart</span>
                              <div className="flex items-center gap-2">
                                <Link
                                  href={`/clinical/records/${patient.id}`}
                                  className="h-8 px-2.5 border border-border hover:bg-secondary text-foreground text-[12px] font-medium rounded-lg transition-colors duration-150 inline-flex items-center gap-1.5 whitespace-nowrap"
                                >
                                  <FileText className="w-3.5 h-3.5 text-muted-foreground" strokeWidth={1.5} />
                                  <span>Chart</span>
                                </Link>
                                <Link
                                  href={`/clinical/consult/${patient.id}`}
                                  className="h-8 px-3 bg-primary hover:bg-primary/90 text-primary-foreground text-[12px] font-medium rounded-lg transition-colors duration-150 inline-flex items-center gap-1.5 whitespace-nowrap"
                                >
                                  <Video className="w-3.5 h-3.5" strokeWidth={1.5} />
                                  <span>Enter room</span>
                                </Link>
                              </div>
                            </div>
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </SidebarLayout>
  )
}
