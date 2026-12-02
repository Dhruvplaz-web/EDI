'use client'

import { useRef, useEffect } from 'react';
import {
  FileText, Mic, ShieldAlert, MessageSquare
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { TranscriptEntry } from '@/hooks/useLiveTranscription';

interface LiveTranscriptFeedProps {
  transcriptHistory: TranscriptEntry[];
  interimText: string;
  isListening: boolean;
  speechVelocityWpm: number;
  linguisticSeverity: number;
  crisisAlert: boolean;
  onClear?: () => void;
  onSendToSOAP?: () => void;
}

export function LiveTranscriptFeed({
  transcriptHistory,
  interimText,
  isListening,
  speechVelocityWpm,
  linguisticSeverity,
  crisisAlert,
  onClear,
  onSendToSOAP
}: LiveTranscriptFeedProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [transcriptHistory, interimText]);

  const getWpmStatus = (wpm: number) => {
    if (wpm > 180) return { label: 'Rapid pace', color: 'text-[#B45309] bg-[#D97706]/10 border-[#D97706]/25' };
    if (wpm < 85) return { label: 'Slow pace', color: 'text-muted-foreground bg-secondary border-border' };
    return { label: 'Normal pace', color: 'text-foreground bg-secondary border-border' };
  };

  const wpmStatus = getWpmStatus(speechVelocityWpm);
  const clinicalScore = (1.0 + 9.0 * linguisticSeverity).toFixed(1);

  return (
    <Card className="bg-card border border-border rounded-xl font-sans flex flex-col h-full text-left">
      <CardHeader className="p-4 border-b border-border flex flex-row items-center justify-between pb-3 gap-3 flex-wrap">
        <div>
          <CardTitle className="text-[15px] font-medium text-foreground flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-primary shrink-0" strokeWidth={1.5} />
            <span>Live spoken dialogue transcript</span>
          </CardTitle>
          <CardDescription className="text-[12px] text-muted-foreground mt-0.5">
            Real-time local transcription and conversational pacing tracking
          </CardDescription>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className={`px-2.5 py-1 text-[11px] font-mono font-medium rounded-lg border flex items-center gap-1.5 ${
            isListening
              ? 'bg-accent text-primary border-primary/25'
              : 'bg-background text-muted-foreground border-border'
          }`}>
            <span className={`w-1.5 h-1.5 rounded-full ${isListening ? 'bg-primary' : 'bg-muted-foreground'}`} aria-hidden="true" />
            <span>{isListening ? 'Transcribing' : 'Muted'}</span>
          </span>

          <span className={`px-2.5 py-1 text-[11px] font-mono font-medium rounded-lg border tabular-nums ${wpmStatus.color}`}>
            {speechVelocityWpm} WPM · {wpmStatus.label}
          </span>
        </div>
      </CardHeader>

      {crisisAlert && (
        <div className="bg-destructive/10 border-b border-destructive/25 px-4 py-2 text-destructive text-[12px] font-medium flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0" strokeWidth={1.5} />
            <span>High-risk clinical indicators detected in patient utterance</span>
          </div>
          <span className="font-mono text-[11px] bg-card text-destructive border border-destructive/25 px-2 py-0.5 rounded tabular-nums">
            Severity {clinicalScore} / 10
          </span>
        </div>
      )}

      <CardContent className="p-4 flex-1 overflow-y-auto space-y-2.5 min-h-[200px] max-h-[320px]" ref={scrollRef}>
        {transcriptHistory.length === 0 && !interimText && (
          <div className="h-full flex flex-col items-center justify-center text-muted-foreground py-10 space-y-2">
            <Mic className="w-5 h-5 text-primary opacity-75" strokeWidth={1.5} />
            <p className="text-[13px] text-foreground font-medium">Awaiting spoken audio from patient or clinician</p>
            <p className="text-[12px] text-muted-foreground">Audio is processed directly in the browser with zero raw egress</p>
          </div>
        )}

        {transcriptHistory.map((entry) => {
          const hasTokens = entry.analysis.flaggedTokens.length > 0;
          return (
            <div
              key={entry.id}
              className={`p-3 rounded-lg border text-left ${
                entry.analysis.isCrisisAlert
                  ? 'bg-destructive/10 border-destructive/25'
                  : hasTokens
                    ? 'bg-[#D97706]/10 border-[#D97706]/25'
                    : 'bg-background border-border'
              }`}
            >
              <div className="flex items-center justify-between text-[11px] font-mono text-muted-foreground mb-1 tabular-nums">
                <span className="font-medium text-foreground">
                  {entry.speaker === 'patient' ? 'Patient' : 'Clinician'}
                </span>
                <span>{new Date(entry.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span>
              </div>

              <p className="text-[13px] text-foreground leading-relaxed font-sans">
                {entry.text}
              </p>

              {hasTokens && (
                <div className="mt-2 flex flex-wrap gap-1.5 pt-2 border-t border-border">
                  {entry.analysis.flaggedTokens.map((token, i) => (
                    <span
                      key={i}
                      className={`text-[11px] font-mono px-2 py-0.5 rounded font-medium border ${
                        token.category === 'suicide_risk' || token.category === 'depressive_despair'
                          ? 'bg-destructive/10 text-destructive border-destructive/25'
                          : 'bg-[#D97706]/10 text-[#B45309] border-[#D97706]/25'
                      }`}
                    >
                      {token.phrase} ({token.category.replace('_', ' ')})
                    </span>
                  ))}
                </div>
              )}
            </div>
          );
        })}

        {interimText && (
          <div className="p-2.5 rounded-lg bg-accent border border-primary/20 text-[12px] text-primary">
            <span className="font-mono text-[11px] font-medium mr-2">Speaking:</span>
            {interimText}...
          </div>
        )}
      </CardContent>

      <div className="px-4 py-3 bg-secondary/40 border-t border-border flex items-center justify-between gap-3">
        <span className="text-[12px] font-mono text-muted-foreground tabular-nums">
          Signal severity: <strong className="text-foreground font-medium">{clinicalScore} / 10</strong>
        </span>

        <div className="flex items-center gap-2">
          {onClear && (
            <Button variant="ghost" size="sm" onClick={onClear} className="text-[12px] text-muted-foreground hover:text-foreground h-8 px-2.5">
              Clear
            </Button>
          )}
          {onSendToSOAP && (
            <Button size="sm" onClick={onSendToSOAP} className="text-[12px] bg-primary hover:bg-primary/90 text-primary-foreground h-8 px-3 font-medium rounded-lg">
              <FileText className="w-3.5 h-3.5 mr-1.5" strokeWidth={1.5} />
              Sync to clinical notes
            </Button>
          )}
        </div>
      </div>
    </Card>
  );
}
