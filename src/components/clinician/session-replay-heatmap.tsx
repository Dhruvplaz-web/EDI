"use client"

import { useState, useEffect } from "react"
import { Play, Pause, AlertTriangle, Video, Search } from "lucide-react"
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, ReferenceLine } from "recharts"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'

const heatmapData = [
  { time: '00:00', stress: 3.0, label: 'Baseline' },
  { time: '05:00', stress: 4.0, label: 'Greeting' },
  { time: '10:00', stress: 3.5, label: 'Daily check-in' },
  { time: '15:00', stress: 6.0, label: 'Family stressor' },
  { time: '20:00', stress: 9.2, label: 'Trauma recall' },
  { time: '22:00', stress: 9.8, label: 'Autonomic peak' },
  { time: '25:00', stress: 7.0, label: 'Grounding reset' },
  { time: '30:00', stress: 5.0, label: 'Recovery' },
  { time: '35:00', stress: 4.0, label: 'Care plan' },
  { time: '40:00', stress: 3.5, label: 'Closing' },
]

export function SessionReplayHeatmap() {
  const [isPlaying, setIsPlaying] = useState(false)
  const [activeIndex, setActiveIndex] = useState(5)

  const currentPoint = heatmapData[activeIndex] || heatmapData[5]

  useEffect(() => {
    if (!isPlaying) return
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % heatmapData.length)
    }, 1200)
    return () => clearInterval(timer)
  }, [isPlaying])

  const progressPct = Math.round((activeIndex / (heatmapData.length - 1)) * 100)

  return (
    <Card className="bg-card border border-border rounded-xl text-foreground font-sans">
      <CardHeader className="flex flex-row items-center justify-between pb-3 border-b border-border flex-wrap gap-2">
        <div>
          <CardTitle className="text-[15px] font-medium text-foreground flex items-center gap-2">
            <Video className="w-4 h-4 text-primary" strokeWidth={1.5} />
            <span>Session replay &amp; autonomic heatmap</span>
          </CardTitle>
          <CardDescription className="text-[12px] text-muted-foreground">
            Step through session checkpoints synchronized with objective autonomic telemetry.
          </CardDescription>
        </div>
        <Button
          size="sm"
          variant="outline"
          onClick={() => { setIsPlaying(false); setActiveIndex(5); }}
          className="h-8 text-xs border-border bg-background text-foreground"
        >
          <Search className="w-3.5 h-3.5 mr-1.5" /> Jump to peak (22:00)
        </Button>
      </CardHeader>

      <CardContent className="pt-4 space-y-4">
        {/* Coded Telemetry Replay Stage */}
        <div className="relative w-full h-56 bg-[#0F0F10] rounded-xl overflow-hidden flex flex-col justify-between p-5 border border-border">
          <div className="flex items-center justify-between text-[11px] font-mono text-[#A1A1A6]">
            <span>CHECKPOINT · {currentPoint.label.toUpperCase()}</span>
            <span className="tabular-nums text-[#EDEDED]">STRESS {currentPoint.stress.toFixed(1)} / 10</span>
          </div>

          <div className="flex flex-col items-center justify-center gap-3 my-auto">
            <button
              type="button"
              onClick={() => setIsPlaying(!isPlaying)}
              aria-label={isPlaying ? "Pause telemetry replay" : "Play telemetry replay"}
              className="w-14 h-14 bg-white/15 hover:bg-white/25 rounded-full flex items-center justify-center transition-colors text-[#EDEDED]"
            >
              {isPlaying ? <Pause className="w-6 h-6" /> : <Play className="w-6 h-6 ml-0.5" />}
            </button>
            <p className="text-[12px] font-mono text-[#A1A1A6] tabular-nums">
              Timeline {currentPoint.time} / 40:00 · Local edge vector playback
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setIsPlaying(!isPlaying)}
              aria-label={isPlaying ? "Pause timeline" : "Play timeline"}
              className="text-[#EDEDED] hover:text-primary"
            >
              {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            </button>
            <div
              className="flex-1 h-2 bg-white/15 rounded-full overflow-hidden relative cursor-pointer"
              onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect()
                const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width))
                setActiveIndex(Math.round(ratio * (heatmapData.length - 1)))
              }}
              role="slider"
              aria-label="Seek replay timeline"
              aria-valuemin={0}
              aria-valuemax={heatmapData.length - 1}
              aria-valuenow={activeIndex}
              tabIndex={0}
            >
              <div className="h-full bg-primary transition-[width] duration-200" style={{ width: `${progressPct}%` }} />
            </div>
            <span className="text-[11px] font-mono text-[#EDEDED] tabular-nums">{currentPoint.time}</span>
          </div>
        </div>

        {/* Heatmap Timeline */}
        <div className="h-36 border border-border rounded-xl bg-background p-3 pt-5 relative">
          <div className="absolute top-2 left-4 text-[10px] font-medium text-muted-foreground uppercase tracking-wider font-mono">
            Autonomic stress timeline (Selected: {currentPoint.time})
          </div>
          <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0}>
            <LineChart
              data={heatmapData}
              margin={{ top: 18, right: 12, left: -24, bottom: 0 }}
              onClick={(e) => {
                const activeLabel = e && 'activeLabel' in e ? String((e as { activeLabel?: string }).activeLabel || '') : ''
                const idx = heatmapData.findIndex((d) => d.time === activeLabel)
                if (idx >= 0) setActiveIndex(idx)
              }}
            >
              <XAxis dataKey="time" tick={{ fontSize: 10, fill: 'var(--muted-foreground)' }} axisLine={false} tickLine={false} />
              <YAxis domain={[0, 10]} hide />
              <Tooltip
                contentStyle={{
                  backgroundColor: 'var(--card)',
                  borderRadius: '8px',
                  border: '1px solid var(--border)',
                  fontSize: '12px',
                  color: 'var(--foreground)',
                }}
              />
              <ReferenceLine x={currentPoint.time} stroke="var(--destructive)" strokeDasharray="3 3" />
              <Line
                type="monotone"
                dataKey="stress"
                stroke="var(--primary)"
                strokeWidth={2.5}
                dot={{ r: 3.5, fill: 'var(--primary)' }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>

        <button
          type="button"
          onClick={() => { setIsPlaying(false); setActiveIndex(5); }}
          className="w-full text-left flex gap-2.5 p-3 bg-destructive/10 border border-destructive/30 rounded-lg items-center hover:bg-destructive/15 transition-colors"
        >
          <AlertTriangle className="w-4 h-4 text-destructive shrink-0" />
          <p className="text-[12px] text-foreground">
            <strong>Autonomic peak flag:</strong> At 22:00, elevated corrugator tension &amp; gaze aversion noted. Click to inspect checkpoint.
          </p>
        </button>
      </CardContent>
    </Card>
  )
}
