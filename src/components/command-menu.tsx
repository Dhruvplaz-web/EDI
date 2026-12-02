"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { useTheme } from "next-themes"
import { User, Building, Shield, HeartPulse, Sun, Moon, CreditCard, PhoneCall, Users } from "lucide-react"

import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command"

export function CommandMenu() {
  const [open, setOpen] = React.useState(false)
  const router = useRouter()
  const { setTheme } = useTheme()

  React.useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault()
        setOpen((open) => !open)
      }
    }

    document.addEventListener("keydown", down)
    return () => document.removeEventListener("keydown", down)
  }, [])

  const runCommand = (command: () => void) => {
    setOpen(false)
    command()
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex w-full items-center gap-2 rounded-lg border border-input bg-background px-3 py-1.5 text-sm transition-colors hover:bg-secondary"
      >
        <span className="text-muted-foreground flex-1 text-left">Search patients or workspace...</span>
        <kbd className="pointer-events-none inline-flex h-5 select-none items-center gap-1 rounded border border-border bg-secondary px-1.5 font-mono text-[10px] font-medium text-muted-foreground">
          <span>Ctrl</span>K
        </kbd>
      </button>
      <CommandDialog open={open} onOpenChange={setOpen}>
        <CommandInput placeholder="Jump to patient chart, portal, or switch theme..." />
        <CommandList>
          <CommandEmpty>No matching routes or patients found.</CommandEmpty>
          <CommandGroup heading="Benchmark Patient Charts">
            <CommandItem onSelect={() => runCommand(() => router.push('/clinical/records/DEMO-PAT-99201'))}>
              <User className="mr-2 h-4 w-4" />
              <span>Marcus Vance (DEMO-PAT-99201 · Bipolar I)</span>
            </CommandItem>
            <CommandItem onSelect={() => runCommand(() => router.push('/clinical/records/DEMO-PAT-88419'))}>
              <User className="mr-2 h-4 w-4" />
              <span>Elena Rostova (DEMO-PAT-88419 · PTSD)</span>
            </CommandItem>
            <CommandItem onSelect={() => runCommand(() => router.push('/clinical/records/DEMO-PAT-77304'))}>
              <User className="mr-2 h-4 w-4" />
              <span>Dr. Arthur Pendelton (DEMO-PAT-77304 · MDD)</span>
            </CommandItem>
          </CommandGroup>
          <CommandSeparator />
          <CommandGroup heading="Workspaces &amp; Compliance">
            <CommandItem onSelect={() => runCommand(() => router.push('/clinical/queue'))}>
              <User className="mr-2 h-4 w-4" />
              <span>Clinical Triage Queue</span>
            </CommandItem>
            <CommandItem onSelect={() => runCommand(() => router.push('/patient/dashboard'))}>
              <HeartPulse className="mr-2 h-4 w-4" />
              <span>Patient Environment</span>
            </CommandItem>
            <CommandItem onSelect={() => runCommand(() => router.push('/operations/dashboard'))}>
              <Building className="mr-2 h-4 w-4" />
              <span>Facility Operations</span>
            </CommandItem>
            <CommandItem onSelect={() => runCommand(() => router.push('/operations/billing'))}>
              <CreditCard className="mr-2 h-4 w-4" />
              <span>Clinic Billing &amp; GST</span>
            </CommandItem>
            <CommandItem onSelect={() => runCommand(() => router.push('/admin/dashboard'))}>
              <Shield className="mr-2 h-4 w-4" />
              <span>SysAdmin Console</span>
            </CommandItem>
            <CommandItem onSelect={() => runCommand(() => router.push('/admin/users'))}>
              <Users className="mr-2 h-4 w-4" />
              <span>User &amp; Role Management</span>
            </CommandItem>
            <CommandItem onSelect={() => runCommand(() => router.push('/crisis'))}>
              <PhoneCall className="mr-2 h-4 w-4" />
              <span>Crisis Helplines (14416 / 112)</span>
            </CommandItem>
          </CommandGroup>
          <CommandSeparator />
          <CommandGroup heading="Appearance">
            <CommandItem onSelect={() => runCommand(() => setTheme('light'))}>
              <Sun className="mr-2 h-4 w-4" />
              <span>Switch to Warm Paper Light Mode</span>
            </CommandItem>
            <CommandItem onSelect={() => runCommand(() => setTheme('dark'))}>
              <Moon className="mr-2 h-4 w-4" />
              <span>Switch to Graphite Dark Mode</span>
            </CommandItem>
          </CommandGroup>
        </CommandList>
      </CommandDialog>
    </>
  )
}
