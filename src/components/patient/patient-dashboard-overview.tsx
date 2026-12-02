'use client'

import Link from 'next/link';
import { Video, CheckCircle2, Sparkles, ArrowRight } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts';
import { AgenticCbtCompanion } from './agentic-cbt-companion';
import { WearableBiomarkerDashboard } from './wearable-biomarker-dashboard';
import { PredictiveMedicationNudge } from './predictive-medication-nudge';

const moodTrends = [
  { day: 'Mon', stress: 7.2, baseline: 5.0 },
  { day: 'Tue', stress: 6.5, baseline: 5.0 },
  { day: 'Wed', stress: 5.8, baseline: 5.0 },
  { day: 'Thu', stress: 4.6, baseline: 5.0 },
  { day: 'Fri', stress: 3.8, baseline: 5.0 },
  { day: 'Sat', stress: 4.2, baseline: 5.0 },
  { day: 'Sun', stress: 3.4, baseline: 5.0 },
];

interface PatientDashboardOverviewProps {
  onNavigateTab: (tabId: string) => void;
}

export function PatientDashboardOverview({ onNavigateTab }: PatientDashboardOverviewProps) {
  return (
    <div className="space-y-6 font-sans">
      <PredictiveMedicationNudge />

      {/* Live 2-3 Min Multimodal AI Assessment Banner */}
      <Card className="bg-card border border-primary/25 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-primary shrink-0" strokeWidth={1.5} />
            <span className="text-[11px] font-mono uppercase tracking-wider text-primary">
              Pre-Consultation AI Screening
            </span>
          </div>
          <h3 className="text-[16px] font-medium text-foreground">
            Live 2–3 Minute Multimodal Patient Assessment
          </h3>
          <p className="text-[13px] text-muted-foreground">
            Complete an empathetic 5-turn voice &amp; facial screening to share objective vocal, gaze, and kinesic insights with your psychiatrist.
          </p>
        </div>
        <Link href="/patient/assessment" className="shrink-0">
          <Button className="h-10 px-4 bg-primary hover:bg-primary/90 text-primary-foreground text-[13px] font-medium rounded-lg inline-flex items-center gap-2">
            <span>Launch AI Assessment</span>
            <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
          </Button>
        </Link>
      </Card>

      {/* Summary Stat Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="bg-card border border-border rounded-xl p-5 flex flex-col justify-between">
          <p className="text-[12px] text-muted-foreground">Current stress index</p>
          <div className="mt-2">
            <h3 className="text-[28px] font-medium tracking-tight tabular-nums text-foreground leading-none">
              3.4 <span className="text-[14px] text-muted-foreground font-normal">/ 10</span>
            </h3>
            <p className="text-[12px] text-[#16A34A] mt-2 flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" strokeWidth={1.5} />
              <span>1.6 below baseline</span>
            </p>
          </div>
        </Card>

        <Card className="bg-card border border-border rounded-xl p-5 flex flex-col justify-between">
          <p className="text-[12px] text-muted-foreground">PHQ-9 screener</p>
          <div className="mt-2">
            <h3 className="text-[28px] font-medium tracking-tight tabular-nums text-foreground leading-none">
              8 <span className="text-[14px] text-muted-foreground font-normal">/ 27</span>
            </h3>
            <p className="text-[12px] text-muted-foreground mt-2">Mild baseline range</p>
          </div>
        </Card>

        <Card className="bg-card border border-border rounded-xl p-5 flex flex-col justify-between">
          <p className="text-[12px] text-muted-foreground">GAD-7 screener</p>
          <div className="mt-2">
            <h3 className="text-[28px] font-medium tracking-tight tabular-nums text-foreground leading-none">
              9 <span className="text-[14px] text-muted-foreground font-normal">/ 21</span>
            </h3>
            <p className="text-[12px] text-muted-foreground mt-2">Mild-moderate range</p>
          </div>
        </Card>

        <Card className="bg-card border border-border rounded-xl p-5 flex flex-col justify-between gap-3">
          <div>
            <p className="text-[12px] text-muted-foreground">Upcoming consult</p>
            <h3 className="text-[15px] font-medium text-foreground mt-1 truncate">
              Dr. Ananya Deshmukh
            </h3>
            <p className="text-[12px] font-mono text-primary mt-0.5 tabular-nums">Today · 10:00 IST</p>
          </div>
          <Button
            onClick={() => onNavigateTab('consultation')}
            className="w-full h-9 bg-foreground hover:opacity-90 text-background font-medium text-[13px] rounded-lg"
          >
            <Video className="w-4 h-4 mr-2" strokeWidth={1.5} />
            Launch consultation room
          </Button>
        </Card>
      </div>

      {/* Biomarker Trend + Guided Support Companion */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <WearableBiomarkerDashboard />
        <AgenticCbtCompanion />
      </div>

      {/* Main Weekly Telemetry Curve */}
      <Card className="bg-card border border-border rounded-xl p-6 space-y-4">
        <CardHeader className="p-0 flex flex-col sm:flex-row sm:items-center justify-between border-b border-border pb-4 gap-2">
          <div>
            <CardTitle className="text-[16px] font-medium text-foreground">
              Weekly stress telemetry
            </CardTitle>
            <CardDescription className="text-[13px] text-muted-foreground mt-0.5">
              Objective vocal-prosody stress score across home check-ins
            </CardDescription>
          </div>
          <span className="text-[12px] font-mono text-primary">
            Calibrated baseline: 5.0
          </span>
        </CardHeader>

        <CardContent className="p-0 h-64 pt-2">
          <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0}>
            <AreaChart data={moodTrends} margin={{ top: 10, right: 12, left: -20, bottom: 0 }}>
              <defs>
                <linearGradient id="stressGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#1D4ED8" stopOpacity={0.18} />
                  <stop offset="95%" stopColor="#1D4ED8" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="currentColor" opacity={0.1} />
              <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: '#7B7266', fontSize: 12 }} dy={8} />
              <YAxis axisLine={false} tickLine={false} tick={{ fill: '#7B7266', fontSize: 12 }} domain={[0, 10]} />
              <Tooltip
                contentStyle={{
                  backgroundColor: 'var(--card)',
                  borderColor: 'var(--border)',
                  borderRadius: '10px',
                  fontSize: '12px',
                  color: 'var(--foreground)',
                }}
              />
              <Area
                type="monotone"
                dataKey="stress"
                name="Stress index"
                stroke="#1D4ED8"
                strokeWidth={2}
                fillOpacity={1}
                fill="url(#stressGrad)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
    </div>
  );
}
