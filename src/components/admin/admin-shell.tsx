'use client';

import React from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Terminal, Users, CreditCard, Building2, Stethoscope } from 'lucide-react';
import { SidebarLayout, type NavItem } from '@/components/layout/sidebar-layout';

interface AdminShellProps {
  children: React.ReactNode;
  role: string;
  uid: string;
  orgId: string;
}

const ADMIN_NAV_ITEMS: NavItem[] = [
  { id: 'console', label: 'System console', icon: Terminal },
  { id: 'users', label: 'Users & roles', icon: Users },
  { id: 'billing', label: 'SaaS billing', icon: CreditCard },
  { id: 'operations', label: 'Clinic operations', icon: Building2 },
  { id: 'queue', label: 'Clinician queue', icon: Stethoscope },
];

const ROUTE_MAP: Record<string, string> = {
  console: '/admin/dashboard',
  users: '/admin/users',
  billing: '/admin/billing',
  operations: '/operations/dashboard',
  queue: '/clinical/queue',
};

/**
 * Shared administrative sidebar layout providing consistent navigation,
 * theme switching, language controls, and DPDP context across all /admin routes.
 */
export function AdminShell({ children, role, uid, orgId }: AdminShellProps) {
  const pathname = usePathname();
  const router = useRouter();

  const activeTab = pathname?.startsWith('/admin/users')
    ? 'users'
    : pathname?.startsWith('/admin/billing')
      ? 'billing'
      : 'console';

  const handleTabChange = (id: string) => {
    const target = ROUTE_MAP[id] || '/admin/dashboard';
    router.push(target);
  };

  return (
    <SidebarLayout
      role="admin"
      userName={role === 'super_admin' ? 'Platform Admin' : `IT Security (${uid.slice(0, 8)})`}
      userSubtitle={`${role} · ${orgId}`}
      navItems={ADMIN_NAV_ITEMS}
      activeTab={activeTab}
      onTabChange={handleTabChange}
    >
      {children}
    </SidebarLayout>
  );
}
