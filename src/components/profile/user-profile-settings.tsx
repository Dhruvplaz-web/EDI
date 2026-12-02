'use client'

import { useState, useEffect, useRef } from 'react';
import { Camera, CheckCircle2, Save, Settings, Phone, ExternalLink } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';

interface UserProfileSettingsProps {
  role: 'clinician' | 'patient';
}

export function UserProfileSettings({ role }: UserProfileSettingsProps) {
  // Clinician Fields (Indian NMC / SMC Telemedicine Practice Guidelines 2020)
  const [practitionerName, setPractitionerName] = useState('Dr. Ananya Deshmukh');
  const [registrationNumber, setRegistrationNumber] = useState('MMC-2018-84920');
  const [medicalCouncil, setMedicalCouncil] = useState('Maharashtra Medical Council');
  const [registrationYear, setRegistrationYear] = useState(2018);
  const [specialization, setSpecialization] = useState('Adult & Tele-Psychiatry (MBBS, MD)');
  const [verificationStatus, setVerificationStatus] = useState<string>('verified');
  const [registryLookupUrl, setRegistryLookupUrl] = useState<string>(
    'https://www.nmc.org.in/information-desk/indian-medical-register/'
  );

  // Patient Fields & Device Selectors
  const [videoDevices, setVideoDevices] = useState<MediaDeviceInfo[]>([]);
  const [audioDevices, setAudioDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedCamera, setSelectedCamera] = useState<string>('');
  const [selectedMic, setSelectedMic] = useState<string>('');
  const [emergencyContactName, setEmergencyContactName] = useState('Meera Sharma');
  const [emergencyContactPhone, setEmergencyContactPhone] = useState('+91 98201 44510');
  const [emergencyContactRelation, setEmergencyContactRelation] = useState('Spouse');

  const [saving, setSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const videoTestRef = useRef<HTMLVideoElement>(null);
  const testStreamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    if (role === 'clinician') {
      fetch('/api/clinical/practitioner', { signal: controller.signal })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (!active || !data?.profile) return;
          const p = data.profile;
          if (p.name) setPractitionerName(p.name);
          if (p.registrationNumber) setRegistrationNumber(p.registrationNumber);
          if (p.medicalCouncil) setMedicalCouncil(p.medicalCouncil);
          if (p.registrationYear) setRegistrationYear(Number(p.registrationYear));
          if (p.verificationStatus) setVerificationStatus(p.verificationStatus);
          if (p.officialRegistryLookupUrl) setRegistryLookupUrl(p.officialRegistryLookupUrl);
        })
        .catch(() => {
          // Use local defaults cleanly when profile not yet registered
        });
    } else if (typeof window !== 'undefined') {
      void Promise.resolve().then(() => {
        if (!active) return;
        try {
          const stored = window.sessionStorage.getItem('praxis_patient_prefs');
          if (stored) {
            const parsed = JSON.parse(stored) as Record<string, string>;
            if (parsed.emergencyContactName) setEmergencyContactName(parsed.emergencyContactName);
            if (parsed.emergencyContactPhone) setEmergencyContactPhone(parsed.emergencyContactPhone);
            if (parsed.emergencyContactRelation) setEmergencyContactRelation(parsed.emergencyContactRelation);
          }
        } catch {
          // Ignore storage read errors
        }
      });
    }

    if (typeof navigator !== 'undefined' && navigator.mediaDevices?.enumerateDevices) {
      navigator.mediaDevices
        .enumerateDevices()
        .then((devices) => {
          if (!active) return;
          const cams = devices.filter((d) => d.kind === 'videoinput');
          const mics = devices.filter((d) => d.kind === 'audioinput');
          setVideoDevices(cams);
          setAudioDevices(mics);
          if (cams.length > 0) setSelectedCamera(cams[0].deviceId);
          if (mics.length > 0) setSelectedMic(mics[0].deviceId);
        })
        .catch(() => {});
    }

    return () => {
      active = false;
      controller.abort();
      if (testStreamRef.current) {
        testStreamRef.current.getTracks().forEach((t) => t.stop());
        testStreamRef.current = null;
      }
    };
  }, [role]);

  const handleTestCamera = async () => {
    try {
      if (testStreamRef.current) {
        testStreamRef.current.getTracks().forEach((t) => t.stop());
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: selectedCamera ? { deviceId: { exact: selectedCamera } } : true,
        audio: false,
      });
      testStreamRef.current = stream;
      if (videoTestRef.current) {
        videoTestRef.current.srcObject = stream;
      }
      toast.success('Camera stream verified.');
    } catch {
      toast.info('Camera hardware unavailable or permission declined.');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (role === 'clinician') {
        const res = await fetch('/api/clinical/practitioner', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: practitionerName,
            practitionerType: 'psychiatrist',
            qualifications: [specialization],
            registrationNumber,
            medicalCouncil,
            registrationYear,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'Could not update practitioner profile');
        if (data.profile?.verificationStatus) setVerificationStatus(data.profile.verificationStatus);
        if (data.profile?.officialRegistryLookupUrl) setRegistryLookupUrl(data.profile.officialRegistryLookupUrl);
        toast.success('NMC / SMC credentials submitted and audit-logged.');
      } else {
        window.sessionStorage.setItem(
          'praxis_patient_prefs',
          JSON.stringify({
            emergencyContactName,
            emergencyContactPhone,
            emergencyContactRelation,
            selectedCamera,
            selectedMic,
          })
        );
        toast.success('Device & emergency contact preferences saved for this session.');
      }

      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 3000);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Unable to save settings');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className="bg-card border border-border rounded-xl text-foreground font-sans">
      <CardHeader className="pb-3 border-b border-border">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <CardTitle className="text-[16px] font-medium text-foreground flex items-center gap-2">
            <Settings className="w-4 h-4 text-primary" strokeWidth={1.5} />
            <span>
              {role === 'clinician'
                ? 'Clinician NMC / SMC credentials'
                : 'Patient device & emergency contact settings'}
            </span>
          </CardTitle>
          {role === 'clinician' && (
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono border border-border bg-secondary text-foreground capitalize">
              Status: {verificationStatus}
            </span>
          )}
        </div>
        <CardDescription className="text-[12px] text-muted-foreground">
          {role === 'clinician'
            ? 'Registered Medical Practitioner (RMP) details displayed on tele-prescriptions under NMC 2020 guidelines.'
            : 'Configure camera, microphone, and emergency contact details (MHA 2017 Nominated Representative).'}
        </CardDescription>
      </CardHeader>

      <CardContent className="pt-5">
        <form onSubmit={(e) => void handleSave(e)} className="space-y-4 text-xs">
          {role === 'clinician' ? (
            <div className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] text-muted-foreground font-medium">Practitioner full name</label>
                  <input
                    type="text"
                    value={practitionerName}
                    onChange={(e) => setPractitionerName(e.target.value)}
                    className="w-full h-9 px-3 bg-background border border-input rounded-lg text-foreground text-xs"
                    required
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] text-muted-foreground font-medium">NMC / SMC registration number</label>
                  <input
                    type="text"
                    value={registrationNumber}
                    onChange={(e) => setRegistrationNumber(e.target.value)}
                    className="w-full h-9 px-3 bg-background border border-input rounded-lg text-foreground text-xs font-mono"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] text-muted-foreground font-medium">State Medical Council / NMC</label>
                  <input
                    type="text"
                    value={medicalCouncil}
                    onChange={(e) => setMedicalCouncil(e.target.value)}
                    className="w-full h-9 px-3 bg-background border border-input rounded-lg text-foreground text-xs"
                    required
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] text-muted-foreground font-medium">Registration year</label>
                  <input
                    type="number"
                    min={1970}
                    max={2027}
                    value={registrationYear}
                    onChange={(e) => setRegistrationYear(Number(e.target.value) || 2020)}
                    className="w-full h-9 px-3 bg-background border border-input rounded-lg text-foreground text-xs font-mono"
                    required
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] text-muted-foreground font-medium">Qualifications &amp; specialization</label>
                <input
                  type="text"
                  value={specialization}
                  onChange={(e) => setSpecialization(e.target.value)}
                  className="w-full h-9 px-3 bg-background border border-input rounded-lg text-foreground text-xs"
                  required
                />
              </div>

              <a
                href={registryLookupUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-[11px] text-primary hover:underline"
              >
                <ExternalLink className="w-3 h-3" /> Verify against National Medical Register (NMC)
              </a>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="p-3.5 bg-background border border-border rounded-xl space-y-3">
                <div className="text-foreground font-medium text-[12px] flex items-center gap-1.5">
                  <Camera className="w-3.5 h-3.5 text-primary" strokeWidth={1.5} />
                  <span>Select &amp; test camera / microphone</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[11px] text-muted-foreground">Camera input</label>
                    <select
                      value={selectedCamera}
                      onChange={(e) => setSelectedCamera(e.target.value)}
                      className="w-full h-9 px-2.5 bg-card border border-input rounded-lg text-foreground text-xs font-mono"
                    >
                      {videoDevices.length > 0 ? (
                        videoDevices.map((d) => (
                          <option key={d.deviceId} value={d.deviceId}>
                            {d.label || `Camera ${d.deviceId.slice(0, 5)}`}
                          </option>
                        ))
                      ) : (
                        <option value="">Default browser camera</option>
                      )}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] text-muted-foreground">Microphone input</label>
                    <select
                      value={selectedMic}
                      onChange={(e) => setSelectedMic(e.target.value)}
                      className="w-full h-9 px-2.5 bg-card border border-input rounded-lg text-foreground text-xs font-mono"
                    >
                      {audioDevices.length > 0 ? (
                        audioDevices.map((d) => (
                          <option key={d.deviceId} value={d.deviceId}>
                            {d.label || `Microphone ${d.deviceId.slice(0, 5)}`}
                          </option>
                        ))
                      ) : (
                        <option value="">Default browser microphone</option>
                      )}
                    </select>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => void handleTestCamera()}
                    className="h-8 border-border text-xs font-medium"
                  >
                    Test camera stream
                  </Button>
                  <div className="w-24 h-16 bg-[#0F0F10] rounded-lg overflow-hidden border border-border">
                    <video ref={videoTestRef} autoPlay playsInline muted className="w-full h-full object-cover" />
                  </div>
                </div>
              </div>

              <div className="p-3.5 bg-background border border-border rounded-xl space-y-2.5">
                <div className="text-destructive font-medium text-[12px] flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5" strokeWidth={1.5} />
                  <span>Emergency contact / Nominated representative</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div className="space-y-1">
                    <label className="text-[11px] text-muted-foreground">Contact name</label>
                    <input
                      type="text"
                      value={emergencyContactName}
                      onChange={(e) => setEmergencyContactName(e.target.value)}
                      className="w-full h-9 px-2.5 bg-card border border-input rounded-lg text-foreground text-xs"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] text-muted-foreground">Relationship</label>
                    <input
                      type="text"
                      value={emergencyContactRelation}
                      onChange={(e) => setEmergencyContactRelation(e.target.value)}
                      className="w-full h-9 px-2.5 bg-card border border-input rounded-lg text-foreground text-xs"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] text-muted-foreground">Phone (+91)</label>
                    <input
                      type="tel"
                      value={emergencyContactPhone}
                      onChange={(e) => setEmergencyContactPhone(e.target.value)}
                      className="w-full h-9 px-2.5 bg-card border border-input rounded-lg text-foreground text-xs font-mono"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {savedSuccess ? (
            <div className="p-3 bg-[#16A34A]/10 border border-[#16A34A]/25 rounded-lg text-[#15803D] dark:text-[#4ADE80] flex items-center gap-2 font-medium text-xs">
              <CheckCircle2 className="w-4 h-4 shrink-0" /> Profile &amp; preferences saved
            </div>
          ) : (
            <Button
              type="submit"
              disabled={saving}
              className="w-full h-9 bg-primary hover:bg-primary/90 text-primary-foreground font-medium text-xs"
            >
              <Save className="w-3.5 h-3.5 mr-1.5" />
              {saving ? 'Saving...' : 'Save profile & preferences'}
            </Button>
          )}
        </form>
      </CardContent>
    </Card>
  );
}
