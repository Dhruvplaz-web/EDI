'use client'

import { useState } from 'react';
import { Pill, CheckCircle2, X } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

export function PredictiveMedicationNudge() {
  const [isVisible, setIsVisible] = useState(true);
  const [taken, setTaken] = useState(false);

  if (!isVisible) return null;

  return (
    <Card className="border border-border bg-card rounded-xl overflow-hidden">
      <CardContent className="p-0">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between px-5 py-4 gap-4 border-l-2 border-primary">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 border ${
              taken
                ? 'bg-[#16A34A]/10 text-[#16A34A] border-[#16A34A]/20'
                : 'bg-accent text-primary border-primary/20'
            }`}>
              {taken ? <CheckCircle2 className="w-4 h-4" strokeWidth={1.5} /> : <Pill className="w-4 h-4" strokeWidth={1.5} />}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-[14px] font-medium text-foreground">
                  {taken ? 'Escitalopram 10 mg logged' : 'Scheduled dose: Escitalopram 10 mg'}
                </h3>
                <span className="text-[11px] font-mono text-muted-foreground">
                  {taken ? 'Recorded' : 'Daily reminder'}
                </span>
              </div>
              <p className="text-[13px] text-muted-foreground mt-0.5">
                {taken
                  ? 'Adherence saved to your personal log for clinician review.'
                  : 'Log your morning dose to keep your follow-up adherence record accurate.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {!taken && (
              <Button
                onClick={() => setTaken(true)}
                className="h-9 px-4 bg-primary hover:bg-primary/90 text-primary-foreground text-[13px] font-medium rounded-lg"
              >
                Log dose
              </Button>
            )}
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setIsVisible(false)}
              aria-label="Dismiss reminder"
              className="h-9 w-9 text-muted-foreground hover:text-foreground"
            >
              <X className="w-4 h-4" strokeWidth={1.5} />
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
