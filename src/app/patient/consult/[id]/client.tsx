"use client"

import { useState, useRef, useEffect } from "react"
import { Video, Mic, MicOff, VideoOff, PhoneOff, MessageSquare, X } from "lucide-react"
import Link from "next/link"
import { useWebRTC } from "@/hooks/useWebRTC"
import { ThemeToggle } from "@/components/theme-toggle"

export function PatientConsultClient({
  consultId,
  patientUid,
  orgId,
}: {
  consultId: string;
  patientUid?: string;
  orgId?: string;
}) {
  const [micOn, setMicOn] = useState(true)
  const [videoOn, setVideoOn] = useState(true)
  const [showChat, setShowChat] = useState(false)

  const { localStream, remoteStream, toggleAudio, toggleVideo } = useWebRTC(consultId, 'patient', {
    orgId,
    patientId: patientUid,
  })

  const localVideoRef = useRef<HTMLVideoElement>(null)
  const remoteVideoRef = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    if (localVideoRef.current && localStream) {
      localVideoRef.current.srcObject = localStream
    }
  }, [localStream])

  useEffect(() => {
    if (remoteVideoRef.current && remoteStream) {
      remoteVideoRef.current.srcObject = remoteStream
    }
  }, [remoteStream])

  useEffect(() => {
    toggleAudio(micOn)
  }, [micOn, toggleAudio])

  useEffect(() => {
    toggleVideo(videoOn)
  }, [videoOn, toggleVideo])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowChat(false)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  return (
    <div className="flex flex-col h-screen w-full bg-background text-foreground overflow-hidden font-sans">
      {/* Header */}
      <header className="h-14 border-b border-border bg-card flex items-center justify-between px-4 sm:px-6 shrink-0 z-20 gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-2 h-2 rounded-full bg-[#16A34A] shrink-0" aria-hidden="true" />
          <span className="font-medium text-[14px] truncate">Secure Telehealth Session</span>
          <span className="text-[12px] text-muted-foreground font-mono hidden sm:inline truncate">
            · Room {consultId}
          </span>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <span className="hidden md:inline text-[11px] font-mono text-primary bg-accent border border-primary/20 px-2.5 py-1 rounded-full">
            DPDP Encrypted (India)
          </span>
          <ThemeToggle variant="icon" />
          <Link
            href="/patient/dashboard"
            className="h-9 px-3 text-xs font-medium text-foreground bg-background hover:bg-secondary border border-border rounded-lg inline-flex items-center transition-colors whitespace-nowrap"
          >
            Exit to dashboard
          </Link>
        </div>
      </header>

      {/* Main Video Stage */}
      <div className="flex-1 relative bg-[#0F0F10] flex items-center justify-center overflow-hidden">
        <video
          ref={remoteVideoRef}
          autoPlay
          playsInline
          className="w-full h-full object-cover"
        />
        {!remoteStream && (
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-6 space-y-2">
            <div className="w-20 h-20 rounded-full bg-white/10 border border-white/15 flex items-center justify-center">
              <span className="text-[#EDEDED] text-sm font-medium">Clinician</span>
            </div>
            <p className="text-[13px] text-[#EDEDED]">Awaiting encrypted clinician stream</p>
            <p className="text-[11px] text-[#A1A1A6]">End-to-end WebRTC peer signaling active</p>
          </div>
        )}
        <div className="absolute bottom-5 left-5 bg-black/65 backdrop-blur-md px-3.5 py-1.5 rounded-lg text-xs font-medium text-[#EDEDED] border border-white/10">
          Attending Psychiatrist Feed
        </div>

        {/* Patient Self View (Picture-in-Picture) */}
        <div className="absolute top-5 right-5 w-32 md:w-48 aspect-video bg-black rounded-xl overflow-hidden border border-white/20 shadow-lg">
          <video
            ref={localVideoRef}
            autoPlay
            playsInline
            muted
            className="w-full h-full object-cover"
          />
        </div>

        {/* In-Session Notes Popover */}
        {showChat && (
          <div
            role="dialog"
            aria-label="In-Session Patient Notes"
            className="absolute top-20 right-5 md:right-56 w-80 bg-card border border-border rounded-xl shadow-xl p-4 z-30 text-xs text-foreground space-y-3"
          >
            <div className="flex justify-between items-center pb-2 border-b border-border">
              <span className="font-medium flex items-center gap-1.5">
                <MessageSquare className="w-3.5 h-3.5 text-primary" /> Session Privacy &amp; Audio Status
              </span>
              <button
                type="button"
                onClick={() => setShowChat(false)}
                aria-label="Close session info"
                className="p-1 text-muted-foreground hover:text-foreground rounded"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <p className="text-muted-foreground text-[12px] leading-relaxed">
              Your stream connects directly with your Registered Medical Practitioner. Raw video and audio are never recorded in standard mode.
            </p>
            <div className="p-2.5 bg-background rounded-lg border border-border text-[11px] text-primary font-mono">
              Audio Codec: WebRTC 48 kHz Opus (DPDP Asia-South)
            </div>
          </div>
        )}
      </div>

      {/* Bottom Controls */}
      <div className="h-20 bg-card border-t border-border flex items-center justify-center gap-3 sm:gap-5 px-6 shrink-0 z-20">
        <button
          type="button"
          onClick={() => setMicOn(!micOn)}
          aria-label={micOn ? "Mute microphone" : "Unmute microphone"}
          className={`w-12 h-11 rounded-lg flex items-center justify-center transition-colors border ${
            micOn
              ? 'bg-background hover:bg-secondary text-foreground border-border'
              : 'bg-destructive border-destructive text-white'
          }`}
        >
          {micOn ? <Mic className="w-5 h-5" strokeWidth={1.5} /> : <MicOff className="w-5 h-5" strokeWidth={1.5} />}
        </button>

        <button
          type="button"
          onClick={() => setVideoOn(!videoOn)}
          aria-label={videoOn ? "Turn off camera" : "Turn on camera"}
          className={`w-12 h-11 rounded-lg flex items-center justify-center transition-colors border ${
            videoOn
              ? 'bg-background hover:bg-secondary text-foreground border-border'
              : 'bg-destructive border-destructive text-white'
          }`}
        >
          {videoOn ? <Video className="w-5 h-5" strokeWidth={1.5} /> : <VideoOff className="w-5 h-5" strokeWidth={1.5} />}
        </button>

        <button
          type="button"
          onClick={() => setShowChat(!showChat)}
          aria-label="Toggle session info"
          className={`w-12 h-11 rounded-lg flex items-center justify-center transition-colors border ${
            showChat
              ? 'bg-primary border-primary text-primary-foreground'
              : 'bg-background hover:bg-secondary text-foreground border-border'
          }`}
          title="Session Info & Privacy"
        >
          <MessageSquare className="w-5 h-5" strokeWidth={1.5} />
        </button>

        <div className="w-px h-7 bg-border mx-1" aria-hidden="true" />

        <Link
          href="/patient/dashboard"
          aria-label="End consultation and return to dashboard"
          className="w-16 h-11 rounded-lg bg-destructive hover:opacity-90 flex items-center justify-center transition-opacity text-white"
        >
          <PhoneOff className="w-5 h-5" strokeWidth={1.5} />
        </Link>
      </div>
    </div>
  )
}
