'use client'

import { AlertTriangle, Cpu, Mic, Volume2, Brain } from 'lucide-react';

interface ModalityRadarHUDProps {
  rawStress: number;
  emaStress: number;
  discrepancy: number;
  isAlertActive: boolean;
  au4BrowDown: number;
  au15MouthFrown: number;
  speechJitter?: number;
  pitchHz?: number;
  pitchVariance?: number;
  isFlatAffect?: boolean;
  isVoiced?: boolean;
  attentionWeights?: {
    visual: number;
    acoustic: number;
    linguistic: number;
  };
}

export function ModalityRadarHUD({
  emaStress,
  discrepancy,
  isAlertActive,
  au4BrowDown,
  au15MouthFrown,
  speechJitter = 0.8,
  pitchHz = 0,
  isFlatAffect = false,
  isVoiced = false,
  attentionWeights = { visual: 0.33, acoustic: 0.34, linguistic: 0.33 }
}: ModalityRadarHUDProps) {
  const isHighSeverity = emaStress >= 7.5;
  const isHighJitter = speechJitter >= 2.5;

  return (
    <div className="w-full lg:w-auto lg:absolute lg:top-4 lg:right-4 z-30 space-y-2.5 pointer-events-auto max-w-full lg:max-w-xs font-sans text-left">
      <div className="p-3 sm:p-4 rounded-xl border border-border bg-card/95 text-foreground backdrop-blur-md shadow-sm transition-colors">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <span className="w-2 h-2 rounded-full bg-primary animate-pulse" />
            <span className="text-xs font-medium uppercase tracking-wider font-mono text-foreground">Clinical Severity</span>
          </div>
          <span className={`font-mono font-semibold text-lg tabular-nums ${isHighSeverity ? 'text-destructive' : 'text-foreground'}`}>
            {emaStress.toFixed(1)} <span className="text-xs font-normal text-muted-foreground">/ 10</span>
          </span>
        </div>

        {/* Action Unit Metrics (Kinematic Face) */}
        <div className="mt-3 pt-2.5 border-t border-border grid grid-cols-2 gap-2 text-xs font-mono">
          <div>
            <span className="text-muted-foreground">Brow furrow:</span>
            <span className="ml-1 text-foreground font-medium tabular-nums">{(au4BrowDown * 100).toFixed(0)}%</span>
          </div>
          <div>
            <span className="text-muted-foreground">Lip depressor:</span>
            <span className="ml-1 text-foreground font-medium tabular-nums">{(au15MouthFrown * 100).toFixed(0)}%</span>
          </div>
        </div>

        {/* Vocal Acoustic Metrics (Microphone DSP) */}
        <div className="mt-2.5 pt-2 border-t border-border grid grid-cols-2 gap-2 text-xs font-mono">
          <div>
            <span className="text-muted-foreground flex items-center">
              <Mic className="w-3 h-3 mr-1 text-primary" strokeWidth={1.75} /> Jitter:
            </span>
            <span className={`ml-1 font-medium tabular-nums ${isHighJitter ? 'text-destructive' : 'text-foreground'}`}>
              {speechJitter.toFixed(1)}%
            </span>
          </div>
          <div>
            <span className="text-muted-foreground flex items-center">
              <Volume2 className="w-3 h-3 mr-1 text-primary" strokeWidth={1.75} /> Pitch:
            </span>
            <span className="ml-1 text-foreground font-medium tabular-nums">
              {isVoiced && pitchHz > 0 ? `${pitchHz.toFixed(0)} Hz` : 'Quiet'}
            </span>
          </div>
        </div>

        {/* Dynamic Multimodal Cross-Attention Distribution */}
        {attentionWeights && (
          <div className="mt-2.5 pt-2 border-t border-border text-[11px] font-mono space-y-1.5">
            <div className="flex justify-between text-muted-foreground">
              <span className="flex items-center">
                <Brain className="w-3 h-3 mr-1 text-primary" strokeWidth={1.75} /> Signal Influence:
              </span>
              <span className="text-primary font-medium">Active</span>
            </div>
            <div className="grid grid-cols-3 gap-1.5 text-center font-medium">
              <div className="bg-background py-1.5 px-1 rounded border border-border">
                <span className="text-muted-foreground text-[9px] block">Voice</span>
                <span className="text-foreground font-medium tabular-nums">{(attentionWeights.acoustic * 100).toFixed(0)}%</span>
              </div>
              <div className="bg-background py-1.5 px-1 rounded border border-border">
                <span className="text-muted-foreground text-[9px] block">Face</span>
                <span className="text-primary font-medium tabular-nums">{(attentionWeights.visual * 100).toFixed(0)}%</span>
              </div>
              <div className="bg-background py-1.5 px-1 rounded border border-border">
                <span className="text-muted-foreground text-[9px] block">Words</span>
                <span className="text-foreground font-medium tabular-nums">{(attentionWeights.linguistic * 100).toFixed(0)}%</span>
              </div>
            </div>
          </div>
        )}

        {/* Flat Affect Warning Badge */}
        {isFlatAffect && (
          <div className="mt-2.5 px-2.5 py-1.5 bg-destructive/10 border border-destructive/30 rounded-lg text-xs font-medium text-destructive flex items-center">
            <AlertTriangle className="w-3.5 h-3.5 mr-1.5 shrink-0" strokeWidth={1.75} />
            Flat emotional expression detected
          </div>
        )}
      </div>

      {/* Cross-Modal Discrepancy Alert Badge */}
      {isAlertActive && (
        <div className="p-3 bg-card border border-destructive/40 rounded-xl text-foreground backdrop-blur-md shadow-sm">
          <div className="flex items-start space-x-2">
            <AlertTriangle className="w-4 h-4 text-destructive shrink-0 mt-0.5" strokeWidth={1.75} />
            <div>
              <div className="text-xs font-medium text-destructive">Observed Discrepancy Alert</div>
              <div className="text-[11px] text-muted-foreground mt-0.5">
                Verbal response contrasts with physical indicators (Gap:{' '}
                <span className="font-mono font-semibold text-foreground tabular-nums">{discrepancy.toFixed(1)}</span>)
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Edge Compute Health Badge */}
      <div className="px-3 py-1.5 bg-card/95 border border-border rounded-lg text-[11px] text-muted-foreground backdrop-blur-md flex items-center justify-between font-mono">
        <span className="flex items-center">
          <Cpu className="w-3 h-3 mr-1 text-primary inline" strokeWidth={1.75} /> Local Signal Engine
        </span>
        <span className="text-primary font-medium">Live</span>
      </div>
    </div>
  );
}
