'use client'

import { useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import {
  Home, Video, Wind, FileText, Calendar, TrendingUp, Pill, Shield
} from 'lucide-react';
import { SidebarLayout, NavItem } from '@/components/layout/sidebar-layout';
import { PatientDashboardOverview } from '@/components/patient/patient-dashboard-overview';
import { ExpressCalibration } from '@/components/patient/express-calibration';
import { IntakeForms } from '@/components/patient/intake-forms';
import { HardwareDiagnostic } from '@/components/patient/hardware-diagnostic';
import { BoxBreathing } from '@/components/patient/box-breathing';
import { SensoryGrounding } from '@/components/patient/sensory-grounding';
import { EmergencySOSButton } from '@/components/patient/emergency-sos-button';
import { MoodJournal } from '@/components/patient/mood-journal';
import { PrescriptionViewer } from '@/components/patient/prescription-viewer';
import { XAITransparencyCard } from '@/components/patient/xai-transparency-card';
import { AppointmentScheduler } from '@/components/patient/appointment-scheduler';
import { UserProfileSettings } from '@/components/profile/user-profile-settings';
import { DpdpRightsPortal } from '@/components/patient/dpdp-rights-portal';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import Link from 'next/link';

export function PatientDashboardClient({
  role,
  canViewPHR,
  patientUid = 'PAT-90412',
  orgId = 'org_praxis_demo',
  initialTab = 'overview',
}: {
  role?: string;
  canViewPHR?: boolean;
  patientUid?: string;
  orgId?: string;
  initialTab?: string;
}) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState(initialTab);
  const videoRef = useRef<HTMLVideoElement>(null);

  const handleTabChange = (tabId: string) => {
    setActiveTab(tabId);
    router.replace(`?tab=${encodeURIComponent(tabId)}`, { scroll: false });
  };

  const patientNavItems: NavItem[] = [
    { id: 'overview', label: 'Overview', icon: Home },
    { id: 'consultation', label: 'Tele-consultation', icon: Video, badge: 'Live' },
    { id: 'waiting_room', label: 'Mindful exercises', icon: Wind },
    { id: 'intake', label: 'Clinical screener', icon: FileText },
    { id: 'scheduler', label: 'Appointments', icon: Calendar },
    { id: 'journal', label: 'Mood & telemetry', icon: TrendingUp },
    { id: 'prescriptions', label: 'Prescriptions', icon: Pill },
    { id: 'privacy', label: 'DPDP privacy & rights', icon: Shield },
  ];

  const consultRoomId = `room-${patientUid.slice(-8)}`;

  return (
    <SidebarLayout
      role="patient"
      userName={patientUid === 'PAT-90412' ? 'Demo Patient' : `Patient (${patientUid.slice(0, 10)})`}
      userSubtitle={`ID: ${patientUid} · Org: ${orgId} · ${canViewPHR ? 'PHR Active' : 'Restricted'}`}
      navItems={patientNavItems}
      activeTab={activeTab}
      onTabChange={handleTabChange}
    >
      {activeTab === 'overview' && (
        <PatientDashboardOverview onNavigateTab={handleTabChange} />
      )}

      {activeTab === 'consultation' && (
        <div className="space-y-6 max-w-5xl mx-auto font-sans">
          <Card className="bg-card border border-border p-6 rounded-xl space-y-6">
            <div className="flex justify-between items-center border-b border-border pb-4 flex-wrap gap-3">
              <div>
                <CardTitle className="text-[16px] font-medium text-foreground flex items-center gap-2">
                  <Video className="w-4 h-4 text-primary shrink-0" strokeWidth={1.5} />
                  <span>Tele-consultation room: {consultRoomId}</span>
                </CardTitle>
                <CardDescription className="text-[13px] text-muted-foreground mt-0.5">
                  DPDP Act 2023 encrypted end-to-end WebRTC session
                </CardDescription>
              </div>
              <Link href={`/patient/consult/${encodeURIComponent(consultRoomId)}`}>
                <Button className="h-9 px-4 bg-primary hover:bg-primary/90 text-primary-foreground font-medium text-[13px] rounded-lg">
                  Join HD video session
                </Button>
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <HardwareDiagnostic />
              <ExpressCalibration videoRef={videoRef} onCalibrated={() => { }} />
            </div>

            <EmergencySOSButton patientId={patientUid} patientName={`Patient (${patientUid})`} />
          </Card>

          <XAITransparencyCard />
        </div>
      )}

      {activeTab === 'waiting_room' && (
        <div className="space-y-8 max-w-4xl mx-auto font-sans">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <BoxBreathing />
            <SensoryGrounding />
          </div>
        </div>
      )}

      {activeTab === 'intake' && (
        <div className="max-w-3xl mx-auto space-y-6">
          <IntakeForms />
        </div>
      )}

      {activeTab === 'scheduler' && (
        <div className="max-w-3xl mx-auto space-y-6">
          <AppointmentScheduler />
        </div>
      )}

      {activeTab === 'journal' && (
        <div className="max-w-3xl mx-auto space-y-6">
          <MoodJournal />
        </div>
      )}

      {activeTab === 'prescriptions' && (
        <div className="max-w-3xl mx-auto space-y-6">
          <PrescriptionViewer patientId={patientUid} />
        </div>
      )}

      {activeTab === 'privacy' && (
        <div className="max-w-3xl mx-auto space-y-6">
          <DpdpRightsPortal patientId={patientUid} orgId={orgId} />
        </div>
      )}

      {activeTab === 'settings' && (
        <div className="max-w-3xl mx-auto space-y-6">
          <UserProfileSettings role={role === 'clinician' ? 'clinician' : 'patient'} />
        </div>
      )}
    </SidebarLayout>
  );
}
