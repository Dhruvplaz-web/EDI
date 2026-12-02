'use client';

import React from 'react';
import Link from 'next/link';
import { Wifi, PhoneCall, ArrowLeft, RefreshCw, AlertCircle, Signal } from 'lucide-react';
import { ThemeToggle } from '@/components/theme-toggle';

export default function NetworkTroubleshootPage() {
  return (
    <div className="min-h-screen bg-background text-foreground font-sans">
      <header className="border-b border-border bg-card/90 backdrop-blur-sm sticky top-0 z-30">
        <div className="max-w-2xl mx-auto px-4 h-14 flex items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors text-[13px] font-medium">
            <ArrowLeft className="w-4 h-4" strokeWidth={1.5} />
            <span>Back to Consult</span>
          </Link>
          <div className="flex items-center gap-3">
            <div className="hidden sm:flex items-center gap-1.5 text-xs text-muted-foreground">
              <Signal className="w-4 h-4 text-[#16A34A]" strokeWidth={1.5} />
              <span>Connection Guide</span>
            </div>
            <ThemeToggle variant="icon" />
          </div>
        </div>
      </header>

      <main className="max-w-md mx-auto px-4 py-8 space-y-6">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-accent border border-primary/20 text-accent-foreground text-xs font-medium">
            <Wifi className="w-3.5 h-3.5" strokeWidth={1.5} />
            <span>Low-Bandwidth Assistance</span>
          </div>
          <h1 className="text-[24px] font-medium tracking-[-0.02em] text-foreground">
            Call Quality &amp; Internet Help
          </h1>
          <p className="text-[13px] text-muted-foreground leading-relaxed">
            If your video is freezing or the voice sounds robotic, follow these three quick steps to stabilize your consultation.
          </p>
        </div>

        <div className="p-4 rounded-xl bg-card border border-border space-y-3">
          <div className="flex items-center gap-2.5 text-foreground font-medium text-[14px]">
            <div className="w-6 h-6 rounded-full bg-accent text-accent-foreground border border-primary/20 flex items-center justify-center text-xs font-mono">
              1
            </div>
            <span>Switch to Audio-Only Mode (Recommended)</span>
          </div>
          <p className="text-[13px] text-muted-foreground leading-relaxed">
            Video uses 10× more data than voice. If your 4G connection is weak, turn off your camera in the call room. The consultation continues in clear audio mode without dropping.
          </p>
          <div className="p-3 rounded-lg bg-background border border-border text-xs text-foreground flex items-center gap-2 font-mono">
            <PhoneCall className="w-4 h-4 text-[#16A34A] shrink-0" />
            <span>Audio-only mode uses ~40 kbps of bandwidth.</span>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-card border border-border space-y-3">
          <div className="flex items-center gap-2.5 text-foreground font-medium text-[14px]">
            <div className="w-6 h-6 rounded-full bg-accent text-accent-foreground border border-primary/20 flex items-center justify-center text-xs font-mono">
              2
            </div>
            <span>Quick Signal Adjustments</span>
          </div>
          <ul className="text-[13px] text-muted-foreground space-y-2 list-disc list-inside leading-relaxed">
            <li>Move closer to a window or open area on mobile data (Jio / Airtel / Vi).</li>
            <li>Pause heavy downloads or video streams sharing the same Wi-Fi router.</li>
            <li>Close background browser tabs to free memory for live audio processing.</li>
          </ul>
        </div>

        <div className="p-4 rounded-xl bg-card border border-border space-y-3">
          <div className="flex items-center gap-2.5 text-foreground font-medium text-[14px]">
            <div className="w-6 h-6 rounded-full bg-accent text-accent-foreground border border-primary/20 flex items-center justify-center text-xs font-mono">
              3
            </div>
            <span>If Disconnected: Refresh Page</span>
          </div>
          <p className="text-[13px] text-muted-foreground leading-relaxed">
            Your clinical session token stays intact. Refreshing reconnects you to the same consultation room in seconds.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="w-full h-10 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground font-medium text-xs flex items-center justify-center gap-2 transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh Page Now</span>
          </button>
        </div>

        <div className="p-4 rounded-xl bg-destructive/10 border border-destructive/30 text-foreground text-xs flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 text-destructive shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-medium text-destructive">In Urgent Crisis?</p>
            <p className="text-[12px] leading-relaxed text-foreground/90">
              If your internet fails completely and you need immediate help, call the Government of India Tele-MANAS helpline toll-free at <strong>14416</strong> or <strong>1800-891-4416</strong>.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
