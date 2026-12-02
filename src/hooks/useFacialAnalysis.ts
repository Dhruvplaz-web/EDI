import { useState, useEffect, useRef, useCallback } from 'react';
import { ClinicalSignalEngine } from '@/lib/telemetry/signal-engine';

export interface FacialAnalysisHook {
  isLoaded: boolean;
  rawStressScore: number;
  emaStressScore: number;
  au4BrowDown: number;
  au15MouthFrown: number;
  isCalibrated: boolean;
  calibrationProgress: number;
  discrepancyAlert: boolean;
  discrepancyValue: number;
  isPoseCentered: boolean;
  headPose: { pitchDeg: number; yawDeg: number; rollDeg: number };
  startAnalysis: (videoElement: HTMLVideoElement, hasConsent?: boolean) => void;
  stopAnalysis: () => number;
  calibrateBaseline: (videoElement: HTMLVideoElement, durationSec?: number) => Promise<void>;
  setSubjectiveScore: (score: number) => void;
  setStressWeights: (weights: { alpha: number; beta: number }) => void;
}

const TARGET_CAPTURE_INTERVAL_MS = 66; // ~15 FPS sampling budget to avoid saturating client CPU/WASM

export function useFacialAnalysis(): FacialAnalysisHook {
  const [isLoaded, setIsLoaded] = useState(false);
  const [rawStressScore, setRawStressScore] = useState(1.0);
  const [emaStressScore, setEmaStressScore] = useState(1.0);
  const [au4BrowDown, setAu4BrowDown] = useState(0.0);
  const [au15MouthFrown, setAu15MouthFrown] = useState(0.0);
  const [isCalibrated, setIsCalibrated] = useState(false);
  const [calibrationProgress, setCalibrationProgress] = useState(0);
  const [discrepancyAlert, setDiscrepancyAlert] = useState(false);
  const [discrepancyValue, setDiscrepancyValue] = useState(0.0);
  const [isPoseCentered, setIsPoseCentered] = useState(true);
  const [headPose, setHeadPose] = useState({ pitchDeg: 0, yawDeg: 0, rollDeg: 0 });

  const signalEngineRef = useRef(new ClinicalSignalEngine());
  const workerRef = useRef<Worker | null>(null);
  const requestRef = useRef<number>(0);
  const isAnalyzing = useRef(false);
  const inFlightRef = useRef(false);
  const lastFrameTimeRef = useRef(0);
  const emaRef = useRef(1.0);
  const subjectiveScoreRef = useRef(5.0);
  const customWeightsRef = useRef({ alpha: 0.6, beta: 0.4 });

  // Real resting baseline calibration offsets for AU4 and AU15
  const isCalibratingRef = useRef(false);
  const baselineSamplesRef = useRef<Array<{ au4: number; au15: number }>>([]);
  const baselineOffsetRef = useRef<{ au4: number; au15: number }>({ au4: 0, au15: 0 });

  useEffect(() => {
    try {
      const worker = new Worker(new URL('../workers/mediapipe.worker.ts', import.meta.url), { type: 'module' });
      workerRef.current = worker;

      worker.onmessage = (e: MessageEvent) => {
        const { type, payload, error } = e.data;
        if (type === 'INIT_COMPLETE') {
          setIsLoaded(true);
        } else if (type === 'FRAME_PROCESSED' && payload) {
          inFlightRef.current = false;
          const shapes = payload.blendshapes || {};
          const rawAu4 = shapes['browDownLeft'] || shapes['browDownRight'] || shapes['browDown'] || 0;
          let rawAu15 = shapes['mouthFrownLeft'] || shapes['mouthFrownRight'] || shapes['mouthFrown'] || 0;

          if (payload.headPose) {
            setIsPoseCentered(payload.headPose.isPoseCentered);
            setHeadPose(payload.headPose);

            if (!payload.headPose.isPoseCentered) {
              rawAu15 *= 0.55; // Attenuate head-tilt pseudo-frown
            }
          }

          // Collect real baseline facial samples while calibrating
          if (isCalibratingRef.current) {
            baselineSamplesRef.current.push({ au4: rawAu4, au15: rawAu15 });
          }

          // Subtract calibrated resting baseline offset (0 before calibration completes)
          const au4 = Math.max(0, rawAu4 - baselineOffsetRef.current.au4);
          const au15 = Math.max(0, rawAu15 - baselineOffsetRef.current.au15);

          setAu4BrowDown(parseFloat(au4.toFixed(2)));
          setAu15MouthFrown(parseFloat(au15.toFixed(2)));

          const rawStress = signalEngineRef.current.computeObjectiveStress(au4, au15, customWeightsRef.current);
          const emaStress = signalEngineRef.current.updateEMA(rawStress);
          emaRef.current = emaStress;

          setRawStressScore(rawStress);
          setEmaStressScore(emaStress);

          const disc = signalEngineRef.current.evaluateModalityDiscrepancy(subjectiveScoreRef.current, Date.now());
          setDiscrepancyValue(disc.discrepancy);
          setDiscrepancyAlert(disc.isAlertActive);
        } else if (type === 'INIT_ERROR' || type === 'FRAME_ERROR') {
          inFlightRef.current = false;
          console.warn("Facial Analysis Worker:", error);
        }
      };

      worker.postMessage({ type: 'INIT' });
    } catch (err) {
      console.error("Failed to initialize MediaPipe Worker:", err);
    }

    return () => {
      isAnalyzing.current = false;
      inFlightRef.current = false;
      if (workerRef.current) {
        workerRef.current.terminate();
      }
      if (requestRef.current) {
        cancelAnimationFrame(requestRef.current);
      }
    };
  }, []);

  const stopAnalysis = useCallback((): number => {
    isAnalyzing.current = false;
    inFlightRef.current = false;
    if (requestRef.current) {
      cancelAnimationFrame(requestRef.current);
    }
    return emaRef.current;
  }, []);

  const startAnalysis = useCallback((videoElement: HTMLVideoElement, hasConsent: boolean = false) => {
    if (!videoElement || isAnalyzing.current) return;
    if (!hasConsent) {
      console.warn("[useFacialAnalysis] Cannot start facial kinematics capture: Patient consent required (REG-01).");
      return;
    }
    isAnalyzing.current = true;
    inFlightRef.current = false;
    lastFrameTimeRef.current = 0;

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');

    const captureFrame = async (now: number) => {
      if (!isAnalyzing.current) return;

      // Enforce 15 FPS sampling ceiling AND worker backpressure to prevent bitmap OOM/CPU lag
      if (
        !inFlightRef.current &&
        now - lastFrameTimeRef.current >= TARGET_CAPTURE_INTERVAL_MS &&
        videoElement.readyState >= 2 &&
        workerRef.current
      ) {
        lastFrameTimeRef.current = now;
        canvas.width = videoElement.videoWidth || 640;
        canvas.height = videoElement.videoHeight || 480;
        if (ctx) {
          ctx.drawImage(videoElement, 0, 0);
          try {
            inFlightRef.current = true;
            const imageBitmap = await createImageBitmap(canvas);
            workerRef.current.postMessage(
              { type: 'PROCESS_FRAME', payload: { imageBitmap, timestamp: now } },
              [imageBitmap]
            );
          } catch {
            inFlightRef.current = false;
          }
        }
      }

      requestRef.current = requestAnimationFrame(captureFrame);
    };

    requestRef.current = requestAnimationFrame(captureFrame);
  }, []);

  const calibrateBaseline = useCallback(async (videoElement: HTMLVideoElement, durationSec: number = 10): Promise<void> => {
    setCalibrationProgress(0);
    baselineSamplesRef.current = [];
    isCalibratingRef.current = true;

    // Start frame analysis temporarily if not already active (express calibration consented by patient)
    const startedHere = !isAnalyzing.current && Boolean(videoElement);
    if (startedHere) {
      startAnalysis(videoElement, true);
    }

    const steps = 20;
    const intervalMs = (durationSec * 1000) / steps;

    for (let i = 1; i <= steps; i++) {
      await new Promise(r => setTimeout(r, intervalMs));
      setCalibrationProgress(Math.round((i / steps) * 100));
    }

    isCalibratingRef.current = false;
    const samples = baselineSamplesRef.current;
    if (samples.length > 0) {
      const avgAu4 = samples.reduce((acc, s) => acc + s.au4, 0) / samples.length;
      const avgAu15 = samples.reduce((acc, s) => acc + s.au15, 0) / samples.length;
      baselineOffsetRef.current = { au4: avgAu4 * 0.8, au15: avgAu15 * 0.8 };
    }

    if (startedHere) {
      stopAnalysis();
    }

    setIsCalibrated(true);
  }, [startAnalysis, stopAnalysis]);

  const setSubjectiveScore = useCallback((score: number) => {
    subjectiveScoreRef.current = score;
  }, []);

  const setStressWeights = useCallback((weights: { alpha: number; beta: number }) => {
    customWeightsRef.current = weights;
  }, []);

  return {
    isLoaded,
    rawStressScore,
    emaStressScore,
    au4BrowDown,
    au15MouthFrown,
    isCalibrated,
    calibrationProgress,
    discrepancyAlert,
    discrepancyValue,
    isPoseCentered,
    headPose,
    startAnalysis,
    stopAnalysis,
    calibrateBaseline,
    setSubjectiveScore,
    setStressWeights
  };
}
