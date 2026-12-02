import { useState, useEffect, useRef, useCallback } from 'react';
import { AcousticSignalAnalyzer, AcousticFrameResult } from '@/lib/telemetry/acoustic-analyzer';

export interface AcousticAnalysisHook {
  isAnalyzing: boolean;
  pitchHz: number;
  isVoiced: boolean;
  rmsEnergy: number;
  jitterPercent: number;
  shimmerPercent: number;
  pitchVariance: number;
  isFlatAffect: boolean;
  acousticStressScore: number;
  latestResult: AcousticFrameResult | null;
  isCalibrating: boolean;
  isCalibrated: boolean;
  calibrationProgress: number;
  baselineF0: number;
  normalizedJitterRatio: number;
  normalizedShimmerRatio: number;
  snrDb: number;
  isLowSNR: boolean;
  startCalibration: (durationMs?: number) => void;
}

interface AcousticTelemetryState {
  isAnalyzing: boolean;
  pitchHz: number;
  isVoiced: boolean;
  rmsEnergy: number;
  jitterPercent: number;
  shimmerPercent: number;
  pitchVariance: number;
  isFlatAffect: boolean;
  acousticStressScore: number;
  latestResult: AcousticFrameResult | null;
  isCalibrating: boolean;
  isCalibrated: boolean;
  calibrationProgress: number;
  baselineF0: number;
  normalizedJitterRatio: number;
  normalizedShimmerRatio: number;
  snrDb: number;
  isLowSNR: boolean;
}

const INITIAL_ACOUSTIC_STATE: AcousticTelemetryState = {
  isAnalyzing: false,
  pitchHz: 0,
  isVoiced: false,
  rmsEnergy: 0,
  jitterPercent: 0.8,
  shimmerPercent: 2.2,
  pitchVariance: 40.0,
  isFlatAffect: false,
  acousticStressScore: 1.0,
  latestResult: null,
  isCalibrating: false,
  isCalibrated: false,
  calibrationProgress: 0,
  baselineF0: 120.0,
  normalizedJitterRatio: 1.0,
  normalizedShimmerRatio: 1.0,
  snrDb: 25.0,
  isLowSNR: false,
};

export function useAcousticAnalysis(mediaStream: MediaStream | null): AcousticAnalysisHook {
  // Single batched state object prevents 14x re-renders per throttled DSP frame
  const [telemetry, setTelemetry] = useState<AcousticTelemetryState>(INITIAL_ACOUSTIC_STATE);

  const analyzerRef = useRef<AcousticSignalAnalyzer | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const sourceNodeRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const workletNodeRef = useRef<AudioWorkletNode | null>(null);
  const processorNodeRef = useRef<ScriptProcessorNode | null>(null);

  const startCalibration = useCallback((durationMs: number = 15000) => {
    if (analyzerRef.current) {
      analyzerRef.current.startCalibration(durationMs);
      setTelemetry(prev => ({ ...prev, isCalibrating: true, calibrationProgress: 0 }));
    }
  }, []);

  useEffect(() => {
    if (!mediaStream) {
      setTimeout(() => setTelemetry(prev => ({ ...prev, isAnalyzing: false })), 0);
      return;
    }

    const audioTracks = mediaStream.getAudioTracks();
    if (audioTracks.length === 0) {
      setTimeout(() => setTelemetry(prev => ({ ...prev, isAnalyzing: false })), 0);
      return;
    }

    let isCancelled = false;

    const startAudioProcessing = async () => {
      try {
        const AudioContextClass = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AudioContextClass) return;

        const audioCtx = new AudioContextClass();
        audioContextRef.current = audioCtx;

        if (audioCtx.state === 'suspended') {
          await audioCtx.resume();
        }

        const analyzer = new AcousticSignalAnalyzer(audioCtx.sampleRate);
        analyzerRef.current = analyzer;

        // Auto-start 15-second individual baseline calibration
        analyzer.startCalibration(15000);

        const source = audioCtx.createMediaStreamSource(mediaStream);
        sourceNodeRef.current = source;

        const dummyGain = audioCtx.createGain();
        dummyGain.gain.value = 0;
        dummyGain.connect(audioCtx.destination);

        let frameThrottle = 0;

        const handleAudioFrame = (channelData: Float32Array) => {
          if (isCancelled) return;
          const result = analyzer.processFrame(channelData);

          frameThrottle++;
          if (frameThrottle % 2 !== 0) return;

          const calStatus = analyzer.getCalibrationProgress();
          const base = calStatus.isCalibrated ? analyzer.getBaseline() : null;

          setTelemetry({
            isAnalyzing: true,
            pitchHz: result.pitchHz,
            isVoiced: result.isVoiced,
            rmsEnergy: result.rmsEnergy,
            jitterPercent: result.jitterPercent,
            shimmerPercent: result.shimmerPercent,
            pitchVariance: result.pitchVariance,
            isFlatAffect: result.isFlatAffect,
            acousticStressScore: result.acousticStressScore,
            normalizedJitterRatio: result.normalizedJitterRatio ?? 1.0,
            normalizedShimmerRatio: result.normalizedShimmerRatio ?? 1.0,
            snrDb: result.snrDb,
            isLowSNR: result.isLowSNR,
            latestResult: result,
            isCalibrating: calStatus.isCalibrating,
            isCalibrated: calStatus.isCalibrated,
            calibrationProgress: calStatus.progressPercent,
            baselineF0: base ? base.baselineF0 : 120.0,
          });
        };

        let workletAttached = false;

        if (audioCtx.audioWorklet) {
          try {
            await audioCtx.audioWorklet.addModule('/worklets/acoustic-processor.js');

            const workletNode = new AudioWorkletNode(audioCtx, 'acoustic-worklet-processor');
            workletNodeRef.current = workletNode;

            workletNode.port.onmessage = (event: MessageEvent<Float32Array>) => {
              handleAudioFrame(event.data);
            };

            source.connect(workletNode);
            workletNode.connect(dummyGain);
            workletAttached = true;
          } catch (workletError: unknown) {
            console.info("[useAcousticAnalysis] Worklet initialization fallback to ScriptProcessor:", workletError);
          }
        }

        if (!workletAttached) {
          const processor = audioCtx.createScriptProcessor(2048, 1, 1);
          processorNodeRef.current = processor;

          processor.onaudioprocess = (e: AudioProcessingEvent) => {
            const inputChannel = e.inputBuffer.getChannelData(0);
            handleAudioFrame(inputChannel);
          };

          source.connect(processor);
          processor.connect(dummyGain);
        }

        if (!isCancelled) {
          setTelemetry(prev => ({ ...prev, isAnalyzing: true, isCalibrating: true }));
        }
      } catch (err: unknown) {
        console.warn("[useAcousticAnalysis] Audio initialization failed:", err instanceof Error ? err.message : String(err));
      }
    };

    void startAudioProcessing();

    return () => {
      isCancelled = true;
      if (sourceNodeRef.current) {
        try { sourceNodeRef.current.disconnect(); } catch {}
      }
      if (workletNodeRef.current) {
        try { workletNodeRef.current.disconnect(); } catch {}
      }
      if (processorNodeRef.current) {
        try { processorNodeRef.current.disconnect(); } catch {}
      }
      if (audioContextRef.current) {
        try { audioContextRef.current.close(); } catch {}
      }
      setTelemetry(prev => ({ ...prev, isAnalyzing: false }));
    };
  }, [mediaStream]);

  return {
    ...telemetry,
    startCalibration,
  };
}
