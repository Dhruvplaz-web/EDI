'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import {
  AcousticSignalAnalyzer,
  type AcousticFrameResult,
} from '@/lib/telemetry/acoustic-analyzer';
import {
  analyzeAnsweringDysfluency,
  analyzeKinesicAdaptors,
  analyzeOculomotorAndFACS,
  analyzePsycholinguistics,
  type TurnAssessmentInput,
  type VisionFrameTelemetry,
} from '@/lib/telemetry/behavioral-kinesics';
import {
  buildAdaptiveAgentUtterance,
  SCREENING_PROTOCOL_TURNS,
  speakAgentUtterance,
  type AdaptiveAgentUtterance,
  type AdaptiveTelemetryCue,
} from '@/lib/clinical/conversational-agent';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

export interface LiveMultimodalTelemetry {
  eyeContactPercent: number;
  gazeAversionPercent: number;
  headPitchDeg: number;
  headYawDeg: number;
  headDropDetected: boolean;
  au4BrowDown: number;
  au12Smile: number;
  au6Squint: number;
  isMaskedSmile: boolean;
  jitterPercent: number;
  pitchHz: number;
  isVoiced: boolean;
  snrDb: number;
  responseLatencyMs: number | null;
  voiceBreakCount: number;
  stutterTokenCount: number;
  upperBodyMotionEnergy: number;
  handToFaceEvents: number;
  motorState: string;
  crisisFlagged: boolean;
}

export interface UseMultimodalAssessmentReturn {
  workerReady: boolean;
  speechSupported: boolean;
  cameraReady: boolean;
  micReady: boolean;
  hardwareError: string | null;
  isCapturing: boolean;
  isAgentSpeaking: boolean;
  ttsMuted: boolean;
  setTtsMuted: (muted: boolean) => void;
  currentTurnIndex: number;
  currentUtterance: AdaptiveAgentUtterance;
  turnElapsedSec: number;
  totalElapsedSec: number;
  liveTranscript: string;
  setLiveTranscript: (val: string) => void;
  waveformBars: number[];
  liveTelemetry: LiveMultimodalTelemetry;
  completedTurns: TurnAssessmentInput[];
  attachVideoElement: (el: HTMLVideoElement | null) => void;
  startHardwareProbe: () => Promise<boolean>;
  stopAllCapture: () => void;
  beginInterview: (fastTrackDemo: boolean) => Promise<void>;
  replayCurrentPrompt: () => void;
  advanceTurn: () => { finished: boolean; turns: TurnAssessmentInput[] };
  resetSession: () => void;
}

const DEFAULT_TELEMETRY: LiveMultimodalTelemetry = {
  eyeContactPercent: 100,
  gazeAversionPercent: 0,
  headPitchDeg: 0,
  headYawDeg: 0,
  headDropDetected: false,
  au4BrowDown: 0,
  au12Smile: 0,
  au6Squint: 0,
  isMaskedSmile: false,
  jitterPercent: 0.75,
  pitchHz: 0,
  isVoiced: false,
  snrDb: 24,
  responseLatencyMs: null,
  voiceBreakCount: 0,
  stutterTokenCount: 0,
  upperBodyMotionEnergy: 0.08,
  handToFaceEvents: 0,
  motorState: 'normative',
  crisisFlagged: false,
};

const MAX_TURN_ACOUSTIC_FRAMES = 600;
const MAX_TURN_VISION_FRAMES = 450;

export function useMultimodalAssessment(): UseMultimodalAssessmentReturn {
  const [workerReady, setWorkerReady] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [micReady, setMicReady] = useState(false);
  const [hardwareError, setHardwareError] = useState<string | null>(null);
  const [isCapturing, setIsCapturing] = useState(false);
  const [isAgentSpeaking, setIsAgentSpeaking] = useState(false);
  const [ttsMuted, setTtsMuted] = useState(false);

  const [currentTurnIndex, setCurrentTurnIndex] = useState(0);
  const [fastTrackMode, setFastTrackMode] = useState(false);
  const [currentUtterance, setCurrentUtterance] = useState<AdaptiveAgentUtterance>(() =>
    buildAdaptiveAgentUtterance(0, undefined, false)
  );
  const [turnElapsedSec, setTurnElapsedSec] = useState(0);
  const [totalElapsedSec, setTotalElapsedSec] = useState(0);
  const [liveTranscript, setLiveTranscript] = useState('');
  const [waveformBars, setWaveformBars] = useState<number[]>(() => Array(16).fill(8));
  const [liveTelemetry, setLiveTelemetry] = useState<LiveMultimodalTelemetry>(DEFAULT_TELEMETRY);
  const [completedTurns, setCompletedTurns] = useState<TurnAssessmentInput[]>([]);

  const videoElRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const workerRef = useRef<Worker | null>(null);
  const inFlightVisionRef = useRef(false);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const acousticAnalyzerRef = useRef<AcousticSignalAnalyzer>(new AcousticSignalAnalyzer(48000));

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const finalTranscriptRef = useRef('');
  const liveTranscriptRef = useRef('');
  const isCapturingRef = useRef(false);

  const turnAcousticRef = useRef<AcousticFrameResult[]>([]);
  const turnVisionRef = useRef<VisionFrameTelemetry[]>([]);
  const completedTurnsRef = useRef<TurnAssessmentInput[]>([]);
  const promptEndedAtRef = useRef<number>(0);
  const interviewStartedAtRef = useRef<number>(0);
  const cancelTtsRef = useRef<(() => void) | null>(null);

  const audioIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const visionIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const clockIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const telemetryIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const updateTranscriptText = useCallback((text: string) => {
    liveTranscriptRef.current = text;
    setLiveTranscript(text);
  }, []);

  // Initialize Vision WebWorker and SpeechRecognition capability check
  useEffect(() => {
    const win = typeof window !== 'undefined' ? (window as unknown as Record<string, unknown>) : null;
    const hasSpeech = Boolean(win && (win.SpeechRecognition || win.webkitSpeechRecognition));
    if (hasSpeech) {
      queueMicrotask(() => setSpeechSupported(true));
    }

    let worker: Worker | null = null;
    try {
      worker = new Worker(new URL('../workers/assessment-vision.worker.ts', import.meta.url), {
        type: 'module',
      });
      workerRef.current = worker;

      worker.onmessage = (e: MessageEvent) => {
        const { type, payload } = e.data || {};
        if (type === 'INIT_COMPLETE') {
          setWorkerReady(true);
        } else if (type === 'INIT_ERROR') {
          setWorkerReady(true); // Allow graceful degradation to ROI/acoustic mode
        } else if (type === 'FRAME_PROCESSED' && payload) {
          inFlightVisionRef.current = false;
          const frame: VisionFrameTelemetry = payload as VisionFrameTelemetry;
          if (isCapturingRef.current && turnVisionRef.current.length < MAX_TURN_VISION_FRAMES) {
            turnVisionRef.current.push(frame);
          }
        } else if (type === 'FRAME_ERROR') {
          inFlightVisionRef.current = false;
        }
      };

      worker.postMessage({ type: 'INIT' });
    } catch {
      queueMicrotask(() => setWorkerReady(true));
    }

    return () => {
      cancelTtsRef.current?.();
      if (worker) worker.terminate();
    };
  }, []);

  const attachVideoElement = useCallback((el: HTMLVideoElement | null) => {
    videoElRef.current = el;
    if (el && streamRef.current && el.srcObject !== streamRef.current) {
      el.srcObject = streamRef.current;
    }
  }, []);

  const stopSpeechRecognition = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onend = null;
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors
      }
      recognitionRef.current = null;
    }
  }, []);

  const startSpeechRecognition = useCallback(() => {
    if (typeof window === 'undefined') return;
    const win = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    const Ctor = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Ctor) return;

    stopSpeechRecognition();
    try {
      const rec = new Ctor();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = 'en-IN';

      rec.onresult = (event: SpeechRecognitionEventLike) => {
        let interim = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const res = event.results[i];
          const text = res[0]?.transcript || '';
          if (res.isFinal) {
            finalTranscriptRef.current = `${finalTranscriptRef.current} ${text}`.trim();
          } else {
            interim += ` ${text}`;
          }
        }
        const combined = `${finalTranscriptRef.current}${interim}`.trim();
        updateTranscriptText(combined);
      };

      rec.onerror = () => {
        // Graceful fallback to manual textarea
      };

      rec.onend = () => {
        if (isCapturingRef.current) {
          try {
            rec.start();
          } catch {
            // Browser may block rapid restart; manual input stays available
          }
        }
      };

      rec.start();
      recognitionRef.current = rec;
    } catch {
      // Unsupported or blocked
    }
  }, [stopSpeechRecognition, updateTranscriptText]);

  const stopAllCapture = useCallback(() => {
    isCapturingRef.current = false;
    setIsCapturing(false);
    cancelTtsRef.current?.();
    cancelTtsRef.current = null;
    setIsAgentSpeaking(false);

    if (audioIntervalRef.current) clearInterval(audioIntervalRef.current);
    if (visionIntervalRef.current) clearInterval(visionIntervalRef.current);
    if (clockIntervalRef.current) clearInterval(clockIntervalRef.current);
    if (telemetryIntervalRef.current) clearInterval(telemetryIntervalRef.current);
    audioIntervalRef.current = null;
    visionIntervalRef.current = null;
    clockIntervalRef.current = null;
    telemetryIntervalRef.current = null;

    stopSpeechRecognition();

    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
      analyserRef.current = null;
    }

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraReady(false);
    setMicReady(false);
  }, [stopSpeechRecognition]);

  useEffect(() => {
    return () => {
      stopAllCapture();
    };
  }, [stopAllCapture]);

  const startHardwareProbe = useCallback(async (): Promise<boolean> => {
    setHardwareError(null);
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setHardwareError('Browser camera/microphone APIs unavailable. You can still complete the text-assisted intake.');
      return false;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' },
        audio: { echoCancellation: true, noiseSuppression: true },
      });

      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
      streamRef.current = stream;

      const hasVideo = stream.getVideoTracks().length > 0;
      const hasAudio = stream.getAudioTracks().length > 0;
      setCameraReady(hasVideo);
      setMicReady(hasAudio);

      if (videoElRef.current) {
        videoElRef.current.srcObject = stream;
      }

      // Initialize Web Audio analyser pipeline
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx && hasAudio) {
        if (audioCtxRef.current) {
          await audioCtxRef.current.close().catch(() => {});
        }
        const ctx = new AudioCtx();
        const src = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 2048;
        src.connect(analyser);
        audioCtxRef.current = ctx;
        analyserRef.current = analyser;
        acousticAnalyzerRef.current.setSampleRate(ctx.sampleRate);
      }

      return true;
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Camera or microphone permission denied. Allow access or continue with text input.';
      setHardwareError(msg);
      return false;
    }
  }, []);

  const speakPrompt = useCallback(
    (utterance: AdaptiveAgentUtterance) => {
      cancelTtsRef.current?.();
      if (ttsMuted) {
        setIsAgentSpeaking(false);
        promptEndedAtRef.current = Date.now();
        return;
      }
      setIsAgentSpeaking(true);
      cancelTtsRef.current = speakAgentUtterance(utterance.promptText, {
        enabled: !ttsMuted,
        onStart: () => setIsAgentSpeaking(true),
        onEnd: () => {
          setIsAgentSpeaking(false);
          promptEndedAtRef.current = Date.now();
        },
      });
    },
    [ttsMuted]
  );

  const startCaptureLoops = useCallback(() => {
    const pcmBuffer = new Float32Array(2048);
    const freqBuffer = new Uint8Array(32);

    if (audioIntervalRef.current) clearInterval(audioIntervalRef.current);
    audioIntervalRef.current = setInterval(() => {
      if (!isCapturingRef.current || !analyserRef.current) return;
      analyserRef.current.getFloatTimeDomainData(pcmBuffer);
      analyserRef.current.getByteFrequencyData(freqBuffer);

      const frame = acousticAnalyzerRef.current.processFrame(pcmBuffer, Date.now());
      if (turnAcousticRef.current.length < MAX_TURN_ACOUSTIC_FRAMES) {
        turnAcousticRef.current.push(frame);
      }

      const bars = Array.from({ length: 16 }, (_, idx) => {
        const val = freqBuffer[idx * 2] || 0;
        return Math.max(8, Math.min(100, Math.round((val / 255) * 100)));
      });
      setWaveformBars(bars);
    }, 66);

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');

    if (visionIntervalRef.current) clearInterval(visionIntervalRef.current);
    visionIntervalRef.current = setInterval(async () => {
      if (
        !isCapturingRef.current ||
        inFlightVisionRef.current ||
        !workerRef.current ||
        !videoElRef.current ||
        videoElRef.current.readyState < 2 ||
        !ctx
      ) {
        return;
      }

      const w = videoElRef.current.videoWidth || 640;
      const h = videoElRef.current.videoHeight || 480;
      canvas.width = w;
      canvas.height = h;
      ctx.drawImage(videoElRef.current, 0, 0, w, h);

      try {
        inFlightVisionRef.current = true;
        const bitmap = await createImageBitmap(canvas);
        workerRef.current.postMessage(
          { type: 'PROCESS_FRAME', payload: { imageBitmap: bitmap, timestamp: Date.now() } },
          [bitmap]
        );
      } catch {
        inFlightVisionRef.current = false;
      }
    }, 85);

    if (clockIntervalRef.current) clearInterval(clockIntervalRef.current);
    clockIntervalRef.current = setInterval(() => {
      if (!isCapturingRef.current) return;
      const now = Date.now();
      setTurnElapsedSec(Math.max(0, Math.floor((now - promptEndedAtRef.current) / 1000)));
      setTotalElapsedSec(Math.max(0, Math.floor((now - interviewStartedAtRef.current) / 1000)));
    }, 500);

    if (telemetryIntervalRef.current) clearInterval(telemetryIntervalRef.current);
    telemetryIntervalRef.current = setInterval(() => {
      if (!isCapturingRef.current) return;
      const now = Date.now();
      const acFrames = turnAcousticRef.current;
      const visFrames = turnVisionRef.current;
      const elapsedSec = Math.max(1, (now - promptEndedAtRef.current) / 1000);

      const dys = analyzeAnsweringDysfluency(
        liveTranscriptRef.current,
        acFrames,
        promptEndedAtRef.current,
        now
      );
      const ocu = analyzeOculomotorAndFACS(visFrames, elapsedSec);
      const kin = analyzeKinesicAdaptors(visFrames, dys, ocu);
      const psy = analyzePsycholinguistics(liveTranscriptRef.current, elapsedSec);
      const lastAc = acFrames[acFrames.length - 1];

      setLiveTelemetry({
        eyeContactPercent: Math.round(ocu.eyeContactRatio * 100),
        gazeAversionPercent: ocu.gazeAversionPercent,
        headPitchDeg: ocu.headPitchMeanDeg,
        headYawDeg: ocu.headYawMeanDeg,
        headDropDetected: ocu.headDropDetected,
        au4BrowDown: ocu.au4BrowLowerer,
        au12Smile: ocu.au12Smile,
        au6Squint: ocu.au6DuchenneSquint,
        isMaskedSmile: ocu.isMaskedSmile,
        jitterPercent: lastAc?.jitterPercent ?? 0.75,
        pitchHz: lastAc?.pitchHz ?? 0,
        isVoiced: lastAc?.isVoiced ?? false,
        snrDb: lastAc?.snrDb ?? 24,
        responseLatencyMs: dys.responseLatencyMs,
        voiceBreakCount: dys.voiceBreakCount,
        stutterTokenCount: dys.stutterTokenCount,
        upperBodyMotionEnergy: kin.upperBodyMotionMean,
        handToFaceEvents: kin.handToFaceEventCount,
        motorState: kin.motorState,
        crisisFlagged: psy.crisisEvaluation.isCrisisFlagged,
      });
    }, 450);
  }, []);

  const beginInterview = useCallback(
    async (fastTrackDemo: boolean) => {
      if (!streamRef.current) {
        await startHardwareProbe();
      }
      acousticAnalyzerRef.current.reset();
      workerRef.current?.postMessage({ type: 'RESET_ROI' });

      turnAcousticRef.current = [];
      turnVisionRef.current = [];
      completedTurnsRef.current = [];
      setCompletedTurns([]);
      finalTranscriptRef.current = '';
      updateTranscriptText('');

      const now = Date.now();
      interviewStartedAtRef.current = now;
      promptEndedAtRef.current = now;
      setFastTrackMode(fastTrackDemo);
      setCurrentTurnIndex(0);
      setTurnElapsedSec(0);
      setTotalElapsedSec(0);

      const firstTurn = buildAdaptiveAgentUtterance(0, undefined, fastTrackDemo);
      setCurrentUtterance(firstTurn);

      isCapturingRef.current = true;
      setIsCapturing(true);
      startCaptureLoops();
      startSpeechRecognition();
      speakPrompt(firstTurn);
    },
    [speakPrompt, startCaptureLoops, startHardwareProbe, startSpeechRecognition, updateTranscriptText]
  );

  const replayCurrentPrompt = useCallback(() => {
    speakPrompt(currentUtterance);
  }, [currentUtterance, speakPrompt]);

  const advanceTurn = useCallback((): { finished: boolean; turns: TurnAssessmentInput[] } => {
    const now = Date.now();
    const acFrames = [...turnAcousticRef.current];
    const visFrames = [...turnVisionRef.current];
    const transcript = liveTranscriptRef.current.trim() || '(No verbal transcript captured)';

    const finishedTurn: TurnAssessmentInput = {
      turnIndex: currentTurnIndex,
      domain: currentUtterance.domain,
      agentPrompt: currentUtterance.promptText,
      transcript,
      promptEndedAtMs: promptEndedAtRef.current,
      turnEndedAtMs: now,
      acousticFrames: acFrames,
      visionFrames: visFrames,
    };

    const nextCompleted = [...completedTurnsRef.current, finishedTurn];
    completedTurnsRef.current = nextCompleted;
    setCompletedTurns(nextCompleted);

    const nextIdx = currentTurnIndex + 1;
    if (nextIdx >= SCREENING_PROTOCOL_TURNS.length) {
      stopAllCapture();
      return { finished: true, turns: nextCompleted };
    }

    // Compute adaptive cue from completed turn
    const turnDurSec = Math.max(1, (now - promptEndedAtRef.current) / 1000);
    const dys = analyzeAnsweringDysfluency(transcript, acFrames, promptEndedAtRef.current, now);
    const ocu = analyzeOculomotorAndFACS(visFrames, turnDurSec);
    const kin = analyzeKinesicAdaptors(visFrames, dys, ocu);
    const psy = analyzePsycholinguistics(transcript, turnDurSec);
    const voiced = acFrames.filter((f) => f.isVoiced);
    const meanJitter =
      voiced.length > 0 ? voiced.reduce((a, b) => a + b.jitterPercent, 0) / voiced.length : 0.75;

    const cue: AdaptiveTelemetryCue = {
      jitterPercent: meanJitter,
      voiceBreakCount: dys.voiceBreakCount,
      hesitationLatencyMs: dys.responseLatencyMs,
      gazeAversionRatio: 1 - ocu.eyeContactRatio,
      fidgetIndex: kin.fidgetingIndex,
      nervousScratchingIndex: kin.nervousScratchingIndex,
      isMaskedSmile: ocu.isMaskedSmile,
      crisisFlagged: psy.crisisEvaluation.isCrisisFlagged,
      sentimentPolarity: psy.sentimentPolarity,
      psychomotorRetardationIndex: kin.psychomotorRetardationIndex,
    };

    // Reset per-turn buffers
    turnAcousticRef.current = [];
    turnVisionRef.current = [];
    finalTranscriptRef.current = '';
    updateTranscriptText('');
    promptEndedAtRef.current = now;
    setTurnElapsedSec(0);
    setCurrentTurnIndex(nextIdx);

    const nextUtterance = buildAdaptiveAgentUtterance(nextIdx, cue, fastTrackMode);
    setCurrentUtterance(nextUtterance);
    speakPrompt(nextUtterance);

    return { finished: false, turns: nextCompleted };
  }, [currentTurnIndex, currentUtterance, fastTrackMode, speakPrompt, stopAllCapture, updateTranscriptText]);

  const resetSession = useCallback(() => {
    stopAllCapture();
    completedTurnsRef.current = [];
    setCompletedTurns([]);
    turnAcousticRef.current = [];
    turnVisionRef.current = [];
    finalTranscriptRef.current = '';
    updateTranscriptText('');
    setCurrentTurnIndex(0);
    setTurnElapsedSec(0);
    setTotalElapsedSec(0);
    setLiveTelemetry(DEFAULT_TELEMETRY);
    setCurrentUtterance(buildAdaptiveAgentUtterance(0, undefined, fastTrackMode));
  }, [fastTrackMode, stopAllCapture, updateTranscriptText]);

  return {
    workerReady,
    speechSupported,
    cameraReady,
    micReady,
    hardwareError,
    isCapturing,
    isAgentSpeaking,
    ttsMuted,
    setTtsMuted,
    currentTurnIndex,
    currentUtterance,
    turnElapsedSec,
    totalElapsedSec,
    liveTranscript,
    setLiveTranscript: updateTranscriptText,
    waveformBars,
    liveTelemetry,
    completedTurns,
    attachVideoElement,
    startHardwareProbe,
    stopAllCapture,
    beginInterview,
    replayCurrentPrompt,
    advanceTurn,
    resetSession,
  };
}
