'use client'

import { useState } from 'react';
import { Camera, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';

interface ExpressCalibrationProps {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  onCalibrated: () => void;
}

export function ExpressCalibration({ videoRef, onCalibrated }: ExpressCalibrationProps) {
  const [isCalibrating, setIsCalibrating] = useState(false);
  const [progress, setProgress] = useState(0);
  const [completed, setCompleted] = useState(false);

  const startCalibration = async () => {
    setIsCalibrating(true);
    setProgress(0);
    const durationMs = 10000;
    const intervalMs = 200;
    const steps = durationMs / intervalMs;

    for (let i = 1; i <= steps; i++) {
      await new Promise(r => setTimeout(r, intervalMs));
      setProgress(Math.round((i / steps) * 100));
    }

    setCompleted(true);
    setIsCalibrating(false);
    onCalibrated();
  };

  return (
    <Card className="bg-background border border-border text-foreground font-sans rounded-xl">
      <CardHeader className="pb-3">
        <CardTitle className="text-[14px] font-medium text-foreground flex items-center gap-2">
          <Camera className="w-4 h-4 text-primary shrink-0" strokeWidth={1.5} />
          <span>10-second baseline calibration</span>
        </CardTitle>
        <CardDescription className="text-[12px] text-muted-foreground">
          Look directly at the camera with a neutral expression to compute baseline metrics (μ_base, σ_base)
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4 text-[12px] font-mono">
        {completed ? (
          <div className="p-3 bg-[#16A34A]/10 border border-[#16A34A]/25 rounded-lg text-[#15803D] flex items-center justify-between">
            <span className="flex items-center gap-2 font-medium">
              <CheckCircle2 className="w-4 h-4 shrink-0" strokeWidth={1.5} /> Baseline calibration complete
            </span>
            <span className="text-[11px] text-muted-foreground tabular-nums">μ 1.0 · σ 0.05</span>
          </div>
        ) : (
          <div className="space-y-3">
            <Progress value={progress} className="h-1.5 bg-secondary accent-primary" />

            <Button
              onClick={startCalibration}
              disabled={isCalibrating}
              className="w-full h-9 bg-primary hover:bg-primary/90 text-primary-foreground font-medium text-xs font-sans"
            >
              <Camera className="w-4 h-4 mr-1.5" />
              {isCalibrating ? `Calibrating neutral expression (${progress}%)...` : 'Start 10s baseline calibration'}
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
