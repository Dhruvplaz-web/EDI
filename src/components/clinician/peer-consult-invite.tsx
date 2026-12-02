'use client'

import { useState } from 'react';
import { UserPlus, Copy, Check, Shield } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { toast } from 'sonner';

interface PeerConsultInviteProps {
  callId: string;
}

export function PeerConsultInvite({ callId }: PeerConsultInviteProps) {
  const [copied, setCopied] = useState(false);
  const inviteUrl = typeof window !== 'undefined'
    ? `${window.location.origin}/clinical/consult/${callId}?inviteToken=spec-${callId.slice(0, 6)}`
    : `https://praxis-ai.internal/clinical/consult/${callId}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      toast.success('Specialist peer-consult invite URL copied.');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Clipboard access unavailable.');
    }
  };

  return (
    <Card className="bg-card border border-border rounded-xl text-foreground font-sans">
      <CardHeader className="pb-3">
        <CardTitle className="text-[14px] font-medium text-foreground flex items-center gap-2">
          <UserPlus className="w-4 h-4 text-primary" strokeWidth={1.5} />
          <span>Invite specialist for peer consult</span>
        </CardTitle>
        <CardDescription className="text-[12px] text-muted-foreground">
          Share a single-session WebRTC peer room link with a supervising specialist.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-3 text-xs">
        <div className="flex items-center gap-2">
          <input
            type="text"
            readOnly
            value={inviteUrl}
            aria-label="Peer consultation invite URL"
            className="flex-1 h-9 px-3 bg-background border border-border rounded-lg text-foreground font-mono text-[11px]"
          />
          <Button size="sm" onClick={() => void handleCopy()} className="h-9 bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-medium shrink-0">
            {copied ? <Check className="w-3.5 h-3.5 mr-1" /> : <Copy className="w-3.5 h-3.5 mr-1" />}
            {copied ? 'Copied' : 'Copy link'}
          </Button>
        </div>

        <div className="text-[11px] text-muted-foreground flex items-center gap-1.5">
          <Shield className="w-3.5 h-3.5 text-primary shrink-0" />
          <span>Encrypted WebRTC stream with DPDP Act 2023 audit logging.</span>
        </div>
      </CardContent>
    </Card>
  );
}
