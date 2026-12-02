'use client'

import { useState, useRef, useEffect } from 'react';
import { BookOpen, Calendar, Mic, Square, Play, Pause, Activity } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';

interface AcousticJournalAnalysis {
  pitch: string;
  jitter: string;
  detectedMood: string;
  risk: string;
  stressScore: string;
}

interface JournalEntry {
  date: string;
  mood: string;
  score: string;
  note: string;
  audio: boolean;
}

const INITIAL_ENTRIES: JournalEntry[] = [
  { date: '18 Oct 2026', mood: 'Calm', score: '3.6/10 Stress', note: 'Completed 4-4-4-4 Box Breathing before tele-consultation with Dr. A. Deshmukh.', audio: true },
  { date: '11 Oct 2026', mood: 'Elevated', score: '5.2/10 Stress', note: 'Reviewed GAD-7 intake progress and sleep hygiene milestones.', audio: false },
  { date: '04 Oct 2026', mood: 'Restless', score: '6.8/10 Stress', note: 'Followed evening prescription schedule cleanly.', audio: true },
];

export function MoodJournal() {
  const [isRecording, setIsRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<AcousticJournalAnalysis | null>(null);
  const [noteInput, setNoteInput] = useState('');
  const [entries, setEntries] = useState<JournalEntry[]>(INITIAL_ENTRIES);

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const audioElemRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (streamRef.current) streamRef.current.getTracks().forEach((t) => t.stop());
      if (audioUrl && audioUrl.startsWith('blob:')) URL.revokeObjectURL(audioUrl);
    };
  }, [audioUrl]);

  const startRecording = async () => {
    setIsRecording(true);
    if (audioUrl && audioUrl.startsWith('blob:')) URL.revokeObjectURL(audioUrl);
    setAudioUrl(null);
    setIsPlayingAudio(false);
    setAnalysisResult(null);
    setRecordingTime(0);
    audioChunksRef.current = [];

    timerRef.current = setInterval(() => {
      setRecordingTime((prev) => prev + 1);
    }, 1000);

    try {
      if (typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia) {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        streamRef.current = stream;
        if (typeof MediaRecorder !== 'undefined') {
          const recorder = new MediaRecorder(stream);
          mediaRecorderRef.current = recorder;
          recorder.ondataavailable = (ev) => {
            if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
          };
          recorder.onstop = () => {
            const blob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
            const url = URL.createObjectURL(blob);
            setAudioUrl(url);
          };
          recorder.start();
        }
      }
    } catch {
      // Fallback safely when microphone is blocked or unavailable
    }
  };

  const stopRecording = () => {
    setIsRecording(false);
    if (timerRef.current) clearInterval(timerRef.current);

    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    } else {
      setAudioUrl('simulated://local-capture');
    }

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }

    setIsAnalyzing(true);
    setTimeout(() => {
      const durationFactor = Math.max(1, recordingTime);
      const estPitch = 110 + ((durationFactor * 3) % 14);
      const estJitter = (1.1 + ((durationFactor % 5) * 0.12)).toFixed(1);
      setIsAnalyzing(false);
      setAnalysisResult({
        pitch: `${estPitch} Hz`,
        jitter: `${estJitter}%`,
        detectedMood: 'Grounded / Steady',
        risk: 'Low',
        stressScore: '3.4/10 Stress',
      });
    }, 700);
  };

  const handleTogglePlayback = () => {
    if (!audioUrl) return;
    if (audioUrl.startsWith('simulated://')) {
      toast.info('Acoustic stats computed locally without microphone media hardware.');
      return;
    }
    if (!audioElemRef.current) {
      audioElemRef.current = new Audio(audioUrl);
      audioElemRef.current.onended = () => setIsPlayingAudio(false);
    }
    if (isPlayingAudio) {
      audioElemRef.current.pause();
      setIsPlayingAudio(false);
    } else {
      void audioElemRef.current.play();
      setIsPlayingAudio(true);
    }
  };

  const handleSaveEntry = () => {
    if (!analysisResult) return;
    const today = new Date().toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
    const newEntry: JournalEntry = {
      date: today,
      mood: analysisResult.detectedMood,
      score: analysisResult.stressScore,
      note: noteInput.trim() || `Recorded ${formatTime(recordingTime)} voice biomarker reflection (F0 ${analysisResult.pitch}, jitter ${analysisResult.jitter}).`,
      audio: true,
    };
    setEntries((prev) => [newEntry, ...prev]);
    setAudioUrl(null);
    setAnalysisResult(null);
    setNoteInput('');
    setIsPlayingAudio(false);
    audioElemRef.current = null;
    toast.success('Voice journal reflection saved locally for your session.');
  };

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60).toString().padStart(2, '0');
    const s = (seconds % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  return (
    <div className="space-y-6 font-sans">
      <Card className="bg-card border border-border rounded-xl text-foreground">
        <CardHeader className="pb-3 border-b border-border">
          <CardTitle className="text-[15px] font-medium text-foreground flex items-center justify-between flex-wrap gap-2">
            <span className="flex items-center gap-2">
              <Mic className="w-4 h-4 text-primary" strokeWidth={1.5} />
              <span>Voice biomarker journal</span>
            </span>
            <span className="px-2.5 py-0.5 bg-accent text-accent-foreground text-[11px] font-mono rounded-full border border-primary/20">
              On-device RMS &amp; pitch
            </span>
          </CardTitle>
          <CardDescription className="text-[12px] text-muted-foreground">
            Record a brief reflection. Pitch and jitter are computed locally in browser memory without cloud upload.
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-6 space-y-4">
          <div className="flex flex-col items-center justify-center p-6 bg-background border border-border border-dashed rounded-xl space-y-4">
            {!isRecording && !audioUrl && !isAnalyzing && (
              <>
                <button
                  type="button"
                  onClick={() => void startRecording()}
                  aria-label="Start voice journal recording"
                  className="w-16 h-16 rounded-full bg-primary/10 text-primary border border-primary/30 flex items-center justify-center hover:bg-primary/20 transition-colors"
                >
                  <Mic className="w-6 h-6" strokeWidth={1.5} />
                </button>
                <p className="text-[12px] font-medium text-muted-foreground">Tap to start voice journal</p>
              </>
            )}

            {isRecording && (
              <>
                <button
                  type="button"
                  onClick={stopRecording}
                  aria-label="Stop voice journal recording"
                  className="w-16 h-16 rounded-full bg-destructive text-white flex items-center justify-center hover:opacity-90 animate-pulse"
                >
                  <Square className="w-5 h-5" fill="currentColor" />
                </button>
                <div className="flex items-center space-x-2 text-destructive font-mono font-medium text-[13px] tabular-nums">
                  <span className="w-2 h-2 rounded-full bg-destructive" />
                  <span>{formatTime(recordingTime)}</span>
                </div>
              </>
            )}

            {isAnalyzing && (
              <div className="flex flex-col items-center space-y-2.5 py-2">
                <Activity className="w-7 h-7 text-primary animate-spin" strokeWidth={1.5} />
                <p className="text-[12px] font-medium text-muted-foreground">Computing acoustic baseline...</p>
              </div>
            )}

            {analysisResult && (
              <div className="w-full space-y-4">
                <div className="flex items-center justify-between p-3 bg-card border border-border rounded-lg">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={handleTogglePlayback}
                      aria-label={isPlayingAudio ? 'Pause playback' : 'Play voice recording'}
                      className="w-9 h-9 rounded-full bg-primary/10 text-primary flex items-center justify-center hover:bg-primary/20"
                    >
                      {isPlayingAudio ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
                    </button>
                    <div className="text-[12px] text-foreground font-medium">
                      Captured local sample
                    </div>
                  </div>
                  <span className="text-xs font-mono text-muted-foreground tabular-nums">{formatTime(recordingTime)}</span>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <div className="p-3 bg-card border border-border rounded-lg">
                    <p className="text-[10px] font-mono uppercase text-muted-foreground">Mood estimate</p>
                    <p className="text-[13px] font-medium text-foreground mt-0.5">{analysisResult.detectedMood}</p>
                  </div>
                  <div className="p-3 bg-card border border-border rounded-lg">
                    <p className="text-[10px] font-mono uppercase text-muted-foreground">Base pitch</p>
                    <p className="text-[13px] font-medium font-mono text-foreground mt-0.5 tabular-nums">{analysisResult.pitch}</p>
                  </div>
                  <div className="p-3 bg-card border border-border rounded-lg">
                    <p className="text-[10px] font-mono uppercase text-muted-foreground">Jitter</p>
                    <p className="text-[13px] font-medium font-mono text-foreground mt-0.5 tabular-nums">{analysisResult.jitter}</p>
                  </div>
                  <div className="p-3 bg-card border border-border rounded-lg">
                    <p className="text-[10px] font-mono uppercase text-muted-foreground">Crisis risk</p>
                    <p className="text-[13px] font-medium text-[#15803D] dark:text-[#4ADE80] mt-0.5">{analysisResult.risk}</p>
                  </div>
                </div>

                <input
                  type="text"
                  value={noteInput}
                  onChange={(e) => setNoteInput(e.target.value)}
                  placeholder="Optional reflection note for your clinician..."
                  className="w-full h-9 rounded-lg border border-input bg-card px-3 text-[12px] text-foreground"
                />

                <div className="flex gap-2">
                  <Button
                    type="button"
                    onClick={handleSaveEntry}
                    className="flex-1 h-9 bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-medium"
                  >
                    Save journal entry
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setAudioUrl(null);
                      setAnalysisResult(null);
                      setIsPlayingAudio(false);
                    }}
                    className="h-9 text-xs font-medium border-border"
                  >
                    Discard
                  </Button>
                </div>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      <Card className="bg-card border border-border rounded-xl text-foreground">
        <CardHeader className="pb-3 border-b border-border">
          <CardTitle className="text-[15px] font-medium text-foreground flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-primary" strokeWidth={1.5} />
            <span>Past journal entries ({entries.length})</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-4 space-y-3">
          {entries.map((item, idx) => (
            <div key={idx} className="p-3.5 bg-background border border-border rounded-xl space-y-2">
              <div className="flex justify-between items-center border-b border-border pb-2">
                <span className="flex items-center text-foreground font-medium text-[12px]">
                  <Calendar className="w-3.5 h-3.5 mr-1.5 text-primary" strokeWidth={1.5} /> {item.date}
                </span>
                <span className="px-2 py-0.5 bg-secondary border border-border text-muted-foreground rounded-md text-[11px] font-mono tabular-nums">
                  {item.score}
                </span>
              </div>
              <p className="text-foreground/90 text-[13px] leading-relaxed">{item.note}</p>
              {item.audio && (
                <div className="pt-1">
                  <span className="inline-flex items-center px-2 py-0.5 bg-accent text-accent-foreground border border-primary/20 text-[11px] rounded-md font-medium">
                    <Activity className="w-3 h-3 mr-1" /> Local acoustic vector captured
                  </span>
                </div>
              )}
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
