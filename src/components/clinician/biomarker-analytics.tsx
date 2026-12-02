'use client'

import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { TrendingUp } from 'lucide-react';

interface BiomarkerAnalyticsProps {
  historicalData?: Array<{
    date: string;
    objectiveStress: number;
    subjectiveReport: number;
    blinkRate: number;
  }>;
}

const defaultData = [
  { date: 'Visit 1', objectiveStress: 7.8, subjectiveReport: 8.0, blinkRate: 18 },
  { date: 'Visit 2', objectiveStress: 6.5, subjectiveReport: 7.0, blinkRate: 15 },
  { date: 'Visit 3', objectiveStress: 5.2, subjectiveReport: 6.0, blinkRate: 12 },
  { date: 'Visit 4', objectiveStress: 4.8, subjectiveReport: 5.0, blinkRate: 10 },
  { date: 'Today', objectiveStress: 3.6, subjectiveReport: 4.0, blinkRate: 8 },
];

export function BiomarkerAnalytics({ historicalData = defaultData }: BiomarkerAnalyticsProps) {
  return (
    <Card className="bg-card border border-border rounded-xl text-foreground font-sans">
      <CardHeader className="pb-3 border-b border-border">
        <CardTitle className="text-[15px] font-medium text-foreground flex items-center gap-2">
          <TrendingUp className="w-4 h-4 text-primary" strokeWidth={1.5} />
          <span>Longitudinal biomarker analytics</span>
        </CardTitle>
        <CardDescription className="text-[12px] text-muted-foreground">
          Historical trendlines comparing objective stress index (O_bar) and subjective report (S).
        </CardDescription>
      </CardHeader>

      <CardContent className="h-64 pt-4">
        <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0}>
          <LineChart data={historicalData} margin={{ top: 5, right: 10, left: -20, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
            <XAxis dataKey="date" stroke="var(--muted-foreground)" fontSize={11} />
            <YAxis stroke="var(--muted-foreground)" fontSize={11} domain={[0, 10]} />
            <Tooltip
              contentStyle={{
                backgroundColor: 'var(--card)',
                borderColor: 'var(--border)',
                borderRadius: '10px',
                fontSize: '12px',
                color: 'var(--foreground)',
              }}
            />
            <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }} />
            <Line type="monotone" dataKey="objectiveStress" name="Objective Stress (O_bar)" stroke="var(--chart-1)" strokeWidth={2.5} dot={{ r: 4 }} />
            <Line type="monotone" dataKey="subjectiveReport" name="Self-Report (S)" stroke="var(--chart-2)" strokeWidth={2.5} dot={{ r: 4 }} />
          </LineChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}
