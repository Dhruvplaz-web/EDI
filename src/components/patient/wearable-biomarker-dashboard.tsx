"use client"

import { useState } from "react"
import { Activity, TrendingUp } from "lucide-react"
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, AreaChart, Area } from 'recharts'

const healthData = [
  { time: '06:00', hrv: 45, sleep: 0, mood: 6 },
  { time: '09:00', hrv: 52, sleep: 0, mood: 7 },
  { time: '12:00', hrv: 68, sleep: 0, mood: 8 },
  { time: '15:00', hrv: 61, sleep: 0, mood: 7 },
  { time: '18:00', hrv: 42, sleep: 0, mood: 5 },
  { time: '21:00', hrv: 38, sleep: 0, mood: 4 },
  { time: '00:00', hrv: 55, sleep: 1, mood: 5 },
]

export function WearableBiomarkerDashboard() {
  const [activeTab, setActiveTab] = useState<'hrv' | 'mood'>('hrv')

  return (
    <div className="bg-card rounded-xl border border-border p-5 flex flex-col justify-between space-y-5">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="min-w-0">
          <h3 className="text-[15px] font-medium text-foreground flex items-center gap-2">
            <Activity className="w-4 h-4 text-primary shrink-0" strokeWidth={1.5} />
            <span>Biometric sync</span>
          </h3>
          <p className="text-[12px] text-muted-foreground mt-0.5">Wearable HRV and sleep log</p>
        </div>

        <div className="flex bg-secondary border border-border rounded-lg p-0.5 text-[12px]">
          <button
            type="button"
            onClick={() => setActiveTab('hrv')}
            className={`px-3 py-1 rounded-md font-medium transition-colors duration-150 ${
              activeTab === 'hrv'
                ? 'bg-card text-foreground shadow-xs'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            HRV &amp; stress
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('mood')}
            className={`px-3 py-1 rounded-md font-medium transition-colors duration-150 ${
              activeTab === 'mood'
                ? 'bg-card text-foreground shadow-xs'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            Mood correlate
          </button>
        </div>
      </div>

      {/* Compact Neutral Stat Strip */}
      <div className="grid grid-cols-3 gap-3">
        <div className="p-3 bg-background rounded-lg border border-border">
          <span className="text-[12px] text-muted-foreground block">Avg HRV</span>
          <div className="text-[20px] font-medium text-foreground tabular-nums mt-1">
            54 <span className="text-[12px] font-normal text-muted-foreground">ms</span>
          </div>
        </div>
        <div className="p-3 bg-background rounded-lg border border-border">
          <span className="text-[12px] text-muted-foreground block">Deep sleep</span>
          <div className="text-[20px] font-medium text-foreground tabular-nums mt-1">
            2h 14m
          </div>
        </div>
        <div className="p-3 bg-background rounded-lg border border-border">
          <span className="text-[12px] text-muted-foreground block">Stress peaks</span>
          <div className="text-[20px] font-medium text-foreground tabular-nums mt-1">
            3 <span className="text-[12px] font-normal text-muted-foreground">today</span>
          </div>
        </div>
      </div>

      <div className="h-[200px] w-full">
        <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0}>
          {activeTab === 'hrv' ? (
            <AreaChart data={healthData} margin={{ top: 5, right: 4, left: -20, bottom: 0 }}>
              <defs>
                <linearGradient id="colorHrv" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#1D4ED8" stopOpacity={0.2} />
                  <stop offset="95%" stopColor="#1D4ED8" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="currentColor" opacity={0.1} />
              <XAxis dataKey="time" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#7B7266' }} dy={8} />
              <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#7B7266' }} />
              <Tooltip
                contentStyle={{
                  backgroundColor: 'var(--card)',
                  borderColor: 'var(--border)',
                  borderRadius: '8px',
                  fontSize: '12px',
                  color: 'var(--foreground)',
                }}
              />
              <Area type="monotone" dataKey="hrv" name="HRV (ms)" stroke="#1D4ED8" strokeWidth={2} fillOpacity={1} fill="url(#colorHrv)" />
            </AreaChart>
          ) : (
            <LineChart data={healthData} margin={{ top: 5, right: 4, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="currentColor" opacity={0.1} />
              <XAxis dataKey="time" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#7B7266' }} dy={8} />
              <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#7B7266' }} domain={[0, 10]} />
              <Tooltip
                contentStyle={{
                  backgroundColor: 'var(--card)',
                  borderColor: 'var(--border)',
                  borderRadius: '8px',
                  fontSize: '12px',
                  color: 'var(--foreground)',
                }}
              />
              <Line type="monotone" dataKey="mood" name="Self-rated mood" stroke="#1D4ED8" strokeWidth={2} dot={{ r: 3 }} activeDot={{ r: 5 }} />
            </LineChart>
          )}
        </ResponsiveContainer>
      </div>

      <div className="p-3 bg-background border border-border rounded-lg flex items-start gap-3">
        <TrendingUp className="w-4 h-4 text-primary shrink-0 mt-0.5" strokeWidth={1.5} />
        <div className="min-w-0">
          <h4 className="text-[13px] font-medium text-foreground">Evening pattern note</h4>
          <p className="text-[12px] text-muted-foreground mt-0.5 leading-relaxed">
            HRV dipped around 18:00 alongside lower mood ratings (5/10). Try a 5-minute guided breathing check-in around 17:30.
          </p>
        </div>
      </div>
    </div>
  )
}
