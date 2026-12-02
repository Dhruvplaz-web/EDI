'use client'

import React from 'react';
import { Play, CheckCircle2, Activity } from 'lucide-react';

export type SimulationScenarioId = 'calm' | 'masked' | 'blunted' | 'crisis';

export interface SimulationTelemetryProfile {
  id: SimulationScenarioId;
  name: string;
  badge: string;
  badgeColor: string;
  description: string;
  au4BrowDown: number;
  au15MouthFrown: number;
  pitchHz: number;
  jitterPercent: number;
  shimmerPercent: number;
  pitchVariance: number;
  isFlatAffect: boolean;
  isVoiced: boolean;
  speechVelocityWpm: number;
  linguisticSeverity: number;
  sentimentPolarity: number;
  crisisAlert: boolean;
  samplePhrase: string;
  subjectiveScore: number;
  flaggedTokens: string[];
}

export const SIMULATION_SCENARIOS: Record<SimulationScenarioId, SimulationTelemetryProfile> = {
  calm: {
    id: 'calm',
    name: 'Calm Baseline',
    badge: 'Euthymic (F00)',
    badgeColor: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    description: 'Relaxed facial geometry, normal vocal jitter (< 1.0%), congruent positive sentiment.',
    au4BrowDown: 0.05,
    au15MouthFrown: 0.08,
    pitchHz: 128.5,
    jitterPercent: 0.65,
    shimmerPercent: 1.85,
    pitchVariance: 38.0,
    isFlatAffect: false,
    isVoiced: true,
    speechVelocityWpm: 135,
    linguisticSeverity: 1.5,
    sentimentPolarity: 0.6,
    crisisAlert: false,
    samplePhrase: "I've been sleeping 7 hours each night and doing the 4-4-4-4 box breathing exercises regularly.",
    subjectiveScore: 2.5,
    flaggedTokens: []
  },
  masked: {
    id: 'masked',
    name: 'Masked Incongruence',
    badge: 'Symptom Masking (High D)',
    badgeColor: 'bg-amber-50 text-amber-700 border-amber-200',
    description: 'Smiling verbal self-report masking elevated AU15 lip depressor and vocal micro-tremor.',
    au4BrowDown: 0.68,
    au15MouthFrown: 0.78,
    pitchHz: 192.0,
    jitterPercent: 3.45,
    shimmerPercent: 7.20,
    pitchVariance: 24.5,
    isFlatAffect: false,
    isVoiced: true,
    speechVelocityWpm: 110,
    linguisticSeverity: 2.0,
    sentimentPolarity: 0.45,
    crisisAlert: false,
    samplePhrase: "Everything is totally fine doctor, I'm smiling, really nothing is wrong at work or home.",
    subjectiveScore: 2.0,
    flaggedTokens: ['fine', 'nothing is wrong']
  },
  blunted: {
    id: 'blunted',
    name: 'Psychomotor Blunting',
    badge: 'Flat Affect (F32.2)',
    badgeColor: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    description: 'Hypomimia, acoustic pitch variance < 10 Hz, slow monotonic speech velocity (< 70 WPM).',
    au4BrowDown: 0.12,
    au15MouthFrown: 0.22,
    pitchHz: 102.0,
    jitterPercent: 1.15,
    shimmerPercent: 3.10,
    pitchVariance: 7.8,
    isFlatAffect: true,
    isVoiced: true,
    speechVelocityWpm: 62,
    linguisticSeverity: 7.5,
    sentimentPolarity: -0.65,
    crisisAlert: false,
    samplePhrase: "It doesn't... really matter anymore... just exhausted all day... can't feel much of anything.",
    subjectiveScore: 8.5,
    flaggedTokens: ['exhausted', 'matter']
  },
  crisis: {
    id: 'crisis',
    name: 'Acute Crisis',
    badge: 'Emergency Triage',
    badgeColor: 'bg-rose-50 text-rose-700 border-rose-200',
    description: 'Sustained AU4 brow furrow, acoustic pitch instability, overt suicidal ideation markers.',
    au4BrowDown: 0.92,
    au15MouthFrown: 0.88,
    pitchHz: 255.0,
    jitterPercent: 4.80,
    shimmerPercent: 9.60,
    pitchVariance: 58.0,
    isFlatAffect: false,
    isVoiced: true,
    speechVelocityWpm: 145,
    linguisticSeverity: 9.5,
    sentimentPolarity: -0.92,
    crisisAlert: true,
    samplePhrase: "I can't take this pain anymore, everyone would genuinely be better off without me here.",
    subjectiveScore: 9.8,
    flaggedTokens: ['cannot take this pain', 'better off without me']
  }
};

interface ClinicalSimulationControllerProps {
  isSimulating: boolean;
  onToggleSimulating: (active: boolean) => void;
  activeScenario: SimulationScenarioId;
  onSelectScenario: (id: SimulationScenarioId) => void;
}

export function ClinicalSimulationController({
  isSimulating,
  onToggleSimulating,
  activeScenario,
  onSelectScenario
}: ClinicalSimulationControllerProps) {
  return (
    <div className="bg-card border border-border rounded-xl p-4 text-foreground">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex items-start gap-2.5 text-left">
          <span className="w-2 h-2 rounded-full bg-primary mt-1.5 shrink-0" aria-hidden="true" />
          <div>
            <h4 className="text-[14px] font-medium text-foreground flex items-center gap-2">
              <Activity className="w-4 h-4 text-primary shrink-0" strokeWidth={1.5} />
              <span>Clinical presentation simulator</span>
            </h4>
            <p className="text-[12px] text-muted-foreground mt-0.5">
              Run standardized patient baselines to test acoustic and facial signal discrepancy detection
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onToggleSimulating(!isSimulating)}
          className={`h-9 text-[13px] px-3.5 rounded-lg font-medium transition-colors duration-150 inline-flex items-center gap-2 shrink-0 ${
            isSimulating
              ? 'bg-primary hover:bg-primary/90 text-primary-foreground'
              : 'border border-border bg-background text-foreground hover:bg-secondary'
          }`}
        >
          {isSimulating ? (
            <>
              <CheckCircle2 className="w-4 h-4" strokeWidth={1.5} />
              <span>Simulation active</span>
            </>
          ) : (
            <>
              <Play className="w-4 h-4" strokeWidth={1.5} />
              <span>Start simulation test</span>
            </>
          )}
        </button>
      </div>

      {isSimulating && (
        <div className="mt-4 pt-4 border-t border-border text-left space-y-3">
          <div className="text-[12px] text-muted-foreground flex flex-wrap items-center justify-between gap-2">
            <span>Select a standardized clinical profile</span>
            <span className="font-mono text-primary">Multimodal fusion model</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {(Object.keys(SIMULATION_SCENARIOS) as SimulationScenarioId[]).map((scenarioKey) => {
              const sc = SIMULATION_SCENARIOS[scenarioKey];
              const isSelected = activeScenario === scenarioKey;

              return (
                <button
                  type="button"
                  key={scenarioKey}
                  onClick={() => onSelectScenario(scenarioKey)}
                  className={`text-left p-3 rounded-lg border transition-colors duration-150 ${
                    isSelected
                      ? 'bg-accent border-primary text-foreground'
                      : 'bg-background border-border hover:border-foreground/25'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-[13px] font-medium text-foreground">{sc.name}</span>
                    <span className="text-[11px] font-mono text-muted-foreground shrink-0">
                      {sc.badge}
                    </span>
                  </div>
                  <p className="text-[12px] text-muted-foreground line-clamp-2 leading-relaxed">
                    {sc.description}
                  </p>
                </button>
              );
            })}
          </div>

          <div className="p-3 bg-background border border-border rounded-lg flex flex-col sm:flex-row items-start sm:items-center justify-between text-[12px] font-mono text-muted-foreground gap-2 tabular-nums">
            <span className="text-foreground truncate max-w-full">
              &ldquo;{SIMULATION_SCENARIOS[activeScenario].samplePhrase}&rdquo;
            </span>
            <span className="shrink-0">
              AU4 {SIMULATION_SCENARIOS[activeScenario].au4BrowDown} · Jitter {SIMULATION_SCENARIOS[activeScenario].jitterPercent}% · {SIMULATION_SCENARIOS[activeScenario].speechVelocityWpm} WPM
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
