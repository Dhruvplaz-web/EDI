'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BarChart3, Building, DollarSign, Package, LogOut, Activity, Menu, X } from 'lucide-react';
import { NotificationCenter } from '@/components/notification-center';
import { ThemeToggle } from '@/components/theme-toggle';

export function OperationsShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  const isBilling = pathname?.startsWith('/operations/billing');
  const isDashboard = !isBilling;

  const sidebarContent = (
    <div className="flex flex-col h-full justify-between">
      <div>
        <div className="h-14 px-4 border-b border-[var(--sidebar-border)] flex items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-3 min-w-0">
            <div className="w-7 h-7 rounded-md bg-foreground text-background flex items-center justify-center shrink-0">
              <Activity className="h-4 w-4" strokeWidth={1.5} />
            </div>
            <div className="min-w-0">
              <span className="font-medium text-[15px] tracking-tight block leading-none truncate">
                Praxis AI
              </span>
              <span className="text-[11px] text-muted-foreground block mt-0.5 truncate">
                Clinic operations
              </span>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="lg:hidden h-8 w-8 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground"
            aria-label="Close navigation menu"
          >
            <X className="w-4 h-4" strokeWidth={1.5} />
          </button>
        </div>

        <nav className="overflow-y-auto px-3 py-4" aria-label="Operations navigation">
          <div className="px-2.5 pt-2 pb-2 text-[12px] text-muted-foreground">Logistics</div>
          <div className="space-y-1">
            <Link
              href="/operations/dashboard"
              onClick={() => setMobileOpen(false)}
              className={`h-9 flex items-center gap-2.5 rounded-lg px-2.5 text-[14px] transition-colors duration-150 ${
                isDashboard
                  ? 'bg-[var(--sidebar-accent)] text-foreground font-medium'
                  : 'text-muted-foreground hover:bg-[var(--sidebar-accent)]/60 hover:text-foreground'
              }`}
            >
              <Building className={`h-4 w-4 shrink-0 ${isDashboard ? 'text-primary' : ''}`} strokeWidth={1.5} />
              <span>Room status map</span>
            </Link>
            <Link
              href="/operations/dashboard#inventory"
              onClick={() => setMobileOpen(false)}
              className="h-9 flex items-center gap-2.5 rounded-lg px-2.5 text-muted-foreground hover:bg-[var(--sidebar-accent)]/60 hover:text-foreground font-normal text-[14px] transition-colors duration-150"
            >
              <Package className="h-4 w-4 shrink-0" strokeWidth={1.5} />
              <span>Inventory control</span>
            </Link>
          </div>

          <div className="px-2.5 pt-6 pb-2 text-[12px] text-muted-foreground">Finance &amp; governance</div>
          <div className="space-y-1">
            <Link
              href="/operations/billing"
              onClick={() => setMobileOpen(false)}
              className={`h-9 flex items-center gap-2.5 rounded-lg px-2.5 text-[14px] transition-colors duration-150 ${
                isBilling
                  ? 'bg-[var(--sidebar-accent)] text-foreground font-medium'
                  : 'text-muted-foreground hover:bg-[var(--sidebar-accent)]/60 hover:text-foreground'
              }`}
            >
              <DollarSign className={`h-4 w-4 shrink-0 ${isBilling ? 'text-primary' : ''}`} strokeWidth={1.5} />
              <span>Billing &amp; GST</span>
            </Link>
            <Link
              href="/admin/dashboard"
              onClick={() => setMobileOpen(false)}
              className="h-9 flex items-center gap-2.5 rounded-lg px-2.5 text-muted-foreground hover:bg-[var(--sidebar-accent)]/60 hover:text-foreground font-normal text-[14px] transition-colors duration-150"
            >
              <BarChart3 className="h-4 w-4 shrink-0" strokeWidth={1.5} />
              <span>Audit console</span>
            </Link>
          </div>
        </nav>
      </div>

      <div className="p-3 border-t border-[var(--sidebar-border)] space-y-2">
        <div className="flex items-center justify-between px-2.5 py-1 text-[12px] text-muted-foreground">
          <span>Appearance</span>
          <ThemeToggle variant="icon" className="h-8 w-8" />
        </div>
        <Link
          href="/api/logout"
          className="h-9 flex items-center gap-2.5 rounded-lg px-2.5 text-destructive hover:bg-destructive/10 font-medium text-[13px] transition-colors duration-150"
        >
          <LogOut className="h-4 w-4 shrink-0" strokeWidth={1.5} />
          <span>Sign out</span>
        </Link>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen w-full bg-background text-foreground antialiased">
      <aside className="hidden lg:flex w-64 border-r border-[var(--sidebar-border)] bg-[var(--sidebar)] text-[var(--sidebar-foreground)] flex-col shrink-0">
        {sidebarContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-foreground/25 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-72 max-w-[85vw] border-r border-[var(--sidebar-border)] bg-[var(--sidebar)] text-[var(--sidebar-foreground)] z-10 h-full overflow-y-auto">
            {sidebarContent}
          </aside>
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0 bg-background text-foreground">
        <header className="h-14 border-b border-border flex items-center justify-between px-4 sm:px-6 bg-card/85 backdrop-blur-sm shrink-0 gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden h-8 w-8 rounded-lg border border-border bg-background flex items-center justify-center text-muted-foreground hover:text-foreground shrink-0"
              aria-label="Open operations navigation"
            >
              <Menu className="w-4 h-4" strokeWidth={1.5} />
            </button>
            <span className="w-2 h-2 rounded-full bg-primary shrink-0" aria-hidden="true" />
            <span className="text-[15px] font-medium tracking-tight truncate">
              {isBilling ? 'Clinic Billing & GST Compliance' : 'Facility & Revenue Operations'}
            </span>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <ThemeToggle variant="pill" />
            <NotificationCenter />
          </div>
        </header>
        <div className="flex-1 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}
