"use client"

import { useState, useRef, useEffect } from "react"
import { Send, Bot, User, Brain, Activity, Phone } from "lucide-react"
import { evaluateCrisisIntent } from "@/lib/clinical/crisis-detection"
import { ClinicalLinguisticAnalyzer } from "@/lib/telemetry/linguistic-sentiment"

interface Message {
  id: string
  role: "user" | "ai"
  content: string
  timestamp: Date
  sentiment?: "neutral" | "anxious" | "depressed" | "elevated" | "crisis"
}

export function AgenticCbtCompanion() {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: "1",
      role: "ai",
      content: "Hello. I am Praxis, your structured CBT reflection assistant. What is on your mind right now?",
      timestamp: new Date()
    }
  ])
  const [inputValue, setInputValue] = useState("")
  const [isTyping, setIsTyping] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const linguisticAnalyzerRef = useRef<ClinicalLinguisticAnalyzer | null>(null)

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [messages])

  const handleSend = () => {
    if (!inputValue.trim()) return

    const newUserMsg: Message = {
      id: Date.now().toString(),
      role: "user",
      content: inputValue,
      timestamp: new Date()
    }

    setMessages(prev => [...prev, newUserMsg])
    setInputValue("")
    setIsTyping(true)

    setTimeout(() => {
      if (!linguisticAnalyzerRef.current) {
        linguisticAnalyzerRef.current = new ClinicalLinguisticAnalyzer()
      }
      const crisisResult = evaluateCrisisIntent(newUserMsg.content)
      const lingResult = linguisticAnalyzerRef.current.analyzeUtterance(newUserMsg.content)

      let aiResponse = "I hear you. Can you share what specific situation triggered that feeling?"
      let detectedSentiment: Message["sentiment"] = "neutral"

      if (crisisResult.isCrisisFlagged) {
        detectedSentiment = "crisis"
        aiResponse =
          "I hear how much pain you are carrying right now, and your safety matters. Please reach out immediately to Tele-MANAS (14416 / 1800-891-4416), KIRAN (1800-599-0019), or Emergency 112. You do not have to go through this alone."
      } else if (lingResult?.dominantCategory === "panic_somatic") {
        detectedSentiment = "anxious"
        aiResponse = "That sounds like a spike in anxiety. Try naming three steady objects you can see around you before we look at the thought itself."
      } else if (lingResult?.dominantCategory === "depressive_despair") {
        detectedSentiment = "depressed"
        aiResponse = "Thank you for sharing something heavy. Have you noticed any particular thought or event linked with how today feels?"
      } else if (lingResult?.dominantCategory === "manic_pressured") {
        detectedSentiment = "elevated"
        aiResponse = "It sounds like your thoughts are moving very fast right now. Let's pause for a slow 4-second breath in and 4-second exhale together."
      } else {
        const lowerInput = newUserMsg.content.toLowerCase()
        if (lowerInput.includes("anxious") || lowerInput.includes("panic") || lowerInput.includes("worried")) {
          aiResponse = "That sounds like a spike in anxiety. Try naming three steady objects you can see around you before we look at the thought itself."
          detectedSentiment = "anxious"
        } else if (lowerInput.includes("sad") || lowerInput.includes("depressed") || lowerInput.includes("hopeless")) {
          aiResponse = "Thank you for sharing something heavy. Have you noticed any particular thought or event linked with how today feels?"
          detectedSentiment = "depressed"
        } else if (lowerInput.includes("angry") || lowerInput.includes("frustrated")) {
          aiResponse = "Frustration is understandable. Take a 4-second breath in and 4-second exhale before unpacking what happened."
          detectedSentiment = "elevated"
        }
      }

      const newAiMsg: Message = {
        id: (Date.now() + 1).toString(),
        role: "ai",
        content: aiResponse,
        timestamp: new Date(),
        sentiment: detectedSentiment
      }

      setMessages(prev => [...prev, newAiMsg])
      setIsTyping(false)
    }, 650)
  }

  return (
    <div className="flex flex-col h-[500px] bg-card rounded-xl border border-border overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-3.5 border-b border-border bg-secondary/40">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-accent text-primary flex items-center justify-center shrink-0">
            <Brain className="w-4 h-4" strokeWidth={1.5} />
          </div>
          <div className="min-w-0">
            <h3 className="text-[15px] font-medium text-foreground truncate">Guided CBT companion</h3>
            <p className="text-[12px] text-muted-foreground truncate">24/7 structured reflection check-in</p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="h-2 w-2 rounded-full bg-[#16A34A]" aria-hidden="true" />
          <span className="text-[12px] text-muted-foreground">Ready</span>
        </div>
      </div>

      {/* Chat Area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-background">
        {messages.map((msg) => (
          <div key={msg.id} className={`flex gap-3 max-w-[85%] ${msg.role === 'user' ? 'ml-auto flex-row-reverse' : ''}`}>
            <div className={`shrink-0 w-7 h-7 rounded-lg flex items-center justify-center ${
              msg.role === 'user'
                ? 'bg-secondary text-foreground border border-border'
                : 'bg-primary text-primary-foreground'
            }`}>
              {msg.role === 'user' ? <User className="w-4 h-4" strokeWidth={1.5} /> : <Bot className="w-4 h-4" strokeWidth={1.5} />}
            </div>

            <div className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
              <div className={`px-3.5 py-2.5 rounded-xl text-[13px] leading-relaxed ${
                msg.role === 'user'
                  ? 'bg-foreground text-background'
                  : 'bg-card border border-border text-foreground'
              }`}>
                <p>{msg.content}</p>
              </div>

              {msg.sentiment && msg.sentiment !== "neutral" && (
                <div className="flex items-center gap-1 mt-1 px-2 py-0.5 bg-destructive/10 text-destructive rounded-md text-[11px] font-mono border border-destructive/20">
                  {msg.sentiment === "crisis" ? (
                    <Phone className="w-3 h-3" strokeWidth={1.5} />
                  ) : (
                    <Activity className="w-3 h-3" strokeWidth={1.5} />
                  )}
                  <span>
                    {msg.sentiment === "crisis"
                      ? "Crisis Support: Tele-MANAS 14416 · 112"
                      : `Detected: ${msg.sentiment}`}
                  </span>
                </div>
              )}
            </div>
          </div>
        ))}
        {isTyping && (
          <div className="flex gap-3 max-w-[85%]">
            <div className="shrink-0 w-7 h-7 rounded-lg flex items-center justify-center bg-primary text-primary-foreground">
              <Bot className="w-4 h-4" strokeWidth={1.5} />
            </div>
            <div className="px-4 py-3 bg-card border border-border rounded-xl text-[12px] text-muted-foreground">
              Drafting response...
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input Area */}
      <div className="p-3 bg-card border-t border-border">
        <div className="relative flex items-center gap-2">
          <input
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSend()}
            placeholder="Share what you are feeling right now"
            className="flex-1 h-10 px-3.5 bg-background border border-input rounded-lg text-[13px] text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
          />
          <button
            type="button"
            onClick={handleSend}
            disabled={!inputValue.trim() || isTyping}
            aria-label="Send message"
            className="h-10 w-10 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 disabled:opacity-40 transition-colors duration-150 flex items-center justify-center shrink-0"
          >
            <Send className="w-4 h-4" strokeWidth={1.5} />
          </button>
        </div>
      </div>
    </div>
  )
}
