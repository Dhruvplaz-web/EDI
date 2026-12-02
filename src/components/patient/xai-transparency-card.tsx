'use client'

import { ShieldCheck, Info } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export function XAITransparencyCard() {
  return (
    <Card className="bg-card border border-border rounded-xl text-foreground font-sans">
      <CardHeader className="pb-3">
        <CardTitle className="text-[15px] font-medium text-foreground flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-primary shrink-0" strokeWidth={1.5} />
          <span>On-device privacy &amp; XAI transparency</span>
        </CardTitle>
        <CardDescription className="text-[12px] text-muted-foreground">
          How your 10-second calibration and local telemetry operate during a clinical session.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-3 text-xs text-muted-foreground">
        <div className="p-3.5 bg-background border border-border rounded-xl space-y-1">
          <div className="text-primary font-mono font-medium text-[11px] flex items-center gap-1.5">
            <Info className="w-3.5 h-3.5 shrink-0" /> Zero video retention (DPDP Act 2023)
          </div>
          <p className="text-foreground/85 leading-relaxed text-[12px]">
            Raw camera frames stay in volatile browser WebWorker memory. No consultation audio or video is persisted to external GPU clusters.
          </p>
        </div>

        <div className="p-3.5 bg-background border border-border rounded-xl space-y-1">
          <div className="text-primary font-mono font-medium text-[11px] flex items-center gap-1.5">
            <Info className="w-3.5 h-3.5 shrink-0" /> Personal baseline calibration
          </div>
          <p className="text-foreground/85 leading-relaxed text-[12px]">
            Your initial neutral calibration sets an individual baseline (μ_base), measuring session shifts relative to you rather than generic averages.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
