'use client'

import { useState } from 'react';
import { Compass } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

export function SensoryGrounding() {
  const [step, setStep] = useState(0);

  const steps = [
    { count: 5, prompt: "Tap 5 steady shapes on your screen to ground visual awareness.", items: ["Circle", "Square", "Triangle", "Diamond", "Hexagon"] },
    { count: 4, prompt: "Identify 4 physical textures you can feel right now.", items: ["Chair Cushion", "Desk Surface", "Fabric Sleeve", "Floor Surface"] },
    { count: 3, prompt: "Listen closely for 3 ambient sounds around you.", items: ["Fan Hum", "Breathing Rhythm", "Distant Traffic"] },
    { count: 2, prompt: "Acknowledge 2 comforting scents or deep breaths.", items: ["Fresh Air", "Slow Exhale"] },
    { count: 1, prompt: "Recite 1 grounding statement.", items: ["I am safe and supported in this care session"] }
  ];

  const current = steps[step];

  return (
    <Card className="bg-card border border-border text-foreground font-sans rounded-xl">
      <CardHeader className="pb-3">
        <CardTitle className="text-[15px] font-medium text-foreground flex items-center gap-2">
          <Compass className="w-4 h-4 text-primary shrink-0" strokeWidth={1.5} />
          <span>5-4-3-2-1 sensory grounding</span>
        </CardTitle>
        <CardDescription className="text-[12px] text-muted-foreground">
          Structured attention anchor to ease acute anxiety in the waiting room
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4 text-[13px]">
        <div className="p-4 bg-background border border-border rounded-xl space-y-2.5">
          <div className="text-primary font-medium text-[13px] tabular-nums">
            Step {step + 1} of 5 · {current.count} items
          </div>
          <p className="text-foreground leading-relaxed">{current.prompt}</p>

          <div className="flex flex-wrap gap-2 pt-2">
            {current.items.map((item, idx) => (
              <button
                type="button"
                key={idx}
                className="px-3 py-1.5 bg-card border border-border text-foreground rounded-lg font-mono text-[12px] hover:border-foreground/30 active:scale-[0.98] transition-colors duration-150"
              >
                {item}
              </button>
            ))}
          </div>
        </div>

        <div className="flex justify-between items-center pt-1">
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setStep((step + 1) % steps.length)}
            className="text-xs text-slate-600 hover:text-slate-900 font-semibold"
          >
            {step === 4 ? 'Restart Grounding Loop' : 'Next Grounding Step →'}
          </Button>

          <span className="text-[10px] text-slate-500 font-mono">Cognitive Bio-Feedback</span>
        </div>
      </CardContent>
    </Card>
  );
}
