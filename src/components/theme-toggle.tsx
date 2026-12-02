'use client';

import { useSyncExternalStore } from 'react';
import { useTheme } from 'next-themes';
import { Moon, Sun } from 'lucide-react';

const emptySubscribe = () => () => {};

interface ThemeToggleProps {
  variant?: 'pill' | 'icon';
  className?: string;
}

/**
 * Hydration-safe Light/Dark theme switcher backed by next-themes.
 * Uses useSyncExternalStore so SSR and client markup stay identical without mount-effect setState.
 */
export function ThemeToggle({ variant = 'pill', className = '' }: ThemeToggleProps) {
  const { resolvedTheme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  const isDark = mounted ? resolvedTheme === 'dark' : false;
  const nextLabel = isDark ? 'Switch to light mode' : 'Switch to dark mode';

  if (variant === 'icon') {
    return (
      <button
        type="button"
        onClick={() => setTheme(isDark ? 'light' : 'dark')}
        aria-label={nextLabel}
        title={nextLabel}
        className={`h-9 w-9 inline-flex items-center justify-center rounded-lg border border-border bg-card text-muted-foreground hover:text-foreground hover:border-foreground/20 transition-colors duration-150 ${className}`}
      >
        {isDark ? (
          <Sun className="w-4 h-4" strokeWidth={1.5} />
        ) : (
          <Moon className="w-4 h-4" strokeWidth={1.5} />
        )}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={() => setTheme(isDark ? 'light' : 'dark')}
      aria-label={nextLabel}
      title={nextLabel}
      className={`h-9 px-3 inline-flex items-center gap-1.5 rounded-lg border border-border bg-card text-[12px] font-medium text-muted-foreground hover:text-foreground hover:border-foreground/20 transition-colors duration-150 whitespace-nowrap shrink-0 ${className}`}
    >
      {isDark ? (
        <>
          <Sun className="w-3.5 h-3.5 text-primary" strokeWidth={1.5} />
          <span className="hidden sm:inline">Light</span>
        </>
      ) : (
        <>
          <Moon className="w-3.5 h-3.5 text-foreground" strokeWidth={1.5} />
          <span className="hidden sm:inline">Dark</span>
        </>
      )}
    </button>
  );
}
