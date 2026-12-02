'use client'

import { useState } from 'react';
import { Sliders, RefreshCcw } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

interface StressWeightAdjusterProps {
  onWeightsChange: (weights: { alpha: number; beta: number }) => void;
}

export function StressWeightAdjuster({ onWeightsChange }: StressWeightAdjusterProps) {
  const [alpha, setAlpha] = useState(0.6);
  const [beta, setBeta] = useState(0.4);

  const handleAlphaChange = (val: number) => {
    setAlpha(val);
    onWeightsChange({ alpha: val, beta });
  };

  const handleBetaChange = (val: number) => {
    setBeta(val);
    onWeightsChange({ alpha, beta: val });
  };

  const handleReset = () => {
    setAlpha(0.6);
    setBeta(0.4);
    onWeightsChange({ alpha: 0.6, beta: 0.4 });
  };

  return (
    <Card className="bg-card border border-border rounded-xl text-foreground font-sans">
      <CardHeader className="pb-3 border-b border-border">
        <div className="flex justify-between items-center gap-2">
          <CardTitle className="text-[15px] font-medium text-foreground flex items-center gap-2">
            <Sliders className="w-4 h-4 text-primary" strokeWidth={1.5} />
            <span>Dynamic kinematic weight calibration</span>
          </CardTitle>
          <Button variant="ghost" size="sm" onClick={handleReset} className="text-xs text-muted-foreground hover:text-foreground h-8">
            <RefreshCcw className="w-3 h-3 mr-1" /> Reset default
          </Button>
        </div>
        <CardDescription className="text-[12px] text-muted-foreground">
          Calibrate blendshape weights (α, β) for patients with facial asymmetry or motor tics.
        </CardDescription>
      </CardHeader>

      <CardContent className="pt-4 space-y-4 text-xs font-mono">
        <div className="space-y-2 p-3.5 bg-background border border-border rounded-xl">
          <div className="flex justify-between text-foreground font-medium">
            <span>AU4 Eyebrow weight (α)</span>
            <span className="text-primary tabular-nums">{(alpha * 100).toFixed(0)}%</span>
          </div>
          <input
            type="range"
            min={0.1}
            max={1.0}
            step={0.05}
            value={alpha}
            onChange={(e) => handleAlphaChange(parseFloat(e.target.value))}
            className="w-full accent-primary cursor-pointer"
          />
        </div>

        <div className="space-y-2 p-3.5 bg-background border border-border rounded-xl">
          <div className="flex justify-between text-foreground font-medium">
            <span>AU15 Mouth tension weight (β)</span>
            <span className="text-primary tabular-nums">{(beta * 100).toFixed(0)}%</span>
          </div>
          <input
            type="range"
            min={0.1}
            max={1.0}
            step={0.05}
            value={beta}
            onChange={(e) => handleBetaChange(parseFloat(e.target.value))}
            className="w-full accent-primary cursor-pointer"
          />
        </div>
      </CardContent>
    </Card>
  );
}
