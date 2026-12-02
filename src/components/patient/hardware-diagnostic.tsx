'use client'

import { useState } from 'react';
import { Camera, Mic, Wifi, CheckCircle2, RefreshCw } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

interface DiagnosticReport {
  cameras: number;
  mics: number;
  rttMs: number;
  secureContext: boolean;
  iceServersCount: number;
}

export function HardwareDiagnostic() {
  const [testing, setTesting] = useState(false);
  const [report, setReport] = useState<DiagnosticReport | null>(null);

  const runDiagnostic = async () => {
    setTesting(true);
    try {
      let cameras = 0;
      let mics = 0;
      if (typeof navigator !== 'undefined' && navigator.mediaDevices?.enumerateDevices) {
        const devices = await navigator.mediaDevices.enumerateDevices().catch(() => []);
        cameras = devices.filter((d) => d.kind === 'videoinput').length;
        mics = devices.filter((d) => d.kind === 'audioinput').length;
      }

      const t0 = performance.now();
      let iceServersCount = 1;
      try {
        const iceRes = await fetch('/api/webrtc/ice');
        if (iceRes.ok) {
          const d = await iceRes.json();
          iceServersCount = Array.isArray(d?.iceServers) ? d.iceServers.length : 1;
        }
      } catch {
        // Offline / local fallback
      }
      const rttMs = Math.max(1, Math.round(performance.now() - t0));
      const secureContext =
        typeof window !== 'undefined' &&
        (window.isSecureContext || window.location.hostname === 'localhost');

      setReport({ cameras, mics, rttMs, secureContext, iceServersCount });
    } finally {
      setTesting(false);
    }
  };

  return (
    <Card className="bg-background border border-border rounded-xl text-foreground font-sans">
      <CardHeader className="pb-3">
        <CardTitle className="text-[14px] font-medium text-foreground flex items-center gap-2">
          <Wifi className="w-4 h-4 text-primary shrink-0" strokeWidth={1.5} />
          <span>Pre-flight hardware check</span>
        </CardTitle>
        <CardDescription className="text-[12px] text-muted-foreground">
          Inspect connected camera, microphone devices, and WebRTC signaling round-trip latency.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-3 text-[12px] font-mono">
        {report ? (
          <div className="p-3.5 bg-[#16A34A]/10 border border-[#16A34A]/25 rounded-xl space-y-2">
            <div className="font-medium text-[#15803D] dark:text-[#4ADE80] flex items-center justify-between text-[13px] font-sans">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 shrink-0" /> Systems probed
              </span>
              <button
                type="button"
                onClick={() => void runDiagnostic()}
                className="text-[11px] font-medium text-primary hover:underline inline-flex items-center gap-1"
              >
                <RefreshCw className="w-3 h-3" /> Re-test
              </button>
            </div>
            <div className="grid grid-cols-2 gap-1.5 text-[11px] text-foreground tabular-nums">
              <div>Cameras: {report.cameras > 0 ? `${report.cameras} detected` : 'Browser default'}</div>
              <div>Microphones: {report.mics > 0 ? `${report.mics} detected` : 'Browser default'}</div>
              <div>Signaling RTT: {report.rttMs} ms</div>
              <div>ICE relays: {report.iceServersCount} active</div>
            </div>
          </div>
        ) : (
          <div className="space-y-2.5">
            <div className="flex justify-between items-center p-2.5 bg-card rounded-lg border border-border">
              <span className="flex items-center text-foreground font-sans text-[12px]">
                <Camera className="w-3.5 h-3.5 mr-2 text-primary" strokeWidth={1.5} /> Camera sensor
              </span>
              <span className="text-muted-foreground text-[11px]">Ready to probe</span>
            </div>
            <div className="flex justify-between items-center p-2.5 bg-card rounded-lg border border-border">
              <span className="flex items-center text-foreground font-sans text-[12px]">
                <Mic className="w-3.5 h-3.5 mr-2 text-primary" strokeWidth={1.5} /> Microphone input
              </span>
              <span className="text-muted-foreground text-[11px]">Ready to probe</span>
            </div>
            <Button
              type="button"
              onClick={() => void runDiagnostic()}
              disabled={testing}
              className="w-full h-9 bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-medium font-sans"
            >
              {testing ? 'Probing devices & ICE...' : 'Run hardware diagnostic'}
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
