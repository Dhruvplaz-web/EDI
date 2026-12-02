/**
 * Praxis AI - 5-Turn Adaptive Multimodal Psychiatric Screening Agent
 *
 * Implements a structured 2.5 to 3 minute clinical screening protocol aligned with
 * PHQ-9, HAM-D, GAD-7, and DAIC-WOZ interviewing guidelines.
 * Adapts follow-up utterances empathetically in real time based on vocal,
 * oculomotor, kinesic, and crisis telemetry.
 */

export type ClinicalDomain =
  | 'rapport_baseline'
  | 'mood_energy'
  | 'anxiety_somatic'
  | 'cognitive_focus'
  | 'future_protective';

export interface AdaptiveTelemetryCue {
  jitterPercent?: number;
  voiceBreakCount?: number;
  hesitationLatencyMs?: number | null;
  gazeAversionRatio?: number;
  fidgetIndex?: number;
  nervousScratchingIndex?: number;
  isMaskedSmile?: boolean;
  crisisFlagged?: boolean;
  sentimentPolarity?: number;
  psychomotorRetardationIndex?: number;
}

export interface ScreeningTurnTemplate {
  turnIndex: number; // 0..4
  domain: ClinicalDomain;
  domainLabel: string;
  clinicalReference: string;
  targetDurationSec: number;
  demoDurationSec: number;
  basePrompt: string;
  captionHint: string;
}

export interface AdaptiveAgentUtterance {
  turnIndex: number;
  domain: ClinicalDomain;
  domainLabel: string;
  clinicalReference: string;
  targetDurationSec: number;
  promptText: string;
  adaptationTag:
    | 'baseline'
    | 'crisis_grounding'
    | 'hesitation_vocal_empathy'
    | 'masked_affect_probe'
    | 'somatic_restlessness_pace'
    | 'psychomotor_gentle_pace'
    | 'normative_transition';
  adaptationReason: string;
  captionHint: string;
}

export const SCREENING_PROTOCOL_TURNS: readonly ScreeningTurnTemplate[] = [
  {
    turnIndex: 0,
    domain: 'rapport_baseline',
    domainLabel: 'Rapport & Baseline',
    clinicalReference: 'DAIC-WOZ / PHQ-9 Items 1–2',
    targetDurationSec: 30,
    demoDurationSec: 6,
    basePrompt:
      'Welcome. Take a comfortable breath. Over the past two weeks, how have your mood and daily interest in activities been feeling?',
    captionHint: 'Speak naturally for 20–30 seconds about how your days have felt recently.',
  },
  {
    turnIndex: 1,
    domain: 'mood_energy',
    domainLabel: 'Mood, Sleep & Energy',
    clinicalReference: 'PHQ-9 Items 3–4 · HAM-D Items 1, 4–7',
    targetDurationSec: 35,
    demoDurationSec: 6,
    basePrompt:
      'Tell me about your sleep rhythm and physical energy lately — have you felt unusually drained, or noticed changes in your rest or appetite?',
    captionHint: 'Share how your sleep quality, fatigue, or morning energy has been.',
  },
  {
    turnIndex: 2,
    domain: 'anxiety_somatic',
    domainLabel: 'Anxiety & Somatic Tension',
    clinicalReference: 'GAD-7 Items 1–4 · HAM-D Somatic Anxiety',
    targetDurationSec: 35,
    demoDurationSec: 6,
    basePrompt:
      'When stress or worry builds up during the day, where do you feel it most in your body or thoughts, and how hard is it to settle down?',
    captionHint: 'Describe physical tension, restlessness, or racing thoughts when stressed.',
  },
  {
    turnIndex: 3,
    domain: 'cognitive_focus',
    domainLabel: 'Cognitive Focus & Self-View',
    clinicalReference: 'PHQ-9 Items 6–7 · DAIC-WOZ Cognitive Probe',
    targetDurationSec: 35,
    demoDurationSec: 6,
    basePrompt:
      'Have you noticed difficulty concentrating on tasks, making everyday decisions, or feeling unusually critical of yourself?',
    captionHint: 'Mention focus, memory, decision fatigue, or self-criticism.',
  },
  {
    turnIndex: 4,
    domain: 'future_protective',
    domainLabel: 'Future Outlook & Protective Factors',
    clinicalReference: 'PHQ-9 Item 9 · C-SSRS Protective Inquiry',
    targetDurationSec: 35,
    demoDurationSec: 6,
    basePrompt:
      'Looking ahead to the next few days, what helps you feel grounded or supported — and have there been moments where things felt too heavy to carry alone?',
    captionHint: 'Share what supports you, and whether you have felt overwhelmed or unsafe.',
  },
];

/**
 * Generates the empathetic, telemetry-adaptive prompt for a given turn index.
 * Evaluates live vocal, facial, kinesic, and crisis cues from prior turns.
 */
export function buildAdaptiveAgentUtterance(
  turnIndex: number,
  priorTelemetry?: AdaptiveTelemetryCue,
  fastTrackDemo: boolean = false
): AdaptiveAgentUtterance {
  const clampedIndex = Math.max(0, Math.min(SCREENING_PROTOCOL_TURNS.length - 1, turnIndex));
  const template = SCREENING_PROTOCOL_TURNS[clampedIndex];
  const targetDurationSec = fastTrackDemo ? template.demoDurationSec : template.targetDurationSec;

  if (clampedIndex === 0 || !priorTelemetry) {
    return {
      turnIndex: template.turnIndex,
      domain: template.domain,
      domainLabel: template.domainLabel,
      clinicalReference: template.clinicalReference,
      targetDurationSec,
      promptText: template.basePrompt,
      adaptationTag: 'baseline',
      adaptationReason: 'Initial standardized rapport baseline prompt.',
      captionHint: template.captionHint,
    };
  }

  // Priority 1: Crisis intent flagged in prior turn
  if (priorTelemetry.crisisFlagged) {
    const crisisPreface =
      'Thank you for being honest about how heavy things feel right now. You do not have to carry that alone, and support is available immediately (Tele-MANAS 14416). Taking this one step at a time:';
    return {
      turnIndex: template.turnIndex,
      domain: template.domain,
      domainLabel: template.domainLabel,
      clinicalReference: template.clinicalReference,
      targetDurationSec,
      promptText: `${crisisPreface} ${lowercaseFirst(template.basePrompt)}`,
      adaptationTag: 'crisis_grounding',
      adaptationReason: 'Crisis keywords detected; added immediate empathetic validation and Tele-MANAS grounding.',
      captionHint: template.captionHint,
    };
  }

  // Priority 2: High hesitation latency (>2200ms), voice breaks, or elevated vocal jitter
  const hasHesitation = (priorTelemetry.hesitationLatencyMs ?? 0) > 2200;
  const hasVoiceBreaks = (priorTelemetry.voiceBreakCount ?? 0) >= 2;
  const hasJitterSpike = (priorTelemetry.jitterPercent ?? 0) >= 2.2;

  if (hasHesitation || hasVoiceBreaks || hasJitterSpike) {
    const reasons: string[] = [];
    if (hasHesitation) reasons.push(`latency ${Math.round(priorTelemetry.hesitationLatencyMs ?? 0)}ms`);
    if (hasVoiceBreaks) reasons.push(`${priorTelemetry.voiceBreakCount} voice breaks`);
    if (hasJitterSpike) reasons.push(`jitter ${priorTelemetry.jitterPercent?.toFixed(2)}%`);

    return {
      turnIndex: template.turnIndex,
      domain: template.domain,
      domainLabel: template.domainLabel,
      clinicalReference: template.clinicalReference,
      targetDurationSec,
      promptText: `Take all the time you need — there is no rush at all. ${template.basePrompt}`,
      adaptationTag: 'hesitation_vocal_empathy',
      adaptationReason: `Adapted pacing for vocal strain/hesitation (${reasons.join(', ')}).`,
      captionHint: template.captionHint,
    };
  }

  // Priority 3: Masked Smile or strong gaze aversion
  const hasMaskedSmile = Boolean(priorTelemetry.isMaskedSmile);
  const hasGazeAversion = (priorTelemetry.gazeAversionRatio ?? 0) >= 0.55;

  if (hasMaskedSmile || hasGazeAversion) {
    return {
      turnIndex: template.turnIndex,
      domain: template.domain,
      domainLabel: template.domainLabel,
      clinicalReference: template.clinicalReference,
      targetDurationSec,
      promptText: `It is completely okay if things feel different underneath the surface than how they look on the outside. ${template.basePrompt}`,
      adaptationTag: 'masked_affect_probe',
      adaptationReason: hasMaskedSmile
        ? 'Non-Duchenne masked smile detected (AU12 without AU6); invited candid disclosure.'
        : 'Sustained gaze aversion observed; offered non-judgmental reassurance.',
      captionHint: template.captionHint,
    };
  }

  // Priority 4: Somatic restlessness / nervous adaptors
  const highFidget =
    (priorTelemetry.fidgetIndex ?? 0) >= 0.58 || (priorTelemetry.nervousScratchingIndex ?? 0) >= 0.55;
  if (highFidget) {
    return {
      turnIndex: template.turnIndex,
      domain: template.domain,
      domainLabel: template.domainLabel,
      clinicalReference: template.clinicalReference,
      targetDurationSec,
      promptText: `Notice if your shoulders or hands feel tense — feel free to drop your shoulders and take a steady breath. ${template.basePrompt}`,
      adaptationTag: 'somatic_restlessness_pace',
      adaptationReason: 'Elevated kinesic fidgeting/adaptor activity observed; introduced somatic grounding cue.',
      captionHint: template.captionHint,
    };
  }

  // Priority 5: Psychomotor retardation
  if ((priorTelemetry.psychomotorRetardationIndex ?? 0) >= 0.65) {
    return {
      turnIndex: template.turnIndex,
      domain: template.domain,
      domainLabel: template.domainLabel,
      clinicalReference: template.clinicalReference,
      targetDurationSec,
      promptText: `Thank you for staying with this conversation, even when energy feels low. ${template.basePrompt}`,
      adaptationTag: 'psychomotor_gentle_pace',
      adaptationReason: 'Low motor energy and slowed speech cadence observed; reinforced supportive pacing.',
      captionHint: template.captionHint,
    };
  }

  // Normative empathetic transition
  return {
    turnIndex: template.turnIndex,
    domain: template.domain,
    domainLabel: template.domainLabel,
    clinicalReference: template.clinicalReference,
    targetDurationSec,
    promptText: `Thank you for sharing that clearly. ${template.basePrompt}`,
    adaptationTag: 'normative_transition',
    adaptationReason: 'Standard empathetic clinical transition.',
    captionHint: template.captionHint,
  };
}

function lowercaseFirst(str: string): string {
  if (!str) return str;
  return str.charAt(0).toLowerCase() + str.slice(1);
}

export interface SpeechSynthesisOptions {
  enabled?: boolean;
  rate?: number;
  pitch?: number;
  onStart?: () => void;
  onEnd?: () => void;
}

/**
 * Browser SpeechSynthesis TTS helper with graceful fallback when unavailable or muted.
 * Returns a cancel function.
 */
export function speakAgentUtterance(text: string, options: SpeechSynthesisOptions = {}): () => void {
  const { enabled = true, rate = 0.96, pitch = 1.0, onStart, onEnd } = options;

  if (!enabled || typeof window === 'undefined' || !('speechSynthesis' in window)) {
    onEnd?.();
    return () => {};
  }

  try {
    const synth = window.speechSynthesis;
    synth.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = rate;
    utterance.pitch = pitch;
    utterance.lang = 'en-IN';

    const voices = synth.getVoices();
    const preferredVoice =
      voices.find((v) => v.lang.toLowerCase().startsWith('en-in')) ||
      voices.find((v) => v.lang.toLowerCase().startsWith('en-gb')) ||
      voices.find((v) => v.lang.toLowerCase().startsWith('en'));
    if (preferredVoice) {
      utterance.voice = preferredVoice;
    }

    let settled = false;
    const finish = () => {
      if (!settled) {
        settled = true;
        onEnd?.();
      }
    };

    utterance.onstart = () => {
      onStart?.();
    };
    utterance.onend = finish;
    utterance.onerror = finish;

    synth.speak(utterance);

    // Safety fallback timer in case browser SpeechSynthesis stalls silently
    const safetyMs = Math.max(4000, Math.min(18000, text.length * 85));
    const timer = setTimeout(finish, safetyMs);

    return () => {
      clearTimeout(timer);
      try {
        synth.cancel();
      } catch {
        // Ignore cleanup failures
      }
      finish();
    };
  } catch {
    onEnd?.();
    return () => {};
  }
}
