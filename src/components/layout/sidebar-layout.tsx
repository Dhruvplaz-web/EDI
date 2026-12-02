'use client'

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Activity, Settings, LogOut, Globe, ChevronDown, Menu, X, Sparkles
} from 'lucide-react';
import { useLanguage } from '@/lib/i18n/language-context';
import { purgeAllSoapDraftsOnLogoutOrIdle } from '@/lib/clinical/soap-draft-storage';
import { ThemeToggle } from '@/components/theme-toggle';

export interface NavItem {
  id: string;
  label: string;
  icon: React.ElementType;
  badge?: string;
}

interface SidebarLayoutProps {
  role: 'patient' | 'clinician' | 'admin';
  userName: string;
  userSubtitle: string;
  avatarUrl?: string;
  navItems: NavItem[];
  activeTab: string;
  onTabChange: (tabId: string) => void;
  children: React.ReactNode;
}

export function SidebarLayout({
  role,
  userName,
  userSubtitle,
  navItems,
  activeTab,
  onTabChange,
  children
}: SidebarLayoutProps) {
  const { language, setLanguage } = useLanguage();
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsProfileModalOpen(false);
        setIsMobileNavOpen(false);
      }
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, []);

  const activeNavItem = navItems.find(item => item.id === activeTab) || navItems[0];
  const sectionLabel =
    role === 'clinician'
      ? 'Clinical workspace'
      : role === 'admin'
        ? 'Platform governance'
        : 'Patient services';

  const handleSelectNav = (tabId: string) => {
    onTabChange(tabId);
    setIsMobileNavOpen(false);
  };

  const sidebarBody = (
    <>
      <div>
        {/* Brand Header */}
        <div className="h-14 px-4 border-b border-[var(--sidebar-border)] flex items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-3 min-w-0">
            <div className="w-7 h-7 rounded-md bg-foreground text-background flex items-center justify-center shrink-0">
              <Activity className="w-4 h-4" strokeWidth={1.5} />
            </div>
            <div className="min-w-0">
              <h1 className="text-[15px] font-medium tracking-tight leading-none truncate">
                Praxis AI
              </h1>
              <span className="text-[11px] text-muted-foreground block mt-0.5 truncate">
                Clinical Tele-Psychiatry
              </span>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setIsMobileNavOpen(false)}
            className="lg:hidden h-8 w-8 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground"
            aria-label="Close navigation menu"
          >
            <X className="w-4 h-4" strokeWidth={1.5} />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="py-4 px-3 overflow-y-auto" aria-label="Workspace navigation">
          <div className="px-2.5 pt-2 pb-2 text-[12px] text-muted-foreground font-normal">
            {sectionLabel}
          </div>

          <div className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectNav(item.id)}
                  className={`w-full h-9 flex items-center justify-between px-2.5 rounded-lg text-[14px] transition-colors duration-150 ${isActive
                    ? 'bg-[var(--sidebar-accent)] text-foreground font-medium shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
                    : 'text-muted-foreground hover:bg-[var(--sidebar-accent)]/60 hover:text-foreground font-normal'
                    }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-4 h-4 flex items-center justify-center shrink-0">
                      <Icon
                        className={`w-4 h-4 ${isActive ? 'text-primary' : 'text-muted-foreground'}`}
                        strokeWidth={1.5}
                      />
                    </span>
                    <span className="truncate">{item.label}</span>
                  </div>
                  {item.badge && (
                    <span
                      className={`text-[11px] font-mono tabular-nums shrink-0 pl-2 ${isActive ? 'text-primary font-medium' : 'text-muted-foreground'
                        }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}

            {role === 'patient' && (
              <Link
                href="/patient/assessment"
                onClick={() => setIsMobileNavOpen(false)}
                className="w-full h-9 flex items-center justify-between px-2.5 rounded-lg text-[14px] text-muted-foreground hover:bg-[var(--sidebar-accent)]/60 hover:text-foreground font-normal transition-colors duration-150"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-4 h-4 flex items-center justify-center shrink-0">
                    <Sparkles className="w-4 h-4 text-primary" strokeWidth={1.5} />
                  </span>
                  <span className="truncate">AI Assessment</span>
                </div>
                <span className="text-[11px] font-mono tabular-nums shrink-0 pl-2 text-primary font-medium">
                  2–3m
                </span>
              </Link>
            )}
          </div>
        </nav>
      </div>

      {/* Bottom Controls & Profile Trigger */}
      <div className="p-3 border-t border-[var(--sidebar-border)] space-y-3">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => handleSelectNav('settings')}
            className={`flex-1 h-8 flex items-center gap-2.5 text-[13px] px-2.5 rounded-lg transition-colors duration-150 ${
              activeTab === 'settings'
                ? 'bg-[var(--sidebar-accent)] text-foreground font-medium'
                : 'text-muted-foreground hover:bg-[var(--sidebar-accent)]/60 hover:text-foreground font-normal'
            }`}
          >
            <Settings className="w-4 h-4 shrink-0" strokeWidth={1.5} />
            <span>Settings</span>
          </button>

          <ThemeToggle variant="icon" className="h-8 w-8" />
        </div>

        <button
          type="button"
          onClick={() => setIsProfileModalOpen(!isProfileModalOpen)}
          className="w-full flex items-center gap-2.5 p-2 rounded-lg bg-card border border-border hover:border-foreground/20 transition-colors duration-150 text-left"
        >
          <div className="w-7 h-7 rounded-md bg-foreground text-background flex items-center justify-center font-medium text-xs shrink-0">
            {userName.charAt(0)}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-[13px] font-medium truncate text-foreground leading-tight">{userName}</p>
            <p className="text-[11px] text-muted-foreground truncate mt-0.5">{userSubtitle}</p>
          </div>
          <ChevronDown className="w-3.5 h-3.5 text-muted-foreground shrink-0" strokeWidth={1.5} />
        </button>
      </div>
    </>
  );

  return (
    <div className="min-h-screen w-full flex font-sans antialiased bg-background text-foreground transition-colors duration-150">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-64 border-r border-[var(--sidebar-border)] bg-[var(--sidebar)] text-[var(--sidebar-foreground)] flex-col justify-between shrink-0 z-30">
        {sidebarBody}
      </aside>

      {/* Mobile Navigation Drawer */}
      {isMobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-foreground/25 backdrop-blur-xs"
            onClick={() => setIsMobileNavOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-72 max-w-[85vw] border-r border-[var(--sidebar-border)] bg-[var(--sidebar)] text-[var(--sidebar-foreground)] flex flex-col justify-between z-10 h-full overflow-y-auto">
            {sidebarBody}
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0 w-full min-h-screen relative">
        {/* Top Bar */}
        <header className="h-14 border-b border-border bg-card/85 backdrop-blur-sm px-4 sm:px-6 flex items-center justify-between shrink-0 gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setIsMobileNavOpen(true)}
              className="lg:hidden h-8 w-8 rounded-lg border border-border bg-background flex items-center justify-center text-muted-foreground hover:text-foreground shrink-0"
              aria-label="Open workspace navigation"
            >
              <Menu className="w-4 h-4" strokeWidth={1.5} />
            </button>
            <span className="w-2 h-2 rounded-full bg-primary shrink-0" aria-hidden="true" />
            <h2 className="text-[15px] font-medium text-foreground tracking-tight truncate">
              {activeNavItem?.label || 'Workspace'}
            </h2>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <span className="hidden md:inline-flex items-center text-[12px] font-mono text-muted-foreground px-2.5 py-1 rounded-md border border-border bg-background">
              DPDP 2023 · India
            </span>

            {/* Language Selector */}
            <div className="flex items-center gap-0.5 sm:gap-1 bg-background border border-border rounded-lg p-0.5 text-[11px] sm:text-[12px]">
              <Globe className="w-3.5 h-3.5 mx-1 text-muted-foreground hidden sm:inline" strokeWidth={1.5} />
              {(['en', 'hi', 'mr'] as const).map((langCode) => (
                <button
                  key={langCode}
                  type="button"
                  onClick={() => setLanguage(langCode)}
                  className={`px-1.5 sm:px-2 py-0.5 rounded-md font-medium transition-colors duration-150 ${
                    language === langCode
                      ? 'bg-card text-foreground border border-border shadow-xs'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {langCode.toUpperCase()}
                </button>
              ))}
            </div>

            <ThemeToggle variant="pill" />

            <button
              type="button"
              onClick={() => setIsProfileModalOpen(!isProfileModalOpen)}
              className="w-8 h-8 rounded-lg bg-foreground text-background font-medium text-xs flex items-center justify-center hover:opacity-90 transition-opacity duration-150 shrink-0"
              title="Account options"
              aria-label="Open user account popover"
            >
              {userName.charAt(0)}
            </button>
          </div>
        </header>

        {/* User Account Popover */}
        {isProfileModalOpen && (
          <div className="absolute top-16 right-4 sm:right-6 z-50 w-76 p-4 bg-card border border-border rounded-xl shadow-[0_8px_24px_rgba(0,0,0,0.08)] space-y-4 font-sans">
            <div className="flex items-center gap-3 pb-3 border-b border-border">
              <div className="w-9 h-9 rounded-lg bg-foreground text-background flex items-center justify-center font-medium text-sm shrink-0">
                {userName.charAt(0)}
              </div>
              <div className="min-w-0">
                <h4 className="font-medium text-foreground text-sm truncate">{userName}</h4>
                <p className="text-xs text-muted-foreground truncate">{userSubtitle}</p>
              </div>
            </div>

            <div className="space-y-2 text-xs text-muted-foreground">
              <div className="flex justify-between">
                <span>Role</span>
                <span className="font-mono text-foreground">{role}</span>
              </div>
              <div className="flex justify-between">
                <span>Residency</span>
                <span className="font-mono text-primary">Mumbai (asia-south1)</span>
              </div>
            </div>

            <div className="pt-3 border-t border-border flex justify-between items-center">
              <button
                type="button"
                onClick={() => {
                  onTabChange('settings');
                  setIsProfileModalOpen(false);
                }}
                className="text-xs font-medium text-muted-foreground hover:text-foreground flex items-center gap-1.5"
              >
                <Settings className="w-3.5 h-3.5" strokeWidth={1.5} /> Settings
              </button>
              <Link
                href="/api/logout"
                onClick={() => purgeAllSoapDraftsOnLogoutOrIdle()}
                className="text-xs font-medium text-destructive hover:underline flex items-center gap-1.5"
              >
                <LogOut className="w-3.5 h-3.5" strokeWidth={1.5} /> Sign out
              </Link>
            </div>
          </div>
        )}

        {/* Main Workspace Canvas */}
        <main className="flex-1 w-full p-4 sm:p-6 md:p-8 space-y-6 overflow-y-auto max-w-[1440px]">
          {children}
        </main>
      </div>
    </div>
  );
}
