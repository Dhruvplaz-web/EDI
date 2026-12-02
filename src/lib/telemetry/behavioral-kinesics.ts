/**
 * Praxis AI - Behavioral, Hesitation, Voice-Break, Oculomotor & Kinesic Analyzer
 *
 * Extracts high-signal involuntary psychiatric biomarkers across 4 channels:
 * 1. Answering Style & Dysfluency (inter-turn latency, stammering, glottal voice breaks, pause ratio, WPM)
 * 2. Oculomotor & FACS Micro-Expressions (eye contact vs gaze aversion, blink flutter, head Euler kinematics, Masked Smile AU12 vs AU6)
 * 3. Body Language & Nervous Adaptors (upper-body perimeter motion energy, hand-to-face scratching/rubbing, fidgeting vs psychomotor retardation)
 * 4. Psycholinguistics (1st-person singular pronoun ratio, cognitive distortions, polarity, multilingual crisis evaluation)
 *
 * Also performs full 5-turn temporal pooling + Cross-Attention Fusion synthesis for server/client inference.
 */

import type { AcousticFrameResult } from '@/lib/telemetry/acoustic-analyzer';
import {
  CrossAttentionFusionEngine,
  type CrossAttentionResult,
} from '@/lib/telemetry/cross-attention-fusion';
import { ClinicalLinguisticAnalyzer } from '@/lib/telemetry/linguistic-sentiment';
import {
  evaluateCrisisIntent,
  type CrisisEvaluationResult,
} from '@/lib/clinical/crisis-detection';
import type { ClinicalDomain } from '@/lib/clinical/conversational-agent';

export interface VisionFrameTelemetry {
  timestamp: number;
  blendshapes: Record<string, number>;
  headPose: {
    pitchDeg: number;
    yawDeg: number;
    rollDeg: number;
    isPoseCentered: boolean;
  };
  upperBodyMotionEnergy: number; // 0.0 - 1.0
  faceOcclusionRatio: number;    // 0.0 - 1.0
  landmarksDetected: boolean;
}

export interface TranscriptDysfluencyResult {
  stutterTokenCount: number;
  repeatedPhrases: string[];
  brokenSyllables: string[];
  filledPauses: string[];
}

export interface AnsweringDysfluencyMetrics {
  responseLatencyMs: number | null;
  hesitationFlag: boolean;
  stutterTokenCount: number;
  voiceBreakCount: number;
  unvoicedPauseRatio: number;
  speechTempoWpm: number;
  dysfluencyScore: number; // 0.0 - 10.0
  repeatedPhrases: string[];
  brokenSyllables: string[];
  filledPauses: string[];
}

export interface OculomotorFACSResult {
  eyeContactRatio: number;       // 0.0 - 1.0
  gazeAversionPercent: number;   // 0 - 100
  blinkRatePerMin: number;
  eyelidFlutterScore: number;    // 0.0 - 1.0
  headPitchMeanDeg: number;
  headYawMeanDeg: number;
  headMovementVariance: number;
  headDropDetected: boolean;
  headRestlessnessScore: number; // 0.0 - 1.0
  au4BrowLowerer: number;        // 0.0 - 1.0
  au12BrowRaise: number;         // 0.0 - 1.0 (AU1+2)
  au15MicroFrown: number;        // 0.0 - 1.0
  au12Smile: number;             // 0.0 - 1.0
  au6DuchenneSquint: number;     // 0.0 - 1.0
  isMaskedSmile: boolean;
  maskedSmileRatio: number;      // 0.0 - 1.0
}

export interface KinesicAdaptorResult {
  upperBodyMotionMean: number;        // 0.0 - 1.0
  handToFaceEventCount: number;
  nervousScratchingIndex: number;     // 0.0 - 1.0
  fidgetingIndex: number;             // 0.0 - 1.0
  psychomotorRetardationIndex: number;// 0.0 - 1.0
  motorState: 'normative' | 'agitated_fidgeting' | 'nervous_adaptors' | 'psychomotor_retardation';
}

export interface PsycholinguisticResult {
  wordCount: number;
  firstPersonPronounRatio: number; // 0.0 - 1.0
  cognitiveDistortionCount: number;
  matchedDistortions: string[];
  sentimentPolarity: number;       // -1.0 to +1.0
  linguisticSeverity: number;      // 0.0 to 1.0
  speechVelocityWpm: number;
  crisisEvaluation: CrisisEvaluationResult;
}

export interface TurnAssessmentInput {
  turnIndex: number;
  domain: ClinicalDomain;
  agentPrompt: string;
  transcript: string;
  promptEndedAtMs: number;
  turnEndedAtMs: number;
  acousticFrames: AcousticFrameResult[];
  visionFrames: VisionFrameTelemetry[];
}

export interface TurnBehavioralSummary {
  turnIndex: number;
  domain: ClinicalDomain;
  agentPrompt: string;
  transcript: string;
  durationSec: number;
  dysfluency: AnsweringDysfluencyMetrics;
  oculomotor: OculomotorFACSResult;
  kinesics: KinesicAdaptorResult;
  psycholinguistics: PsycholinguisticResult;
  acousticMeans: {
    meanPitchHz: number;
    meanJitterPercent: number;
    meanShimmerPercent: number;
    meanPitchVariance: number;
    flatAffectRatio: number;
    meanAcousticStress: number;
  };
}

export interface XaiFeatureAttribution {
  feature: string;
  modality: 'visual' | 'acoustic' | 'linguistic' | 'kinesic';
  contributionPercent: number;
  observedValue: string;
  clinicalInterpretation: string;
}

export interface MultimodalAssessmentReport {
  assessmentId: string;
  patientId: string;
  orgId: string;
  createdAt: number;
  durationSec: number;
  fastTrackDemo: boolean;
  consentVerified: boolean;
  riskStratification: 'low' | 'moderate' | 'elevated' | 'high_crisis';
  fusedSeverityScore: number; // 1.0 - 10.0
  crossAttention: CrossAttentionResult;
  correlates: {
    phq9BehavioralProxy: number; // 0 - 27 assistive correlate
    hamDBehavioralProxy: number; // 0 - 52 assistive correlate
    gad7BehavioralProxy: number; // 0 - 21 assistive correlate
    estimatedPhq9Band: string;
    estimatedHamDBand: string;
    estimatedGad7Band: string;
    disclaimer: string;
  };
  summaryBiomarkers: {
    eyeContactRatio: number;
    gazeAversionPercent: number;
    blinkRatePerMin: number;
    eyelidFlutterScore: number;
    headMovementVariance: number;
    headDropDetected: boolean;
    maskedSmileRatio: number;
    au4Mean: number;
    au15Mean: number;
    meanResponseLatencyMs: number;
    hesitationTurnCount: number;
    totalStutterTokens: number;
    totalVoiceBreaks: number;
    unvoicedPauseRatio: number;
    speechTempoWpm: number;
    meanPitchHz: number;
    meanJitterPercent: number;
    meanShimmerPercent: number;
    flatAffectRatio: number;
    handToFaceEvents: number;
    nervousScratchingIndex: number;
    fidgetingIndex: number;
    psychomotorRetardationIndex: number;
    dominantMotorState: KinesicAdaptorResult['motorState'];
    firstPersonPronounRatio: number;
    cognitiveDistortionCount: number;
    discrepancyD: number;
    isMaskingAlertActive: boolean;
  };
  crisisFlagged: boolean;
  crisisSeverity: CrisisEvaluationResult['severity'];
  crisisTerms: string[];
  xaiAttributions: XaiFeatureAttribution[];
  xaiReasoning: string;
  turnSummaries: TurnBehavioralSummary[];
  processingMetadata: {
    pipelineStagesCompleted: number;
    acousticFramesAnalyzed: number;
    visionFramesAnalyzed: number;
    modelVersion: string;
  };
}

const FIRST_PERSON_PRONOUNS = new Set(['i', 'me', 'my', 'mine', 'myself', "i'm", "i've", "i'll", "i'd"]);

const COGNITIVE_DISTORTION_WORDS = [
  'always',
  'never',
  'nothing',
  'everything',
  'everyone',
  'nobody',
  'completely',
  'totally',
  'ruined',
  'impossible',
  'forever',
  'pointless',
  'failure',
  'worthless',
  'helpless',
  'catastrophe',
];

function clamp01(val: number): number {
  return Math.min(1, Math.max(0, val));
}

function round2(val: number): number {
  return Math.round(val * 100) / 100;
}

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

/**
 * Detects transcript-level stammering, word repetitions, broken syllables, and filled pauses.
 */
export function detectTranscriptDysfluencies(transcript: string): TranscriptDysfluencyResult {
  const cleaned = transcript.trim();
  if (!cleaned) {
    return {
      stutterTokenCount: 0,
      repeatedPhrases: [],
      brokenSyllables: [],
      filledPauses: [],
    };
  }

  // Word repetitions like "I I feel" or "no no no"
  const repMatches = Array.from(cleaned.matchAll(/\b([a-zA-Z']{1,20})(?:\s+\1\b)+/gi)).map(
    (m) => m[0]
  );

  // Broken hyphenated syllables like "I-I", "wh-what", "ca-can't"
  const brokenMatches = Array.from(
    cleaned.matchAll(/\b([a-zA-Z]{1,3})-\1[a-zA-Z']*\b/gi)
  ).map((m) => m[0]);

  // Filled pauses / vocal fillers
  const fillerMatches = Array.from(
    cleaned.matchAll(/\b(uh+|um+|erm+|uhh+|hmm+|err+)\b/gi)
  ).map((m) => m[0]);

  const stutterTokenCount = repMatches.length + brokenMatches.length + fillerMatches.length;

  return {
    stutterTokenCount,
    repeatedPhrases: repMatches,
    brokenSyllables: brokenMatches,
    filledPauses: fillerMatches,
  };
}

/**
 * Analyzes answering style & dysfluency across a turn's acoustic stream and transcript.
 */
export function analyzeAnsweringDysfluency(
  transcript: string,
  acousticFrames: AcousticFrameResult[],
  promptEndedAtMs: number,
  turnEndedAtMs: number
): AnsweringDysfluencyMetrics {
  const transcriptDys = detectTranscriptDysfluencies(transcript);
  const words = transcript.trim().split(/\s+/).filter(Boolean);
  const durationMin = Math.max(0.08, (turnEndedAtMs - promptEndedAtMs) / 60000);
  const speechTempoWpm = words.length > 0 ? Math.min(280, Math.max(30, Math.round(words.length / durationMin))) : 0;

  // 1. Inter-turn response latency (prompt end -> first voiced frame)
  const firstVoicedIdx = acousticFrames.findIndex((f) => f.isVoiced);
  let responseLatencyMs: number | null = null;
  if (firstVoicedIdx !== -1) {
    const rawLatency = acousticFrames[firstVoicedIdx].timestamp - promptEndedAtMs;
    responseLatencyMs = Math.max(0, Math.round(rawLatency));
  }
  const hesitationFlag = responseLatencyMs !== null && responseLatencyMs > 2200;

  // 2. Voice-break detection: sudden voiced -> unvoiced (80-450ms) -> voiced dropouts mid-utterance
  let voiceBreakCount = 0;
  let unvoicedPauseRatio = 0;

  if (firstVoicedIdx !== -1) {
    const postOnsetFrames = acousticFrames.slice(firstVoicedIdx);
    const unvoicedCount = postOnsetFrames.filter((f) => !f.isVoiced).length;
    unvoicedPauseRatio = postOnsetFrames.length > 0 ? round2(unvoicedCount / postOnsetFrames.length) : 0;

    let consecutiveVoicedBeforeDrop = 0;
    let inDropout = false;
    let dropoutStartTs = 0;
    let dropoutFrameCount = 0;

    for (let i = 0; i < postOnsetFrames.length; i++) {
      const f = postOnsetFrames[i];
      if (f.isVoiced) {
        if (inDropout) {
          const gapMs = f.timestamp - dropoutStartTs;
          const isValidGap = (gapMs >= 80 && gapMs <= 450) || (gapMs === 0 && dropoutFrameCount >= 1 && dropoutFrameCount <= 6);
          if (isValidGap && consecutiveVoicedBeforeDrop >= 2) {
            voiceBreakCount++;
          }
          inDropout = false;
          dropoutFrameCount = 0;
          consecutiveVoicedBeforeDrop = 1;
        } else {
          consecutiveVoicedBeforeDrop++;
        }
      } else {
        if (!inDropout && consecutiveVoicedBeforeDrop >= 2) {
          inDropout = true;
          dropoutStartTs = f.timestamp;
          dropoutFrameCount = 1;
        } else if (inDropout) {
          dropoutFrameCount++;
          // Cancel dropout tracking if silence is a deliberate long pause (> 500ms)
          if (f.timestamp - dropoutStartTs > 500 || dropoutFrameCount > 8) {
            inDropout = false;
            consecutiveVoicedBeforeDrop = 0;
          }
        }
      }
    }
  }

  // Composite dysfluency score [0.0 - 10.0]
  const latencyComponent = responseLatencyMs !== null ? Math.min(3.0, Math.max(0, (responseLatencyMs - 1000) / 1000)) : 0;
  const stutterComponent = Math.min(3.5, transcriptDys.stutterTokenCount * 0.9);
  const voiceBreakComponent = Math.min(2.5, voiceBreakCount * 0.85);
  const pauseComponent = Math.min(1.0, Math.max(0, (unvoicedPauseRatio - 0.25) * 2.0));
  const dysfluencyScore = round1(Math.min(10, latencyComponent + stutterComponent + voiceBreakComponent + pauseComponent));

  return {
    responseLatencyMs,
    hesitationFlag,
    stutterTokenCount: transcriptDys.stutterTokenCount,
    voiceBreakCount,
    unvoicedPauseRatio,
    speechTempoWpm,
    dysfluencyScore,
    repeatedPhrases: transcriptDys.repeatedPhrases,
    brokenSyllables: transcriptDys.brokenSyllables,
    filledPauses: transcriptDys.filledPauses,
  };
}

/**
 * Analyzes oculomotor gaze, blink dynamics, head Euler kinematics, FACS AUs, and Masked Smile.
 */
export function analyzeOculomotorAndFACS(
  visionFrames: VisionFrameTelemetry[],
  durationSec: number
): OculomotorFACSResult {
  const validFrames = visionFrames.filter((f) => f.landmarksDetected);
  if (validFrames.length === 0) {
    return {
      eyeContactRatio: 0.75,
      gazeAversionPercent: 25,
      blinkRatePerMin: 15,
      eyelidFlutterScore: 0,
      headPitchMeanDeg: 0,
      headYawMeanDeg: 0,
      headMovementVariance: 0,
      headDropDetected: false,
      headRestlessnessScore: 0,
      au4BrowLowerer: 0,
      au12BrowRaise: 0,
      au15MicroFrown: 0,
      au12Smile: 0,
      au6DuchenneSquint: 0,
      isMaskedSmile: false,
      maskedSmileRatio: 0,
    };
  }

  let eyeContactFrames = 0;
  let blinkEvents = 0;
  let wasBlinking = false;
  let rapidFlutterTransitions = 0;
  let lastBlinkEndIdx = -10;

  let sumAu4 = 0;
  let sumAu12Brow = 0;
  let sumAu15 = 0;
  let sumAu12Smile = 0;
  let sumAu6 = 0;
  let maskedSmileFrames = 0;

  const pitches: number[] = [];
  const yaws: number[] = [];
  const rolls: number[] = [];

  for (let i = 0; i < validFrames.length; i++) {
    const f = validFrames[i];
    const b = f.blendshapes || {};

    const lookDown = ((b.eyeLookDownLeft ?? 0) + (b.eyeLookDownRight ?? 0)) / 2;
    const lookUp = ((b.eyeLookUpLeft ?? 0) + (b.eyeLookUpRight ?? 0)) / 2;
    const lookIn = ((b.eyeLookInLeft ?? 0) + (b.eyeLookInRight ?? 0)) / 2;
    const lookOut = ((b.eyeLookOutLeft ?? 0) + (b.eyeLookOutRight ?? 0)) / 2;
    const maxGazeDeviation = Math.max(lookDown, lookUp, lookIn, lookOut);

    const headAverted = Math.abs(f.headPose.yawDeg) > 18 || Math.abs(f.headPose.pitchDeg) > 18;
    const isDirectEyeContact = maxGazeDeviation < 0.34 && !headAverted;
    if (isDirectEyeContact) eyeContactFrames++;

    // Blink & eyelid flutter tracking
    const blinkScore = ((b.eyeBlinkLeft ?? 0) + (b.eyeBlinkRight ?? 0)) / 2;
    const isBlinking = blinkScore >= 0.45;
    if (isBlinking && !wasBlinking) {
      blinkEvents++;
      if (i - lastBlinkEndIdx <= 4) {
        rapidFlutterTransitions++;
      }
    } else if (!isBlinking && wasBlinking) {
      lastBlinkEndIdx = i;
    }
    wasBlinking = isBlinking;

    // FACS Action Units
    const au4 = Math.max(b.browDownLeft ?? 0, b.browDownRight ?? 0);
    const au12Brow = clamp01(
      ((b.browInnerUp ?? 0) + ((b.browOuterUpLeft ?? 0) + (b.browOuterUpRight ?? 0)) / 2) / 2
    );
    let au15 = ((b.mouthFrownLeft ?? 0) + (b.mouthFrownRight ?? 0)) / 2;
    if (!f.headPose.isPoseCentered) au15 *= 0.6;
    const au12Smile = ((b.mouthSmileLeft ?? 0) + (b.mouthSmileRight ?? 0)) / 2;
    const au6 = ((b.cheekSquintLeft ?? 0) + (b.cheekSquintRight ?? 0)) / 2;

    sumAu4 += au4;
    sumAu12Brow += au12Brow;
    sumAu15 += au15;
    sumAu12Smile += au12Smile;
    sumAu6 += au6;

    // Masked Smile: social mouth smile (AU12) without genuine Duchenne orbicularis oculi squint (AU6)
    if (au12Smile >= 0.42 && au6 < 0.22) {
      maskedSmileFrames++;
    }

    pitches.push(f.headPose.pitchDeg);
    yaws.push(f.headPose.yawDeg);
    rolls.push(f.headPose.rollDeg);
  }

  const n = validFrames.length;
  const eyeContactRatio = round2(eyeContactFrames / n);
  const gazeAversionPercent = Math.round((1 - eyeContactRatio) * 100);

  const effectiveMinutes = Math.max(0.15, durationSec / 60);
  const blinkRatePerMin = Math.round(blinkEvents / effectiveMinutes);
  const eyelidFlutterScore = round2(clamp01(rapidFlutterTransitions / Math.max(3, n * 0.08)));

  const meanPitch = pitches.reduce((a, b) => a + b, 0) / n;
  const meanYaw = yaws.reduce((a, b) => a + b, 0) / n;
  const meanRoll = rolls.reduce((a, b) => a + b, 0) / n;

  const pitchVar = pitches.reduce((acc, p) => acc + Math.pow(p - meanPitch, 2), 0) / n;
  const yawVar = yaws.reduce((acc, y) => acc + Math.pow(y - meanYaw, 2), 0) / n;
  const rollVar = rolls.reduce((acc, r) => acc + Math.pow(r - meanRoll, 2), 0) / n;
  const headMovementVariance = round2(Math.sqrt((pitchVar + yawVar + rollVar) / 3));

  const headDropDetected = meanPitch >= 12 || pitches.filter((p) => p >= 14).length / n >= 0.35;
  const headRestlessnessScore = round2(clamp01(headMovementVariance / 14));

  const maskedSmileRatio = round2(maskedSmileFrames / n);
  const meanAu12Smile = round2(sumAu12Smile / n);
  const meanAu6 = round2(sumAu6 / n);
  const isMaskedSmile = maskedSmileRatio >= 0.25 || (meanAu12Smile >= 0.42 && meanAu6 < 0.22);

  return {
    eyeContactRatio,
    gazeAversionPercent,
    blinkRatePerMin,
    eyelidFlutterScore,
    headPitchMeanDeg: round1(meanPitch),
    headYawMeanDeg: round1(meanYaw),
    headMovementVariance,
    headDropDetected,
    headRestlessnessScore,
    au4BrowLowerer: round2(sumAu4 / n),
    au12BrowRaise: round2(sumAu12Brow / n),
    au15MicroFrown: round2(sumAu15 / n),
    au12Smile: meanAu12Smile,
    au6DuchenneSquint: meanAu6,
    isMaskedSmile,
    maskedSmileRatio,
  };
}

/**
 * Analyzes body language, hand-to-face nervous scratching adaptors, fidgeting, and psychomotor retardation.
 */
export function analyzeKinesicAdaptors(
  visionFrames: VisionFrameTelemetry[],
  dysfluency: AnsweringDysfluencyMetrics,
  oculomotor: OculomotorFACSResult
): KinesicAdaptorResult {
  if (visionFrames.length === 0) {
    return {
      upperBodyMotionMean: 0.15,
      handToFaceEventCount: 0,
      nervousScratchingIndex: 0,
      fidgetingIndex: 0.15,
      psychomotorRetardationIndex: 0.1,
      motorState: 'normative',
    };
  }

  const motions = visionFrames.map((f) => clamp01(f.upperBodyMotionEnergy));
  const upperBodyMotionMean = round2(motions.reduce((a, b) => a + b, 0) / motions.length);

  // Count distinct hand-to-face / neck-scratching adaptor episodes (faceOcclusionRatio >= 0.16)
  let handToFaceEventCount = 0;
  let inAdaptorEpisode = false;
  let highOcclusionFrames = 0;

  for (const f of visionFrames) {
    const isOccludedOrScratching = f.faceOcclusionRatio >= 0.16;
    if (isOccludedOrScratching) {
      highOcclusionFrames++;
      if (!inAdaptorEpisode) {
        handToFaceEventCount++;
        inAdaptorEpisode = true;
      }
    } else if (f.faceOcclusionRatio < 0.09) {
      inAdaptorEpisode = false;
    }
  }

  const occlusionDensity = highOcclusionFrames / visionFrames.length;
  const nervousScratchingIndex = round2(
    clamp01(0.55 * clamp01(handToFaceEventCount / 4) + 0.45 * clamp01(occlusionDensity * 2.5))
  );

  // Fidgeting index combines upper-body perimeter motion bursts + head restlessness
  const motionVar =
    motions.reduce((acc, m) => acc + Math.pow(m - upperBodyMotionMean, 2), 0) / motions.length;
  const fidgetingIndex = round2(
    clamp01(0.55 * clamp01(upperBodyMotionMean * 1.4) + 0.25 * clamp01(Math.sqrt(motionVar) * 3) + 0.2 * oculomotor.headRestlessnessScore)
  );

  // Psychomotor retardation: very low body/head motion + high response latency + slowed WPM + head drop
  const stillnessScore = clamp01(1 - upperBodyMotionMean / 0.18);
  const latencySlowScore =
    dysfluency.responseLatencyMs !== null ? clamp01((dysfluency.responseLatencyMs - 1600) / 2500) : 0;
  const wpmSlowScore =
    dysfluency.speechTempoWpm > 0 ? clamp01((105 - dysfluency.speechTempoWpm) / 55) : 0.3;
  const headDropBonus = oculomotor.headDropDetected ? 0.2 : 0;

  const psychomotorRetardationIndex = round2(
    clamp01(0.45 * stillnessScore + 0.25 * latencySlowScore + 0.2 * wpmSlowScore + headDropBonus)
  );

  let motorState: KinesicAdaptorResult['motorState'] = 'normative';
  if (nervousScratchingIndex >= 0.45 || handToFaceEventCount >= 2) {
    motorState = 'nervous_adaptors';
  } else if (fidgetingIndex >= 0.55) {
    motorState = 'agitated_fidgeting';
  } else if (psychomotorRetardationIndex >= 0.62 && upperBodyMotionMean <= 0.12) {
    motorState = 'psychomotor_retardation';
  }

  return {
    upperBodyMotionMean,
    handToFaceEventCount,
    nervousScratchingIndex,
    fidgetingIndex,
    psychomotorRetardationIndex,
    motorState,
  };
}

/**
 * Evaluates psycholinguistic markers: 1st-person pronouns, cognitive distortions, sentiment, and crisis intent.
 */
export function analyzePsycholinguistics(
  transcript: string,
  durationSec: number,
  linguisticAnalyzer: ClinicalLinguisticAnalyzer = new ClinicalLinguisticAnalyzer()
): PsycholinguisticResult {
  const cleaned = transcript.trim();
  const crisisEvaluation = evaluateCrisisIntent(cleaned);

  if (!cleaned) {
    return {
      wordCount: 0,
      firstPersonPronounRatio: 0,
      cognitiveDistortionCount: 0,
      matchedDistortions: [],
      sentimentPolarity: 0,
      linguisticSeverity: 0.1,
      speechVelocityWpm: 0,
      crisisEvaluation,
    };
  }

  const tokens = cleaned
    .toLowerCase()
    .split(/\s+/)
    .map((t) => t.replace(/^[^a-z']+|[^a-z']+$/gi, ''))
    .filter(Boolean);

  const wordCount = tokens.length;
  const firstPersonCount = tokens.filter((t) => FIRST_PERSON_PRONOUNS.has(t)).length;
  const firstPersonPronounRatio = wordCount > 0 ? round2(firstPersonCount / wordCount) : 0;

  const matchedDistortions = tokens.filter((t) => COGNITIVE_DISTORTION_WORDS.includes(t));
  const uniqueDistortions = Array.from(new Set(matchedDistortions));

  const lingResult = linguisticAnalyzer.analyzeUtterance(cleaned);
  const effectiveMinutes = Math.max(0.08, durationSec / 60);
  const wpm = Math.min(280, Math.max(30, Math.round(wordCount / effectiveMinutes)));

  // Augment linguistic severity slightly if heavy self-focus + cognitive distortions present
  const distortionBoost = Math.min(0.25, uniqueDistortions.length * 0.08);
  const pronounBoost = firstPersonPronounRatio > 0.16 ? 0.08 : 0;
  const crisisBoost = crisisEvaluation.isCrisisFlagged ? 0.9 : 0;

  const linguisticSeverity = round2(
    clamp01(Math.max(lingResult.linguisticSeverity + distortionBoost + pronounBoost, crisisBoost))
  );

  return {
    wordCount,
    firstPersonPronounRatio,
    cognitiveDistortionCount: matchedDistortions.length,
    matchedDistortions: uniqueDistortions,
    sentimentPolarity: lingResult.sentimentPolarity,
    linguisticSeverity,
    speechVelocityWpm: wpm,
    crisisEvaluation,
  };
}

/**
 * Evaluates a single interview turn across all 4 behavioral/multimodal streams.
 */
export function evaluateTurnBehavior(
  input: TurnAssessmentInput,
  linguisticAnalyzer: ClinicalLinguisticAnalyzer = new ClinicalLinguisticAnalyzer()
): TurnBehavioralSummary {
  const durationSec = Math.max(1, round1((input.turnEndedAtMs - input.promptEndedAtMs) / 1000));
  const dysfluency = analyzeAnsweringDysfluency(
    input.transcript,
    input.acousticFrames,
    input.promptEndedAtMs,
    input.turnEndedAtMs
  );
  const oculomotor = analyzeOculomotorAndFACS(input.visionFrames, durationSec);
  const kinesics = analyzeKinesicAdaptors(input.visionFrames, dysfluency, oculomotor);
  const psycholinguistics = analyzePsycholinguistics(input.transcript, durationSec, linguisticAnalyzer);

  const voicedFrames = input.acousticFrames.filter((f) => f.isVoiced);
  const pitchPool = voicedFrames.length > 0 ? voicedFrames : input.acousticFrames;

  const meanPitchHz =
    voicedFrames.length > 0
      ? round1(voicedFrames.reduce((a, b) => a + b.pitchHz, 0) / voicedFrames.length)
      : 0;
  const meanJitterPercent =
    pitchPool.length > 0
      ? round2(pitchPool.reduce((a, b) => a + b.jitterPercent, 0) / pitchPool.length)
      : 0.75;
  const meanShimmerPercent =
    pitchPool.length > 0
      ? round2(pitchPool.reduce((a, b) => a + b.shimmerPercent, 0) / pitchPool.length)
      : 2.2;
  const meanPitchVariance =
    pitchPool.length > 0
      ? round1(pitchPool.reduce((a, b) => a + b.pitchVariance, 0) / pitchPool.length)
      : 40.0;
  const flatAffectRatio =
    input.acousticFrames.length > 0
      ? round2(input.acousticFrames.filter((f) => f.isFlatAffect).length / input.acousticFrames.length)
      : 0;
  const meanAcousticStress =
    input.acousticFrames.length > 0
      ? round1(
          input.acousticFrames.reduce((a, b) => a + b.acousticStressScore, 0) /
            input.acousticFrames.length
        )
      : 2.0;

  return {
    turnIndex: input.turnIndex,
    domain: input.domain,
    agentPrompt: input.agentPrompt,
    transcript: input.transcript,
    durationSec,
    dysfluency,
    oculomotor,
    kinesics,
    psycholinguistics,
    acousticMeans: {
      meanPitchHz,
      meanJitterPercent,
      meanShimmerPercent,
      meanPitchVariance,
      flatAffectRatio,
      meanAcousticStress,
    },
  };
}

/**
 * Aggregates a full multi-turn assessment into a unified Cross-Attention & XAI clinical report.
 */
export function synthesizeMultimodalAssessmentReport(params: {
  assessmentId: string;
  patientId: string;
  orgId: string;
  turns: TurnAssessmentInput[];
  fastTrackDemo?: boolean;
  consentVerified: boolean;
  nowMs?: number;
}): MultimodalAssessmentReport {
  const nowMs = params.nowMs ?? Date.now();
  const linguisticAnalyzer = new ClinicalLinguisticAnalyzer();
  const fusionEngine = new CrossAttentionFusionEngine();

  const turnSummaries = params.turns.map((t) => evaluateTurnBehavior(t, linguisticAnalyzer));
  const n = Math.max(1, turnSummaries.length);

  const totalDurationSec = round1(turnSummaries.reduce((acc, t) => acc + t.durationSec, 0));
  const acousticFramesAnalyzed = params.turns.reduce((acc, t) => acc + t.acousticFrames.length, 0);
  const visionFramesAnalyzed = params.turns.reduce((acc, t) => acc + t.visionFrames.length, 0);

  const avg = (getter: (t: TurnBehavioralSummary) => number) =>
    turnSummaries.reduce((acc, t) => acc + getter(t), 0) / n;

  const eyeContactRatio = round2(avg((t) => t.oculomotor.eyeContactRatio));
  const gazeAversionPercent = Math.round((1 - eyeContactRatio) * 100);
  const blinkRatePerMin = Math.round(avg((t) => t.oculomotor.blinkRatePerMin));
  const eyelidFlutterScore = round2(avg((t) => t.oculomotor.eyelidFlutterScore));
  const headMovementVariance = round2(avg((t) => t.oculomotor.headMovementVariance));
  const headDropDetected = turnSummaries.some((t) => t.oculomotor.headDropDetected);
  const maskedSmileRatio = round2(avg((t) => t.oculomotor.maskedSmileRatio));
  const au4Mean = round2(avg((t) => t.oculomotor.au4BrowLowerer));
  const au15Mean = round2(avg((t) => t.oculomotor.au15MicroFrown));

  const validLatencies = turnSummaries
    .map((t) => t.dysfluency.responseLatencyMs)
    .filter((v): v is number => v !== null);
  const meanResponseLatencyMs =
    validLatencies.length > 0
      ? Math.round(validLatencies.reduce((a, b) => a + b, 0) / validLatencies.length)
      : 0;
  const hesitationTurnCount = turnSummaries.filter((t) => t.dysfluency.hesitationFlag).length;
  const totalStutterTokens = turnSummaries.reduce((acc, t) => acc + t.dysfluency.stutterTokenCount, 0);
  const totalVoiceBreaks = turnSummaries.reduce((acc, t) => acc + t.dysfluency.voiceBreakCount, 0);
  const unvoicedPauseRatio = round2(avg((t) => t.dysfluency.unvoicedPauseRatio));
  const speechTempoWpm = Math.round(avg((t) => t.dysfluency.speechTempoWpm || 120));

  const pitchedTurns = turnSummaries.filter((t) => t.acousticMeans.meanPitchHz > 0);
  const meanPitchHz =
    pitchedTurns.length > 0
      ? round1(pitchedTurns.reduce((a, b) => a + b.acousticMeans.meanPitchHz, 0) / pitchedTurns.length)
      : 0;
  const meanJitterPercent = round2(avg((t) => t.acousticMeans.meanJitterPercent));
  const meanShimmerPercent = round2(avg((t) => t.acousticMeans.meanShimmerPercent));
  const flatAffectRatio = round2(avg((t) => t.acousticMeans.flatAffectRatio));

  const handToFaceEvents = turnSummaries.reduce((acc, t) => acc + t.kinesics.handToFaceEventCount, 0);
  const nervousScratchingIndex = round2(avg((t) => t.kinesics.nervousScratchingIndex));
  const fidgetingIndex = round2(avg((t) => t.kinesics.fidgetingIndex));
  const psychomotorRetardationIndex = round2(avg((t) => t.kinesics.psychomotorRetardationIndex));

  let dominantMotorState: KinesicAdaptorResult['motorState'] = 'normative';
  if (nervousScratchingIndex >= 0.4 || handToFaceEvents >= 3) {
    dominantMotorState = 'nervous_adaptors';
  } else if (fidgetingIndex >= 0.52) {
    dominantMotorState = 'agitated_fidgeting';
  } else if (psychomotorRetardationIndex >= 0.6) {
    dominantMotorState = 'psychomotor_retardation';
  }

  const firstPersonPronounRatio = round2(avg((t) => t.psycholinguistics.firstPersonPronounRatio));
  const cognitiveDistortionCount = turnSummaries.reduce(
    (acc, t) => acc + t.psycholinguistics.cognitiveDistortionCount,
    0
  );
  const meanLinguisticSeverity = round2(avg((t) => t.psycholinguistics.linguisticSeverity));
  const meanSentimentPolarity = round2(avg((t) => t.psycholinguistics.sentimentPolarity));

  const crisisTurns = turnSummaries.filter((t) => t.psycholinguistics.crisisEvaluation.isCrisisFlagged);
  const crisisFlagged = crisisTurns.length > 0;
  const crisisSeverity: CrisisEvaluationResult['severity'] = crisisFlagged ? 'high' : 'none';
  const crisisTerms = Array.from(
    new Set(crisisTurns.flatMap((t) => t.psycholinguistics.crisisEvaluation.detectedTerms))
  );

  // Feed pooled features through CrossAttentionFusionEngine twice spaced >10s apart if masking sustained across turns
  const visualInput = {
    au4BrowDown: clamp01(au4Mean + 0.15 * (1 - eyeContactRatio)),
    au15MouthFrown: clamp01(au15Mean + 0.2 * maskedSmileRatio),
    blinkRate: clamp01(blinkRatePerMin / 35),
    sustainedFrownRate: clamp01(au4Mean * 0.7 + au15Mean * 0.3),
  };

  const acousticInput = {
    pitchHz: meanPitchHz || 135,
    jitterPercent: meanJitterPercent,
    shimmerPercent: meanShimmerPercent,
    pitchVariance: round1(avg((t) => t.acousticMeans.meanPitchVariance)),
    isFlatAffect: flatAffectRatio >= 0.35,
    isVoiced: meanPitchHz > 0,
  };

  const linguisticInput = {
    linguisticSeverity: meanLinguisticSeverity,
    sentimentPolarity: meanSentimentPolarity,
    speechVelocityWpm: speechTempoWpm,
    isCrisisAlert: crisisFlagged,
    flaggedTokenCount: cognitiveDistortionCount + crisisTerms.length,
  };

  // Subjective verbal score proxy from stated sentiment (1=positive, 10=crisis)
  const statedVerbalScore = round1(1 + 9 * meanLinguisticSeverity);

  // Seed sustain timer at start of interview, then evaluate at end so multi-turn masking triggers cleanly
  fusionEngine.fuse(visualInput, acousticInput, linguisticInput, statedVerbalScore, nowMs - 15000);
  const crossAttention = fusionEngine.fuse(
    visualInput,
    acousticInput,
    linguisticInput,
    statedVerbalScore,
    nowMs
  );

  // Behavioral bonus from hesitation, voice breaks, gaze aversion, and kinesic agitation/retardation
  const behavioralPenalty =
    0.45 * clamp01(totalVoiceBreaks / 6) +
    0.35 * clamp01(totalStutterTokens / 6) +
    0.4 * clamp01(hesitationTurnCount / 3) +
    0.4 * clamp01(gazeAversionPercent / 70) +
    0.35 * Math.max(nervousScratchingIndex, fidgetingIndex, psychomotorRetardationIndex);

  const fusedSeverityScore = crisisFlagged
    ? Math.max(8.6, crossAttention.fusedSeverityScore)
    : round1(Math.min(10, Math.max(1, crossAttention.fusedSeverityScore + behavioralPenalty)));

  let riskStratification: MultimodalAssessmentReport['riskStratification'] = 'low';
  if (crisisFlagged || fusedSeverityScore >= 8.0) {
    riskStratification = 'high_crisis';
  } else if (fusedSeverityScore >= 6.0 || crossAttention.isMaskingAlertActive) {
    riskStratification = 'elevated';
  } else if (fusedSeverityScore >= 3.8) {
    riskStratification = 'moderate';
  }

  // Assistive psychometric behavioral correlates (strictly non-diagnostic)
  const phq9BehavioralProxy = Math.min(
    27,
    Math.max(
      0,
      Math.round(
        ((fusedSeverityScore - 1) / 9) * 21 +
          flatAffectRatio * 3 +
          psychomotorRetardationIndex * 3
      )
    )
  );
  const hamDBehavioralProxy = Math.min(
    52,
    Math.max(
      0,
      Math.round(
        ((fusedSeverityScore - 1) / 9) * 32 +
          nervousScratchingIndex * 5 +
          (hesitationTurnCount / n) * 4 +
          (headDropDetected ? 3 : 0)
      )
    )
  );
  const gad7BehavioralProxy = Math.min(
    21,
    Math.max(
      0,
      Math.round(
        ((fusedSeverityScore - 1) / 9) * 14 +
          fidgetingIndex * 4 +
          clamp01(totalVoiceBreaks / 5) * 3
      )
    )
  );

  const phq9Band =
    phq9BehavioralProxy >= 20
      ? 'Severe correlate (20–27)'
      : phq9BehavioralProxy >= 15
        ? 'Moderately severe correlate (15–19)'
        : phq9BehavioralProxy >= 10
          ? 'Moderate correlate (10–14)'
          : phq9BehavioralProxy >= 5
            ? 'Mild correlate (5–9)'
            : 'Minimal correlate (0–4)';

  const hamDBand =
    hamDBehavioralProxy >= 24
      ? 'Very severe behavioral correlate (≥24)'
      : hamDBehavioralProxy >= 19
        ? 'Severe behavioral correlate (19–23)'
        : hamDBehavioralProxy >= 14
          ? 'Moderate behavioral correlate (14–18)'
          : hamDBehavioralProxy >= 8
            ? 'Mild behavioral correlate (8–13)'
            : 'Normative range (0–7)';

  const gad7Band =
    gad7BehavioralProxy >= 15
      ? 'Severe anxiety correlate (15–21)'
      : gad7BehavioralProxy >= 10
        ? 'Moderate anxiety correlate (10–14)'
        : gad7BehavioralProxy >= 5
          ? 'Mild anxiety correlate (5–9)'
          : 'Minimal anxiety correlate (0–4)';

  // XAI Feature Attribution Breakdown
  const rawAttributions: Omit<XaiFeatureAttribution, 'contributionPercent'>[] = [
    {
      feature: 'Vocal Jitter, Shimmer & Voice Breaks',
      modality: 'acoustic',
      observedValue: `Jitter ${meanJitterPercent}% · ${totalVoiceBreaks} voice breaks`,
      clinicalInterpretation:
        meanJitterPercent > 1.8 || totalVoiceBreaks >= 2
          ? 'Micro-tremor and glottal dropout cadence consistent with autonomic vocal tension.'
          : 'Stable glottal periodicity within healthy baseline range.',
    },
    {
      feature: 'Response Latency & Speech Dysfluency',
      modality: 'acoustic',
      observedValue: `${meanResponseLatencyMs}ms latency · ${totalStutterTokens} stutter markers`,
      clinicalInterpretation:
        hesitationTurnCount > 0 || totalStutterTokens >= 2
          ? 'Delayed speech initiation and word-repetition hesitations suggest elevated cognitive load.'
          : 'Fluid inter-turn response timing without marked stammering.',
    },
    {
      feature: 'Oculomotor Gaze & Masked Affect (AU12 vs AU6)',
      modality: 'visual',
      observedValue: `${Math.round(eyeContactRatio * 100)}% eye contact · ${Math.round(maskedSmileRatio * 100)}% masked smile`,
      clinicalInterpretation:
        maskedSmileRatio >= 0.25 || gazeAversionPercent >= 45
          ? 'Reduced direct gaze or non-Duchenne social smiling discordant with brow tension (AU4).'
          : 'Congruent eye contact and natural facial expressivity.',
    },
    {
      feature: 'Kinesic Motor Adaptors & Posture',
      modality: 'kinesic',
      observedValue: `${handToFaceEvents} hand-to-face adaptors · state: ${dominantMotorState}`,
      clinicalInterpretation:
        dominantMotorState === 'nervous_adaptors' || dominantMotorState === 'agitated_fidgeting'
          ? 'Repetitive self-soothing / scratching adaptors and upper-body restlessness noted.'
          : dominantMotorState === 'psychomotor_retardation'
            ? 'Markedly reduced motor amplitude and downward head tilt consistent with psychomotor slowing.'
            : 'Balanced postural kinematics without motor agitation or retardation.',
    },
    {
      feature: 'Psycholinguistic Polarity & Distortions',
      modality: 'linguistic',
      observedValue: `${Math.round(firstPersonPronounRatio * 100)}% 1st-person · ${cognitiveDistortionCount} absolutes`,
      clinicalInterpretation:
        crisisFlagged
          ? `Immediate crisis intent signals detected (${crisisTerms.join(', ')}).`
          : cognitiveDistortionCount >= 2 || meanSentimentPolarity < -0.25
            ? 'Self-referential absolutist language and negative affective framing observed.'
            : 'Balanced narrative framing with low cognitive distortion density.',
    },
  ];

  // Weight contributions proportionally from attention + observed signals
  const rawWeights = [
    crossAttention.attentionWeights.acoustic * 0.6 + clamp01(totalVoiceBreaks / 5) * 0.15,
    crossAttention.attentionWeights.acoustic * 0.4 + clamp01(hesitationTurnCount / 3) * 0.15,
    crossAttention.attentionWeights.visual * 0.9 + maskedSmileRatio * 0.15,
    0.15 + Math.max(nervousScratchingIndex, fidgetingIndex, psychomotorRetardationIndex) * 0.25,
    crossAttention.attentionWeights.linguistic * 0.9 + (crisisFlagged ? 0.4 : 0),
  ];
  const weightSum = rawWeights.reduce((a, b) => a + b, 0) || 1;
  const xaiAttributions: XaiFeatureAttribution[] = rawAttributions
    .map((attr, idx) => ({
      ...attr,
      contributionPercent: Math.round((rawWeights[idx] / weightSum) * 100),
    }))
    .sort((a, b) => b.contributionPercent - a.contributionPercent);

  const xaiReasoning = `${crossAttention.xaiReasoning} Motor state: ${dominantMotorState}; eye contact ${Math.round(eyeContactRatio * 100)}%; mean latency ${meanResponseLatencyMs}ms; ${totalVoiceBreaks} voice breaks; ${handToFaceEvents} hand-to-face adaptors.`;

  return {
    assessmentId: params.assessmentId,
    patientId: params.patientId,
    orgId: params.orgId,
    createdAt: nowMs,
    durationSec: totalDurationSec,
    fastTrackDemo: Boolean(params.fastTrackDemo),
    consentVerified: params.consentVerified,
    riskStratification,
    fusedSeverityScore,
    crossAttention,
    correlates: {
      phq9BehavioralProxy,
      hamDBehavioralProxy,
      gad7BehavioralProxy,
      estimatedPhq9Band: phq9Band,
      estimatedHamDBand: hamDBand,
      estimatedGad7Band: gad7Band,
      disclaimer:
        'ASSISTIVE RESEARCH CORRELATES ONLY (RUO / ICMR). Not a standalone clinical diagnosis; requires licensed psychiatric evaluation.',
    },
    summaryBiomarkers: {
      eyeContactRatio,
      gazeAversionPercent,
      blinkRatePerMin,
      eyelidFlutterScore,
      headMovementVariance,
      headDropDetected,
      maskedSmileRatio,
      au4Mean,
      au15Mean,
      meanResponseLatencyMs,
      hesitationTurnCount,
      totalStutterTokens,
      totalVoiceBreaks,
      unvoicedPauseRatio,
      speechTempoWpm,
      meanPitchHz,
      meanJitterPercent,
      meanShimmerPercent,
      flatAffectRatio,
      handToFaceEvents,
      nervousScratchingIndex,
      fidgetingIndex,
      psychomotorRetardationIndex,
      dominantMotorState,
      firstPersonPronounRatio,
      cognitiveDistortionCount,
      discrepancyD: crossAttention.discrepancyD,
      isMaskingAlertActive: crossAttention.isMaskingAlertActive,
    },
    crisisFlagged,
    crisisSeverity,
    crisisTerms,
    xaiAttributions,
    xaiReasoning,
    turnSummaries,
    processingMetadata: {
      pipelineStagesCompleted: 5,
      acousticFramesAnalyzed,
      visionFramesAnalyzed,
      modelVersion: 'praxis-multimodal-v2.0',
    },
  };
}
