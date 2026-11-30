import { DashboardGuard } from '@/components/layout/dashboard-guard';
import { DashboardNavbar } from '@/components/layout/dashboard-navbar';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <DashboardGuard>
      <DashboardNavbar />
      {children}
    </DashboardGuard>
  );
}
