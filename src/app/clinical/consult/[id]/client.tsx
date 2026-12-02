"use client"

import { useState, useRef, useEffect } from "react"
import { useRouter } from "next/navigation"
import { 
  Video, Mic, MicOff, VideoOff, PhoneOff, FileText, ShieldAlert, 
  Sliders, Activity, Download, Users, TrendingUp, Pill, PlayCircle,
  MessageSquare, Stethoscope
} from "lucide-react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { SidebarLayout, NavItem } from "@/components/layout/sidebar-layout"
import { useWebRTC } from "@/hooks/useWebRTC"
import { useFacialAnalysis } from "@/hooks/useFacialAnalysis"
import { useAcousticAnalysis } from "@/hooks/useAcousticAnalysis"
import { useLiveTranscription } from "@/hooks/useLiveTranscription"
import { CrossAttentionFusionEngine, CrossAttentionResult } from "@/lib/telemetry/cross-attention-fusion"
import { ModalityRadarHUD } from "@/components/clinician/modality-radar-hud"
import { SOAPNoteWriter } from "@/components/clinician/soap-note-writer"
import { StressWeightAdjuster } from "@/components/clinician/stress-weight-adjuster"
import { BiomarkerAnalytics } from "@/components/clinician/biomarker-analytics"
import { EPrescriptionWriter } from "@/components/clinician/eprescription-writer"
import { EmergencyEscalationModal } from "@/components/clinician/emergency-escalation-modal"
import { PeerConsultInvite } from "@/components/clinician/peer-consult-invite"
import { TelemetryExport } from "@/components/clinician/telemetry-export"
import { SessionReplayHeatmap } from "@/components/clinician/session-replay-heatmap"
import { LiveTranscriptFeed } from "@/components/clinician/live-transcript-feed"
import { UserProfileSettings } from "@/components/profile/user-profile-settings"
import { logComplianceAudit } from "@/lib/telemetry/audit-trail-logger"
import { Card } from "@/components/ui/card"

import { patientService, BENCHMARK_PATIENTS } from "@/lib/firebase/patient-service"
import { PatientProfile } from "@/lib/firebase/schema"
import { ClinicalSimulationController, SIMULATION_SCENARIOS, SimulationScenarioId } from "@/components/clinician/clinical-simulation-controller"

export interface ConsultSessionUser {
  uid: string;
  role: string;
  orgId: string;
  name: string;
  subtitle: string;
}

export interface ConsultFeatureFlags {
  biomarkerScores: boolean;
  discrepancyAlerts: boolean;
  aiNoteDrafting: boolean;
  researchMode: boolean;
}

export function ClinicalConsultClient({
  patientId,
  canWriteNotes,
  canPrescribe = true,
  initialTab = 'consult',
  sessionUser,
  orgFeatureFlags,
}: {
  patientId: string;
  canWriteNotes: boolean;
  canPrescribe?: boolean;
  initialTab?: string;
  sessionUser?: ConsultSessionUser;
  orgFeatureFlags?: ConsultFeatureFlags;
}) {
  const router = useRouter()
  const activeUid = sessionUser?.uid || "clinician_current"
  const activeRole = sessionUser?.role || "clinician"
  const activeOrgId = sessionUser?.orgId || "org_praxis_demo"
  const activeName = sessionUser?.name || "Attending Clinician"
  const activeSubtitle = sessionUser?.subtitle || `Org: ${activeOrgId}`
  const canToggleDemoResearch = activeOrgId === "org_praxis_demo"

  const [micOn, setMicOn] = useState(true)
  const [videoOn, setVideoOn] = useState(true)
  const [showEmsModal, setShowEmsModal] = useState(false)
  const [activeTab, setActiveTab] = useState(initialTab)
  const [viewMode, setViewMode] = useState<'ambient' | 'diagnostic'>('ambient')
  const [isResearchMode, setIsResearchMode] = useState<boolean>(Boolean(orgFeatureFlags?.researchMode))

  // 1-Click Examiner Defense Simulation Controller State
  const [isSimulating, setIsSimulating] = useState(false)
  const [activeScenario, setActiveScenario] = useState<SimulationScenarioId>('masked')

  const fallbackPatient = BENCHMARK_PATIENTS.find(p => p.id === patientId) || BENCHMARK_PATIENTS[0]
  const [patient, setPatient] = useState<PatientProfile>(fallbackPatient)

  useEffect(() => {
    const unsub = patientService.subscribePatient(patientId, (liveData) => {
      if (liveData) {
        setPatient(liveData)
      }
    })
    return () => unsub()
  }, [patientId])

  // Active Consultation Session Heartbeat (Part E.2) - Dispatches every 5 minutes to maintain session liveness
  useEffect(() => {
    const heartbeatInterval = setInterval(() => {
      fetch('/api/session/heartbeat', { method: 'POST' }).catch((err) => {
        console.warn('[Consultation Heartbeat] Ping warning:', err);
      });
    }, 5 * 60 * 1000);

    return () => clearInterval(heartbeatInterval);
  }, []);

  // Regulatory Consent Gate (REG-01): Hydrate real patient consent record from DPDP consent API
  const [hasConsent, setHasConsent] = useState<boolean>(false);
  const [consentToken, setConsentToken] = useState<string | undefined>(undefined);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/dpdp/consent?patientId=${encodeURIComponent(patientId)}&orgId=${encodeURIComponent(activeOrgId)}`, {
      signal: controller.signal,
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        const rec = data?.consent;
        const active = Boolean(rec && !rec.revoked && rec.purposes?.consultation !== false);
        setHasConsent(active);
        if (active) {
          setConsentToken(`dpdp_${rec.noticeVersion || 'v2'}_${rec.timestamp || Date.now()}`);
        }
      })
      .catch(() => {
        // Offline/demo fallback leaves consent ungranted until explicitly toggled
      });
    return () => controller.abort();
  }, [patientId, activeOrgId]);

  const handleToggleConsent = async () => {
    const nextState = !hasConsent;
    setHasConsent(nextState);
    try {
      if (nextState) {
        await fetch('/api/dpdp/consent', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            patientId,
            orgId: activeOrgId,
            purposes: {
              consultation: true,
              camera_microphone: true,
              research_analysis: isResearchMode,
              storage_sharing: true,
            },
            language: 'en',
          }),
        });
        setConsentToken(`dpdp_granted_${Date.now()}`);
      } else {
        await fetch('/api/dpdp/consent', {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ patientId, orgId: activeOrgId }),
        });
        setConsentToken(undefined);
      }
    } catch (err) {
      console.warn('[Consent Toggle] Server sync warning:', err);
    }
  };

  const { localStream, remoteStream, toggleAudio, toggleVideo } = useWebRTC(patientId, 'clinician', {
    orgId: activeOrgId,
    clinicianId: activeUid,
    patientId,
  })
  const { 
    isLoaded, rawStressScore, emaStressScore, au4BrowDown, au15MouthFrown,
    discrepancyAlert, discrepancyValue, isPoseCentered, headPose, startAnalysis, stopAnalysis, setStressWeights 
  } = useFacialAnalysis()
  const {
    pitchHz,
    jitterPercent,
    shimmerPercent,
    pitchVariance,
    isFlatAffect,
    isVoiced,
    acousticStressScore,
    snrDb,
    isLowSNR
  } = useAcousticAnalysis(remoteStream)
  const {
    isListening: isTranscribing,
    transcriptHistory,
    interimText,
    fullTranscriptText,
    speechVelocityWpm,
    linguisticSeverity,
    crisisAlert,
    latestAnalysis,
    clearTranscript
  } = useLiveTranscription(hasConsent, true)

  const fusionEngineRef = useRef(new CrossAttentionFusionEngine())
  const [fusionResult, setFusionResult] = useState<CrossAttentionResult | null>(null)

  // Multimodal Ground Truth Routing: WebRTC Hardware vs Deterministic Defense Simulator
  const scenarioProfile = SIMULATION_SCENARIOS[activeScenario]
  const effectiveAU4 = isSimulating ? scenarioProfile.au4BrowDown : au4BrowDown
  const effectiveAU15 = isSimulating ? scenarioProfile.au15MouthFrown : au15MouthFrown
  const effectivePitch = isSimulating ? scenarioProfile.pitchHz : pitchHz
  const effectiveJitter = isSimulating ? scenarioProfile.jitterPercent : jitterPercent
  const effectiveShimmer = isSimulating ? scenarioProfile.shimmerPercent : shimmerPercent
  const effectiveVariance = isSimulating ? scenarioProfile.pitchVariance : pitchVariance
  const effectiveFlatAffect = isSimulating ? scenarioProfile.isFlatAffect : isFlatAffect
  const effectiveVoiced = isSimulating ? scenarioProfile.isVoiced : isVoiced
  const effectiveWpm = isSimulating ? scenarioProfile.speechVelocityWpm : speechVelocityWpm
  const effectiveLinguisticSeverity = isSimulating ? scenarioProfile.linguisticSeverity : linguisticSeverity
  const effectiveCrisisAlert = isSimulating ? scenarioProfile.crisisAlert : crisisAlert
  const effectiveSentiment = isSimulating ? scenarioProfile.sentimentPolarity : (latestAnalysis?.sentimentPolarity || 0)
  const effectiveSubjective = isSimulating 
    ? scenarioProfile.subjectiveScore 
    : (patient.baselinePHQ9 > 0 ? (patient.baselinePHQ9 / 2.7) : 5.0)

  useEffect(() => {
    const res = fusionEngineRef.current.fuse(
      {
        au4BrowDown: effectiveAU4,
        au15MouthFrown: effectiveAU15,
        blinkRate: 0.15,
        sustainedFrownRate: effectiveAU4 > 0.4 ? 0.6 : 0.1
      },
      {
        pitchHz: effectivePitch,
        jitterPercent: effectiveJitter,
        shimmerPercent: effectiveShimmer,
        pitchVariance: effectiveVariance,
        isFlatAffect: effectiveFlatAffect,
        isVoiced: effectiveVoiced
      },
      {
        linguisticSeverity: effectiveLinguisticSeverity,
        sentimentPolarity: effectiveSentiment,
        speechVelocityWpm: effectiveWpm,
        isCrisisAlert: effectiveCrisisAlert,
        flaggedTokenCount: isSimulating ? scenarioProfile.flaggedTokens.length : (latestAnalysis?.flaggedTokens?.length || 0)
      },
      effectiveSubjective
    )
    setFusionResult(res)
  }, [
    effectiveAU4, effectiveAU15, effectivePitch, effectiveJitter, effectiveShimmer,
    effectiveVariance, effectiveFlatAffect, effectiveVoiced, effectiveLinguisticSeverity,
    effectiveSentiment, effectiveWpm, effectiveCrisisAlert, isSimulating, scenarioProfile,
    latestAnalysis, effectiveSubjective
  ])

  const localVideoRef = useRef<HTMLVideoElement>(null)
  const remoteVideoRef = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    if (localVideoRef.current && localStream) {
      localVideoRef.current.srcObject = localStream
    }
  }, [localStream])

  useEffect(() => {
    if (remoteVideoRef.current && remoteStream) {
      remoteVideoRef.current.srcObject = remoteStream
      startAnalysis(remoteVideoRef.current, hasConsent)
    }
  }, [remoteStream, hasConsent, startAnalysis])

  useEffect(() => {
    toggleAudio(micOn)
  }, [micOn, toggleAudio])

  useEffect(() => {
    toggleVideo(videoOn)
  }, [videoOn, toggleVideo])

  useEffect(() => {
    void logComplianceAudit({
      userId: activeUid,
      userRole: activeRole,
      action: 'VIEW_RECORD',
      patientId,
      details: `Accessed active tele-consultation video room for ${patient.fullName}`
    })
  }, [activeUid, activeRole, patientId, patient.fullName])

  const clinicianNavItems: NavItem[] = [
    { id: 'queue', label: 'Triage Queue Board', icon: Users },
    { id: 'consult', label: 'Active Consultation', icon: Video, badge: 'Live' },
    { id: 'transcript', label: 'Live NLP Transcript', icon: MessageSquare },
    { id: 'replay', label: 'Session Replays', icon: PlayCircle },
    { id: 'soap', label: 'SOAP Clinical Notes', icon: FileText },
    { id: 'eprescribe', label: 'E-Prescriptions', icon: Pill },
    { id: 'analytics', label: 'Biomarker Trends', icon: TrendingUp },
    { id: 'weights', label: 'Weight Calibration', icon: Sliders },
    { id: 'export', label: 'Telemetry Export', icon: Download },
  ];

  const handleTabChange = (tabId: string) => {
    if (tabId === 'queue') {
      router.push('/clinical/queue');
    } else {
      setActiveTab(tabId);
      router.replace(`?tab=${encodeURIComponent(tabId)}`, { scroll: false });
    }
  };

  return (
    <SidebarLayout
      role="clinician"
      userName={activeName}
      userSubtitle={activeSubtitle}
      navItems={clinicianNavItems}
      activeTab={activeTab}
      onTabChange={handleTabChange}
    >
      {/* Research Mode RUO Statutory Banner */}
      {isResearchMode ? (
        <div className="bg-[#D97706]/10 border border-[#D97706]/30 text-foreground px-4 py-2.5 rounded-xl text-[12px] flex flex-wrap items-center justify-between gap-2 font-mono">
          <div className="flex items-center gap-2.5">
            <span className="px-2 py-0.5 bg-[#B45309] text-white font-medium rounded text-[11px]">Research mode active</span>
            <span>Research use only. Not for autonomous diagnosis or treatment.</span>
          </div>
          {canToggleDemoResearch && (
            <button
              type="button"
              onClick={() => setIsResearchMode(false)}
              className="text-[12px] text-[#B45309] underline font-medium hover:opacity-80"
            >
              Switch to standard clinical mode
            </button>
          )}
        </div>
      ) : (
        <div className="bg-card border border-border text-muted-foreground px-4 py-2.5 rounded-xl text-[12px] flex flex-wrap items-center justify-between gap-2">
          <span className="flex items-center gap-2 font-medium text-foreground">
            <span className="w-2 h-2 rounded-full bg-[#16A34A] inline-block shrink-0" aria-hidden="true" />
            Standard clinical mode (Telemedicine Practice Guidelines 2020)
          </span>
          {canToggleDemoResearch ? (
            <button
              type="button"
              onClick={() => setIsResearchMode(true)}
              className="text-[12px] text-primary hover:underline font-medium"
            >
              Preview research mode (IEC required in prod)
            </button>
          ) : (
            <span className="text-[12px] text-muted-foreground font-mono">IEC approval required for research mode</span>
          )}
        </div>
      )}

      {/* Patient Cohort Context Header */}
      <div className="bg-card p-4 rounded-xl border border-border flex flex-col md:flex-row justify-between items-start md:items-center gap-3 text-left">
        <div className="min-w-0">
          <div className="flex items-center flex-wrap gap-2">
            <h1 className="text-[16px] font-medium text-foreground tracking-tight">{patient.fullName}</h1>
            <span className="text-[12px] text-muted-foreground font-mono tabular-nums">
              {patient.age}y · {patientId}
            </span>
            <span className="px-2 py-0.5 bg-background text-muted-foreground text-[11px] font-mono rounded border border-border">
              {patient.icd11Code}
            </span>
          </div>
          <p className="text-[13px] text-muted-foreground mt-0.5">{patient.primaryDiagnosis}</p>
        </div>

        <div className="flex items-center flex-wrap gap-2 shrink-0">
          {/* Patient Telemetry Consent Status Toggle (REG-01) */}
          <button
            type="button"
            onClick={() => void handleToggleConsent()}
            title={hasConsent ? "Patient granted telemetry consent. Click to revoke." : "Consent pending/revoked. Click to record consent."}
            className={`h-8 inline-flex items-center gap-2 text-[12px] font-mono px-3 rounded-lg border transition-colors duration-150 ${
              hasConsent
                ? 'bg-[#16A34A]/10 text-[#15803D] border-[#16A34A]/25 hover:bg-[#16A34A]/15'
                : 'bg-destructive/10 text-destructive border-destructive/25 hover:bg-destructive/15'
            }`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${hasConsent ? 'bg-[#16A34A]' : 'bg-destructive'}`} aria-hidden="true" />
            <span>Consent: {hasConsent ? 'Granted' : 'Suspended'}</span>
          </button>

          <span className="h-8 inline-flex items-center gap-2 text-[12px] font-mono bg-accent text-primary px-3 rounded-lg border border-primary/20">
            <span className="w-1.5 h-1.5 rounded-full bg-primary" aria-hidden="true" />
            <span>Encrypted link active</span>
          </span>
        </div>
      </div>

      {/* Tab: Active Consultation Stream View */}
      {activeTab === 'consult' && (
        <div className="space-y-4 font-sans text-left">
          {/* Defense Simulator Controller Bar */}
          <ClinicalSimulationController
            isSimulating={isSimulating}
            onToggleSimulating={setIsSimulating}
            activeScenario={activeScenario}
            onSelectScenario={setActiveScenario}
          />

          {/* Main Video Viewport (Responsive: h-[320px] on mobile, h-[420px] on tablet, h-[520px] on desktop) */}
          <div className="relative w-full h-[320px] sm:h-[420px] lg:h-[520px] bg-[#0F0F10] rounded-2xl overflow-hidden border border-border flex items-center justify-center">
            {/* Ambient Scribing Mode vs Diagnostic HUD View Mode on Desktop (>= 1024px) */}
            {viewMode === 'diagnostic' ? (
              <div className="hidden lg:block">
                <ModalityRadarHUD
                  rawStress={fusionResult?.fusedSeverityScore ?? (isSimulating ? scenarioProfile.linguisticSeverity : rawStressScore)}
                  emaStress={fusionResult?.fusedSeverityScore ?? (isSimulating ? scenarioProfile.linguisticSeverity : emaStressScore)}
                  discrepancy={fusionResult?.discrepancyD ?? (isSimulating ? 3.8 : discrepancyValue)}
                  isAlertActive={fusionResult?.isMaskingAlertActive ?? (isSimulating && activeScenario === 'masked')}
                  au4BrowDown={effectiveAU4}
                  au15MouthFrown={effectiveAU15}
                  speechJitter={effectiveJitter}
                  pitchHz={effectivePitch}
                  pitchVariance={effectiveVariance}
                  isFlatAffect={effectiveFlatAffect}
                  isVoiced={effectiveVoiced}
                  attentionWeights={fusionResult?.attentionWeights}
                />
              </div>
            ) : (
              /* Ambient Scribing Mode Floating Status Capsule (Clean, Rapport-Preserving) */
              <div className="absolute top-4 right-4 z-20 flex flex-col items-end gap-2 max-w-sm pointer-events-auto">
                <div className="flex items-center gap-2 bg-card/95 backdrop-blur-sm px-3 py-1.5 rounded-lg border border-border text-[12px] font-mono text-foreground shadow-sm tabular-nums">
                  <span className="w-1.5 h-1.5 rounded-full bg-primary shrink-0" aria-hidden="true" />
                  <span className="font-medium">Ambient scribe</span>
                  <span className="text-border">|</span>
                  <span className="text-muted-foreground">
                    {(fusionResult?.fusedSeverityScore ?? (isSimulating ? scenarioProfile.linguisticSeverity : emaStressScore)).toFixed(1)} / 10
                  </span>
                  <button
                    type="button"
                    onClick={() => setViewMode('diagnostic')}
                    className="ml-1 text-[11px] bg-secondary hover:bg-secondary/80 text-foreground px-2 py-0.5 rounded border border-border font-medium transition-colors duration-150"
                  >
                    HUD
                  </button>
                </div>

                {/* Subtle Discrepancy Alert Capsule if active */}
                {(fusionResult?.isMaskingAlertActive ?? (isSimulating && activeScenario === 'masked')) && (
                  <div className="flex items-center gap-1.5 bg-card/95 text-destructive border border-destructive/30 px-3 py-1 rounded-lg text-[12px] font-mono tabular-nums shadow-sm">
                    <ShieldAlert className="w-3.5 h-3.5 shrink-0" strokeWidth={1.5} />
                    <span>Discrepancy: {(fusionResult?.discrepancyD ?? (isSimulating ? 3.8 : discrepancyValue)).toFixed(1)}</span>
                  </div>
                )}

                {/* Ambient Acoustic Noise Interference Capsule if low SNR */}
                {isLowSNR && (
                  <div className="flex items-center gap-1.5 bg-card/95 text-[#B45309] border border-[#D97706]/30 px-3 py-1 rounded-lg text-[12px] font-mono tabular-nums shadow-sm">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#D97706]" aria-hidden="true" />
                    <span>Filtered ({snrDb.toFixed(1)} dB)</span>
                  </div>
                )}
              </div>
            )}

            <video
              ref={remoteVideoRef}
              autoPlay
              playsInline
              className="w-full h-full object-cover"
            />

            {!remoteStream && isSimulating && (
              <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-[#0F0F10] p-6 text-[#A1A1A6]">
                <div className="relative w-44 h-44 border border-white/15 rounded-full flex items-center justify-center mb-4 bg-white/[0.03]">
                  <div className="absolute top-12 left-10 w-2 h-2 rounded-full bg-primary" />
                  <div className="absolute top-12 right-10 w-2 h-2 rounded-full bg-primary" />
                  <div
                    className="absolute top-14 w-28 h-1 bg-white/80 rounded transition-transform duration-300"
                    style={{ transform: `scaleY(${1 + effectiveAU4 * 3}) translateY(${effectiveAU4 * 6}px)` }}
                  />
                  <div
                    className="absolute bottom-12 w-20 h-1 bg-white/60 rounded-full transition-transform duration-300"
                    style={{ transform: `scaleX(${1.2 - effectiveAU15 * 0.4}) translateY(${effectiveAU15 * 8}px)` }}
                  />
                  <div className="text-[11px] font-mono text-white/80 font-medium text-center mt-28">
                    {scenarioProfile.badge}
                  </div>
                </div>

                <div className="text-center max-w-lg space-y-1.5">
                  <p className="text-[13px] font-mono text-[#EDEDED] bg-black/50 px-3.5 py-2 rounded-lg border border-white/10">
                    &ldquo;{scenarioProfile.samplePhrase}&rdquo;
                  </p>
                  <p className="text-[11px] font-mono text-[#85858B] tabular-nums">
                    F0 {effectivePitch} Hz · Jitter {effectiveJitter}% · Shimmer {effectiveShimmer}%
                  </p>
                </div>
              </div>
            )}

            {!remoteStream && !isSimulating && (
              <div className="absolute inset-0 z-10 flex flex-col items-center justify-center text-[#A1A1A6] bg-[#0F0F10] space-y-2.5 px-6 text-center">
                <Activity className="w-7 h-7 text-primary" strokeWidth={1.5} />
                <p className="text-[14px] font-medium text-[#EDEDED]">
                  Awaiting encrypted stream for {patient.fullName}
                </p>
                <p className="text-[12px] text-[#85858B]">
                  Start the clinical presentation simulator above to test telemetry without a live peer camera
                </p>
              </div>
            )}

            {/* Clinician Self-View */}
            <div className="absolute top-3 left-3 w-28 sm:w-36 md:w-44 lg:w-52 aspect-video bg-[#141415] rounded-xl overflow-hidden border border-white/25 z-20">
              <video
                ref={localVideoRef}
                autoPlay
                playsInline
                muted
                className="w-full h-full object-cover"
              />
            </div>
          </div>

          {/* Responsive Diagnostic HUD Docked Below Video on screens < 1024px */}
          {viewMode === 'diagnostic' && (
            <div className="block lg:hidden w-full">
              <ModalityRadarHUD
                rawStress={fusionResult?.fusedSeverityScore ?? (isSimulating ? scenarioProfile.linguisticSeverity : rawStressScore)}
                emaStress={fusionResult?.fusedSeverityScore ?? (isSimulating ? scenarioProfile.linguisticSeverity : emaStressScore)}
                discrepancy={fusionResult?.discrepancyD ?? (isSimulating ? 3.8 : discrepancyValue)}
                isAlertActive={fusionResult?.isMaskingAlertActive ?? (isSimulating && activeScenario === 'masked')}
                au4BrowDown={effectiveAU4}
                au15MouthFrown={effectiveAU15}
                speechJitter={effectiveJitter}
                pitchHz={effectivePitch}
                pitchVariance={effectiveVariance}
                isFlatAffect={effectiveFlatAffect}
                isVoiced={effectiveVoiced}
                attentionWeights={fusionResult?.attentionWeights}
              />
            </div>
          )}

          {/* Control Bar & Quick Actions */}
          <div className="p-3 bg-card border border-border rounded-xl flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 flex-wrap">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowEmsModal(true)}
                className="h-9 bg-destructive/10 border-destructive/25 text-destructive hover:bg-destructive/15 text-[12px] font-medium rounded-lg"
              >
                <ShieldAlert className="w-4 h-4 mr-1.5" strokeWidth={1.5} />
                Crisis escalation
              </Button>

              <div className="flex items-center bg-secondary p-1 rounded-lg border border-border">
                <button
                  type="button"
                  onClick={() => setViewMode('ambient')}
                  className={`flex items-center gap-1.5 px-3 py-1 rounded-md text-[12px] font-medium transition-colors duration-150 ${
                    viewMode === 'ambient'
                      ? 'bg-card text-foreground shadow-xs'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                  title="Therapeutic ambient scribing mode"
                >
                  <Stethoscope className="w-3.5 h-3.5 text-primary" strokeWidth={1.5} />
                  <span>Ambient</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('diagnostic')}
                  className={`flex items-center gap-1.5 px-3 py-1 rounded-md text-[12px] font-medium transition-colors duration-150 ${
                    viewMode === 'diagnostic'
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                  title="Diagnostic telemetry overlay"
                >
                  <Activity className="w-3.5 h-3.5" strokeWidth={1.5} />
                  <span>Diagnostic HUD</span>
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setMicOn(!micOn)}
                aria-label={micOn ? "Mute microphone" : "Unmute microphone"}
                className={`min-w-[44px] min-h-[40px] px-3 rounded-lg flex items-center justify-center transition-colors duration-150 ${
                  micOn
                    ? 'bg-background text-foreground hover:bg-secondary border border-border'
                    : 'bg-destructive text-white'
                }`}
              >
                {micOn ? <Mic className="w-4 h-4" strokeWidth={1.5} /> : <MicOff className="w-4 h-4" strokeWidth={1.5} />}
              </button>

              <button
                type="button"
                onClick={() => setVideoOn(!videoOn)}
                aria-label={videoOn ? "Turn off camera" : "Turn on camera"}
                className={`min-w-[44px] min-h-[40px] px-3 rounded-lg flex items-center justify-center transition-colors duration-150 ${
                  videoOn
                    ? 'bg-background text-foreground hover:bg-secondary border border-border'
                    : 'bg-destructive text-white'
                }`}
              >
                {videoOn ? <Video className="w-4 h-4" strokeWidth={1.5} /> : <VideoOff className="w-4 h-4" strokeWidth={1.5} />}
              </button>

              <div className="w-px h-6 bg-border mx-1" aria-hidden="true" />

              <Link
                href="/clinical/queue"
                aria-label="End consultation call"
                className="min-w-[48px] min-h-[40px] px-3.5 rounded-lg bg-destructive hover:opacity-90 text-white flex items-center justify-center transition-opacity duration-150"
              >
                <PhoneOff className="w-4 h-4" strokeWidth={1.5} />
              </Link>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <Link
                href={`/clinical/records/${patientId}`}
                className="h-9 border border-border bg-background hover:bg-secondary text-foreground text-[12px] font-medium px-3 rounded-lg transition-colors duration-150 inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <FileText className="w-4 h-4 text-muted-foreground" strokeWidth={1.5} />
                <span>Medical chart</span>
              </Link>
              <Button size="sm" onClick={() => setActiveTab('soap')} className="h-9 px-3 bg-primary hover:bg-primary/90 text-primary-foreground text-[12px] font-medium rounded-lg whitespace-nowrap">
                Clinical notes
              </Button>
            </div>
          </div>

          {/* Live Clinical Transcript & Psychiatric NLP Stream */}
          <div className="w-full">
            <LiveTranscriptFeed
              transcriptHistory={transcriptHistory}
              interimText={interimText}
              isListening={isTranscribing}
              speechVelocityWpm={speechVelocityWpm}
              linguisticSeverity={linguisticSeverity}
              crisisAlert={crisisAlert}
              onClear={clearTranscript}
              onSendToSOAP={() => setActiveTab('soap')}
            />
          </div>

          {/* Indian Clinical Decision Support & Telepsychiatry Statutory Notice */}
          <div className="rounded-xl border border-border bg-card p-4 text-[12px] text-muted-foreground flex items-start gap-3">
            <ShieldAlert className="w-4 h-4 text-muted-foreground shrink-0 mt-0.5" strokeWidth={1.5} />
            <div className="space-y-1 text-left">
              <p className="font-medium text-foreground">
                Telemedicine Practice Guidelines 2020 &amp; ICMR AI Disclosure
              </p>
              <p className="text-[12px] leading-relaxed">
                This platform is designed to assist registered medical practitioners under the Telemedicine Practice Guidelines 2020 (NMC/MoHFW), Telepsychiatry Operational Guidelines 2020, and ICMR Ethical Guidelines for AI in Healthcare. It does not provide autonomous diagnostic or treatment decisions. All clinical findings, diagnoses, and e-prescriptions require independent evaluation and approval by the attending Registered Medical Practitioner. (REQUIRES DOCTOR REVIEW)
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Tab: Dedicated Live NLP Transcript Feed */}
      {activeTab === 'transcript' && (
        <div className="max-w-4xl mx-auto space-y-6">
          <LiveTranscriptFeed
            transcriptHistory={transcriptHistory}
            interimText={interimText}
            isListening={isTranscribing}
            speechVelocityWpm={speechVelocityWpm}
            linguisticSeverity={linguisticSeverity}
            crisisAlert={crisisAlert}
            onClear={clearTranscript}
            onSendToSOAP={() => setActiveTab('soap')}
          />
        </div>
      )}

      {/* Tab: Session Replays & Heatmaps */}
      {activeTab === 'replay' && (
        <div className="max-w-4xl mx-auto space-y-6">
          <SessionReplayHeatmap />
        </div>
      )}

      {/* Tab: SOAP Clinical Notes */}
      {activeTab === 'soap' && (
        <div className="max-w-4xl mx-auto space-y-6">
          <SOAPNoteWriter
            patientName={patient.fullName}
            clinicianLabel={`${activeName} • ${activeSubtitle}`}
            subjectiveScore={patient.baselinePHQ9 > 0 ? Number((patient.baselinePHQ9 / 2.7).toFixed(1)) : 5.0}
            emaStress={fusionResult?.fusedSeverityScore ?? emaStressScore}
            rFrown={au4BrowDown}
            rBlink={0.12}
            discrepancyAlert={fusionResult?.isMaskingAlertActive ?? discrepancyAlert}
            speechJitter={jitterPercent}
            isFlatAffect={isFlatAffect}
            sessionTranscript={fullTranscriptText}
            patientId={patientId}
            primaryDiagnosis={patient.primaryDiagnosis}
            attentionWeights={fusionResult?.attentionWeights}
            patientConsentToken={hasConsent ? consentToken : undefined}
            isResearchMode={isResearchMode}
          />
        </div>
      )}

      {/* Tab: E-Prescriptions */}
      {activeTab === 'eprescribe' && (
        <div className="max-w-3xl mx-auto space-y-6">
          <EPrescriptionWriter
            patientName={patient.fullName}
            patientId={patientId}
            consultationId={`cons_${patientId}`}
            patientAge={patient.age}
            patientGender={patient.gender}
            canPrescribe={canPrescribe}
          />
        </div>
      )}

      {/* Tab: Biomarker Trends & Analytics */}
      {activeTab === 'analytics' && (
        <div className="max-w-4xl mx-auto space-y-6">
          {isResearchMode ? (
            <BiomarkerAnalytics />
          ) : (
            <div className="p-6 bg-card border border-border rounded-xl text-center space-y-2">
              <TrendingUp className="w-8 h-8 text-muted-foreground mx-auto" />
              <h3 className="font-medium text-foreground text-sm">Biomarker Analytics Restricted to Research Mode</h3>
              <p className="text-xs text-muted-foreground max-w-md mx-auto">
                Under CDSCO SaMD (MDSW/01/2026) and ICMR ethical guidelines, objective vocal acoustic and facial kinematic scoring is classified as investigational software and is disabled for standard clinical care.
              </p>
            </div>
          )}
        </div>
      )}

      {/* Tab: Kinematic Weight Calibration */}
      {activeTab === 'weights' && (
        <div className="max-w-3xl mx-auto space-y-6">
          {isResearchMode ? (
            <StressWeightAdjuster onWeightsChange={setStressWeights} />
          ) : (
            <div className="p-6 bg-card border border-border rounded-xl text-center space-y-2">
              <Sliders className="w-8 h-8 text-muted-foreground mx-auto" />
              <h3 className="font-medium text-foreground text-sm">Weight Calibration Restricted to Research Mode</h3>
              <p className="text-xs text-muted-foreground max-w-md mx-auto">
                Kinematic attention tensor weights cannot be altered during standard clinical teleconsultations.
              </p>
            </div>
          )}
        </div>
      )}

      {/* Tab: Telemetry Export */}
      {activeTab === 'export' && (
        <div className="max-w-3xl mx-auto space-y-6">
          {isResearchMode ? (
            <TelemetryExport
              patientId={patientId}
              patientName={patient.fullName}
              clinicianName={activeName}
              sessionData={{
                peakStress: Math.max(fusionResult?.fusedSeverityScore ?? rawStressScore, 8.2),
                avgStress: fusionResult?.fusedSeverityScore ?? emaStressScore,
                frownRate: au4BrowDown,
                blinkRate: 0.14,
                discrepancyAlertsCount: (fusionResult?.isMaskingAlertActive || discrepancyAlert) ? 1 : 0,
                attentionWeights: fusionResult?.attentionWeights,
                discrepancyD: fusionResult?.discrepancyD,
                speechJitter: jitterPercent,
                speechWpm: speechVelocityWpm
              }}
            />
          ) : (
            <div className="p-6 bg-card border border-border rounded-xl text-center space-y-2">
              <Download className="w-8 h-8 text-muted-foreground mx-auto" />
              <h3 className="font-medium text-foreground text-sm">Telemetry Export Restricted to Research Mode</h3>
              <p className="text-xs text-muted-foreground max-w-md mx-auto">
                Raw biometric telemetry export is only available for studies with Institutional Ethics Committee (IEC) clearance.
              </p>
            </div>
          )}
        </div>
      )}

      {/* Tab: Settings */}
      {activeTab === 'settings' && (
        <div className="max-w-3xl mx-auto space-y-6">
          <UserProfileSettings role="clinician" />
        </div>
      )}

      {/* Emergency Escalation Modal */}
      {showEmsModal && (
        <EmergencyEscalationModal
          patientName={patient.fullName}
          patientPhone={patient.emergencyContact?.phone || "+91 98765 43210"}
          emergencyContact={{
            name: patient.emergencyContact?.name || "Emergency Contact / Nominated Rep",
            relation: patient.emergencyContact?.relation || "Family/Guardian",
            phone: patient.emergencyContact?.phone || "+91 98765 43210"
          }}
          locationAddress={patient.emergencyContact?.address || "Mumbai, Maharashtra, India"}
          onClose={() => setShowEmsModal(false)}
        />
      )}
    </SidebarLayout>
  )
}
