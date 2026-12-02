"use client"

import { useState, useRef, useEffect } from "react"
import { Activity, Clipboard, CheckCircle2, ChevronRight, ChevronLeft, Mic, Video, Loader2, Phone, AlertTriangle, ArrowLeft } from "lucide-react"
import { submitIntake } from "@/app/actions/intake"
import { useRouter } from "next/navigation"
import { useFacialAnalysis } from "@/hooks/useFacialAnalysis"
import { evaluateCrisisIntent } from "@/lib/clinical/crisis-detection"
import Link from "next/link"
import { ThemeToggle } from "@/components/theme-toggle"

export default function PatientIntakePage() {
  const [step, setStep] = useState(1)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const router = useRouter()

  const [formData, setFormData] = useState({
    symptoms: '',
    severity: 5,
    medicationChanges: 'no',
    bloodPressure: '',
    weight: '',
    baselineSeverityScore: null as number | null
  })

  const [isRecording, setIsRecording] = useState(false)
  const [recordingProgress, setRecordingProgress] = useState(0)
  const [dpdpConsentGranted, setDpdpConsentGranted] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)

  const crisisEval = evaluateCrisisIntent(formData.symptoms)
  const { isLoaded, emaStressScore: stressScore, startAnalysis, stopAnalysis } = useFacialAnalysis()

  const videoRef = useRef<HTMLVideoElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const nextStep = () => setStep(s => Math.min(s + 1, 5))
  const prevStep = () => setStep(s => Math.max(s - 1, 1))

  const handleRecord = async () => {
    if (!dpdpConsentGranted) {
      setSubmitError("Please review and accept DPDP biometric consent before starting camera calibration.")
      return
    }
    setSubmitError(null)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true })
      streamRef.current = stream
      setIsRecording(true)

      let progress = 0
      intervalRef.current = setInterval(() => {
        progress += (100 / 15)
        setRecordingProgress(progress)

        if (progress >= 100) {
          if (intervalRef.current) clearInterval(intervalRef.current)
          intervalRef.current = null
          setIsRecording(false)

          const finalScore = stopAnalysis()

          setFormData(prev => ({
            ...prev,
            baselineSeverityScore: finalScore || 5
          }))

          if (streamRef.current) {
            streamRef.current.getTracks().forEach(track => track.stop())
            streamRef.current = null
          }
        }
      }, 1000)
    } catch (err) {
      console.error("Camera access denied or error:", err)
      setSubmitError("Camera access was denied or unavailable. You can proceed with symptom submission without video calibration.")
      setFormData(prev => ({ ...prev, baselineSeverityScore: prev.severity }))
    }
  }

  const handleSubmit = async () => {
    setIsSubmitting(true)
    setSubmitError(null)
    const result = await submitIntake({
      ...formData,
      consentGiven: dpdpConsentGranted,
    })
    setIsSubmitting(false)
    if (result.success) {
      setStep(5)
    } else {
      setSubmitError(result.error || "Unable to submit intake.")
    }
  }

  useEffect(() => {
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current)
      if (streamRef.current) streamRef.current.getTracks().forEach(track => track.stop())
      stopAnalysis()
    }
  }, [stopAnalysis])

  return (
    <div className="min-h-screen w-full bg-background text-foreground flex flex-col justify-between p-6 lg:p-8 font-sans">
      <div className="max-w-3xl w-full mx-auto flex items-center justify-between text-[13px] gap-3">
        <Link href="/" className="inline-flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors duration-150">
          <ArrowLeft className="w-4 h-4" strokeWidth={1.5} />
          <span>Back to Praxis AI</span>
        </Link>
        <div className="flex items-center gap-3">
          <Link href="/crisis" className="text-destructive hover:underline font-medium whitespace-nowrap">
            Crisis helpline 14416
          </Link>
          <ThemeToggle variant="icon" />
        </div>
      </div>

      <div className="max-w-2xl w-full mx-auto my-8 space-y-6">
        <header className="space-y-1.5 text-left">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[12px] font-mono text-muted-foreground tabular-nums">
              {step < 5 ? `Step ${step} of 4 · Pre-consultation intake` : 'Assessment ready'}
            </p>
            <Link
              href="/patient/assessment"
              className="inline-flex items-center gap-1.5 text-[12px] font-medium text-primary hover:underline"
            >
              <Activity className="w-3.5 h-3.5" strokeWidth={1.5} />
              <span>Try Live 2–3 Min AI Assessment</span>
            </Link>
          </div>
          <h1 className="text-[28px] font-medium tracking-[-0.02em] text-foreground">
            Pre-consultation intake
          </h1>
          <p className="text-[14px] text-muted-foreground">
            Provide baseline symptom notes before connecting with your clinician
          </p>
        </header>

        {/* Clean Step Progress Bar */}
        {step < 5 && (
          <div className="space-y-2">
            <div className="h-1.5 w-full bg-secondary rounded-full overflow-hidden">
              <div
                className="h-full bg-primary transition-[width] duration-300"
                style={{ width: `${(step / 4) * 100}%` }}
              />
            </div>
            <div className="flex justify-between text-[12px] text-muted-foreground">
              {['Symptoms', 'Medication', 'Calibration', 'Review'].map((label, i) => (
                <span key={label} className={step === i + 1 ? 'text-foreground font-medium' : ''}>
                  {i + 1}. {label}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Main Card Container */}
        <div className="bg-card border border-border rounded-2xl shadow-[0_6px_20px_rgba(31,27,22,0.04)] overflow-hidden">
          <div className="p-6 sm:p-8 min-h-[320px]">
            {step === 1 && (
              <div className="space-y-6">
                <div className="flex items-center gap-2.5 text-foreground">
                  <Activity className="w-4 h-4 text-primary shrink-0" strokeWidth={1.5} />
                  <h2 className="text-[18px] font-medium">Current symptoms</h2>
                </div>

                <div className="space-y-2">
                  <label htmlFor="intake-symptoms" className="block text-[13px] font-medium text-foreground">
                    Primary reason for your visit today
                  </label>
                  <textarea
                    id="intake-symptoms"
                    value={formData.symptoms}
                    onChange={(e) => setFormData({ ...formData, symptoms: e.target.value })}
                    className="w-full rounded-xl border border-input bg-background px-4 py-3 text-[14px] text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring min-h-[112px]"
                    placeholder="Describe persistent stress, sleep changes, or mood concerns"
                  />

                  {crisisEval.isCrisisFlagged && (
                    <div className="mt-3 p-4 rounded-xl bg-destructive/10 border border-destructive/30 text-foreground text-[13px] space-y-3">
                      <div className="font-medium flex items-center gap-2 text-destructive">
                        <AlertTriangle className="w-4 h-4 shrink-0" strokeWidth={1.5} />
                        <span>Support resources available right now (24/7 confidential)</span>
                      </div>
                      <p className="text-muted-foreground">
                        If you are experiencing acute distress, connect directly with a toll-free helpline:
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <a href="tel:14416" className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-destructive text-white text-[12px] font-medium">
                          <Phone className="w-3.5 h-3.5" strokeWidth={1.5} /> Tele-MANAS (14416)
                        </a>
                        <a href="tel:18005990019" className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-card border border-border text-foreground text-[12px] font-medium">
                          <Phone className="w-3.5 h-3.5" strokeWidth={1.5} /> KIRAN (1800-599-0019)
                        </a>
                        <a href="tel:112" className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-card border border-border text-foreground text-[12px] font-medium">
                          <Phone className="w-3.5 h-3.5" strokeWidth={1.5} /> Emergency 112
                        </a>
                      </div>
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[13px]">
                    <label htmlFor="intake-severity" className="font-medium text-foreground">
                      Self-rated distress intensity
                    </label>
                    <span className="font-mono tabular-nums text-primary font-medium">{formData.severity} / 10</span>
                  </div>
                  <input
                    id="intake-severity"
                    type="range"
                    min="1"
                    max="10"
                    value={formData.severity}
                    onChange={(e) => setFormData({ ...formData, severity: parseInt(e.target.value) })}
                    className="w-full accent-primary cursor-pointer"
                  />
                  <div className="flex justify-between text-[12px] font-mono text-muted-foreground tabular-nums">
                    <span>1 · Mild</span>
                    <span>5 · Moderate</span>
                    <span>10 · Severe</span>
                  </div>
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-6">
                <div className="flex items-center gap-2.5 text-foreground">
                  <Clipboard className="w-4 h-4 text-primary shrink-0" strokeWidth={1.5} />
                  <h2 className="text-[18px] font-medium">Medication &amp; vitals update</h2>
                </div>

                <div className="space-y-2">
                  <p className="text-[13px] font-medium text-foreground">
                    Any recent changes to your prescribed medications
                  </p>
                  <div className="grid grid-cols-2 gap-3">
                    {[
                      { val: 'yes', label: 'Yes, changed recently' },
                      { val: 'no', label: 'No changes' },
                    ].map((opt) => (
                      <label
                        key={opt.val}
                        className={`flex items-center gap-2.5 cursor-pointer p-3.5 border rounded-xl text-[13px] transition-colors duration-150 ${
                          formData.medicationChanges === opt.val
                            ? 'border-primary bg-accent text-foreground font-medium'
                            : 'border-border bg-background text-muted-foreground hover:text-foreground'
                        }`}
                      >
                        <input
                          type="radio"
                          name="meds"
                          value={opt.val}
                          checked={formData.medicationChanges === opt.val}
                          onChange={(e) => setFormData({ ...formData, medicationChanges: e.target.value })}
                          className="accent-primary"
                        />
                        <span>{opt.label}</span>
                      </label>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="text-[13px] font-medium text-foreground">Recent vitals (optional)</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      value={formData.bloodPressure}
                      onChange={(e) => setFormData({ ...formData, bloodPressure: e.target.value })}
                      placeholder="Blood pressure (e.g. 120/80 mmHg)"
                      className="w-full h-10 rounded-lg border border-input bg-background px-3 text-[13px] text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                    />
                    <input
                      type="text"
                      value={formData.weight}
                      onChange={(e) => setFormData({ ...formData, weight: e.target.value })}
                      placeholder="Weight (kg)"
                      className="w-full h-10 rounded-lg border border-input bg-background px-3 text-[13px] text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                    />
                  </div>
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-5">
                <div className="flex items-center gap-2.5 text-foreground">
                  <Video className="w-4 h-4 text-primary shrink-0" strokeWidth={1.5} />
                  <h2 className="text-[18px] font-medium">Optional 15-second signal calibration</h2>
                </div>
                <p className="text-[13px] text-muted-foreground leading-relaxed">
                  Record a short check-in clip so on-device voice and facial metrics calibrate to your resting baseline before the consultation.
                </p>

                <label className="flex items-start gap-2.5 p-3.5 rounded-xl bg-accent/60 border border-primary/20 text-[12px] text-foreground cursor-pointer">
                  <input
                    type="checkbox"
                    checked={dpdpConsentGranted}
                    onChange={(e) => setDpdpConsentGranted(e.target.checked)}
                    className="mt-0.5 accent-primary"
                  />
                  <span>
                    <strong className="font-medium">DPDP Act 2023 Informed Consent:</strong> I consent to temporary on-device processing of camera and microphone signals for wellness calibration with zero cloud audio or video retention.
                  </span>
                </label>

                {submitError && (
                  <div className="p-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-[#B45309] text-[12px]">
                    {submitError}
                  </div>
                )}

                <div className="flex flex-col items-center justify-center p-6 border border-dashed border-border rounded-xl bg-background relative overflow-hidden">
                  {isRecording && (
                    <video
                      ref={(el) => {
                        if (el) {
                          videoRef.current = el
                          if (streamRef.current && el.srcObject !== streamRef.current) {
                            el.srcObject = streamRef.current
                          }
                        }
                      }}
                      onLoadedData={() => {
                        if (videoRef.current) startAnalysis(videoRef.current, dpdpConsentGranted)
                      }}
                      autoPlay
                      playsInline
                      muted
                      className="absolute inset-0 w-full h-full object-cover opacity-20 z-0"
                    />
                  )}

                  <div className="relative z-10 w-full flex flex-col items-center space-y-4">
                    <p className="text-[14px] font-medium text-foreground text-center">
                      &ldquo;How have you been sleeping and feeling over the past 48 hours?&rdquo;
                    </p>

                    {!formData.baselineSeverityScore ? (
                      <div className="w-full max-w-xs space-y-3">
                        <button
                          type="button"
                          onClick={handleRecord}
                          disabled={isRecording || !isLoaded}
                          className={`w-full h-10 rounded-lg flex items-center justify-center gap-2 text-[13px] font-medium transition-colors duration-150 ${
                            isRecording
                              ? 'bg-destructive text-white'
                              : 'bg-foreground text-background hover:opacity-90 disabled:opacity-50'
                          }`}
                        >
                          {!isLoaded ? (
                            <Loader2 className="w-4 h-4 animate-spin" strokeWidth={1.5} />
                          ) : (
                            <Mic className="w-4 h-4" strokeWidth={1.5} />
                          )}
                          <span>
                            {!isLoaded ? 'Loading local model' : isRecording ? 'Recording baseline' : 'Start 15s check-in'}
                          </span>
                        </button>

                        {isRecording && (
                          <div className="w-full space-y-1.5">
                            <div className="flex justify-between text-[12px] text-muted-foreground tabular-nums">
                              <span>Calibrating landmarks</span>
                              <span className="font-mono">{Math.round(recordingProgress)}%</span>
                            </div>
                            <div className="h-1.5 w-full bg-secondary rounded-full overflow-hidden">
                              <div className="h-full bg-primary transition-[width]" style={{ width: `${recordingProgress}%` }} />
                            </div>
                            <div className="text-center text-[11px] text-muted-foreground font-mono tabular-nums">
                              Baseline stress readout: {stressScore}
                            </div>
                          </div>
                        )}

                        <button
                          type="button"
                          onClick={() => setFormData(prev => ({ ...prev, baselineSeverityScore: prev.severity }))}
                          className="w-full text-[12px] text-muted-foreground hover:text-foreground underline"
                        >
                          Skip video calibration and use self-rated score
                        </button>
                      </div>
                    ) : (
                      <div className="text-center text-[#16A34A] text-[13px] font-medium flex flex-col items-center gap-2">
                        <CheckCircle2 className="w-6 h-6" strokeWidth={1.5} />
                        <span className="tabular-nums">
                          Baseline established (Score: {formData.baselineSeverityScore} / 10)
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {step === 4 && (
              <div className="py-6 flex flex-col items-center justify-center text-center space-y-4">
                <div className="w-12 h-12 rounded-xl bg-[#16A34A]/10 text-[#16A34A] flex items-center justify-center">
                  <CheckCircle2 className="w-6 h-6" strokeWidth={1.5} />
                </div>
                <div className="space-y-1.5">
                  <h2 className="text-[20px] font-medium text-foreground">Ready for clinical triage</h2>
                  <p className="text-[13px] text-muted-foreground max-w-sm">
                    Your intake responses and baseline score ({formData.baselineSeverityScore ?? formData.severity}/10) are ready to transmit.
                  </p>
                </div>

                {submitError && (
                  <div className="p-3 rounded-xl bg-destructive/10 border border-destructive/30 text-destructive text-[12px] max-w-sm space-y-1.5">
                    <p>{submitError}</p>
                    {submitError.toLowerCase().includes('unauthorized') && (
                      <Link href="/login?redirect=/patient/intake" className="inline-block font-medium underline text-foreground">
                        Sign in as patient to submit
                      </Link>
                    )}
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleSubmit}
                  disabled={isSubmitting}
                  className="h-10 px-6 bg-primary hover:bg-primary/90 text-primary-foreground rounded-lg text-[13px] font-medium transition-colors duration-150 inline-flex items-center gap-2 disabled:opacity-70"
                >
                  {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" strokeWidth={1.5} />}
                  <span>Submit to queue</span>
                </button>
              </div>
            )}

            {step === 5 && (
              <div className="py-4 flex flex-col items-center justify-center text-center space-y-6">
                <div className="space-y-1.5">
                  <h2 className="text-[20px] font-medium text-foreground">Intake recorded</h2>
                  <p className="text-[13px] text-muted-foreground max-w-md tabular-nums">
                    Baseline score {formData.baselineSeverityScore ?? formData.severity}/10 is now in the clinician queue. Choose how to continue:
                  </p>
                </div>

                <div className="w-full max-w-sm space-y-3">
                  <button
                    type="button"
                    onClick={() => router.push(`/patient/consult/PT-${Math.floor(Math.random() * 90000)}`)}
                    className="w-full p-4 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-left transition-colors duration-150 flex items-center justify-between"
                  >
                    <div>
                      <span className="text-[14px] font-medium block">Join consultation room now</span>
                      <span className="text-[12px] opacity-85">Estimated wait ~2 minutes</span>
                    </div>
                    <Video className="w-4 h-4 shrink-0" strokeWidth={1.5} />
                  </button>

                  <button
                    type="button"
                    onClick={() => router.push('/patient/dashboard')}
                    className="w-full p-4 rounded-xl bg-background hover:bg-secondary text-foreground border border-border text-left transition-colors duration-150 flex items-center justify-between"
                  >
                    <div>
                      <span className="text-[14px] font-medium block">Open patient portal</span>
                      <span className="text-[12px] text-muted-foreground">Schedule follow-up or manage consent</span>
                    </div>
                    <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0" strokeWidth={1.5} />
                  </button>
                </div>
              </div>
            )}
          </div>

          {step < 5 && (
            <div className="px-6 py-4 bg-secondary/40 border-t border-border flex items-center justify-between">
              <button
                type="button"
                onClick={prevStep}
                disabled={step === 1 || step === 4}
                className="h-9 px-3 rounded-lg text-[13px] font-medium text-muted-foreground hover:text-foreground hover:bg-secondary disabled:opacity-40 disabled:pointer-events-none inline-flex items-center gap-1 transition-colors duration-150"
              >
                <ChevronLeft className="w-4 h-4" strokeWidth={1.5} />
                <span>Back</span>
              </button>

              {step < 4 && (
                <button
                  type="button"
                  onClick={nextStep}
                  disabled={step === 3 && !formData.baselineSeverityScore}
                  className="h-9 px-4 rounded-lg bg-foreground text-background hover:opacity-90 disabled:opacity-40 disabled:pointer-events-none text-[13px] font-medium inline-flex items-center gap-1 transition-opacity duration-150"
                >
                  <span>Continue</span>
                  <ChevronRight className="w-4 h-4" strokeWidth={1.5} />
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      <p className="text-center text-[11px] text-muted-foreground">
        Protected under DPDP Act 2023 · End-to-end encrypted intake
      </p>
    </div>
  )
}
