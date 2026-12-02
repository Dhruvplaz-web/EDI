import { getVerifiedSession } from '@/lib/auth/session';
import { AdminShell } from '@/components/admin/admin-shell';

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getVerifiedSession();

  return (
    <AdminShell
      role={session?.role || 'super_admin'}
      uid={session?.uid || 'admin_console'}
      orgId={session?.orgId || 'org_praxis_demo'}
    >
      {children}
    </AdminShell>
  );
}
