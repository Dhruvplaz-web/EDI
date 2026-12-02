'use client'

import { useState, useRef, useEffect } from 'react';
import { FileText, Send, User, Bot, CheckCircle2 } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

interface Message {
  role: 'bot' | 'user';
  content: string;
}

export function IntakeForms() {
  const [messages, setMessages] = useState<Message[]>([
    {
      role: 'bot',
      content:
        'Namaste. I am the Praxis clinical intake assistant preparing your check-in notes for your attending psychiatrist. First, how has your sleep quality been over the past week?',
    },
  ]);
  const [turnIndex, setTurnIndex] = useState(0);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [completed, setCompleted] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping]);

  const handleSend = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!input.trim() || isTyping || completed) return;

    const userMessage = input.trim();
    const currentTurn = turnIndex;
    setMessages((prev) => [...prev, { role: 'user', content: userMessage }]);
    setInput('');
    setIsTyping(true);

    setTimeout(() => {
      let botResponse = '';
      if (currentTurn === 0) {
        const hasSleepDisturbance = /bad|not|poor|insomnia|wake|sleep/i.test(userMessage);
        botResponse = hasSleepDisturbance
          ? 'Thank you for sharing. When sleep is disrupted, do you notice physical restlessness or racing anxious thoughts?'
          : 'Understood. Have you experienced any physical symptoms of anxiety lately, such as a racing heartbeat or tight chest?';
      } else if (currentTurn === 1) {
        const hasAnxiety = /racing|anxious|restless|yes|tight/i.test(userMessage);
        botResponse = hasAnxiety
          ? 'Racing thoughts or chest tightness can feel exhausting. On a 1–10 scale, how much is this affecting your daily focus, and are you continuing your prescribed medications?'
          : 'Noted. Are you continuing all currently prescribed medications regularly, or have any doses been skipped?';
      } else {
        botResponse =
          'Thank you. I have structured your sleep, anxiety, and medication responses into your clinical pre-session summary for your attending Registered Medical Practitioner.';
        setCompleted(true);
      }

      setMessages((prev) => [...prev, { role: 'bot', content: botResponse }]);
      setTurnIndex((t) => t + 1);
      setIsTyping(false);
    }, 600);
  };

  return (
    <Card className="bg-card border border-border rounded-xl text-foreground font-sans flex flex-col h-[560px]">
      <CardHeader className="pb-3 border-b border-border shrink-0">
        <CardTitle className="text-[15px] font-medium text-foreground flex items-center justify-between flex-wrap gap-2">
          <span className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-primary" strokeWidth={1.5} />
            <span>Pre-consultation guided intake</span>
          </span>
          <span className="px-2.5 py-0.5 bg-accent text-accent-foreground text-[11px] font-mono rounded-full border border-primary/20">
            DPDP Minimized Screener
          </span>
        </CardTitle>
        <CardDescription className="text-[12px] text-muted-foreground">
          Answer three structured check-in prompts to build your clinician brief before the video call.
        </CardDescription>
      </CardHeader>

      <CardContent className="flex-1 flex flex-col p-0 overflow-hidden">
        <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-background">
          {messages.map((msg, idx) => (
            <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div className={`flex items-start max-w-[82%] ${msg.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}>
                <div
                  className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                    msg.role === 'user'
                      ? 'bg-primary text-primary-foreground ml-2.5'
                      : 'bg-foreground text-background mr-2.5'
                  }`}
                >
                  {msg.role === 'user' ? <User className="w-3.5 h-3.5" /> : <Bot className="w-3.5 h-3.5" />}
                </div>
                <div
                  className={`p-3 rounded-xl text-[13px] leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-primary text-primary-foreground rounded-tr-none'
                      : 'bg-card border border-border text-foreground rounded-tl-none'
                  }`}
                >
                  {msg.content}
                </div>
              </div>
            </div>
          ))}

          {isTyping && (
            <div className="flex justify-start">
              <div className="flex items-start max-w-[82%]">
                <div className="w-7 h-7 rounded-lg bg-foreground text-background mr-2.5 flex items-center justify-center shrink-0">
                  <Bot className="w-3.5 h-3.5" />
                </div>
                <div className="px-4 py-3 rounded-xl bg-card border border-border rounded-tl-none flex space-x-1.5 items-center">
                  <span className="w-1.5 h-1.5 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                  <span className="w-1.5 h-1.5 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                  <span className="w-1.5 h-1.5 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                </div>
              </div>
            </div>
          )}
          <div ref={chatEndRef} />
        </div>

        {completed ? (
          <div className="p-4 bg-card border-t border-border">
            <div className="p-3 bg-[#16A34A]/10 border border-[#16A34A]/30 rounded-xl flex items-center justify-center text-[#15803D] dark:text-[#4ADE80] text-[12px] font-medium">
              <CheckCircle2 className="w-4 h-4 mr-2 shrink-0" /> Check-in summary attached for your clinician consultation
            </div>
          </div>
        ) : (
          <form onSubmit={handleSend} className="p-4 bg-card border-t border-border flex items-center gap-2 shrink-0">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Type your response..."
              aria-label="Pre-consultation response"
              className="flex-1 h-10 bg-background border border-input rounded-lg px-3.5 text-[13px] text-foreground placeholder:text-muted-foreground/70 focus:outline-none focus:ring-2 focus:ring-ring"
              disabled={isTyping}
            />
            <Button
              type="submit"
              disabled={!input.trim() || isTyping}
              size="icon"
              aria-label="Send response"
              className="w-10 h-10 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground shrink-0"
            >
              <Send className="w-4 h-4" />
            </Button>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
