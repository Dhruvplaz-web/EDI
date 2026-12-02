"use client"

import { ScatterChart, Scatter, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ZAxis, Cell } from 'recharts'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

const riskData = [
  { name: 'Marcus Vance', phq9: 3, discrepancy: 5.2, risk: 95, fill: '#DC2626' },
  { name: 'Elena Rostova', phq9: 21, discrepancy: 5.7, risk: 92, fill: '#DC2626' },
  { name: 'Dr. Arthur Pendelton', phq9: 23, discrepancy: 1.4, risk: 75, fill: '#1D4ED8' },
  { name: 'Priya Sharma', phq9: 11, discrepancy: 2.1, risk: 65, fill: '#7B7266' },
  { name: 'David K. Miller', phq9: 7, discrepancy: 1.2, risk: 40, fill: '#7B7266' },
  { name: 'Sofia Morales', phq9: 6, discrepancy: 0.5, risk: 20, fill: '#7B7266' },
]

export function PredictiveRiskBoard() {
  return (
    <Card className="bg-card border border-border rounded-xl mb-6">
      <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-border p-5 gap-2">
        <div className="space-y-0.5">
          <CardTitle className="text-[15px] font-medium text-foreground">
            Clinical risk overview
          </CardTitle>
          <CardDescription className="text-[13px] text-muted-foreground">
            Self-reported PHQ-9 scores compared with observed vocal and facial tension index
          </CardDescription>
        </div>
        <div className="px-3 py-1 bg-background border border-border text-foreground text-[12px] font-mono rounded-lg inline-flex items-center gap-2 shrink-0 tabular-nums">
          <span className="w-1.5 h-1.5 rounded-full bg-destructive" aria-hidden="true" />
          <span>2 patients flagged for review</span>
        </div>
      </CardHeader>

      <CardContent className="p-5 grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Calibrated Scatter Plot (2/3 width) */}
        <div className="lg:col-span-2 h-64 border border-border rounded-xl bg-background p-4 flex flex-col justify-between">
          <div className="flex justify-between items-center mb-2 gap-2">
            <h4 className="text-[12px] font-medium text-muted-foreground">
              Self-report score vs observed difference
            </h4>
            <span className="text-[11px] font-mono text-muted-foreground">Hover point for profile</span>
          </div>
          <div className="flex-1 min-h-0">
            <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0}>
              <ScatterChart margin={{ top: 10, right: 16, bottom: 14, left: -18 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="currentColor" opacity={0.1} />
                <XAxis
                  type="number"
                  dataKey="phq9"
                  name="PHQ-9 Score"
                  domain={[0, 27]}
                  tick={{ fontSize: 11, fill: '#7B7266' }}
                  axisLine={false}
                  tickLine={false}
                  label={{ value: 'Questionnaire score (0–27)', position: 'insideBottom', offset: -8, fontSize: 11, fill: '#7B7266' }}
                />
                <YAxis
                  type="number"
                  dataKey="discrepancy"
                  name="Observed Gap"
                  domain={[0, 6]}
                  tick={{ fontSize: 11, fill: '#7B7266' }}
                  axisLine={false}
                  tickLine={false}
                />
                <ZAxis type="number" dataKey="risk" range={[45, 220]} name="Urgency" />
                <Tooltip
                  cursor={{ strokeDasharray: '2 2' }}
                  contentStyle={{
                    borderRadius: '8px',
                    backgroundColor: 'var(--card)',
                    borderColor: 'var(--border)',
                    fontSize: '12px',
                    color: 'var(--foreground)',
                  }}
                />
                <Scatter name="Patients" data={riskData}>
                  {riskData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.fill} strokeWidth={1.5} stroke="var(--card)" />
                  ))}
                </Scatter>
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Highlighted Patient Notes (1/3 list) */}
        <div className="space-y-3">
          <div className="p-4 bg-background border border-border rounded-xl space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[13px] font-medium text-foreground flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-destructive shrink-0" aria-hidden="true" />
                Immediate review
              </span>
              <span className="text-[11px] font-mono text-destructive">5.2σ gap</span>
            </div>
            <p className="text-[12px] text-muted-foreground leading-relaxed">
              <strong className="font-medium text-foreground">Marcus Vance</strong> reported low symptoms (score 3), while acoustic micro-tremors indicate elevated strain.
            </p>
          </div>

          <div className="p-4 bg-background border border-border rounded-xl space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[13px] font-medium text-foreground flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-primary shrink-0" aria-hidden="true" />
                Speech slowing
              </span>
              <span className="text-[11px] font-mono text-primary">Monotone pitch</span>
            </div>
            <p className="text-[12px] text-muted-foreground leading-relaxed">
              <strong className="font-medium text-foreground">Arthur Pendelton</strong> shows narrowed pitch variance across recent consults, consistent with psychomotor slowing.
            </p>
          </div>

          <div className="px-4 py-3 bg-background border border-border rounded-xl flex items-center justify-between text-[12px] tabular-nums">
            <span className="text-muted-foreground">Stable cohort</span>
            <span className="font-mono font-medium text-foreground">4 patients · baseline</span>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
