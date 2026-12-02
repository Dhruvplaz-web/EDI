'use client'

import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Wind, Play, Pause } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

export function BoxBreathing() {
  const [isActive, setIsActive] = useState(false);
  const [phase, setPhase] = useState<'Inhale' | 'Hold' | 'Exhale' | 'Hold (Rest)'>('Inhale');

  useEffect(() => {
    if (!isActive) return;

    const phases: Array<'Inhale' | 'Hold' | 'Exhale' | 'Hold (Rest)'> = ['Inhale', 'Hold', 'Exhale', 'Hold (Rest)'];
    let idx = 0;

    const interval = setInterval(() => {
      idx = (idx + 1) % phases.length;
      setPhase(phases[idx]);
    }, 4000);

    return () => clearInterval(interval);
  }, [isActive]);

  return (
    <Card className="bg-card border border-border rounded-xl text-foreground font-sans">
      <CardHeader className="pb-3">
        <CardTitle className="text-[15px] font-medium text-foreground flex items-center gap-2">
          <Wind className="w-4 h-4 text-primary shrink-0" strokeWidth={1.5} />
          <span>Box breathing (4-4-4-4)</span>
        </CardTitle>
        <CardDescription className="text-[12px] text-muted-foreground">
          Guided breathing cadence to settle autonomic arousal before your consultation
        </CardDescription>
      </CardHeader>

      <CardContent className="flex flex-col items-center justify-center py-6 space-y-6">
        <div className="w-40 h-40 flex items-center justify-center relative bg-background rounded-full border border-border">
          <motion.div
            animate={{
              scale: phase === 'Inhale' ? 1.25 : phase === 'Exhale' ? 0.78 : 1.04,
              opacity: phase === 'Inhale' ? 1.0 : 0.82
            }}
            transition={{ duration: 4, ease: "easeInOut" }}
            className="w-28 h-28 rounded-full bg-primary/15 border-2 border-primary flex items-center justify-center text-foreground font-mono text-[12px] font-medium text-center px-2"
          >
            {isActive ? phase : 'Ready'}
          </motion.div>
        </div>

        <Button
          size="sm"
          onClick={() => setIsActive(!isActive)}
          className="h-9 bg-foreground hover:opacity-90 text-background font-medium text-xs px-5 rounded-lg"
        >
          {isActive ? <Pause className="w-3.5 h-3.5 mr-1.5" /> : <Play className="w-3.5 h-3.5 mr-1.5" />}
          {isActive ? 'Pause exercise' : 'Start 4-4-4-4 cycle'}
        </Button>
      </CardContent>
    </Card>
  );
}
