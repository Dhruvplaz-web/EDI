"use client"

import { useState } from "react"
import Link from "next/link"
import { Bell, CheckCheck } from "lucide-react"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"

const initialNotifications = [
  { id: 1, title: "High Divergence Alert · DEMO-PAT-99201", href: "/clinical/consult/DEMO-PAT-99201", time: "2m ago", read: false },
  { id: 2, title: "DPDP Consent Pending · DEMO-PAT-88419", href: "/clinical/queue", time: "18m ago", read: false },
  { id: 3, title: "GST Receipt Ready · SAC 998313", href: "/operations/billing", time: "1h ago", read: true },
]

export function NotificationCenter() {
  const [notifications, setNotifications] = useState(initialNotifications)
  const unreadCount = notifications.filter(n => !n.read).length

  const markAllRead = () => {
    setNotifications(notifications.map(n => ({ ...n, read: true })))
  }

  return (
    <Popover>
      <PopoverTrigger
        aria-label="Open notifications"
        className="relative h-9 w-9 inline-flex items-center justify-center rounded-lg border border-border bg-card hover:bg-secondary transition-colors text-muted-foreground hover:text-foreground"
      >
        <Bell className="h-4 w-4" strokeWidth={1.5} />
        {unreadCount > 0 && (
          <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-destructive" aria-hidden="true" />
        )}
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0 overflow-hidden rounded-xl border border-border bg-card text-foreground shadow-lg">
        <div className="flex items-center justify-between p-3.5 border-b border-border bg-secondary/40">
          <h4 className="font-medium text-[13px]">Notifications</h4>
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={markAllRead}
              className="text-[12px] text-primary font-medium hover:underline inline-flex items-center gap-1"
            >
              <CheckCheck className="w-3.5 h-3.5" /> Mark all read
            </button>
          )}
        </div>
        <div className="max-h-[280px] overflow-y-auto divide-y divide-border">
          {notifications.length > 0 ? (
            notifications.map(n => (
              <Link
                key={n.id}
                href={n.href}
                onClick={() => setNotifications(prev => prev.map(item => item.id === n.id ? { ...item, read: true } : item))}
                className={`p-3.5 flex gap-3 hover:bg-secondary/40 transition-colors ${n.read ? 'opacity-65' : 'bg-card'}`}
              >
                <div className={`mt-1.5 h-2 w-2 rounded-full shrink-0 ${n.read ? 'bg-transparent' : 'bg-primary'}`} />
                <div className="min-w-0">
                  <p className="text-[13px] font-medium truncate text-foreground">{n.title}</p>
                  <p className="text-[11px] font-mono text-muted-foreground mt-0.5">{n.time}</p>
                </div>
              </Link>
            ))
          ) : (
            <div className="p-8 text-center text-[13px] text-muted-foreground">
              No notifications
            </div>
          )}
        </div>
      </PopoverContent>
    </Popover>
  )
}
