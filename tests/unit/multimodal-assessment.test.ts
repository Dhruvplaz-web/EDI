import { describe, it, expect } from 'vitest';
import {
  analyzeAnsweringDysfluency,
  analyzeOculomotorAndFACS,
  analyzeKinesicAdaptors,
  analyzePsycholinguistics,
  synthesizeMultimodalAssessmentReport,
  type VisionFrameTelemetry,
  type TurnAssessmentInput,
} from '@/lib/telemetry/behavioral-kinesics';
import type { AcousticFrameResult } from '@/lib/telemetry/acoustic-analyzer';
import {
  buildAdaptiveAgentUtterance,
  SCREENING_PROTOCOL_TURNS,
} from '@/lib/clinical/conversational-agent';

function makeAcousticFrame(
  timestamp: number,
  overrides: Partial<AcousticFrameResult> = {}
): AcousticFrameResult {
  return {
    timestamp,
    pitchHz: 145,
    isVoiced: true,
    rmsEnergy: 0.08,
    jitterPercent: 0.85,
    shimmerPercent: 2.3,
    pitchVariance: 36,
    isFlatAffect: false,
    acousticStressScore: 2.2,
    estimatedNoiseFloorRms: 0.005,
    snrDb: 24,
    isLowSNR: false,
    ...overrides,
  };
}

function makeVisionFrame(
  timestamp: number,
  overrides: Partial<VisionFrameTelemetry> = {}
): VisionFrameTelemetry {
  return {
    timestamp,
    blendshapes: {
      eyeLookDownLeft: 0.05,
      eyeLookDownRight: 0.05,
      eyeLookUpLeft: 0.02,
      eyeLookUpRight: 0.02,
      eyeLookInLeft: 0.03,
      eyeLookInRight: 0.03,
      eyeLookOutLeft: 0.03,
      eyeLookOutRight: 0.03,
      eyeBlinkLeft: 0.04,
      eyeBlinkRight: 0.04,
      browDownLeft: 0.08,
      browDownRight: 0.08,
      browInnerUp: 0.1,
      mouthFrownLeft: 0.05,
      mouthFrownRight: 0.05,
      mouthSmileLeft: 0.1,
      mouthSmileRight: 0.1,
      cheekSquintLeft: 0.08,
      cheekSquintRight: 0.08,
    },
    headPose: {
      pitchDeg: 1,
      yawDeg: 2,
      rollDeg: 0,
      isPoseCentered: true,
    },
    upperBodyMotionEnergy: 0.14,
    faceOcclusionRatio: 0.02,
    landmarksDetected: true,
    ...overrides,
  };
}

describe('Multimodal Live AI Assessment System', () => {
  it('detects inter-turn hesitation latency (>2200ms), transcript stammering, and glottal voice breaks', () => {
    const promptEndedAt = 10000;
    const frames: AcousticFrameResult[] = [
      // 2600ms silent hesitation before first voiced frame
      makeAcousticFrame(10500, { isVoiced: false, pitchHz: 0 }),
      makeAcousticFrame(11500, { isVoiced: false, pitchHz: 0 }),
      // First voiced onset at 12600ms -> latency = 2600ms
      makeAcousticFrame(12600, { isVoiced: true, pitchHz: 132 }),
      makeAcousticFrame(12700, { isVoiced: true, pitchHz: 134 }),
      makeAcousticFrame(12800, { isVoiced: true, pitchHz: 130 }),
      // Glottal voice break 1 (200ms dropout mid-utterance)
      makeAcousticFrame(12900, { isVoiced: false, pitchHz: 0 }),
      makeAcousticFrame(13000, { isVoiced: false, pitchHz: 0 }),
      makeAcousticFrame(13100, { isVoiced: true, pitchHz: 128 }),
      makeAcousticFrame(13200, { isVoiced: true, pitchHz: 129 }),
      // Glottal voice break 2 (180ms dropout mid-utterance)
      makeAcousticFrame(13300, { isVoiced: false, pitchHz: 0 }),
      makeAcousticFrame(13480, { isVoiced: true, pitchHz: 131 }),
    ];

    const transcript = 'I-I feel um really really tired and uh overwhelmed.';
    const res = analyzeAnsweringDysfluency(transcript, frames, promptEndedAt, 22000);

    expect(res.responseLatencyMs).toBe(2600);
    expect(res.hesitationFlag).toBe(true);
    expect(res.voiceBreakCount).toBe(2);
    expect(res.stutterTokenCount).toBeGreaterThanOrEqual(4); // I-I, um, really really, uh
    expect(res.brokenSyllables).toContain('I-I');
    expect(res.repeatedPhrases.length).toBeGreaterThanOrEqual(1);
    expect(res.dysfluencyScore).toBeGreaterThan(4);
  });

  it('detects gaze aversion, head drop, and non-Duchenne masked smile (AU12 without AU6)', () => {
    const frames: VisionFrameTelemetry[] = Array.from({ length: 20 }, (_, i) =>
      makeVisionFrame(1000 + i * 100, {
        blendshapes: {
          eyeLookDownLeft: 0.62,
          eyeLookDownRight: 0.65,
          eyeLookUpLeft: 0.02,
          eyeLookUpRight: 0.02,
          eyeLookInLeft: 0.05,
          eyeLookInRight: 0.05,
          eyeLookOutLeft: 0.05,
          eyeLookOutRight: 0.05,
          eyeBlinkLeft: i % 5 === 0 ? 0.7 : 0.05,
          eyeBlinkRight: i % 5 === 0 ? 0.7 : 0.05,
          browDownLeft: 0.48,
          browDownRight: 0.44,
          mouthSmileLeft: 0.66,
          mouthSmileRight: 0.68,
          cheekSquintLeft: 0.08, // Absent Duchenne squint
          cheekSquintRight: 0.09,
          mouthFrownLeft: 0.12,
          mouthFrownRight: 0.12,
        },
        headPose: {
          pitchDeg: 16,
          yawDeg: 8,
          rollDeg: 2,
          isPoseCentered: true,
        },
      })
    );

    const ocu = analyzeOculomotorAndFACS(frames, 10);

    expect(ocu.eyeContactRatio).toBe(0);
    expect(ocu.gazeAversionPercent).toBe(100);
    expect(ocu.headDropDetected).toBe(true);
    expect(ocu.isMaskedSmile).toBe(true);
    expect(ocu.maskedSmileRatio).toBeGreaterThanOrEqual(0.9);
    expect(ocu.au12Smile).toBeGreaterThan(0.6);
    expect(ocu.au6DuchenneSquint).toBeLessThan(0.15);
  });

  it('distinguishes nervous hand-to-face scratching adaptors from psychomotor retardation stillness', () => {
    // Case A: Nervous scratching / hand-to-face adaptors
    const scratchingFrames: VisionFrameTelemetry[] = [
      makeVisionFrame(1000, { upperBodyMotionEnergy: 0.35, faceOcclusionRatio: 0.04 }),
      makeVisionFrame(1200, { upperBodyMotionEnergy: 0.42, faceOcclusionRatio: 0.28 }),
      makeVisionFrame(1400, { upperBodyMotionEnergy: 0.38, faceOcclusionRatio: 0.24 }),
      makeVisionFrame(1600, { upperBodyMotionEnergy: 0.22, faceOcclusionRatio: 0.05 }),
      makeVisionFrame(1800, { upperBodyMotionEnergy: 0.46, faceOcclusionRatio: 0.31 }),
      makeVisionFrame(2000, { upperBodyMotionEnergy: 0.31, faceOcclusionRatio: 0.04 }),
    ];

    const normDys = analyzeAnsweringDysfluency('I keep rubbing my neck.', [makeAcousticFrame(1100)], 1000, 10000);
    const normOcu = analyzeOculomotorAndFACS(scratchingFrames, 10);
    const scratchKin = analyzeKinesicAdaptors(scratchingFrames, normDys, normOcu);

    expect(scratchKin.handToFaceEventCount).toBe(2);
    expect(scratchKin.nervousScratchingIndex).toBeGreaterThanOrEqual(0.45);
    expect(scratchKin.motorState).toBe('nervous_adaptors');

    // Case B: Psychomotor retardation (minimal motion + high latency + slow WPM + head drop)
    const retardedFrames: VisionFrameTelemetry[] = Array.from({ length: 12 }, (_, i) =>
      makeVisionFrame(1000 + i * 200, {
        upperBodyMotionEnergy: 0.02,
        faceOcclusionRatio: 0.01,
        headPose: { pitchDeg: 15, yawDeg: 1, rollDeg: 0, isPoseCentered: true },
      })
    );
    const slowAcoustic = [makeAcousticFrame(3800, { isVoiced: true, pitchHz: 98, isFlatAffect: true })];
    const slowDys = analyzeAnsweringDysfluency('I feel tired.', slowAcoustic, 1000, 20000);
    const slowOcu = analyzeOculomotorAndFACS(retardedFrames, 19);
    const slowKin = analyzeKinesicAdaptors(retardedFrames, slowDys, slowOcu);

    expect(slowKin.psychomotorRetardationIndex).toBeGreaterThanOrEqual(0.62);
    expect(slowKin.motorState).toBe('psychomotor_retardation');
  });

  it('branches adaptive agent questions based on crisis, vocal hesitation, masked smile, and fidgeting', () => {
    const baseTurn = buildAdaptiveAgentUtterance(0);
    expect(baseTurn.turnIndex).toBe(0);
    expect(baseTurn.adaptationTag).toBe('baseline');
    expect(SCREENING_PROTOCOL_TURNS).toHaveLength(5);

    const crisisNext = buildAdaptiveAgentUtterance(1, { crisisFlagged: true });
    expect(crisisNext.adaptationTag).toBe('crisis_grounding');
    expect(crisisNext.promptText).toContain('14416');

    const hesitationNext = buildAdaptiveAgentUtterance(2, {
      hesitationLatencyMs: 2800,
      voiceBreakCount: 3,
      jitterPercent: 2.5,
    });
    expect(hesitationNext.adaptationTag).toBe('hesitation_vocal_empathy');
    expect(hesitationNext.promptText.toLowerCase()).toContain('no rush');

    const maskedNext = buildAdaptiveAgentUtterance(3, { isMaskedSmile: true });
    expect(maskedNext.adaptationTag).toBe('masked_affect_probe');

    const fidgetNext = buildAdaptiveAgentUtterance(4, { fidgetIndex: 0.72 });
    expect(fidgetNext.adaptationTag).toBe('somatic_restlessness_pace');
  });

  it('synthesizes end-to-end 5-turn multimodal assessment report with XAI attributions and correlates', () => {
    const turns: TurnAssessmentInput[] = SCREENING_PROTOCOL_TURNS.map((t, idx) => {
      const start = 100000 + idx * 35000;
      const end = start + 30000;
      const transcript =
        idx === 4
          ? 'I always feel worthless and nothing ever helps me sleep anymore.'
          : 'I-I am feeling um completely exhausted and my thoughts never stop.';

      return {
        turnIndex: t.turnIndex,
        domain: t.domain,
        agentPrompt: t.basePrompt,
        transcript,
        promptEndedAtMs: start,
        turnEndedAtMs: end,
        acousticFrames: [
          makeAcousticFrame(start + 2600, { jitterPercent: 2.4, shimmerPercent: 5.2, isFlatAffect: true }),
          makeAcousticFrame(start + 2750, { jitterPercent: 2.6, shimmerPercent: 5.5, isFlatAffect: true }),
          makeAcousticFrame(start + 2900, { isVoiced: false, pitchHz: 0 }),
          makeAcousticFrame(start + 3100, { jitterPercent: 2.5, shimmerPercent: 5.1, isFlatAffect: true }),
        ],
        visionFrames: [
          makeVisionFrame(start + 3000, {
            upperBodyMotionEnergy: 0.44,
            faceOcclusionRatio: 0.25,
            blendshapes: {
              eyeLookDownLeft: 0.55,
              eyeLookDownRight: 0.55,
              browDownLeft: 0.58,
              browDownRight: 0.54,
              mouthSmileLeft: 0.52,
              mouthSmileRight: 0.52,
              cheekSquintLeft: 0.08,
              cheekSquintRight: 0.08,
              mouthFrownLeft: 0.35,
              mouthFrownRight: 0.35,
            },
          }),
          makeVisionFrame(start + 3200, {
            upperBodyMotionEnergy: 0.48,
            faceOcclusionRatio: 0.05,
            blendshapes: {
              eyeLookDownLeft: 0.5,
              eyeLookDownRight: 0.5,
              browDownLeft: 0.55,
              browDownRight: 0.52,
              mouthSmileLeft: 0.48,
              mouthSmileRight: 0.48,
              cheekSquintLeft: 0.09,
              cheekSquintRight: 0.09,
              mouthFrownLeft: 0.32,
              mouthFrownRight: 0.32,
            },
          }),
        ],
      };
    });

    const report = synthesizeMultimodalAssessmentReport({
      assessmentId: 'ASSESS-TEST-001',
      patientId: 'PAT-90412',
      orgId: 'org_praxis_demo',
      turns,
      fastTrackDemo: false,
      consentVerified: true,
      nowMs: 300000,
    });

    expect(report.turnSummaries).toHaveLength(5);
    expect(report.fusedSeverityScore).toBeGreaterThanOrEqual(5.5);
    expect(['elevated', 'high_crisis', 'moderate']).toContain(report.riskStratification);
    expect(report.summaryBiomarkers.totalVoiceBreaks).toBeGreaterThanOrEqual(5);
    expect(report.summaryBiomarkers.handToFaceEvents).toBeGreaterThanOrEqual(5);
    expect(report.summaryBiomarkers.maskedSmileRatio).toBeGreaterThanOrEqual(0.8);
    expect(report.summaryBiomarkers.cognitiveDistortionCount).toBeGreaterThan(0);
    expect(report.correlates.phq9BehavioralProxy).toBeGreaterThan(5);
    expect(report.correlates.hamDBehavioralProxy).toBeGreaterThan(8);
    expect(report.correlates.gad7BehavioralProxy).toBeGreaterThan(4);

    const totalAttrPct = report.xaiAttributions.reduce((acc, a) => acc + a.contributionPercent, 0);
    expect(totalAttrPct).toBeGreaterThanOrEqual(95);
    expect(totalAttrPct).toBeLessThanOrEqual(105);

    const psychCheck = analyzePsycholinguistics('I will kill myself tonight', 10);
    expect(psychCheck.crisisEvaluation.isCrisisFlagged).toBe(true);
  });
});
