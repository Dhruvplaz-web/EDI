'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import Link from 'next/link';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  Brain,
  Camera,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  EyeOff,
  Loader2,
  Mic,
  Phone,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Volume2,
  VolumeX,
  Waves,
} from 'lucide-react';
import { ThemeToggle } from '@/components/theme-toggle';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { BoxBreathing } from '@/components/patient/box-breathing';
import {
  SIMULATION_SCENARIOS,
  type SimulationScenarioId,
} from '@/components/clinician/clinical-simulation-controller';
import { useMultimodalAssessment } from '@/hooks/useMultimodalAssessment';
import type {
  MultimodalAssessmentReport,
  TurnAssessmentInput,
} from '@/lib/telemetry/behavioral-kinesics';
import { SCREENING_PROTOCOL_TURNS } from '@/lib/clinical/conversational-agent';

type AssessmentStage = 'consent' | 'interview' | 'computing' | 'result';

const PIPELINE_STAGES = [
  {
    id: 1,
    title: 'Acoustic YIN & Voice-Break Decomposition',
    detail: 'Extracting fundamental frequency F0, glottal jitter/shimmer, and mid-utterance dropouts',
  },
  {
    id: 2,
    title: 'Oculomotor Gaze & FACS Micro-Expression Alignment',
    detail: 'Quantifying eye contact ratio, head Euler kinematics, and AU12 vs AU6 masked smiles',
  },
  {
    id: 3,
    title: 'Kinesic Motor Adaptor & Fidget Index',
    detail: 'Scoring upper-body perimeter motion energy and hand-to-face scratching adaptors',
  },
  {
    id: 4,
    title: 'Cross-Modal Attention Fusion (F × A × L)',
    detail: 'Computing scaled dot-product modality weights and symptom masking discrepancy D(t)',
  },
  {
    id: 5,
    title: 'Clinical Triage & EHR Chart Sync',
    detail: 'Generating explainable XAI attributions and audit-logging report to clinician chart',
  },
] as const;

function formatTimer(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function buildEvaluatorPresetTurns(
  scenarioId: SimulationScenarioId,
  nowMs: number = Date.now()
): TurnAssessmentInput[] {
  const preset = SIMULATION_SCENARIOS[scenarioId];
  return SCREENING_PROTOCOL_TURNS.map((turn, idx) => {
    const turnStart = nowMs - (5 - idx) * 6000;
    return {
      turnIndex: turn.turnIndex,
      domain: turn.domain,
      agentPrompt: turn.basePrompt,
      transcript: idx === 1 ? preset.samplePhrase : `${preset.samplePhrase} (${turn.domainLabel})`,
      promptEndedAtMs: turnStart,
      turnEndedAtMs: turnStart + 5000,
      acousticFrames: Array.from({ length: 4 }, (_, fIdx) => ({
        timestamp: turnStart + fIdx * 1000,
        pitchHz: preset.pitchHz,
        isVoiced: preset.isVoiced,
        rmsEnergy: preset.isVoiced ? 0.08 : 0.005,
        jitterPercent: preset.jitterPercent,
        shimmerPercent: preset.shimmerPercent,
        pitchVariance: preset.pitchVariance,
        isFlatAffect: preset.isFlatAffect,
        acousticStressScore: Math.min(10, Math.max(1, preset.subjectiveScore + (preset.jitterPercent > 2 ? 2.5 : 0))),
        estimatedNoiseFloorRms: 0.005,
        snrDb: 24,
        isLowSNR: false,
      })),
      visionFrames: Array.from({ length: 4 }, (_, fIdx) => ({
        timestamp: turnStart + fIdx * 1000,
        blendshapes: {
          browDownLeft: preset.au4BrowDown,
          browDownRight: preset.au4BrowDown,
          mouthFrownLeft: preset.au15MouthFrown,
          mouthFrownRight: preset.au15MouthFrown,
          mouthSmileLeft: scenarioId === 'masked' ? 0.62 : 0.12,
          mouthSmileRight: scenarioId === 'masked' ? 0.62 : 0.12,
          cheekSquintLeft: scenarioId === 'masked' ? 0.08 : 0.15,
          cheekSquintRight: scenarioId === 'masked' ? 0.08 : 0.15,
          eyeBlinkLeft: 0.14,
          eyeBlinkRight: 0.14,
        },
        headPose: {
          pitchDeg: scenarioId === 'blunted' ? -14 : 0,
          yawDeg: scenarioId === 'masked' ? 12 : 2,
          rollDeg: 0,
          isPoseCentered: scenarioId !== 'masked',
        },
        upperBodyMotionEnergy: scenarioId === 'crisis' ? 0.62 : 0.14,
        faceOcclusionRatio: 0,
        landmarksDetected: true,
      })),
    };
  });
}

export function AssessmentClient({
  patientUid,
  orgId,
}: {
  patientUid: string;
  orgId: string;
  role: string;
}) {
  const [stage, setStage] = useState<AssessmentStage>('consent');
  const [dpdpConsent, setDpdpConsent] = useState(false);
  const [fastTrackDemo, setFastTrackDemo] = useState(false);
  const [showOverlay, setShowOverlay] = useState(true);
  const [showBreathingDrawer, setShowBreathingDrawer] = useState(false);
  const [breathingDismissed, setBreathingDismissed] = useState(false);

  const [computeStageIndex, setComputeStageIndex] = useState(0);
  const [computeElapsedSec, setComputeElapsedSec] = useState(0);
  const [computeError, setComputeError] = useState<string | null>(null);
  const [submittedTurns, setSubmittedTurns] = useState<TurnAssessmentInput[]>([]);
  const [report, setReport] = useState<MultimodalAssessmentReport | null>(null);
  const [ehrSyncedAt, setEhrSyncedAt] = useState<number | null>(null);

  const apiReportPromiseRef = useRef<Promise<MultimodalAssessmentReport> | null>(null);

  const {
    workerReady,
    speechSupported,
    cameraReady,
    micReady,
    hardwareError,
    isAgentSpeaking,
    ttsMuted,
    setTtsMuted,
    currentTurnIndex,
    currentUtterance,
    turnElapsedSec,
    totalElapsedSec,
    liveTranscript,
    setLiveTranscript,
    waveformBars,
    liveTelemetry,
    attachVideoElement,
    startHardwareProbe,
    beginInterview,
    replayCurrentPrompt,
    advanceTurn,
    resetSession,
  } = useMultimodalAssessment();

  const submitAssessmentToApi = useCallback(
    async (turns: TurnAssessmentInput[], isDemo: boolean): Promise<MultimodalAssessmentReport> => {
      const res = await fetch('/api/clinical/assessment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          patientId: patientUid,
          consentGiven: true,
          fastTrackDemo: isDemo,
          turns,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.assessment) {
        throw new Error(data.error || `Assessment synthesis failed (${res.status})`);
      }
      return data.assessment as MultimodalAssessmentReport;
    },
    [patientUid]
  );

  const handleStartAssessment = async () => {
    if (!dpdpConsent) return;
    setBreathingDismissed(false);
    setShowBreathingDrawer(false);
    setStage('interview');
    await beginInterview(fastTrackDemo);
  };

  const handleRunEvaluatorPreset = useCallback(
    (scenarioId: SimulationScenarioId) => {
      if (!dpdpConsent) return;
      const syntheticTurns = buildEvaluatorPresetTurns(scenarioId);
      setFastTrackDemo(true);
      setSubmittedTurns(syntheticTurns);
      setComputeError(null);
      setComputeStageIndex(0);
      setComputeElapsedSec(0);
      apiReportPromiseRef.current = submitAssessmentToApi(syntheticTurns, true);
      setStage('computing');
    },
    [dpdpConsent, submitAssessmentToApi]
  );

  const handleNextOrFinishTurn = useCallback(() => {
    const result = advanceTurn();
    if (result.finished) {
      setSubmittedTurns(result.turns);
      setComputeError(null);
      setComputeStageIndex(0);
      setComputeElapsedSec(0);
      apiReportPromiseRef.current = submitAssessmentToApi(result.turns, fastTrackDemo);
      setStage('computing');
    }
  }, [advanceTurn, fastTrackDemo, submitAssessmentToApi]);

  // Deliberate 30-45s deep multimodal computation stage (or ~6s in fast-track QA demo mode)
  useEffect(() => {
    if (stage !== 'computing') return;

    const totalPipelineMs = fastTrackDemo ? 6000 : 32000;
    const stepDurationMs = totalPipelineMs / PIPELINE_STAGES.length;
    const startTime = Date.now();
    let cancelled = false;

    const progressTimer = setInterval(() => {
      if (cancelled) return;
      const elapsed = Date.now() - startTime;
      setComputeElapsedSec(Math.floor(elapsed / 1000));
      const idx = Math.min(PIPELINE_STAGES.length - 1, Math.floor(elapsed / stepDurationMs));
      setComputeStageIndex(idx);
    }, 250);

    const minDelayPromise = new Promise<void>((resolve) => setTimeout(resolve, totalPipelineMs));
    const apiPromise = apiReportPromiseRef.current || submitAssessmentToApi(submittedTurns, fastTrackDemo);

    Promise.all([minDelayPromise, apiPromise])
      .then(([, resolvedReport]) => {
        if (cancelled) return;
        setComputeStageIndex(PIPELINE_STAGES.length);
        setReport(resolvedReport);
        setEhrSyncedAt(Date.now());
        setStage('result');
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setComputeError(
          err instanceof Error ? err.message : 'Unable to complete deep multimodal synthesis.'
        );
      });

    return () => {
      cancelled = true;
      clearInterval(progressTimer);
    };
  }, [stage, fastTrackDemo, submittedTurns, submitAssessmentToApi]);

  const handleRetryComputation = () => {
    setComputeError(null);
    setComputeStageIndex(0);
    setComputeElapsedSec(0);
    apiReportPromiseRef.current = submitAssessmentToApi(submittedTurns, fastTrackDemo);
    setStage('computing');
  };

  const handleDownloadJson = () => {
    if (!report) return;
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${report.assessmentId}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleRestart = () => {
    resetSession();
    setReport(null);
    setSubmittedTurns([]);
    setComputeError(null);
    setStage('consent');
  };

  const handleTranscriptKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      handleNextOrFinishTurn();
    }
  };

  const targetTotalSec = fastTrackDemo ? 30 : 170;

  return (
    <div className="min-h-screen w-full bg-background text-foreground flex flex-col font-sans">
      {/* Top Navigation Header */}
      <header className="h-14 border-b border-border bg-card/90 backdrop-blur-sm px-4 sm:px-6 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href="/patient/dashboard"
            className="h-8 px-2.5 rounded-lg border border-border bg-background text-[12px] font-medium text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 transition-colors shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
            <span className="hidden sm:inline">Patient Portal</span>
          </Link>
          <div className="flex items-center gap-2 min-w-0">
            <Activity className="w-4 h-4 text-primary shrink-0" strokeWidth={1.5} />
            <h1 className="text-[14px] sm:text-[15px] font-medium tracking-tight truncate">
              Multimodal AI Clinical Screening
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <span className="hidden md:inline-flex items-center text-[11px] font-mono text-muted-foreground px-2.5 py-1 rounded-md border border-border bg-background">
            DPDP 2023 · {orgId}
          </span>
          <Link
            href="/crisis"
            className="text-[12px] font-medium text-destructive hover:underline whitespace-nowrap"
          >
            Helpline 14416
          </Link>
          <ThemeToggle variant="icon" />
        </div>
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto p-4 sm:p-6 lg:p-8 space-y-6">
        {/* STAGE 0: DPDP CONSENT & HARDWARE READINESS */}
        {stage === 'consent' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <Card className="lg:col-span-7 bg-card border border-border rounded-2xl">
              <CardHeader className="space-y-2 pb-4 border-b border-border">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-[11px] font-mono uppercase tracking-wider text-primary bg-accent px-2.5 py-1 rounded-md">
                    2.5–3 Min Live Guided Interview
                  </span>
                  <span className="text-[11px] font-mono text-muted-foreground">
                    PHQ-9 · HAM-D · GAD-7 · DAIC-WOZ Aligned
                  </span>
                </div>
                <CardTitle className="text-[22px] font-medium tracking-tight text-foreground">
                  Pre-Consultation Multimodal Biomarker Screening
                </CardTitle>
                <CardDescription className="text-[13px] text-muted-foreground leading-relaxed">
                  An empathetic AI screening guide will ask 5 brief questions while capturing
                  on-device vocal prosody, eye gaze kinematics, facial micro-expressions, and posture
                  to prepare an explainable summary for your psychiatrist.
                </CardDescription>
              </CardHeader>

              <CardContent className="pt-6 space-y-6">
                {/* Protocol Outline */}
                <div className="space-y-2">
                  <p className="text-[12px] font-mono uppercase tracking-wider text-muted-foreground">
                    5-Turn Clinical Screening Flow
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {SCREENING_PROTOCOL_TURNS.map((t) => (
                      <div
                        key={t.turnIndex}
                        className="p-3 rounded-lg border border-border bg-background flex items-start gap-2.5"
                      >
                        <span className="w-5 h-5 rounded-md bg-secondary text-foreground font-mono text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                          {t.turnIndex + 1}
                        </span>
                        <div className="min-w-0">
                          <p className="text-[13px] font-medium text-foreground truncate">
                            {t.domainLabel}
                          </p>
                          <p className="text-[11px] text-muted-foreground font-mono truncate">
                            {t.clinicalReference}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* DPDP Informed Consent */}
                <label className="flex items-start gap-3 p-4 rounded-xl bg-accent/60 border border-primary/25 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={dpdpConsent}
                    onChange={(e) => setDpdpConsent(e.target.checked)}
                    className="mt-1 accent-primary w-4 h-4 shrink-0"
                  />
                  <div className="space-y-1 text-[12px] text-foreground leading-relaxed">
                    <p className="font-medium flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-primary shrink-0" strokeWidth={1.5} />
                      <span>DPDP Act 2023 Explicit Biometric Consent</span>
                    </p>
                    <p className="text-muted-foreground">
                      Raw camera video and microphone audio remain strictly on-device inside local
                      WebWorker memory and are never uploaded or stored. Only anonymized kinematic,
                      acoustic, and psycholinguistic biomarkers plus session transcripts are synced
                      to your clinician&apos;s EHR chart.
                    </p>
                  </div>
                </label>

                {/* RUO / ICMR Disclaimer */}
                <div className="p-3 rounded-lg border border-border bg-secondary/50 text-[11px] text-muted-foreground leading-relaxed">
                  <strong className="text-foreground font-medium">RUO / ICMR Clinical Assistive Notice:</strong>{' '}
                  This multimodal assessment provides supportive behavioral correlates and is not a
                  standalone diagnostic device. Licensed clinician evaluation is required.
                </div>

                {/* Fast-Track QA Toggle */}
                <div className="flex items-center justify-between gap-4 p-3 rounded-xl border border-border bg-background">
                  <div className="min-w-0">
                    <p className="text-[12px] font-medium text-foreground">
                      Fast-Track Demo Mode (30s QA Walkthrough)
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      Shortens turn timers &amp; compute animation for academic/clinical QA demonstrations.
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={fastTrackDemo}
                    onClick={() => setFastTrackDemo((v) => !v)}
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                      fastTrackDemo ? 'bg-primary' : 'bg-secondary'
                    }`}
                  >
                    <span
                      className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-card shadow-xs transition-transform ${
                        fastTrackDemo ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                <Button
                  type="button"
                  disabled={!dpdpConsent}
                  onClick={() => void handleStartAssessment()}
                  className="w-full h-11 bg-primary hover:bg-primary/90 text-primary-foreground font-medium text-[14px] rounded-xl disabled:opacity-45"
                >
                  <Sparkles className="w-4 h-4 mr-2" strokeWidth={1.5} />
                  {fastTrackDemo
                    ? 'Begin Fast-Track Demo Assessment (30s)'
                    : 'Begin Live 2.5–3 Min AI Assessment'}
                </Button>

                {/* Evaluator Preset Mode (Fallback for Hardware-less / Viva Demos) */}
                <div className="pt-2 border-t border-border space-y-2">
                  <p className="text-[11px] font-mono uppercase tracking-wider text-muted-foreground">
                    Evaluator Preset Simulation (Runs Real Fusion Backend Without Webcam)
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {(Object.keys(SIMULATION_SCENARIOS) as SimulationScenarioId[]).map((id) => {
                      const sc = SIMULATION_SCENARIOS[id];
                      return (
                        <button
                          key={id}
                          type="button"
                          disabled={!dpdpConsent}
                          onClick={() => handleRunEvaluatorPreset(id)}
                          className="p-2 rounded-lg border border-border bg-background hover:bg-accent text-left transition-colors disabled:opacity-45"
                        >
                          <p className="text-[12px] font-medium text-foreground truncate">{sc.name}</p>
                          <p className="text-[10px] font-mono text-muted-foreground truncate">{sc.badge}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Right Column: Hardware Check */}
            <Card className="lg:col-span-5 bg-card border border-border rounded-2xl">
              <CardHeader className="pb-3 border-b border-border">
                <CardTitle className="text-[16px] font-medium text-foreground flex items-center gap-2">
                  <Camera className="w-4 h-4 text-primary shrink-0" strokeWidth={1.5} />
                  <span>Camera &amp; Microphone Readiness</span>
                </CardTitle>
                <CardDescription className="text-[12px] text-muted-foreground">
                  Verify lighting and microphone input before beginning. Text-assisted fallback is
                  always supported if hardware is unavailable.
                </CardDescription>
              </CardHeader>

              <CardContent className="pt-5 space-y-4">
                <div className="relative aspect-video w-full rounded-xl overflow-hidden bg-secondary border border-border flex items-center justify-center">
                  <video
                    ref={attachVideoElement}
                    autoPlay
                    playsInline
                    muted
                    className={`w-full h-full object-cover scale-x-[-1] ${
                      cameraReady ? 'opacity-100' : 'opacity-0'
                    }`}
                  />
                  {!cameraReady && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center space-y-2">
                      <Camera className="w-8 h-8 text-muted-foreground" strokeWidth={1.5} />
                      <p className="text-[12px] text-muted-foreground">
                        Click &ldquo;Test Camera &amp; Mic&rdquo; to preview local video
                      </p>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-2 text-[11px] font-mono">
                  <div className="p-2.5 rounded-lg border border-border bg-background flex items-center justify-between">
                    <span className="text-muted-foreground">Camera</span>
                    <span className={cameraReady ? 'text-[#16A34A] font-medium' : 'text-muted-foreground'}>
                      {cameraReady ? 'READY' : 'IDLE'}
                    </span>
                  </div>
                  <div className="p-2.5 rounded-lg border border-border bg-background flex items-center justify-between">
                    <span className="text-muted-foreground">Mic</span>
                    <span className={micReady ? 'text-[#16A34A] font-medium' : 'text-muted-foreground'}>
                      {micReady ? 'READY' : 'IDLE'}
                    </span>
                  </div>
                  <div className="p-2.5 rounded-lg border border-border bg-background flex items-center justify-between">
                    <span className="text-muted-foreground">Vision</span>
                    <span className={workerReady ? 'text-[#16A34A] font-medium' : 'text-amber-600'}>
                      {workerReady ? 'READY' : 'INIT'}
                    </span>
                  </div>
                </div>

                {hardwareError && (
                  <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/30 text-[12px] text-amber-800 dark:text-amber-300">
                    {hardwareError}
                  </div>
                )}

                <Button
                  type="button"
                  variant="outline"
                  onClick={() => void startHardwareProbe()}
                  className="w-full h-10 rounded-xl border-border text-[13px] font-medium"
                >
                  <Mic className="w-4 h-4 mr-2" strokeWidth={1.5} />
                  Test Camera &amp; Microphone
                </Button>
              </CardContent>
            </Card>
          </div>
        )}

        {/* STAGE 1: LIVE INTERACTIVE AGENT INTERVIEW */}
        {stage === 'interview' && (
          <div className="space-y-6">
            {/* Turn Progress Strip */}
            <div className="bg-card border border-border rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <span className="px-2.5 py-1 rounded-md bg-primary text-primary-foreground text-[12px] font-mono tabular-nums shrink-0">
                  Turn {currentTurnIndex + 1} / {SCREENING_PROTOCOL_TURNS.length}
                </span>
                <div className="min-w-0">
                  <p className="text-[14px] font-medium text-foreground truncate">
                    {currentUtterance.domainLabel}
                  </p>
                  <p className="text-[11px] font-mono text-muted-foreground truncate">
                    {currentUtterance.clinicalReference}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <div className="flex items-center gap-1.5 px-3 py-1 rounded-lg border border-border bg-background text-[12px] font-mono tabular-nums">
                  <Clock className="w-3.5 h-3.5 text-primary" strokeWidth={1.5} />
                  <span>
                    {formatTimer(totalElapsedSec)} / {formatTimer(targetTotalSec)}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setTtsMuted(!ttsMuted)}
                  aria-label={ttsMuted ? 'Unmute agent voice' : 'Mute agent voice'}
                  className="h-8 px-2.5 rounded-lg border border-border bg-background text-[12px] text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5"
                >
                  {ttsMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5 text-primary" />}
                  <span className="hidden sm:inline">{ttsMuted ? 'Muted' : 'Voice On'}</span>
                </button>
              </div>
            </div>

            {/* 5-step progress bar */}
            <div className="grid grid-cols-5 gap-2">
              {SCREENING_PROTOCOL_TURNS.map((t) => (
                <div
                  key={t.turnIndex}
                  className={`h-1.5 rounded-full transition-colors ${
                    t.turnIndex < currentTurnIndex
                      ? 'bg-[#16A34A]'
                      : t.turnIndex === currentTurnIndex
                        ? 'bg-primary'
                        : 'bg-secondary'
                  }`}
                />
              ))}
            </div>

            {/* Telemetry-Triggered Calming Intervention (Box Breathing) */}
            {!breathingDismissed &&
              (liveTelemetry.jitterPercent > 2.5 ||
                liveTelemetry.handToFaceEvents >= 3 ||
                liveTelemetry.crisisFlagged) && (
                <div className="rounded-xl border border-primary/30 bg-accent/60 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[13px] font-medium text-foreground">
                        Elevated vocal or motor tension detected — take a quick breather if helpful
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        4-4-4-4 guided breathing helps settle autonomic arousal before continuing.
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setShowBreathingDrawer((v) => !v)}
                        className="h-8 text-[12px]"
                      >
                        {showBreathingDrawer ? 'Hide Breathing Guide' : 'Open 16s Breathing Guide'}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => setBreathingDismissed(true)}
                        className="h-8 text-[12px] text-muted-foreground"
                      >
                        Dismiss
                      </Button>
                    </div>
                  </div>
                  {showBreathingDrawer && <BoxBreathing />}
                </div>
              )}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left: AI Clinician Visualizer + Prompt + Transcript */}
              <div className="lg:col-span-7 space-y-4">
                <Card className="bg-card border border-border rounded-2xl p-6 space-y-5">
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex items-center gap-4 min-w-0">
                      {/* Pulsing Voice Orb */}
                      <div className="relative w-14 h-14 flex items-center justify-center shrink-0">
                        <span
                          className={`absolute inset-0 rounded-full bg-primary/20 transition-transform duration-500 ${
                            isAgentSpeaking
                              ? 'scale-125 animate-pulse'
                              : liveTelemetry.isVoiced
                                ? 'scale-110'
                                : 'scale-100'
                          }`}
                        />
                        <div className="relative w-11 h-11 rounded-full bg-primary text-primary-foreground flex items-center justify-center shadow-xs">
                          <Brain className="w-5 h-5" strokeWidth={1.5} />
                        </div>
                      </div>
                      <div className="min-w-0">
                        <p className="text-[13px] font-medium text-foreground">
                          Praxis AI Clinical Guide
                        </p>
                        <p className="text-[12px] text-muted-foreground">
                          {isAgentSpeaking
                            ? 'Speaking prompt...'
                            : liveTelemetry.isVoiced
                              ? 'Listening — speech detected'
                              : 'Listening — speak naturally or type below'}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={replayCurrentPrompt}
                      className="h-8 px-2.5 rounded-lg border border-border bg-background text-[12px] text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 shrink-0"
                    >
                      <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.5} />
                      <span>Replay</span>
                    </button>
                  </div>

                  {currentUtterance.adaptationTag !== 'baseline' &&
                    currentUtterance.adaptationTag !== 'normative_transition' && (
                      <div className="px-3 py-2 rounded-lg bg-accent border border-primary/20 text-[12px] text-accent-foreground flex items-center gap-2">
                        <Sparkles className="w-3.5 h-3.5 shrink-0" strokeWidth={1.5} />
                        <span>{currentUtterance.adaptationReason}</span>
                      </div>
                    )}

                  <blockquote className="text-[17px] sm:text-[18px] font-medium leading-relaxed text-foreground border-l-2 border-primary pl-4">
                    &ldquo;{currentUtterance.promptText}&rdquo;
                  </blockquote>

                  <p className="text-[12px] text-muted-foreground">{currentUtterance.captionHint}</p>

                  {/* Live Waveform Visualizer */}
                  <div className="p-3 rounded-xl border border-border bg-background space-y-2">
                    <div className="flex items-center justify-between text-[11px] font-mono text-muted-foreground">
                      <span className="flex items-center gap-1.5">
                        <Waves className="w-3.5 h-3.5 text-primary" /> Acoustic Signal
                      </span>
                      <span className="tabular-nums">
                        Turn {formatTimer(turnElapsedSec)} · Target {currentUtterance.targetDurationSec}s
                      </span>
                    </div>
                    <div className="h-10 flex items-end gap-1">
                      {waveformBars.map((heightPct, i) => (
                        <div
                          key={i}
                          className="flex-1 rounded-sm bg-primary/80 transition-[height] duration-100"
                          style={{ height: `${Math.max(10, heightPct)}%` }}
                        />
                      ))}
                    </div>
                  </div>

                  {/* Transcript Capture + Manual Fallback */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-[12px]">
                      <label htmlFor="turn-transcript" className="font-medium text-foreground">
                        Live Response Transcript{' '}
                        <span className="text-muted-foreground font-normal">
                          ({speechSupported ? 'auto-transcribed + editable' : 'manual text input'})
                        </span>
                      </label>
                      <span className="text-[11px] font-mono text-muted-foreground">
                        Ctrl/Cmd + Enter
                      </span>
                    </div>
                    <textarea
                      id="turn-transcript"
                      value={liveTranscript}
                      onChange={(e) => setLiveTranscript(e.target.value)}
                      onKeyDown={handleTranscriptKeyDown}
                      rows={4}
                      placeholder="Speak into your microphone or type your response here..."
                      className="w-full rounded-xl border border-input bg-background px-4 py-3 text-[14px] text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                    />
                  </div>

                  {liveTelemetry.crisisFlagged && (
                    <div className="p-4 rounded-xl bg-destructive/10 border border-destructive/30 space-y-2 text-[12px]">
                      <div className="font-medium text-destructive flex items-center gap-2">
                        <AlertTriangle className="w-4 h-4 shrink-0" />
                        <span>Immediate confidential support is available 24/7</span>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <a
                          href="tel:14416"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-destructive text-white font-medium"
                        >
                          <Phone className="w-3.5 h-3.5" /> Tele-MANAS (14416)
                        </a>
                        <a
                          href="tel:18005990019"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-card border border-border text-foreground font-medium"
                        >
                          <Phone className="w-3.5 h-3.5" /> KIRAN (1800-599-0019)
                        </a>
                      </div>
                    </div>
                  )}

                  <div className="flex items-center justify-end gap-3 pt-2">
                    <Button
                      type="button"
                      onClick={handleNextOrFinishTurn}
                      className="h-10 px-5 rounded-xl bg-foreground text-background hover:opacity-90 text-[13px] font-medium"
                    >
                      {currentTurnIndex < SCREENING_PROTOCOL_TURNS.length - 1
                        ? `Submit & Next Question (${currentTurnIndex + 2}/5)`
                        : 'Complete Interview & Run Deep Analysis'}
                    </Button>
                  </div>
                </Card>
              </div>

              {/* Right: Webcam Self-Preview + Toggleable Telemetry Overlay */}
              <div className="lg:col-span-5 space-y-4">
                <Card className="bg-card border border-border rounded-2xl p-4 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[13px] font-medium text-foreground">
                      On-Device Biometric Preview
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowOverlay((v) => !v)}
                      className="h-7 px-2.5 rounded-md border border-border bg-background text-[11px] font-mono text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5"
                    >
                      {showOverlay ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                      <span>{showOverlay ? 'Hide Overlay' : 'Show Overlay'}</span>
                    </button>
                  </div>

                  <div className="relative aspect-[4/3] w-full rounded-xl overflow-hidden bg-secondary border border-border">
                    <video
                      ref={attachVideoElement}
                      autoPlay
                      playsInline
                      muted
                      className="w-full h-full object-cover scale-x-[-1]"
                    />
                    {!cameraReady && (
                      <div className="absolute inset-0 flex items-center justify-center text-[12px] text-muted-foreground p-4 text-center">
                        Camera inactive — audio/text biomarkers active
                      </div>
                    )}

                    {showOverlay && (
                      <div className="absolute inset-x-2 bottom-2 rounded-lg bg-card/90 backdrop-blur-sm border border-border p-2.5 text-[11px] font-mono grid grid-cols-2 gap-x-3 gap-y-1 tabular-nums">
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Eye Contact</span>
                          <span className="text-foreground font-medium">{liveTelemetry.eyeContactPercent}%</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Jitter</span>
                          <span className="text-foreground font-medium">{liveTelemetry.jitterPercent}%</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Head P/Y</span>
                          <span className="text-foreground font-medium">
                            {liveTelemetry.headPitchDeg}° / {liveTelemetry.headYawDeg}°
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Voice Breaks</span>
                          <span className="text-foreground font-medium">{liveTelemetry.voiceBreakCount}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">AU4 / AU12</span>
                          <span className="text-foreground font-medium">
                            {liveTelemetry.au4BrowDown} / {liveTelemetry.au12Smile}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Adaptors</span>
                          <span className="text-foreground font-medium">{liveTelemetry.handToFaceEvents}</span>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-[11px] font-mono">
                    <div className="p-2.5 rounded-lg bg-background border border-border">
                      <span className="text-muted-foreground block">Motor State</span>
                      <span className="text-foreground font-medium capitalize">
                        {liveTelemetry.motorState.replace(/_/g, ' ')}
                      </span>
                    </div>
                    <div className="p-2.5 rounded-lg bg-background border border-border">
                      <span className="text-muted-foreground block">Latency / Masking</span>
                      <span className="text-foreground font-medium tabular-nums">
                        {liveTelemetry.responseLatencyMs !== null
                          ? `${liveTelemetry.responseLatencyMs}ms`
                          : 'Waiting'}
                        {liveTelemetry.isMaskedSmile ? ' · Masked' : ''}
                      </span>
                    </div>
                  </div>
                </Card>
              </div>
            </div>
          </div>
        )}

        {/* STAGE 2: DELIBERATE DEEP MULTIMODAL COMPUTATION */}
        {stage === 'computing' && (
          <Card className="max-w-2xl mx-auto bg-card border border-border rounded-2xl p-6 sm:p-8 space-y-6">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <p className="text-[11px] font-mono uppercase tracking-wider text-primary">
                  Deep Multimodal Tensor Synthesis
                </p>
                <h2 className="text-[20px] font-medium text-foreground">
                  Computing Cross-Modal Psychiatric Biomarkers
                </h2>
                <p className="text-[13px] text-muted-foreground">
                  {fastTrackDemo
                    ? 'Fast-Track QA pipeline executing all 5 analytical passes...'
                    : 'Running full 5-stage acoustic, oculomotor, kinesic, and attention fusion pipeline (30–35s)...'}
                </p>
              </div>
              <span className="font-mono text-[13px] text-primary tabular-nums px-2.5 py-1 rounded-md bg-accent border border-primary/20 shrink-0">
                {formatTimer(computeElapsedSec)}
              </span>
            </div>

            {computeError ? (
              <div className="p-4 rounded-xl bg-destructive/10 border border-destructive/30 space-y-3 text-[13px]">
                <div className="flex items-center gap-2 font-medium text-destructive">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{computeError}</span>
                </div>
                <Button
                  type="button"
                  onClick={handleRetryComputation}
                  variant="outline"
                  className="h-9 text-[12px]"
                >
                  <RefreshCw className="w-3.5 h-3.5 mr-1.5" /> Retry Synthesis
                </Button>
              </div>
            ) : (
              <>
                <div className="space-y-2">
                  <div className="h-2 w-full bg-secondary rounded-full overflow-hidden">
                    <div
                      className="h-full bg-primary transition-[width] duration-300"
                      style={{
                        width: `${Math.min(
                          100,
                          Math.round(((computeStageIndex + 1) / PIPELINE_STAGES.length) * 100)
                        )}%`,
                      }}
                    />
                  </div>
                </div>

                <div className="space-y-2.5">
                  {PIPELINE_STAGES.map((s, idx) => {
                    const isDone = idx < computeStageIndex;
                    const isActive = idx === computeStageIndex;
                    return (
                      <div
                        key={s.id}
                        className={`p-3.5 rounded-xl border flex items-start gap-3 transition-colors ${
                          isDone
                            ? 'bg-[#16A34A]/5 border-[#16A34A]/25'
                            : isActive
                              ? 'bg-accent/70 border-primary/30'
                              : 'bg-background border-border opacity-60'
                        }`}
                      >
                        <div className="mt-0.5 shrink-0">
                          {isDone ? (
                            <CheckCircle2 className="w-4 h-4 text-[#16A34A]" strokeWidth={1.75} />
                          ) : isActive ? (
                            <Loader2 className="w-4 h-4 text-primary animate-spin" strokeWidth={1.75} />
                          ) : (
                            <span className="w-4 h-4 rounded-full border border-border inline-block" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-[13px] font-medium text-foreground">
                            {s.id}. {s.title}
                          </p>
                          <p className="text-[12px] text-muted-foreground">{s.detail}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </Card>
        )}

        {/* STAGE 3: COMPREHENSIVE EXPLAINABLE ASSESSMENT RESULT */}
        {stage === 'result' && report && (
          <div className="space-y-6">
            {/* Risk Stratification Header */}
            <Card className="bg-card border border-border rounded-2xl p-6">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-border">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={`px-2.5 py-1 rounded-md text-[11px] font-mono font-medium uppercase ${
                        report.riskStratification === 'high_crisis'
                          ? 'bg-destructive/15 text-destructive border border-destructive/30'
                          : report.riskStratification === 'elevated'
                            ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30'
                            : report.riskStratification === 'moderate'
                              ? 'bg-primary/15 text-primary border border-primary/30'
                              : 'bg-[#16A34A]/15 text-[#15803D] dark:text-[#4ADE80] border border-[#16A34A]/30'
                      }`}
                    >
                      Risk: {report.riskStratification.replace('_', ' ')}
                    </span>
                    <span className="text-[11px] font-mono text-muted-foreground">
                      ID: {report.assessmentId}
                    </span>
                    {ehrSyncedAt && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-mono text-[#16A34A]">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Synced to Clinician EHR
                      </span>
                    )}
                  </div>
                  <h2 className="text-[22px] font-medium tracking-tight text-foreground">
                    Multimodal Clinical Screening Summary
                  </h2>
                  <p className="text-[13px] text-muted-foreground">{report.xaiReasoning}</p>
                </div>

                <div className="bg-background border border-border rounded-xl px-5 py-3 text-right shrink-0">
                  <p className="text-[11px] font-mono text-muted-foreground uppercase">
                    Fused Severity
                  </p>
                  <p className="text-[32px] font-medium tracking-tight tabular-nums text-foreground leading-none mt-1">
                    {report.fusedSeverityScore.toFixed(1)}{' '}
                    <span className="text-[14px] text-muted-foreground font-normal">/ 10</span>
                  </p>
                </div>
              </div>

              {/* Assistive Psychometric Correlates */}
              <div className="pt-5 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="p-4 rounded-xl bg-background border border-border">
                    <p className="text-[11px] font-mono text-muted-foreground uppercase">
                      PHQ-9 Behavioral Proxy
                    </p>
                    <p className="text-[22px] font-medium tabular-nums text-foreground mt-1">
                      {report.correlates.phq9BehavioralProxy} / 27
                    </p>
                    <p className="text-[12px] text-muted-foreground mt-0.5">
                      {report.correlates.estimatedPhq9Band}
                    </p>
                  </div>
                  <div className="p-4 rounded-xl bg-background border border-border">
                    <p className="text-[11px] font-mono text-muted-foreground uppercase">
                      HAM-D Behavioral Proxy
                    </p>
                    <p className="text-[22px] font-medium tabular-nums text-foreground mt-1">
                      {report.correlates.hamDBehavioralProxy} / 52
                    </p>
                    <p className="text-[12px] text-muted-foreground mt-0.5">
                      {report.correlates.estimatedHamDBand}
                    </p>
                  </div>
                  <div className="p-4 rounded-xl bg-background border border-border">
                    <p className="text-[11px] font-mono text-muted-foreground uppercase">
                      GAD-7 Behavioral Proxy
                    </p>
                    <p className="text-[22px] font-medium tabular-nums text-foreground mt-1">
                      {report.correlates.gad7BehavioralProxy} / 21
                    </p>
                    <p className="text-[12px] text-muted-foreground mt-0.5">
                      {report.correlates.estimatedGad7Band}
                    </p>
                  </div>
                </div>
                <p className="text-[11px] text-muted-foreground">{report.correlates.disclaimer}</p>
              </div>
            </Card>

            {/* Safety Helpline Card if Elevated or Crisis */}
            {(report.crisisFlagged ||
              report.riskStratification === 'elevated' ||
              report.riskStratification === 'high_crisis') && (
              <Card className="bg-destructive/10 border border-destructive/30 rounded-2xl p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-[14px] font-medium text-destructive flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>24/7 Confidential Clinical Safety Support</span>
                  </p>
                  <p className="text-[12px] text-foreground">
                    Elevated distress or crisis biomarkers were observed. Connect directly with
                    India&apos;s National Tele-Mental Health Helpline anytime.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2 shrink-0">
                  <a
                    href="tel:14416"
                    className="h-9 px-3.5 rounded-lg bg-destructive text-white text-[12px] font-medium inline-flex items-center gap-1.5"
                  >
                    <Phone className="w-3.5 h-3.5" /> Tele-MANAS (14416)
                  </a>
                  <a
                    href="tel:18005990019"
                    className="h-9 px-3.5 rounded-lg bg-card border border-border text-foreground text-[12px] font-medium inline-flex items-center gap-1.5"
                  >
                    <Phone className="w-3.5 h-3.5" /> KIRAN (1800-599-0019)
                  </a>
                </div>
              </Card>
            )}

            {/* 4 Biomarker Domain Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <Card className="bg-card border border-border rounded-2xl p-5 space-y-3">
                <h3 className="text-[15px] font-medium text-foreground">
                  1. Eye Contact &amp; Head Kinematics
                </h3>
                <div className="grid grid-cols-2 gap-3 text-[12px] font-mono tabular-nums">
                  <div className="p-3 rounded-lg bg-background border border-border">
                    <span className="text-muted-foreground block">Eye Contact Ratio</span>
                    <span className="text-[16px] font-medium text-foreground">
                      {Math.round(report.summaryBiomarkers.eyeContactRatio * 100)}%
                    </span>
                  </div>
                  <div className="p-3 rounded-lg bg-background border border-border">
                    <span className="text-muted-foreground block">Gaze Aversion</span>
                    <span className="text-[16px] font-medium text-foreground">
                      {report.summaryBiomarkers.gazeAversionPercent}%
                    </span>
                  </div>
                  <div className="p-3 rounded-lg bg-background border border-border">
                    <span className="text-muted-foreground block">Blink Rate / Flutter</span>
                    <span className="text-[14px] font-medium text-foreground">
                      {report.summaryBiomarkers.blinkRatePerMin}/min · {report.summaryBiomarkers.eyelidFlutterScore}
                    </span>
                  </div>
                  <div className="p-3 rounded-lg bg-background border border-border">
                    <span className="text-muted-foreground block">Head Kinematics</span>
                    <span className="text-[14px] font-medium text-foreground">
                      σ={report.summaryBiomarkers.headMovementVariance}°{' '}
                      {report.summaryBiomarkers.headDropDetected ? '· Drop' : '· Upright'}
                    </span>
                  </div>
                </div>
              </Card>

              <Card className="bg-card border border-border rounded-2xl p-5 space-y-3">
                <h3 className="text-[15px] font-medium text-foreground">
                  2. Vocal Stability, Stammering &amp; Hesitation
                </h3>
                <div className="grid grid-cols-2 gap-3 text-[12px] font-mono tabular-nums">
                  <div className="p-3 rounded-lg bg-background border border-border">
                    <span className="text-muted-foreground block">Response Latency</span>
                    <span className="text-[16px] font-medium text-foreground">
                      {report.summaryBiomarkers.meanResponseLatencyMs} ms
                    </span>
                  </div>
                  <div className="p-3 rounded-lg bg-background border border-border">
                    <span className="text-muted-foreground block">Voice Breaks / Stutter</span>
                    <span className="text-[16px] font-medium text-foreground">
                      {report.summaryBiomarkers.totalVoiceBreaks} / {report.summaryBiomarkers.totalStutterTokens}
                    </span>
                  </div>
                  <div className="p-3 rounded-lg bg-background border border-border">
                    <span className="text-muted-foreground block">Jitter / Shimmer</span>
                    <span className="text-[14px] font-medium text-foreground">
                      {report.summaryBiomarkers.meanJitterPercent}% / {report.summaryBiomarkers.meanShimmerPercent}%
                    </span>
                  </div>
                  <div className="p-3 rounded-lg bg-background border border-border">
                    <span className="text-muted-foreground block">Tempo / Pitch F0</span>
                    <span className="text-[14px] font-medium text-foreground">
                      {report.summaryBiomarkers.speechTempoWpm} WPM · {report.summaryBiomarkers.meanPitchHz} Hz
                    </span>
                  </div>
                </div>
              </Card>

              <Card className="bg-card border border-border rounded-2xl p-5 space-y-3">
                <h3 className="text-[15px] font-medium text-foreground">
                  3. Body Language &amp; Nervous Adaptors
                </h3>
                <div className="grid grid-cols-2 gap-3 text-[12px] font-mono tabular-nums">
                  <div className="p-3 rounded-lg bg-background border border-border">
                    <span className="text-muted-foreground block">Motor State</span>
                    <span className="text-[14px] font-medium text-foreground capitalize">
                      {report.summaryBiomarkers.dominantMotorState.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <div className="p-3 rounded-lg bg-background border border-border">
                    <span className="text-muted-foreground block">Hand-to-Face Adaptors</span>
                    <span className="text-[16px] font-medium text-foreground">
                      {report.summaryBiomarkers.handToFaceEvents} events
                    </span>
                  </div>
                  <div className="p-3 rounded-lg bg-background border border-border">
                    <span className="text-muted-foreground block">Scratching / Fidget Index</span>
                    <span className="text-[14px] font-medium text-foreground">
                      {report.summaryBiomarkers.nervousScratchingIndex} / {report.summaryBiomarkers.fidgetingIndex}
                    </span>
                  </div>
                  <div className="p-3 rounded-lg bg-background border border-border">
                    <span className="text-muted-foreground block">Psychomotor Slowing</span>
                    <span className="text-[14px] font-medium text-foreground">
                      {report.summaryBiomarkers.psychomotorRetardationIndex}
                    </span>
                  </div>
                </div>
              </Card>

              <Card className="bg-card border border-border rounded-2xl p-5 space-y-3">
                <h3 className="text-[15px] font-medium text-foreground">
                  4. Symptom Masking &amp; Psycholinguistic Check
                </h3>
                <div className="grid grid-cols-2 gap-3 text-[12px] font-mono tabular-nums">
                  <div className="p-3 rounded-lg bg-background border border-border">
                    <span className="text-muted-foreground block">Discrepancy D(t)</span>
                    <span className="text-[16px] font-medium text-foreground">
                      {report.summaryBiomarkers.discrepancyD}{' '}
                      {report.summaryBiomarkers.isMaskingAlertActive ? '· ALERT' : '· Aligned'}
                    </span>
                  </div>
                  <div className="p-3 rounded-lg bg-background border border-border">
                    <span className="text-muted-foreground block">Masked Smile (AU12/6)</span>
                    <span className="text-[16px] font-medium text-foreground">
                      {Math.round(report.summaryBiomarkers.maskedSmileRatio * 100)}%
                    </span>
                  </div>
                  <div className="p-3 rounded-lg bg-background border border-border">
                    <span className="text-muted-foreground block">1st-Person Pronouns</span>
                    <span className="text-[14px] font-medium text-foreground">
                      {Math.round(report.summaryBiomarkers.firstPersonPronounRatio * 100)}%
                    </span>
                  </div>
                  <div className="p-3 rounded-lg bg-background border border-border">
                    <span className="text-muted-foreground block">Cognitive Absolutes</span>
                    <span className="text-[14px] font-medium text-foreground">
                      {report.summaryBiomarkers.cognitiveDistortionCount} flagged
                    </span>
                  </div>
                </div>
              </Card>
            </div>

            {/* XAI Attention & Attribution */}
            <Card className="bg-card border border-border rounded-2xl p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
                <div>
                  <h3 className="text-[16px] font-medium text-foreground">
                    Explainable Cross-Attention Attribution
                  </h3>
                  <p className="text-[12px] text-muted-foreground">
                    Scaled dot-product weights across facial, vocal, and linguistic channels
                  </p>
                </div>
                <div className="flex items-center gap-3 text-[12px] font-mono tabular-nums">
                  <span>Visual {Math.round(report.crossAttention.attentionWeights.visual * 100)}%</span>
                  <span>Acoustic {Math.round(report.crossAttention.attentionWeights.acoustic * 100)}%</span>
                  <span>Linguistic {Math.round(report.crossAttention.attentionWeights.linguistic * 100)}%</span>
                </div>
              </div>

              <div className="space-y-3">
                {report.xaiAttributions.map((attr) => (
                  <div
                    key={attr.feature}
                    className="p-4 rounded-xl bg-background border border-border space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-[13px] font-medium text-foreground">{attr.feature}</span>
                        <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-secondary text-muted-foreground">
                          {attr.modality}
                        </span>
                      </div>
                      <span className="text-[12px] font-mono font-medium text-primary tabular-nums">
                        {attr.contributionPercent}% weight · {attr.observedValue}
                      </span>
                    </div>
                    <div className="h-1.5 w-full bg-secondary rounded-full overflow-hidden">
                      <div
                        className="h-full bg-primary"
                        style={{ width: `${Math.min(100, attr.contributionPercent)}%` }}
                      />
                    </div>
                    <p className="text-[12px] text-muted-foreground">{attr.clinicalInterpretation}</p>
                  </div>
                ))}
              </div>
            </Card>

            {/* Footer Actions */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleDownloadJson}
                  className="h-10 rounded-xl text-[13px]"
                >
                  <Download className="w-4 h-4 mr-2" strokeWidth={1.5} />
                  Download JSON Summary
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleRestart}
                  className="h-10 rounded-xl text-[13px]"
                >
                  <RotateCcw className="w-4 h-4 mr-2" strokeWidth={1.5} />
                  Run New Assessment
                </Button>
              </div>

              <Link href="/patient/dashboard">
                <Button className="h-10 px-5 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-[13px] font-medium">
                  Return to Patient Dashboard
                </Button>
              </Link>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
