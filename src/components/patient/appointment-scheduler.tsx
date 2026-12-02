'use client'

import { useState, useEffect } from 'react';
import { Calendar as CalendarIcon, CheckCircle2, Video, AlertCircle, Loader2 } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

interface BookedAppointment {
  id: string;
  specialistName: string;
  date: string;
  timeSlot: string;
  roomId: string;
  status: string;
}

export function AppointmentScheduler() {
  const [selectedDate, setSelectedDate] = useState('2026-12-05');
  const [selectedTime, setSelectedTime] = useState('10:00 AM');
  const [selectedSpecialist, setSelectedSpecialist] = useState('Attending Psychiatrist (NMC Registered RMP)');
  const [bookedAppt, setBookedAppt] = useState<BookedAppointment | null>(null);
  const [upcomingAppts, setUpcomingAppts] = useState<BookedAppointment[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const timeSlots = ['09:00 AM', '10:00 AM', '11:30 AM', '02:00 PM', '03:30 PM', '05:00 PM'];

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    async function run() {
      try {
        const res = await fetch('/api/appointments', { signal: controller.signal });
        if (res.ok && active) {
          const data = await res.json();
          setUpcomingAppts(data.appointments || []);
        }
      } catch (err: unknown) {
        if (err instanceof Error && err.name === 'AbortError') return;
      }
    }
    void run();
    return () => {
      active = false;
      controller.abort();
    };
  }, []);

  const handleBookAppointment = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch('/api/appointments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          specialistName: selectedSpecialist,
          date: selectedDate,
          timeSlot: selectedTime,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || `Booking failed (${res.status})`);
      }
      setBookedAppt(data.appointment);
      setUpcomingAppts((prev) => [data.appointment, ...prev]);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to book appointment.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card className="bg-card border border-border rounded-xl text-foreground font-sans">
      <CardHeader className="pb-3 border-b border-border">
        <CardTitle className="text-[15px] font-medium text-foreground flex items-center gap-2">
          <CalendarIcon className="w-4 h-4 text-primary" strokeWidth={1.5} />
          <span>Appointment scheduler</span>
        </CardTitle>
        <CardDescription className="text-[12px] text-muted-foreground">
          Book upcoming tele-psychiatry consultations with verified RMP specialists (IST).
        </CardDescription>
      </CardHeader>

      <CardContent className="pt-4 space-y-4">
        {error && (
          <div className="p-3 bg-destructive/10 border border-destructive/30 rounded-lg text-destructive text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {bookedAppt ? (
          <div className="p-4 bg-[#16A34A]/10 border border-[#16A34A]/25 rounded-xl space-y-3 text-xs">
            <div className="text-[#15803D] dark:text-[#4ADE80] font-medium flex items-center text-[13px]">
              <CheckCircle2 className="w-4 h-4 mr-1.5" /> Tele-consultation scheduled
            </div>
            <div className="text-foreground font-mono text-[11px] space-y-1">
              <div>Specialist: {bookedAppt.specialistName}</div>
              <div>Date: {bookedAppt.date}</div>
              <div>Time: {bookedAppt.timeSlot} IST</div>
              <div>Room token: <span className="text-primary font-medium">{bookedAppt.roomId}</span></div>
            </div>

            <Button size="sm" variant="outline" onClick={() => setBookedAppt(null)} className="border-border text-xs bg-card text-foreground">
              Book another appointment
            </Button>
          </div>
        ) : (
          <form onSubmit={handleBookAppointment} className="space-y-4 text-xs">
            <div className="space-y-1">
              <label className="text-[11px] text-muted-foreground font-medium">Tele-psychiatry specialist</label>
              <select
                value={selectedSpecialist}
                onChange={(e) => setSelectedSpecialist(e.target.value)}
                className="w-full h-9 px-3 bg-background border border-input rounded-lg text-foreground text-xs"
              >
                <option value="Attending Psychiatrist (NMC Registered RMP)">Attending Psychiatrist (Adult Psychiatry · NMC RMP)</option>
                <option value="Child & Adolescent Specialist (MD Psychiatry)">Child &amp; Adolescent Specialist (MD Psychiatry)</option>
                <option value="Clinical Psychologist (RCI Registered - Therapy)">Clinical Psychologist (RCI Registered · Non-Prescribing)</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] text-muted-foreground font-medium">Consultation date</label>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="w-full h-9 px-3 bg-background border border-input rounded-lg text-foreground text-xs font-mono"
                required
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] text-muted-foreground font-medium">Available time slot (IST)</label>
              <div className="grid grid-cols-3 gap-2 pt-1">
                {timeSlots.map((slot) => (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => setSelectedTime(slot)}
                    className={`py-2 px-2 text-center rounded-lg border transition-colors text-[11px] font-mono ${
                      selectedTime === slot
                        ? 'bg-primary border-primary text-primary-foreground font-medium'
                        : 'bg-background border-border text-foreground hover:bg-secondary'
                    }`}
                  >
                    {slot}
                  </button>
                ))}
              </div>
            </div>

            <Button type="submit" disabled={submitting} className="w-full h-9 bg-foreground hover:opacity-90 text-background font-medium text-xs">
              {submitting ? (
                <><Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" /> Scheduling...</>
              ) : (
                <><Video className="w-3.5 h-3.5 mr-1.5" /> Confirm &amp; schedule consultation</>
              )}
            </Button>
          </form>
        )}

        {upcomingAppts.length > 0 && (
          <div className="pt-3 border-t border-border space-y-2">
            <p className="text-[11px] font-mono uppercase text-muted-foreground">Scheduled sessions</p>
            {upcomingAppts.slice(0, 3).map((a) => (
              <div key={a.id} className="flex items-center justify-between text-[11px] font-mono bg-background px-3 py-2 rounded-lg border border-border">
                <span className="truncate font-medium text-foreground">{a.date} · {a.timeSlot}</span>
                <span className="text-primary font-medium shrink-0 ml-2">{a.roomId}</span>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
