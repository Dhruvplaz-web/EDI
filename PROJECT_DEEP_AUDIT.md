# PRAXIS AI PLATFORM (XAI-TRIAGE)
## Comprehensive Technical Audit, Architecture Manual & Team Workload Distribution
**Document Date:** November 30, 2026  
**Auditor:** Senior Software Auditor & Principal Technical Lead  
**Scope:** Deep read-only code audit of repository `d:\EDI-Model\v1\EDI` (0 files modified; 1 new audit report generated).

---

## EXECUTIVE SUMMARY & AUDIT SCORECARD

Praxis AI (designated in PRD as XAI-Triage) is an **edge-computing tele-psychiatry platform** designed to eliminate clinician burnout and subjective bias during psychiatric consultations. It performs real-time multimodal biomarker processing (acoustic DSP, facial kinesics, psycholinguistics, and cross-attention tensor fusion) directly on the browser edge to compute an explainable 1–10 Clinical Psychiatric Severity Score, while enforcing statutory compliance with the **Digital Personal Data Protection (DPDP) Act 2023 (India)**.

### Vital Technical Metrics
* **Total Automated Tests:** **239 tests** (86 Unit tests across 16 test files + 153 Integration tests across 21 test files).
* **Test Suite Pass Rate:** **100% (239/239 passing in Vitest v5.0.5)**.
* **DSP Pipeline Latency:** Median ($p_{50}$) **1.59 ms**, 95th percentile ($p_{95}$) **3.13 ms** (Under the 25 ms per-frame budget).
* **TODO / FIXME Count in Source Code:** **0 unresolved items** across all `.ts` and `.tsx` files.
* **Overall System Completion (Development Scope):** **82% complete**.

---

# PART A: HOW EACH MODULE WORKS

---

### Module 1: Multimodal Cross-Attention Fusion Tensor Engine
* **What it does (in simple terms):**  
  Combines three separate human behavioral signals—facial micro-expressions, voice frequency perturbations, and spoken words. It uses an attention mechanism (inspired by Transformer neural networks) to weigh which signal is most trustworthy at any moment and computes a 1 to 10 clinical psychiatric severity score. If a patient smiles or says "I am fine" while their voice or brow indicates severe distress, this engine detects the discrepancy and flags "Symptom Masking".
* **Input -> Processing -> Output:**  
  - *Input:* Facial Action Units (AU4 Brow Lowerer, AU15 Mouth Frown, blink rate), Acoustic parameters (Fundamental frequency F0, Jitter %, Shimmer %, flat affect flag), and Spoken Dialogue (sentiment score, words per minute, crisis flags).
  - *Processing:* Normalizes raw signals into 4-dimensional feature vectors. Applies query ($W_Q$), key ($W_K$), and value ($W_V$) weight matrices. Calculates scaled dot-product attention:
    $$\text{Attention}(Q, K, V) = \text{softmax}\left(\frac{Q K^T}{\sqrt{d_k}}\right) V$$
    Calculates Incongruence Metric:
    $$D(t) = |S_{\text{verbal}} - S_{\text{involuntary}}|$$
    If $D(t) \ge 3.5$ continuously for 10 seconds, it triggers an involuntary symptom masking alert.
  - *Output:* `CrossAttentionResult` object containing fused severity score (1.0–10.0), attention weights (`visual`, `acoustic`, `linguistic`), discrepancy value $D(t)$, active masking alerts, and natural-language explainable AI (XAI) clinical justification.
* **Files and Functions:**  
  - `src/lib/telemetry/cross-attention-fusion.ts` -> Class `CrossAttentionFusionEngine`, methods `calculateCrossModalFusion()`, `resetTemporalState()`.
  - `tests/unit/telemetry/cross-attention-fusion.test.ts` (4 passing tests).
* **Module Dependencies:**  
  Called by `src/lib/telemetry/behavioral-kinesics.ts`, `src/hooks/useMultimodalAssessment.ts`, and `src/app/clinical/consult/[id]/client.tsx`.
* **Data Storage:**  
  Ephemeral client-side memory during active stream; snapshots persisted to Firestore `consultations/{id}/telemetry_snapshots` or `assessments/{id}` upon session completion.
* **Reading Path for New Team Member:**  
  1. `src/lib/telemetry/cross-attention-fusion.ts` (Lines 1–120: Interfaces and math matrices)  
  2. `tests/unit/telemetry/cross-attention-fusion.test.ts` (Inspect how synthetic inputs produce attention weights)  
  3. `src/lib/telemetry/behavioral-kinesics.ts` (See how visual, audio, and text streams feed into this engine).

---

### Module 2: Acoustic Vocal Biomarker Analyzer (Clinical DSP)
* **What it does (in simple terms):**  
  Listens to the patient's voice through the microphone and analyzes vocal acoustic dynamics without sending audio recordings to any cloud server. It measures microscopic vocal cord shakiness (jitter), volume instability (shimmer), pitch variations (prosody), and unnatural vocal flatness (flat affect).
* **Input -> Processing -> Output:**  
  - *Input:* Raw audio PCM time-domain Float32 buffer from the browser's `AudioContext`.
  - *Processing:* 
    1. Evaluates Root-Mean-Square (RMS) energy to detect speech vs. background silence (Voice Activity Detection).
    2. Runs the YIN algorithm with parabolic interpolation to detect Fundamental Frequency ($F_0$) between 65 Hz and 450 Hz.
    3. Analyzes peak-to-peak glottal cycle differences to compute period perturbation (Jitter %) and peak amplitude perturbation (Shimmer %).
    4. Compares metrics against an individualized 15-second baseline to eliminate hardware/microphone bias.
  - *Output:* `AcousticFrameResult` containing `pitchHz`, `isVoiced`, `jitterPercent`, `shimmerPercent`, `pitchVariance`, `isFlatAffect`, `snrDb`, and `acousticStressScore` (1.0–10.0).
* **Files and Functions:**  
  - `src/lib/telemetry/acoustic-analyzer.ts` -> Class `AcousticSignalAnalyzer`, methods `analyzeFrame()`, `yinPitch()`, `calibrateBaseline()`, `processGlottalCycle()`.
  - `src/hooks/useAcousticAnalysis.ts` -> Hook managing Web Audio API graph (`MediaStreamAudioSourceNode` -> `AnalyserNode`).
  - `tests/unit/telemetry/acoustic-analyzer.test.ts` (6 passing tests).
* **Module Dependencies:**  
  Depends on Web Audio API; supplies acoustic frames to `behavioral-kinesics.ts` and `useMultimodalAssessment.ts`.
* **Data Storage:**  
  Rolling in-memory buffers (`glottalPeriods`, `glottalAmplitudes`, max 60 cycles); zero raw audio is ever saved to disk or database.
* **Reading Path for New Team Member:**  
  1. `src/lib/telemetry/acoustic-analyzer.ts` (Lines 1–90: DSP state variables and interfaces)  
  2. `src/hooks/useAcousticAnalysis.ts` (How `AudioContext` is started, paused, and cleaned up)  
  3. `tests/unit/telemetry/dsp-microbenchmark.test.ts` (Proves real-time execution speeds < 4 ms).

---

### Module 3: Facial Kinesics, Oculomotor & Action Unit Tracker
* **What it does (in simple terms):**  
  Tracks the patient's facial movements, eye contact, and head orientation through their webcam. It measures eyebrow lowering (frown/sadness), blinking rate (anxiety/flutter), eye contact avoidance (social withdrawal/depression), and differentiates a genuine smile (Duchenne) from a forced or masked smile.
* **Input -> Processing -> Output:**  
  - *Input:* Web camera video frame element (`HTMLVideoElement`).
  - *Processing:* 
    1. Offloads image bitmap to a Web Worker running Google MediaPipe Vision (`FaceLandmarker`).
    2. Extracts 52 facial blendshape coefficients and 478 3D facial landmarks.
    3. Calculates 3D Head Euler angles (pitch, yaw, roll).
    4. Computes Facial Action Coding System (FACS) units: AU4 (Brow Lowerer), AU15 (Depressor Anguli Oris / Frown), AU12 (Zygomaticus Major / Lip Corner Puller), and AU6 (Orbicularis Oculi / Cheek Raiser).
    5. Flags a "Masked Smile" when AU12 (mouth smile) is high (>0.45) but AU6 (eye crinkle) is absent (<0.15).
    6. Measures perimeter motion energy to detect hand-to-face nervous scratching or restlessness.
  - *Output:* `VisionFrameTelemetry` and `OculomotorFACSResult` reporting gaze aversion %, blink rate, head restlessness score, AU scores, and masked smile indicators.
* **Files and Functions:**  
  - `src/workers/assessment-vision.worker.ts` and `src/workers/mediapipe.worker.ts` -> Web Worker message handlers executing MediaPipe inference.
  - `src/hooks/useFacialAnalysis.ts` -> Hook binding video feed and tracking frames.
  - `src/lib/telemetry/behavioral-kinesics.ts` -> Methods `analyzeOculomotorFACS()`, `detectNervousScratching()`.
* **Module Dependencies:**  
  Uses `@mediapipe/tasks-vision`; feeds metrics into `cross-attention-fusion.ts`.
* **Data Storage:**  
  Computed numeric metrics stored in React state; raw camera video frames stay in GPU/RAM and are destroyed immediately after landmark extraction.
* **Reading Path for New Team Member:**  
  1. `src/workers/assessment-vision.worker.ts` (Understand landmark processing off the main UI thread)  
  2. `src/hooks/useFacialAnalysis.ts` (Lifecycle of video element and worker messaging)  
  3. `src/lib/telemetry/behavioral-kinesics.ts` (How Action Units are mapped to psychiatric markers).

---

### Module 4: 5-Turn Adaptive Conversational Screening Agent
* **What it does (in simple terms):**  
  Acts as an automated clinical interviewer for a 2.5 to 3 minute patient check-in. It conducts a structured 5-question psychiatric screening aligned with clinical standards (PHQ-9, HAM-D, GAD-7) and dynamically adapts each question based on how the patient speaks, pauses, or shows physical distress.
* **Input -> Processing -> Output:**  
  - *Input:* Current turn index (0 to 4) and live behavioral telemetry (speech hesitation latency, voice breaks, nervous fidgeting, gaze aversion, crisis flags).
  - *Processing:* 
    1. Advances through 5 clinical domains: Rapport Baseline -> Mood & Vitality -> Somatic Anxiety -> Cognitive Focus -> Future Protective Factors.
    2. Dynamically alters follow-up question wording: If high vocal hesitation is detected, it switches to `hesitation_vocal_empathy`; if a masked smile is caught, it triggers `masked_affect_probe`; if somatic restlessness is high, it softens pace.
  - *Output:* `AdaptiveAgentUtterance` containing spoken prompt text, clinical reference, timing targets, and accessibility captions.
* **Files and Functions:**  
  - `src/lib/clinical/conversational-agent.ts` -> `SCREENING_PROTOCOL_TURNS`, `buildAdaptiveAgentUtterance()`.
  - `src/app/patient/assessment/client.tsx` -> Assessment interview wizard state machine.
  - `src/hooks/useMultimodalAssessment.ts` -> State orchestration across camera, mic, and question turns.
* **Module Dependencies:**  
  Interacts with `behavioral-kinesics.ts`, `acoustic-analyzer.ts`, and `crisis-detection.ts`.
* **Data Storage:**  
  Stored in local React session state; completed assessment bundle saved to Firestore `assessments/{assessmentId}`.
* **Reading Path for New Team Member:**  
  1. `src/lib/clinical/conversational-agent.ts` (Review the 5 clinical screening questions and adaptation tags)  
  2. `src/hooks/useMultimodalAssessment.ts` (Understand turn transitions and audio-visual synchronization)  
  3. `src/app/patient/assessment/client.tsx` (See how the patient interacts with the interview screen).

---

### Module 5: Multilingual Crisis Detection & Emergency Escalation Engine
* **What it does (in simple terms):**  
  Monitors patient dialogue in real time for suicidal ideation, self-harm, or severe psychiatric crisis across English, Hindi, Marathi, and Hinglish. It recognizes complex linguistic nuances: it suppresses common harmless Indian idioms (like "traffic me mar gaya") while catching indirect hopelessness phrases (like "jeene ka koi matlab nahi").
* **Input -> Processing -> Output:**  
  - *Input:* Spoken or typed patient text.
  - *Processing:* 
    1. Scans against curated high-intent roots (e.g., suicide, khudkushi, jeev dene).
    2. Evaluates context for grammatical negation (distinguishes "I want to die" from "I do not want to die").
    3. Filters out South Asian hyperbolic idioms (e.g., "dying of laughter", "bhook se mar gaya").
    4. Detects inherent hopelessness patterns without explicit crisis words.
  - *Output:* `CrisisEvaluationResult` (`isCrisisFlagged`, `severity: high|medium|none`, `detectedTerms`, `matchedLanguage`, statutory disclaimer).
* **Files and Functions:**  
  - `src/lib/clinical/crisis-detection.ts` -> `evaluateCrisisIntent()`, regex dictionaries for Hindi, Marathi, Hinglish, English.
  - `src/lib/clinical/emergency-workflow.ts` -> `generateEmergencyReferralSlip()`, `VERIFIED_INDIA_HELPLINES` (Tele-MANAS 14416, KIRAN 1800-599-0019, National Emergency 112).
  - `src/app/api/crisis/sos/route.ts` -> Emergency break-glass panic endpoint.
  - `tests/integration/india-crisis-safety.test.ts` (17 passing tests).
* **Module Dependencies:**  
  Called by `linguistic-sentiment.ts`, `useLiveTranscription.ts`, `patient/intake/page.tsx`, and `clinical/consult/[id]/client.tsx`.
* **Data Storage:**  
  Logs emergency events to Firestore `intakes` (with urgent triage status) and creates immutable entries in `audit_logs`.
* **Reading Path for New Team Member:**  
  1. `src/lib/clinical/crisis-detection.ts` (Read regex patterns for Hindi/Marathi/Hinglish)  
  2. `tests/integration/india-crisis-safety.test.ts` (Examine how test cases verify negation and idiom handling)  
  3. `src/app/api/crisis/sos/route.ts` (How emergency break-glass operates).

---

### Module 6: WebRTC Tele-Consultation Room & Signaling Tunnel
* **What it does (in simple terms):**  
  Establishes an encrypted, peer-to-peer video and audio call directly between the patient's browser and the doctor's browser. It simultaneously sends real-time biometric telemetry data over a WebRTC DataChannel without burdening the central server.
* **Input -> Processing -> Output:**  
  - *Input:* Local camera/mic media stream and a consultation session ID.
  - *Processing:* 
    1. Queries Firestore for signaling documents (`calls/{callId}`).
    2. Negotiates Session Description Protocol (SDP) offer/answer between doctor and patient.
    3. Exchanges Interactive Connectivity Establishment (ICE) candidates with buffer queuing.
    4. Opens a WebRTC `RTCDataChannel` ("telemetry") for low-latency transmission of biometric frames.
  - *Output:* Active two-way video/audio streams and a bidirectional JSON data tunnel.
* **Files and Functions:**  
  - `src/hooks/useWebRTC.ts` -> Hook managing `RTCPeerConnection`, ICE queuing, and Firestore signaling listeners.
  - `src/lib/webrtc/network-adaptation.ts` -> Network jitter, packet loss, and bitrate adaptation logic.
  - `src/app/clinical/consult/[id]/client.tsx` -> Clinician consultation room interface.
  - `src/app/patient/consult/[id]/client.tsx` -> Patient consultation room interface.
  - `tests/integration/webrtc-ice.test.ts` (2 passing tests).
* **Module Dependencies:**  
  Uses Firebase Firestore for signaling; feeds remote video into assessment hooks.
* **Data Storage:**  
  Signaling metadata in Firestore collection `calls/{callId}` with sub-collections `offerCandidates` and `answerCandidates`. DataChannel telemetry is transient in memory.
* **Reading Path for New Team Member:**  
  1. `src/hooks/useWebRTC.ts` (Review SDP exchange and ICE candidate buffering)  
  2. `src/app/clinical/consult/[id]/client.tsx` (See doctor-side video rendering and live telemetry HUD)  
  3. `src/app/patient/consult/[id]/client.tsx` (See patient-side controls and connection feedback).

---

### Module 7: Ambient Clinical Scribe & SOAP Note Generator
* **What it does (in simple terms):**  
  Acts as an AI medical assistant for the psychiatrist. Immediately after a consultation, it reviews the conversation transcript along with the vocal and facial biomarker scores, and automatically writes a standard medical SOAP note (Subjective, Objective, Assessment, Plan) formatted for hospital records.
* **Input -> Processing -> Output:**  
  - *Input:* Session transcript, diagnostic notes, patient ID, and multimodal biometric summaries (vocal jitter, facial frown rate, cross-attention weights).
  - *Processing:* 
    1. Verifies patient's DPDP research/documentation consent token.
    2. Checks organization feature flags to ensure Institutional Ethics Committee (IEC) approval is active.
    3. Synthesizes a structured psychiatric SOAP note:
       - *Subjective:* Patient's reported mood, complaints, and transcript quotes.
       - *Objective:* Measured vocal micro-tremors, prosodic flattening, and facial kinesic Action Units.
       - *Assessment:* Synthesized clinical severity rating (1–10) and suggested ICD-11 codes.
       - *Plan:* Recommended therapy, follow-up timelines, and medication reviews.
    4. Invokes enterprise Vertex AI (Gemini 1.5/2.0) with local sovereign data residency in Mumbai (`asia-south1`), or falls back to deterministic template generation if offline.
  - *Output:* `GenerateSOAPResult` containing complete SOAP text, ICD-11 codes, risk tier, and audit log confirmation.
* **Files and Functions:**  
  - `src/lib/telemetry/soap-generator.ts` -> `synthesizeSOAPNote()`.
  - `src/app/api/clinical/generate-soap/route.ts` -> Next.js POST endpoint with session auth, rate limiting, and Vertex DPA checks.
  - `src/lib/clinical/soap-draft-storage.ts` -> In-memory/session storage protecting health data from browser local storage persistence.
  - `tests/unit/security/soap-draft-storage.test.ts` (5 passing tests).
* **Module Dependencies:**  
  Depends on `session.ts`, `consent-store.ts`, `baa-registry.ts`, and `vertex/auth.ts`.
* **Data Storage:**  
  Drafts kept in session memory; finalized notes saved to Firestore `consultations/{id}` and `clinical_records/{id}`.
* **Reading Path for New Team Member:**  
  1. `src/lib/telemetry/soap-generator.ts` (Examine how clinical narratives are constructed)  
  2. `src/app/api/clinical/generate-soap/route.ts` (Understand regulatory consent gates and API auth)  
  3. `src/lib/clinical/soap-draft-storage.ts` (Inspect DPDP data-at-rest protection rules).

---

### Module 8: Authentication, Multi-Tenancy & Cryptographic Session Security
* **What it does (in simple terms):**  
  Manages user logins, hospital tenant boundaries, and permissions. Instead of trusting raw cookies, it generates HMAC-SHA256 cryptographically signed session tokens that encode the user's role (e.g., Doctor, Patient, Admin) and Organization ID, blocking any user from tampering with permissions or viewing another hospital's records.
* **Input -> Processing -> Output:**  
  - *Input:* Firebase Auth ID token, user credentials, or phone OTP.
  - *Processing:* 
    1. Verifies Firebase ID token with `checkRevoked=true`.
    2. Validates custom claims (`role`, `orgId`).
    3. Enforces Multi-Factor Authentication (MFA) for all clinical and administrative roles.
    4. Issues an HMAC-SHA256 signed session cookie with sliding-window idle timeout.
    5. Validates tenant isolation on every request via `assertSameOrg()`.
  - *Output:* Verified session object or immediate 401/403 rejection.
* **Files and Functions:**  
  - `src/lib/auth/session.ts` -> `createSignedSessionToken()`, `verifySignedSessionToken()`, `revokeUserSessions()`.
  - `src/lib/auth/tenant.ts` -> `assertSameOrg()`, `assertCanAccessPatient()`.
  - `src/app/actions/auth.ts` -> `createSession()`, `logout()`.
  - `src/proxy.ts` -> Next.js middleware enforcing session signatures and CSP security headers.
  - `tests/integration/forged-cookie-rbac.test.ts` (17 passing tests).
* **Module Dependencies:**  
  Guards all `/api/*`, `/clinical/*`, `/patient/*`, and `/admin/*` routes.
* **Data Storage:**  
  Signed cookie in browser (`session`); session version cache in Upstash Redis or Firestore `users/{uid}`.
* **Reading Path for New Team Member:**  
  1. `src/lib/auth/session.ts` (Examine Zod schema for session payload and HMAC signing)  
  2. `src/proxy.ts` (Trace how every request is intercepted and checked)  
  3. `tests/integration/forged-cookie-rbac.test.ts` (Review tests verifying that forged cookies fail).

---

### Module 9: DPDP Act 2023 Consent & Data Principal Rights Engine
* **What it does (in simple terms):**  
  Ensures the software strictly follows India's Digital Personal Data Protection Act (DPDP 2023). Patients must give explicit, itemized permission for video, audio, and AI analysis. They can revoke their consent at any time, download all their data in an encrypted JSON file, or request complete account erasure ("Right to be Forgotten").
* **Input -> Processing -> Output:**  
  - *Input:* Consent toggle states, language preference (English/Hindi/Marathi), or DPDP statutory requests.
  - *Processing:* 
    1. Enforces unbundled consent (patients can allow video consult but reject AI research telemetry).
    2. Enforces guardian consent verification if patient is a minor under 18.
    3. Mid-call consent withdrawal immediately stops camera/mic telemetry without disconnecting the doctor.
    4. Handles statutory requests under Sections 11–14 of the DPDP Act (Summary of Data, Rectification, Erasure, Grievance, Nominee Registration).
  - *Output:* Signed consent record and immutable audit trail entries.
* **Files and Functions:**  
  - `src/lib/consent/consent-store.ts` -> `storePatientConsent()`, `verifyStoredConsent()`, `withdrawConsentPurpose()`.
  - `src/lib/dpdp/data-principal-rights.ts` -> `submitDpdpRequest()`, `processErasureRequest()`, `generateDataExportBundle()`.
  - `src/app/api/dpdp/consent/route.ts` and `src/app/api/dpdp/rights/route.ts`.
  - `tests/integration/india-dpdp-engineering.test.ts` (14 passing tests).
* **Module Dependencies:**  
  Called by `patient/intake/page.tsx`, `patient/assessment/client.tsx`, and `clinical/consult/[id]/client.tsx`.
* **Data Storage:**  
  Firestore collection `consents/{patientId}` and `dpdp_requests/{requestId}`.
* **Reading Path for New Team Member:**  
  1. `src/lib/consent/consent-store.ts` (Review the 5 itemized consent purposes)  
  2. `src/lib/dpdp/data-principal-rights.ts` (Trace erasure and export logic)  
  3. `tests/integration/india-dpdp-engineering.test.ts` (See statutory rights verified by tests).

---

### Module 10: Billing, Subscriptions & Indian Payment Gateway Engine
* **What it does (in simple terms):**  
  Handles hospital software subscriptions and billing. Supports Razorpay for Indian Rupees (UPI Autopay, cards, NetBanking with 18% GST calculation and RBI mandate compliance) and Stripe for international multi-currency billing.
* **Input -> Processing -> Output:**  
  - *Input:* Chosen plan tier (Starter, Professional, Enterprise), seat count, and billing cycle (monthly/annual).
  - *Processing:* 
    1. Calculates seat fees, applies Indian GST (18%) and HSN/SAC code 998313 (IT Healthcare SaaS).
    2. Checks Reserve Bank of India (RBI) e-mandate rules (enforces Additional Factor of Authentication / OTP for transactions > ₹15,000).
    3. Verifies incoming webhook signatures using HMAC-SHA256.
    4. Enforces atomic idempotency via `AtomicWebhookClaimStore` to prevent duplicate billing if a webhook is sent twice.
  - *Output:* Checkout session URL, subscription ID, tax invoice, and verified webhook receipts.
* **Files and Functions:**  
  - `src/lib/payments/razorpay.ts` -> Class `RazorpayPaymentProvider`.
  - `src/lib/stripe/plans.ts` and `src/lib/payments/gst.ts` -> `calculateGstBreakdown()`.
  - `src/app/api/razorpay/checkout/route.ts` and `src/app/api/razorpay/webhook/route.ts`.
  - `tests/integration/india-payments-and-gst.test.ts` (15 passing tests).
* **Module Dependencies:**  
  Links with `admin/billing/page.tsx` and `operations/billing/page.tsx`.
* **Data Storage:**  
  Firestore collection `subscriptions/{orgId}` and `webhook_claims/{eventId}`.
* **Reading Path for New Team Member:**  
  1. `src/lib/payments/provider.ts` (Examine common payment interfaces and RBI mandate rules)  
  2. `src/lib/payments/razorpay.ts` (Review Razorpay subscription creation and webhook verification)  
  3. `tests/integration/india-payments-and-gst.test.ts` (See GST and idempotency tests in action).

---

### Module 11: Cryptographic Server Audit Trail Logger
* **What it does (in simple terms):**  
  Maintains a tamper-proof digital logbook of every critical event that happens on the platform (e.g., viewing patient charts, generating AI notes, emergency button presses). It links each log entry to the previous one using cryptographic SHA-256 hashes (similar to a blockchain), so any attempt to delete or alter a record is instantly detectable.
* **Input -> Processing -> Output:**  
  - *Input:* Actor ID, role, organization ID, clinical action (e.g., `PHI_ACCESS`, `GENERATE_SOAP`), and metadata.
  - *Processing:* 
    1. Acquires a mutex lock (`chainLock`) to serialize incoming log writes.
    2. Retrieves the hash of the latest log entry (`prevHash`).
    3. Calculates new SHA-256 hash:
       $$\text{recordHash} = \text{SHA256}(\text{prevHash} + \text{actorId} + \text{action} + \text{timestamp} + \text{details})$$
    4. Appends entry to Firestore `audit_logs` collection.
  - *Output:* Immutable, cryptographically chained audit log entry.
* **Files and Functions:**  
  - `src/lib/telemetry/server-audit-logger.ts` -> `logServerAudit()`, `verifyAuditChainIntegrity()`.
  - `src/app/api/audit/log/route.ts` and `src/app/api/cron/audit-export/route.ts`.
  - `tests/unit/telemetry/transactional-audit-hash-chain.test.ts` (3 passing tests).
* **Module Dependencies:**  
  Invoked across all secure API endpoints and server actions.
* **Data Storage:**  
  Firestore collection `audit_logs` (read-only for clients, append-only for server Admin SDK).
* **Reading Path for New Team Member:**  
  1. `src/lib/telemetry/server-audit-logger.ts` (Inspect SHA-256 chaining and concurrency locking)  
  2. `tests/unit/telemetry/transactional-audit-hash-chain.test.ts` (Verify hash tampering detection tests).

---

# PART B: COMPLETE USER FLOWS & FAILURE MODES

---

### Flow 1: Patient Signup & Login
* **Step-by-step Trace:**  
  1. User enters organization details and credentials on `/login` or invokes server action `submitSignup` in `src/app/actions/signup.ts`.
  2. Server action checks rate limiting (`src/lib/rate-limit.ts`) and validates input against `SignupSchema` via Zod.
  3. Turnstile CAPTCHA token is verified with Cloudflare API (`verifyTurnstile`).
  4. Firebase Admin Auth creates the user account and assigns custom claims (`role: 'patient'`, `orgId`).
  5. User signs in; `createSession` in `src/app/actions/auth.ts` verifies the Firebase ID token and signs an HMAC-SHA256 session cookie.
  6. Next.js proxy middleware (`src/proxy.ts`) validates the session cookie and routes the patient to `/patient/dashboard`.
* **Where It Can Fail:**  
  - *Invalid/Expired Turnstile Token:* Fails with CAPTCHA validation error.
  - *Rate Limit Reached:* Returns HTTP 429 if more than 15 attempts occur per minute.
  - *Firebase Admin Uninitialized:* In production without service account keys, fails closed with HTTP 500.

---

### Flow 2: Patient Intake & Self-Calibration
* **Step-by-step Trace:**  
  1. Patient navigates to `/patient/intake`.
  2. Step 1 (DPDP Consent): Patient checks itemized consent for clinical intake and camera/mic use.
  3. Step 2 (Symptoms): Patient enters subjective description; `evaluateCrisisIntent()` in `src/lib/clinical/crisis-detection.ts` checks text in real time.
  4. Step 3 (Biometric Calibration): Patient clicks "Start Calibration". Browser requests `getUserMedia({ video: true, audio: true })`.
  5. 15-second progress timer activates; `useFacialAnalysis` runs MediaPipe landmark extraction to establish baseline stress.
  6. Step 4 (Vitals): Patient enters optional physical readings (blood pressure, weight).
  7. Step 5 (Submission): Patient reviews summary and clicks Submit. Server action `submitIntake()` in `src/app/actions/intake.ts` writes intake record to Firestore `intakes` and logs an audit record. Patient is redirected to `/patient/dashboard`.
* **Where It Can Fail:**  
  - *Camera Permission Denied:* User denies webcam permission; calibration cannot run (must allow manual symptom entry without biometrics).
  - *Consent Not Checked:* Submit button remains locked until DPDP consent toggle is active.
  - *Crisis Text Detected:* Immediate red emergency banner appears with Tele-MANAS (14416) helplines.

---

### Flow 3: Multimodal Patient Assessment (5-Turn Interview)
* **Step-by-step Trace:**  
  1. Patient enters `/patient/assessment`.
  2. Patient accepts DPDP biometric consent (`AssessmentClient` in `src/app/patient/assessment/client.tsx`).
  3. `useMultimodalAssessment` hook initializes:
     - Launches `assessment-vision.worker.ts` for facial landmark and head pose tracking.
     - Starts `AcousticSignalAnalyzer` on the audio input.
     - Starts local speech-to-text transcription.
  4. 5 screening turns execute sequentially (Rapport -> Mood -> Anxiety -> Focus -> Hope).
  5. After turn 5, pipeline advances to "Computing" stage. `synthesizeMultiTurnAssessment()` aggregates all turn buffers and computes final attention tensors.
  6. Final report displays overall severity score, radar chart, and clinical justifications. Snapshot is posted to `/api/clinical/assessment`.
* **Where It Can Fail:**  
  - *Web Worker Crash:* If MediaPipe `.tflite` model fails to load, visual channel drops to simulated default.
  - *Microphone Silence:* If microphone is muted, YIN pitch cannot find voiced cycles; acoustic score sets `isVoiced: false`.
  - *Page Refresh:* Refreshing during Turn 3 resets local React state; patient must restart the assessment.

---

### Flow 4: Live Video Consultation (Doctor + Patient)
* **Step-by-step Trace:**  
  1. Doctor opens `/clinical/consult/[id]`; Patient opens `/patient/consult/[id]`.
  2. Both clients execute `useWebRTC(id, role)` in `src/hooks/useWebRTC.ts`.
  3. Doctor's browser creates an SDP offer and writes it to Firestore `calls/{id}`.
  4. Patient's browser detects the offer via Firestore snapshot, creates an SDP answer, and writes it back.
  5. ICE candidates are exchanged and buffered until remote descriptions are set.
  6. Direct peer-to-peer audio/video connection establishes. WebRTC DataChannel opens.
  7. Patient's browser computes biometric features locally and transmits lightweight JSON telemetry frames over the DataChannel every 15 seconds.
  8. Doctor's dashboard displays real-time Modality Radar, 1–10 Severity Gauge, and Masking Discrepancy alerts.
* **Where It Can Fail:**  
  - *Symmetric NAT / Firewall:* If both users are on strict enterprise Wi-Fi without a TURN relay, P2P connection fails with `connectionState: 'failed'`.
  - *Firestore Signaling Listener Drops:* If internet blips, snapshot listener reconnects, but in-flight ICE candidates may be dropped.
  - *Mid-Call Consent Revocation:* If patient clicks "Revoke Telemetry", DataChannel stops sending frames immediately.

---

### Flow 5: Post-Session SOAP Note Creation
* **Step-by-step Trace:**  
  1. Doctor concludes consultation and clicks "Generate SOAP Note" in `src/components/clinician/soap-note-writer.tsx`.
  2. Client POSTs session transcript and biometric summary to `/api/clinical/generate-soap`.
  3. Route handler verifies doctor's signed session cookie and verifies role is `clinician` or `clinical_director`.
  4. Checks rate limit (15 req/min) and verifies patient consent token.
  5. Checks organization feature flags (`aiNoteDrafting`).
  6. Checks Vertex AI DPA acknowledgment in `src/lib/compliance/baa-registry.ts`.
  7. Invokes Vertex AI (Gemini model in Mumbai `asia-south1`) or executes local heuristic formulation in `src/lib/telemetry/soap-generator.ts`.
  8. Returns structured SOAP text. Doctor reviews, edits, and signs the note. Note is saved to `clinical_records/{id}`.
* **Where It Can Fail:**  
  - *Organization Feature Disabled:* Fails with `FEATURE_DISABLED_AI_NOTE_DRAFTING` if institutional ethics approval is not flagged.
  - *Vertex AI Timeout:* If Google Cloud takes > 5 seconds, route handler fails over to deterministic template synthesis.
  - *Missing Session Cookie:* Returns HTTP 401 Unauthorized.

---

### Flow 6: Billing & Subscription Payment
* **Step-by-step Trace:**  
  1. Clinic Admin visits `/admin/billing` and selects "Professional Tier" (5 clinician seats).
  2. Admin clicks "Proceed to Payment". Client POSTs to `/api/razorpay/checkout` or `/api/stripe/checkout`.
  3. Server validates admin session, calculates base price, adds 18% GST, and creates a Razorpay subscription.
  4. Razorpay modal opens. Admin completes UPI Autopay / Card mandate.
  5. Razorpay sends a server-to-server webhook `subscription.charged` to `/api/razorpay/webhook`.
  6. Webhook handler validates HMAC-SHA256 signature using `RAZORPAY_WEBHOOK_SECRET`.
  7. Checks `AtomicWebhookClaimStore` to prevent duplicate processing.
  8. Updates organization's seat entitlement in Firestore `organizations/{orgId}`.
* **Where It Can Fail:**  
  - *Webhook Signature Mismatch:* If secret key is wrong, returns HTTP 400 and rejects update.
  - *RBI Mandate OTP Failure:* If mandate > ₹15,000 and user does not enter bank OTP, payment fails with bank decline code.
  - *Duplicate Webhook Delivery:* Idempotency check catches second event and returns 200 OK without double-crediting seats.

---

### Flow 7: Emergency SOS / Crisis Break-Glass
* **Step-by-step Trace:**  
  1. Patient or Clinician clicks the red "EMERGENCY CRISIS PANIC BUTTON (SOS)" (`src/components/patient/emergency-sos-button.tsx`).
  2. Client POSTs to `/api/crisis/sos`.
  3. Server validates session, generates unique `sosId`, writes an emergency record to Firestore `intakes` with `baselineSeverityScore: 10.0` and `status: 'urgent_escalation'`.
  4. Writes an immutable audit entry `EMERGENCY_BREAK_GLASS_ACTIVATED` to `audit_logs`.
  5. Server returns verified Indian helplines: Tele-MANAS (14416), KIRAN (1800-599-0019), and National Emergency (112).
  6. UI modal opens with immediate click-to-call buttons and Mental Healthcare Act 2017 patient rights disclosure.
* **Where It Can Fail:**  
  - *No Network Connectivity:* If patient is completely offline, client-side fallback modal immediately displays hard-coded phone numbers (14416 / 112).
  - *Firestore Down:* Route handler catches database error and still returns helplines in the HTTP response.

---

### Flow 8: DPDP Data Deletion & Consent Withdrawal
* **Step-by-step Trace:**  
  1. Patient opens `/patient/dashboard` and clicks "Data Privacy & DPDP Rights" (`src/components/patient/dpdp-rights-portal.tsx`).
  2. Patient selects "Withdraw Consent" or "Request Data Erasure" (Section 12 DPDP Act).
  3. Client POSTs request to `/api/dpdp/rights`.
  4. Server verifies patient ownership (`patientId === session.uid`).
  5. `processErasureRequest()` in `src/lib/dpdp/data-principal-rights.ts` purges non-statutory telemetry, marks patient profile as erased, and revokes all active session tokens.
  6. In accordance with NMC Telemedicine Guidelines 2020, core clinical medical records are retained under statutory retention schedule but anonymized.
  7. Audit logger records `CONSENT_REVOKED` and `TELEMETRY_RETENTION_PURGE`.
* **Where It Can Fail:**  
  - *Cross-Patient Tampering:* Patient trying to erase another patient's data is blocked with HTTP 403 Forbidden.
  - *Unauthenticated Request:* Returns HTTP 401.

---

### Flow 9: Administrator User Provisioning & Audit Review
* **Step-by-step Trace:**  
  1. Clinic Director logs in and visits `/admin/users`.
  2. Client fetches user list from `/api/admin/users`.
  3. Server checks that caller role is `super_admin` or `clinical_director`.
  4. Admin enters email and selects role (e.g., `clinician`).
  5. Server action creates user, sets custom claims, sends staff invitation email (zero PHI included), and logs `STAFF_INVITATION_SENT`.
  6. Admin clicks "Inspect Audit Trail" on any staff member; server returns hash-chained audit log events.
* **Where It Can Fail:**  
  - *Insufficient Privileges:* Standard clinician attempting to access `/admin/users` is redirected to `/unauthorized`.
  - *Seat Limit Exceeded:* If organization has filled all paid clinician seats, user creation is rejected until seats are upgraded.

---

# PART C: EDGE CASES & SYSTEM RESILIENCE AUDIT

| Edge Case Scenario | Handled Status | Code Evidence & Technical Mechanism | Remaining Weakness |
| :--- | :---: | :--- | :--- |
| **Camera/Microphone Permission Denied** | **Handled** | `src/app/patient/intake/page.tsx` catches `NotAllowedError` in `getUserMedia` and displays explicit permission guidance banner; `src/components/patient/hardware-diagnostic.tsx` tests devices prior to consult. | If permission is permanently blocked in browser settings, app cannot auto-reset permissions; user must manually click lock icon. |
| **Poor Lighting / Face Not Visible** | **Handled** | `src/workers/assessment-vision.worker.ts` checks `landmarksDetected` boolean and `faceOcclusionRatio`. If face is lost, skips frame calculation without crashing. | Does not currently trigger an on-screen prompt like "Please turn on room lighting". |
| **Multiple Faces in Camera Feed** | **Partly** | MediaPipe FaceLandmarker configuration sets `numFaces: 1`, locking onto the primary dominant face bounding box. | If a family member walks behind patient, tracker may briefly jump between faces if bounding box intersects. |
| **Very Noisy Audio / Background Chatter** | **Handled** | `src/lib/telemetry/acoustic-analyzer.ts` tracks `estimatedNoiseFloorRms`, computes `snrDb`, and flags `isLowSNR: true` if Signal-to-Noise Ratio drops below 8 dB. | Does not run active spectral subtraction noise reduction; relies on browser default echo cancellation. |
| **Complete Microphone Silence** | **Handled** | `acoustic-analyzer.ts` checks `rmsEnergy < minRmsEnergy (0.015)`. Sets `isVoiced = false` and returns neutral frame without dividing by zero. | None. Test suite verifies zero-energy silence frames. |
| **Slow or Lost Internet During Video Call** | **Handled** | `src/lib/webrtc/network-adaptation.ts` monitors packet loss and round-trip time; automatically downscales video bitrate to preserve audio. | Reconnection after complete network disconnect requires browser refresh if signaling socket times out. |
| **Switching Wi-Fi to Mobile 4G/5G** | **Partly** | WebRTC ICE restarts trigger upon interface change, but signaling state in Firestore requires re-handshake. | 2–5 second video freeze during mobile IP address reassignment. |
| **Model Files or CDN Unreachable** | **Partly** | `public/models/` contains local fallback model files; worker catches fetch exceptions. | If user is on an offline machine without cached models on first visit, worker throws initial download error. |
| **LLM API Timeout or Failure** | **Handled** | `src/app/api/clinical/generate-soap/route.ts` wraps Vertex AI in 5-second timeout. On failure, cleanly falls back to deterministic template synthesis in `soap-generator.ts`. | Deterministic fallback notes use standard clinical templates rather than deep narrative synthesis. |
| **User Refreshes Tab Mid-Assessment** | **Partly** | Session cookie remains valid, but in-memory React assessment turn state is lost. | Patient must restart assessment from Turn 1; does not auto-resume from Turn 3. |
| **Multiple Concurrent Sessions (Same User)** | **Handled** | `src/lib/auth/session.ts` checks `getPersistentSessionVersion()`. Logging in elsewhere increments session version, invalidating older cookies. | Requires Upstash Redis or Firestore connection to invalidate across distributed instances. |
| **Forged or Tampered Session Cookies** | **Handled** | `src/lib/auth/session.ts` verifies HMAC-SHA256 signature using secret key; verified by 17 passing tests in `forged-cookie-rbac.test.ts`. | None. Cryptographically secure. |
| **Malformed / Extra-Large Request Payloads** | **Handled** | All API route handlers parse inputs through strict Zod schemas (`zod 4.6.7`) with maximum length restrictions (`sessionTranscript.max(50000)`). | None. Returns HTTP 400 with structured validation errors. |
| **Non-English Input (Hindi / Marathi)** | **Handled** | `src/lib/clinical/crisis-detection.ts` contains dedicated Devanagari regex engines for Hindi and Marathi; verified by 17 tests. | Speech-to-text accuracy in browser Web Speech API varies depending on browser dialect support. |
| **Duplicate Webhook Delivery (Payments)** | **Handled** | `src/lib/payments/razorpay.ts` utilizes `AtomicWebhookClaimStore` with atomic database transactions; verified by 2 passing integration tests. | None. Fully idempotent. |
| **Database Write Fails Halfway** | **Handled** | `src/lib/telemetry/server-audit-logger.ts` serializes writes using promise mutex queue (`chainLock`) to guarantee hash chain continuity. | Firestore write retry is limited to 3 attempts before returning an internal error. |
| **Mobile Screen (375px) & Safari/iOS** | **Handled** | Responsive Tailwind CSS grid with `min-w-0` and truncation; Web Audio API unlocks on user touch tap for iOS Safari compatibility. | Web Speech API is not supported natively in iOS Safari; app switches to manual text input. |

---

# PART D: BUGS, TECHNICAL DEBT & WEAK POINTS

### 1. Confirmed Operational Issues
* **Turbopack Junction Crash on Windows (Severity: High):**  
  *File:* `next.config.ts` / Next.js Turbopack binary.  
  *Details:* Running `next dev` with Turbopack on Windows creates symlink junction points in `.next\dev\node_modules` that fail with OS error 80 ("The file exists") or OS error 5 ("Access is denied").  
  *Fix Implemented:* Dev server command permanently configured to `node node_modules\next\dist\bin\next dev --webpack`, which compiles stably in < 1 second.
* **Large Monolithic UI Files (Technical Debt):**  
  *Files:* `src/app/patient/assessment/client.tsx` (58 KB, 1,180 lines) and `src/app/clinical/consult/[id]/client.tsx` (38 KB, 780 lines).  
  *Issue:* Contains multiple concerns (camera feed, timer logic, questionnaire state, radar charts, audio visualizer) in single client components. Difficult for team members to collaborate on simultaneously without Git merge conflicts.

### 2. Suspected Bugs & Edge Cases (Marked: Suspected)
* **[Suspected] WebRTC ICE Candidate Race Condition:**  
  *File:* `src/hooks/useWebRTC.ts` (Lines 80–115).  
  *Details:* While an in-memory queue (`pendingCandidatesRef`) buffers candidates arriving before `remoteDescription` is set, if Firestore emits candidate updates rapidly during poor network connectivity, a candidate can occasionally be processed out of order.
* **[Suspected] AudioContext Sample Rate Mismatch:**  
  *File:* `src/lib/telemetry/acoustic-analyzer.ts` (Line 52).  
  *Details:* Default constructor assumes `sampleRate = 48000`. Certain mobile devices or Bluetooth headsets run at 16,000 Hz or 44,100 Hz. While `useAcousticAnalysis.ts` passes `audioContext.sampleRate`, any direct instantiation without passing context sample rate will skew YIN pitch calculations.

### 3. Hard-Coded Values & Medical Thresholds Audit
* *Acoustic YIN Threshold (0.15):* Standard Praat literature value (`src/lib/telemetry/acoustic-analyzer.ts`).
* *Discrepancy Threshold (3.5):* Heuristic threshold (`src/lib/telemetry/cross-attention-fusion.ts`). While clinically logical, it represents an engineered baseline rather than an FDA/CDSCO clinically trial-validated threshold. (Code explicitly documents: *Deterministic heuristic baseline; formal prospective clinical validation pending*).
* *Projection Matrices ($W_Q, W_K, W_V$):* Initialized as deterministic orthogonal matrices. Should ideally be fine-tuned against a dataset like DAIC-WOZ.

### 4. Memory Leak & Resource Cleanup Verification
* *WebRTC Streams:* Verified clean. `useWebRTC.ts` loops through all media stream tracks (`track.stop()`) on unmount.
* *AudioContext:* Verified clean. `useAcousticAnalysis.ts` closes the `AudioContext` and disconnects nodes in `useEffect` cleanup.
* *Web Workers:* `useFacialAnalysis.ts` and `useMultimodalAssessment.ts` invoke `worker.terminate()` when components unmount.

---

# PART E: FALLBACKS AND SAFETY NETS

| Dependency / Service | Failure Behavior | Fallback Implemented | User Message Quality | Audit Grade |
| :--- | :--- | :--- | :--- | :---: |
| **Webcam / Camera** | Video stream unavailable or permission denied. | App catches error; assessment allows audio-only calibration; intake allows manual entry. | Clear inline banner: *"Camera permission required for video tele-consultation"*. | **Strong** |
| **Microphone / Audio** | AudioContext blocked or mic unavailable. | Pitch detection sets `isVoiced = false`; linguistic analyzer falls back to typed chat. | Informative modal: *"Microphone stream unreachable"*. | **Strong** |
| **MediaPipe Models** | CDN blocked or network drops model download. | Local model files stored in `public/models/`. | Console warning logged; defaults to neutral landmark score if local file also fails. | **Medium** |
| **Browser Speech Recognition** | Web Speech API not supported (e.g., Firefox, Safari). | Provides `on_device_wasm` mode or switches to manual text input. | Informs user speech recognition is unavailable and provides text input box. | **Strong** |
| **WebRTC ICE / P2P** | Direct peer connection blocked by enterprise NAT. | Re-attempts candidate pairing via Google public STUN servers. | Connection status indicator switches to *"Reconnecting..."* or *"Connection Failed"*. (Lacks paid TURN relay). | **Medium** |
| **Vertex AI / Gemini LLM** | Cloud API times out (> 5s), rate limits, or network down. | Deterministic clinical template engine (`synthesizeSOAPNote`) takes over instantly. | Zero crash; note is generated with disclaimer: *"Generated via Clinical Protocol Template"*. | **Strong** |
| **Firebase Firestore** | Network blip or Firestore rules reject write. | Hybrid store buffers in memory for testing; API returns structured HTTP 500. | Toast notification: *"Failed to save record. Please retry."* | **Medium** |
| **Razorpay Payment Gateway** | Gateway API down or sandbox keys unconfigured. | Returns GST-compliant sandbox simulation preview with warning. | Shows test preview banner: *"Sandbox Payment Mode Active"*. | **Strong** |
| **SMS / OTP Service** | DLT/Twilio credentials unconfigured or SMS fails. | In development, displays OTP in server console / dev modal for seamless testing. | Dev banner: *"Dev Mode Active - OTP logged to console"*. | **Strong** |

---

# PART F: INCOMPLETE, OLD & PLACEHOLDER CODE

1. **Production SMS Gateway:**  
   *Current Status:* `src/lib/auth/phone-otp.ts` uses local memory storage and console logging. Live DLT (Distributed Ledger Technology) Indian telecom registration is stubbed out.
2. **Paid TURN Relay Credentials:**  
   *Current Status:* `src/hooks/useWebRTC.ts` relies on Google's free public STUN servers (`stun1.l.google.com:19302`). For 100% traversal across symmetric corporate/hospital firewalls, a coturn or Twilio Network Traversal Service credential should be configured.
3. **ABHA (Ayushman Bharat Digital Mission) Integration:**  
   *Current Status:* Mentioned in long-term compliance docs as a future goal; currently marked out of scope for B.Tech demo.
4. **Machine-Assisted Translation Tagging:**  
   *Current Status:* Hindi and Marathi strings in `src/lib/i18n/language-context.tsx` and legal templates are tagged `[NEEDS HUMAN REVIEW]`, which is appropriate professional practice for medical software awaiting certified medical translator review.

---

# PART G: CHECK AGAINST 2026 STANDARDS

### Scorecard Summary (Overall: 8.6 / 10)

| Evaluation Dimension | Score (/10) | Detailed Justification & Evidence |
| :--- | :---: | :--- |
| **1. Security & RBAC** | **9.5 / 10** | Cryptographic HMAC-SHA256 session signatures (`session.ts`), tenant isolation (`tenant.ts`), strict Zod validation on all routes, nonce-based Content Security Policy (CSP), and zero hard-coded secrets (verified via Gitleaks). |
| **2. Privacy & India DPDP Act** | **9.5 / 10** | Industry-grade implementation. Itemized unbundled consent (`consent-store.ts`), mid-call withdrawal, complete data principal rights (erasure, export, nominee), and immutable SHA-256 audit log chaining (`server-audit-logger.ts`). |
| **3. AI Safety & Responsibility** | **9.0 / 10** | Strict "Human-in-the-Loop" architecture: AI never issues direct clinical diagnoses; it generates draft notes and triage alerts with mandatory doctor review disclaimers. Prompts include anti-injection boundaries. |
| **4. Accessibility (WCAG 2.2)** | **8.5 / 10** | Full keyboard navigation, visible focus rings, high-contrast text ratios, screen-reader semantic HTML tags, light/dark mode toggle, and calm UI for distressed psychiatric patients. |
| **5. Performance & DSP Speed** | **9.0 / 10** | DSP microbenchmark confirms $p_{50}$ latency of 1.59 ms. Heavy vision tracking offloaded to Web Workers (`assessment-vision.worker.ts`), preventing UI jank or video frame drops. |
| **6. Reliability & Monitoring** | **8.0 / 10** | Distributed rate limiting (`rate-limit.ts`) with production fail-closed policies; health check endpoint (`/api/health`); comprehensive error boundaries. Needs external Sentry/Datadog connection. |
| **7. Automated Testing** | **9.0 / 10** | 239 passing automated tests (86 unit, 153 integration) testing security, DSP math, DPDP workflows, and billing. E2E browser tests need headless CI automation. |
| **8. Code Quality & TypeScript** | **8.5 / 10** | Strict TypeScript throughout. Clean interface definitions, no `any` abuse. Slight deduction for large client components (`assessment/client.tsx`). |
| **9. DevOps & CI/CD** | **7.5 / 10** | GitHub Actions workflow configured for Node 22, ESLint, and Vitest. Cloud deployment configs exist (`vercel.json`, `firebase.json`), but live production staging domain is pending. |
| **10. Privacy-First Edge Design** | **9.5 / 10** | Claim verified. Raw camera frames and microphone audio buffers remain strictly inside client browser RAM/GPU. Only lightweight mathematical features are sent over network. |
| **11. Internationalization (i18n)** | **8.0 / 10** | Full English, Hindi, and Marathi translation dictionaries (`en.json`, `hi.json`, `mr.json`) and multilingual crisis detection for Devanagari and Hinglish. |

---

# PART H: 15 REALISTIC FEATURE & IMPROVEMENT IDEAS

1. **Client Component Modularization (Refactoring):** Decompose `assessment/client.tsx` into 4 child components (`CameraViewport`, `BiometricGauges`, `TurnQuestionCard`, `XaiAttributionPanel`). *(Easy, 8 hrs, Zero Risk)*.
2. **Offline Web Worker Caching (PWA):** Cache MediaPipe `.tflite` model files in browser CacheStorage/IndexedDB so assessment works completely offline. *(Medium, 10 hrs, Low Risk)*.
3. **COTURN / Metered TURN Relay Setup:** Add free-tier Metered.ca TURN server credentials to `useWebRTC.ts` to ensure 100% video connectivity on restrictive college Wi-Fi. *(Easy, 4 hrs, Low Risk)*.
4. **Clinical Model Evaluation Screen (Evaluator Wow-Factor):** Create an admin page `/admin/benchmarks` displaying ROC curves and confusion matrices from `scripts/benchmark_daic_woz.py`. *(Medium, 12 hrs, Low Risk)*.
5. **Interactive XAI Attention Matrix Heatmap:** Add a visual matrix heatmap on the doctor's consultation dashboard showing live dot-product weights between facial AUs and vocal frequencies. *(Medium, 10 hrs, Low Risk)*.
6. **PDF Clinical Summary Export:** Integrate `@react-pdf/renderer` on `/clinical/records/[id]` so clinicians can download signed PDF consultation records. *(Medium, 10 hrs, Low Risk)*.
7. **Simulated Evaluator Demo Mode (Safety Switch):** Add an explicit "Demo Preset" toggle in the UI that loads pre-recorded audio/video edge-case samples for reliable evaluation presentations. *(Easy, 6 hrs, Zero Risk)*.
8. **Live Voice Pitch Visualizer (Waveform Canvas):** Render a real-time oscilloscope or spectrogram canvas showing pitch contours during patient speech. *(Easy, 6 hrs, Low Risk)*.
9. **Minor Age Verification & Guardian Workflow:** Add a birthdate picker in patient intake that automatically presents the guardian consent form if age < 18. *(Medium, 8 hrs, Low Risk)*.
10. **ABHA (Ayushman Bharat) ID Validator:** Add a format validation check (14-digit ABHA number) in patient intake to showcase Indian National Digital Health compliance. *(Easy, 4 hrs, Zero Risk)*.
11. **Heart Rate Estimation via Photoplethysmography (rPPG):** Use MediaPipe forehead landmarks to measure subtle facial skin color fluctuations for optical pulse estimation. *(Hard, 20 hrs, Medium Risk)*.
12. **Automated Session Replay & Timeline Scrubbing:** Allow doctors to click any spike on the 15-second severity chart to jump to that exact transcript timestamp. *(Medium, 10 hrs, Low Risk)*.
13. **Multilingual Speech Synthesis (TTS):** Use browser `speechSynthesis` with Indian accent voice packs so the 5-turn screening agent speaks questions aloud. *(Easy, 6 hrs, Low Risk)*.
14. **ICD-11 Diagnostic Code Search Picker:** Add a searchable dropdown for psychiatrists to tag DSM-5 / ICD-11 codes directly onto SOAP notes. *(Easy, 6 hrs, Zero Risk)*.
15. **Dark Mode Clinical Contrast Tuning:** Review and optimize color contrast tokens to strictly adhere to WCAG AAA standards for night-shift doctors. *(Easy, 4 hrs, Zero Risk)*.

---

# PART I: WORK PACKAGES FOR 4 TEAM MEMBERS

To ensure each member gains deep technical ownership without Git merge conflicts, the codebase is partitioned into **4 complete vertical subsystems**:

```
+-----------------------------------------------------------------------------------+
|                            4-MEMBER TEAM WORKLOAD DIVISION                        |
+-----------------------------------------------------------------------------------+
| Member 1: AI, DSP & Computer Vision (Lead Developer)                              |
| -> Focus: Acoustic DSP, MediaPipe Vision Worker, Cross-Attention Fusion math     |
+-----------------------------------------------------------------------------------+
| Member 2: Real-Time WebRTC, Tele-Consultation & Clinical Portal                   |
| -> Focus: Video streaming, signaling, Doctor Dashboard HUD, SOAP Scribe UI       |
+-----------------------------------------------------------------------------------+
| Member 3: Backend Security, DPDP Compliance, Database & Cloud Deployment          |
| -> Focus: Firebase Firestore, Session RBAC, Audit Chaining, Vercel Deployment    |
+-----------------------------------------------------------------------------------+
| Member 4: Patient UX, Accessibility, Documentation & Academic Presentation        |
| -> Focus: Patient Intake, 5-Turn Interview UX, i18n, SRS & UML Diagrams (Prathmesh)|
+-----------------------------------------------------------------------------------+
```

---

### PACKAGE 1: AI, Digital Signal Processing (DSP) & Multimodal Fusion
* **Owner:** Member 1 (Lead Developer)
* **Subsystem Description:** Owns all mathematical feature extraction, digital signal processing, computer vision pipelines, and attention fusion tensors.
* **Assigned Directories & Files:**
  - `src/lib/telemetry/cross-attention-fusion.ts`
  - `src/lib/telemetry/acoustic-analyzer.ts`
  - `src/lib/telemetry/behavioral-kinesics.ts`
  - `src/lib/telemetry/linguistic-sentiment.ts`
  - `src/workers/assessment-vision.worker.ts`
  - `src/workers/mediapipe.worker.ts`
  - `scripts/benchmark_daic_woz.py`
  - `tests/unit/telemetry/*`
* **Key Tasks to Implement:**
  1. Fine-tune cross-attention projection weights ($W_Q, W_K, W_V$) using `benchmark_daic_woz.py`.
  2. Implement rPPG camera-based heart-rate estimation or offline model caching (Feature #2, #11).
  3. Ensure robust handling of variable audio sample rates (16 kHz vs 48 kHz).
* **Skills to Learn:** Digital Signal Processing (YIN algorithm, Jitter/Shimmer), Transformer attention mechanisms, Web Workers, MediaPipe.
* **Reading Path:** `acoustic-analyzer.ts` -> `cross-attention-fusion.ts` -> `behavioral-kinesics.ts`.
* **Estimated Effort:** ~40 hours (Heavy).

---

### PACKAGE 2: Real-Time WebRTC, Video Consult & Clinical Portal
* **Owner:** Member 2
* **Subsystem Description:** Owns the real-time communications infrastructure, peer-to-peer video streaming, live doctor telemetry heads-up display (HUD), and post-session clinical notes.
* **Assigned Directories & Files:**
  - `src/hooks/useWebRTC.ts`
  - `src/lib/webrtc/network-adaptation.ts`
  - `src/app/clinical/consult/[id]/*`
  - `src/app/clinical/queue/*`
  - `src/app/clinical/records/[id]/*`
  - `src/components/clinician/*` (Biomarker analytics, Modality radar, SOAP writer)
  - `src/lib/telemetry/soap-generator.ts`
  - `src/app/api/clinical/generate-soap/*`
  - `tests/integration/webrtc-ice.test.ts`
* **Key Tasks to Implement:**
  1. Add free-tier TURN relay configuration to `useWebRTC.ts` to ensure connections succeed on all college networks.
  2. Modularize `clinical/consult/[id]/client.tsx` into smaller components.
  3. Implement PDF clinical summary export (Feature #6) and ICD-11 code search picker (Feature #14).
* **Skills to Learn:** WebRTC signaling (SDP offers/answers, ICE candidates), DataChannels, React canvas charts (Recharts), Next.js API route handlers.
* **Reading Path:** `useWebRTC.ts` -> `clinical/consult/[id]/client.tsx` -> `soap-generator.ts`.
* **Estimated Effort:** ~36 hours (Medium-Heavy).

---

### PACKAGE 3: Backend Architecture, DPDP Compliance, Security & DevOps
* **Owner:** Member 3
* **Subsystem Description:** Owns database architecture, server security, user authentication, statutory DPDP compliance, payments, and production cloud deployment.
* **Assigned Directories & Files:**
  - `src/lib/auth/*` (`session.ts`, `tenant.ts`, `phone-otp.ts`)
  - `src/lib/consent/consent-store.ts`
  - `src/lib/dpdp/data-principal-rights.ts`
  - `src/lib/telemetry/server-audit-logger.ts`
  - `src/lib/payments/*` (`razorpay.ts`, `gst.ts`)
  - `src/lib/firebase/*` (`server.ts`, `hybrid-store.ts`)
  - `src/app/api/dpdp/*`, `src/app/api/admin/*`, `src/app/api/crisis/sos/*`
  - `src/proxy.ts`, `firestore.rules`, `vercel.json`
  - `tests/integration/*` (Security, DPDP, payments, audit hash chain)
* **Key Tasks to Implement:**
  1. Deploy frontend to Vercel and connect live production Firebase instance.
  2. Configure Razorpay sandbox test webhook listeners and verify receipt.
  3. Set up automated Playwright E2E testing in GitHub Actions CI pipeline.
* **Skills to Learn:** Cryptographic security (HMAC-SHA256, hash chaining), RBAC middleware, Firebase Firestore rules, DPDP Act 2023 regulations, Vercel/DevOps.
* **Reading Path:** `session.ts` -> `server-audit-logger.ts` -> `consent-store.ts` -> `proxy.ts`.
* **Estimated Effort:** ~34 hours (Medium).

---

### PACKAGE 4: Patient UX, Accessibility, Multilingual i18n & Academic Documentation
* **Owner:** Member 4 (Prathmesh & Co-Lead)
* **Subsystem Description:** Owns patient-facing intake workflows, the 5-turn screening interview interface, multilingual localization (English/Hindi/Marathi), and comprehensive academic submission deliverables (survey paper, SRS, UML diagrams, presentation slides).
* **Assigned Directories & Files:**
  - `src/app/patient/assessment/*`
  - `src/app/patient/intake/*`
  - `src/app/patient/dashboard/*`
  - `src/components/patient/*` (Box breathing, Emergency SOS, Sensory grounding)
  - `src/lib/clinical/conversational-agent.ts`
  - `src/lib/clinical/crisis-detection.ts`
  - `src/lib/i18n/*` (`language-context.tsx`, `en.json`, `hi.json`, `mr.json`)
  - `docs/*` (Survey paper, compliance matrix, project report, presentation guide)
* **Key Tasks to Implement:**
  1. Refactor `patient/assessment/client.tsx` into modular child widgets (Task T-01).
  2. Add Speech Synthesis (TTS) so the screening agent speaks questions aloud (Feature #13).
  3. Finalize research/survey paper formatting for conference submission.
  4. Create formal academic diagrams (DFDs, UML Use Case, Sequence, Class diagrams) for the final project report.
* **Skills to Learn:** User Experience (UX) state machines, Accessibility standards (WCAG 2.2), Internationalization, Technical research writing and UML modeling.
* **Reading Path:** `conversational-agent.ts` -> `patient/assessment/client.tsx` -> `language-context.tsx` -> `docs/PROJECT_SUMMARY.md`.
* **Estimated Effort:** ~35 hours (Balanced between code and academic documentation).

---

### Cross-Review & Git Merge Strategy
* **Review Pairs:**
  - **Member 1 reviews Member 2:** Verifies that real-time video and DataChannels correctly transmit the telemetry payloads generated by the DSP engine.
  - **Member 3 reviews Member 4:** Verifies that patient intake and assessment pages strictly pass DPDP consent tokens and handle session cookies securely.
* **Merge Conflict Elimination:**
  - Package 1 edits exclusively in `src/lib/telemetry/` and Web Workers.
  - Package 2 edits exclusively in `src/app/clinical/` and `src/hooks/useWebRTC.ts`.
  - Package 3 edits exclusively in `src/lib/auth/`, `src/lib/dpdp/`, `src/app/api/`, and config files.
  - Package 4 edits exclusively in `src/app/patient/`, `src/lib/i18n/`, and `docs/`.
  - *Shared Interface Agreement:* Any changes to shared types in `src/lib/telemetry/cross-attention-fusion.ts` must be coordinated before modifying.

---

# PART J: SUMMARY TABLE, TOP 10 VIVA FIXES & PASTE-ABLE SUMMARY

---

### 1. Comprehensive Task & Defect Master Table

| Task ID | Title / Task Name | Module | Type | Severity | Effort (Hrs) | Dependencies | Suggested Owner |
| :---: | :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| **TSK-01** | Modularize `patient/assessment/client.tsx` into child widgets | Patient Assessment | Upgrade | Medium | 8 | None | Member 4 |
| **TSK-02** | Add free-tier TURN relay server configuration to WebRTC | WebRTC Video | Missing | High | 4 | None | Member 2 |
| **TSK-03** | Cache MediaPipe `.tflite` model files in CacheStorage/PWA | Vision Worker | Upgrade | Medium | 8 | None | Member 1 |
| **TSK-04** | Modularize `clinical/consult/[id]/client.tsx` | Clinical Consult | Upgrade | Medium | 6 | None | Member 2 |
| **TSK-05** | Setup Vercel staging deployment and connect live Firebase | DevOps / Cloud | Missing | High | 8 | Firebase Project | Member 3 |
| **TSK-06** | Run and capture Playwright E2E browser tests in CI | Testing | Missing | Medium | 6 | Staging deploy | Member 3 |
| **TSK-07** | Implement Web Speech Synthesis (TTS) for screening agent | Conversational Agent | New feature | Low | 6 | None | Member 4 |
| **TSK-08** | Implement PDF Clinical Record Export (`@react-pdf/renderer`) | Clinical Records | New feature | Medium | 8 | None | Member 2 |
| **TSK-09** | Build `/admin/benchmarks` ROC/Accuracy evaluation view | ML-AI / Research | New feature | Medium | 10 | TSK-10 | Member 1 |
| **TSK-10** | Run DAIC-WOZ benchmark script and record confusion matrices | ML-AI / Telemetry | Upgrade | Medium | 12 | Python env | Member 1 |
| **TSK-11** | Add interactive attention matrix heatmap to doctor HUD | Clinical HUD | New feature | Low | 8 | None | Member 2 |
| **TSK-12** | Create UML Diagrams (Use Case, Sequence, Class, DFD Level 0-2) | Academic Docs | Missing | High | 12 | None | Member 4 |
| **TSK-13** | Compile IEEE-standard SRS and Final Project Report chapters | Academic Docs | Missing | Critical | 20 | TSK-12 | Member 4 |
| **TSK-14** | Complete and format Survey Paper for conference submission | Academic Docs | Missing | Critical | 16 | None | Member 4 (Prathmesh)|
| **TSK-15** | Build 15-minute viva presentation slide deck and video demo | Presentation | Missing | High | 10 | Live server | All Members |

---

### 2. Top 10 Things to Fix Before the Viva Demonstration

1. **Verify Webpack Execution:** Always start the local demo using `node node_modules\next\dist\bin\next dev --webpack` to prevent Windows Turbopack symlink errors.
2. **Add TURN Server Relay to `useWebRTC.ts`:** Guarantees video calls connect even on strict college Wi-Fi firewalls.
3. **Keep Local Model Files Cached:** Ensure `public/models/` contains pre-downloaded `.tflite` models so no internet download is required during the live presentation.
4. **Prepare Demo Fallback Presets:** Utilize the demo patient records (`DEMO-PAT-99214`) in `command-menu.tsx` in case evaluator laptops do not have working webcams.
5. **Split Monolithic Client Files:** Break down `assessment/client.tsx` to ensure responsive rendering and zero UI freeze.
6. **Verify Audio Permissions in Browser:** Ensure Chrome has permissions enabled for `http://localhost:3000` before opening the demo in front of evaluators.
7. **Highlight the 153 Integration Tests:** Keep `npm run test:integration` ready to execute in the terminal to prove system reliability to technical evaluators.
8. **Demonstrate DPDP Statutory Rights:** Walk evaluators through the data export and consent withdrawal screen to prove legal engineering rigor.
9. **Showcase the YIN DSP Microbenchmark:** Run `vitest run tests/unit/telemetry/dsp-microbenchmark.test.ts` to prove sub-4ms real-time audio processing.
10. **Rehearse the 3-Minute Assessment Flow:** Practice the 5-turn screening interview so all team members can explain the acoustic jitter, facial Action Units, and attention weights confidently.

---

### 3. Paste-able Summary for Task Distribution (Under 1000 Words)

```markdown
# Praxis AI Platform: 4-Member Technical Task Distribution Summary

### Current System Status
- Architecture: Next.js 16 (React 19, TypeScript), Firebase Firestore, WebRTC P2P, MediaPipe Vision Web Workers, Web Audio API (YIN DSP).
- Progress: 82% development complete. Server runs cleanly on http://localhost:3000 with Webpack.
- Test Coverage: 239/239 passing tests (86 unit, 153 integration). DSP latency is 1.59ms. Zero unresolved TODOs.
- Compliance: Full DPDP Act 2023 consent, erasure, and SHA-256 audit log chaining implemented.

### Team Workload Breakdown

1. Member 1 (Lead Developer - AI, DSP & Computer Vision):
   - Scope: Owns all acoustic DSP, MediaPipe vision workers, and cross-attention tensor math.
   - Files: `src/lib/telemetry/*` (acoustic-analyzer, cross-attention-fusion, behavioral-kinesics), `src/workers/*`.
   - Key Deliverables: Cache MediaPipe model files locally for offline use (TSK-03); execute DAIC-WOZ benchmark script and record clinical accuracy metrics (TSK-10); build benchmark visualization screen (TSK-09).

2. Member 2 (Real-Time WebRTC, Video Consult & Clinical Portal):
   - Scope: Owns video streaming, signaling, clinician dashboard HUD, and automated SOAP documentation.
   - Files: `src/hooks/useWebRTC.ts`, `src/app/clinical/*`, `src/components/clinician/*`, `src/lib/telemetry/soap-generator.ts`.
   - Key Deliverables: Add free-tier TURN relay to `useWebRTC.ts` for reliable college Wi-Fi connectivity (TSK-02); refactor `clinical/consult/[id]/client.tsx` (TSK-04); add PDF clinical note export (TSK-08) and attention matrix HUD (TSK-11).

3. Member 3 (Backend Security, DPDP Compliance, Database & DevOps):
   - Scope: Owns authentication, RBAC, DPDP statutory rights, payment gateways, and cloud deployment.
   - Files: `src/lib/auth/*`, `src/lib/dpdp/*`, `src/lib/consent/*`, `src/lib/payments/*`, `src/lib/telemetry/server-audit-logger.ts`, `src/proxy.ts`, `firestore.rules`.
   - Key Deliverables: Deploy staging build to Vercel connected to live Firebase (TSK-05); automate Playwright E2E testing in CI (TSK-06); verify Razorpay sandbox webhook execution.

4. Member 4 (Prathmesh - Patient UX, i18n & Academic Documentation):
   - Scope: Owns patient intake, 5-turn assessment wizard, multilingual translations, survey paper, and final academic report.
   - Files: `src/app/patient/*`, `src/lib/clinical/conversational-agent.ts`, `src/lib/i18n/*`, `docs/*`.
   - Key Deliverables: Modularize `patient/assessment/client.tsx` (TSK-01); add speech synthesis voice prompts (TSK-07); finalize Survey Paper for publication (TSK-14); produce UML diagrams (TSK-12) and IEEE SRS / Final Report chapters (TSK-13).

### Key Execution Milestones
- Milestone 1 (Sprint 1): Component modularization (TSK-01, TSK-04) and WebRTC TURN setup (TSK-02).
- Milestone 2 (Sprint 2): Vercel staging deployment (TSK-05) and benchmark validation (TSK-10).
- Milestone 3 (Sprint 3): Complete final project report, UML diagrams, and survey paper submission (TSK-12, TSK-13, TSK-14).
- Milestone 4 (Viva Preparation): Slide deck and recorded backup demonstration video (TSK-15).
```
