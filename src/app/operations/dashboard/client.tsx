"use client"

import { DoorOpen, BedDouble } from "lucide-react"
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'

const rooms = [
  { id: "T-1", type: "Telehealth", status: "occupied", user: "Dr. A. Deshmukh", duration: "12m" },
  { id: "T-2", type: "Telehealth", status: "available", user: null, duration: null },
  { id: "T-3", type: "Telehealth", status: "occupied", user: "Dr. R. Nair", duration: "45m" },
  { id: "R-101", type: "Physical", status: "cleaning", user: "Staff", duration: "5m" },
  { id: "R-102", type: "Physical", status: "occupied", user: "Nurse K. Verma", duration: "20m" },
  { id: "R-103", type: "Physical", status: "available", user: null, duration: null },
]

const revenueData = [
  { time: '08:00', inflow: 12, revenue: 12000 },
  { time: '10:00', inflow: 25, revenue: 28000 },
  { time: '12:00', inflow: 45, revenue: 54000 },
  { time: '14:00', inflow: 30, revenue: 39000 },
  { time: '16:00', inflow: 55, revenue: 68500 },
  { time: '18:00', inflow: 15, revenue: 22000 },
];

export function OperationsDashboardClient({ role, canViewBilling }: { role: string | undefined, canViewBilling: boolean }) {
  return (
    <div className="p-6 lg:p-8 max-w-[1440px] mx-auto space-y-6 font-sans text-foreground">
      <header className="border-b border-border pb-4 flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h1 className="text-[28px] font-medium tracking-[-0.02em] text-foreground leading-tight">
            Facility &amp; room operations
          </h1>
          <p className="text-[14px] text-muted-foreground mt-1">
            Telehealth room allocation, daily clinic inflow, and supply inventory
          </p>
        </div>
        <span className="text-[12px] font-mono text-muted-foreground">
          Role: {role || 'operations'}
        </span>
      </header>

      {/* Top Compact Metric Cards (Numbers + Comparison Only) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {canViewBilling && (
          <div className="bg-card border border-border rounded-xl p-5 flex flex-col justify-between">
            <p className="text-[12px] text-muted-foreground">Daily revenue (INR)</p>
            <div className="mt-2">
              <h2 className="text-[28px] font-medium tracking-tight tabular-nums text-foreground leading-none">
                ₹1,24,500
              </h2>
              <p className="text-[12px] text-[#16A34A] mt-2 tabular-nums">+14% vs yesterday</p>
            </div>
          </div>
        )}

        <div className="bg-card border border-border rounded-xl p-5 flex flex-col justify-between">
          <p className="text-[12px] text-muted-foreground">Active consultations</p>
          <div className="mt-2">
            <h2 className="text-[28px] font-medium tracking-tight tabular-nums text-foreground leading-none">
              14
            </h2>
            <p className="text-[12px] text-muted-foreground mt-2 tabular-nums">3 telehealth rooms occupied</p>
          </div>
        </div>

        <div className="bg-card border border-border rounded-xl p-5 flex flex-col justify-between">
          <p className="text-[12px] text-muted-foreground">Room utilization</p>
          <div className="mt-2">
            <h2 className="text-[28px] font-medium tracking-tight tabular-nums text-[#B45309] leading-none">
              78%
            </h2>
            <p className="text-[12px] text-muted-foreground mt-2">Across 6 clinic rooms</p>
          </div>
        </div>

        <div className="bg-card border border-border rounded-xl p-5 flex flex-col justify-between">
          <p className="text-[12px] text-muted-foreground">Low supply alerts</p>
          <div className="mt-2">
            <h2 className="text-[28px] font-medium tracking-tight tabular-nums text-foreground leading-none">
              3 items
            </h2>
            <p className="text-[12px] text-destructive mt-2">1 critical restock required</p>
          </div>
        </div>
      </div>

      {/* Main Chart (2/3) + Inventory List (1/3) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {canViewBilling && (
          <div className="lg:col-span-2 bg-card border border-border rounded-xl p-6 space-y-4">
            <div className="flex items-baseline justify-between gap-2 border-b border-border pb-4">
              <div>
                <h3 className="text-[16px] font-medium text-foreground">Patient inflow vs revenue (INR)</h3>
                <p className="text-[12px] text-muted-foreground mt-0.5">Hourly clinic throughput today</p>
              </div>
              <span className="text-[12px] font-mono text-primary">Peak at 16:00 IST</span>
            </div>

            <div className="h-[290px] w-full">
              <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0}>
                <AreaChart data={revenueData} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#1D4ED8" stopOpacity={0.2} />
                      <stop offset="95%" stopColor="#1D4ED8" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="currentColor" opacity={0.1} />
                  <XAxis dataKey="time" axisLine={false} tickLine={false} tick={{ fill: '#7B7266', fontSize: 12 }} dy={8} />
                  <YAxis yAxisId="left" axisLine={false} tickLine={false} tick={{ fill: '#7B7266', fontSize: 12 }} />
                  <YAxis yAxisId="right" orientation="right" axisLine={false} tickLine={false} tick={{ fill: '#7B7266', fontSize: 12 }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'var(--card)',
                      borderRadius: '8px',
                      borderColor: 'var(--border)',
                      color: 'var(--foreground)',
                      fontSize: '12px',
                    }}
                  />
                  <Area
                    yAxisId="left"
                    type="monotone"
                    dataKey="revenue"
                    name="Revenue (INR)"
                    stroke="#1D4ED8"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#colorRevenue)"
                  />
                  <Area
                    yAxisId="right"
                    type="monotone"
                    dataKey="inflow"
                    name="Patients"
                    stroke="#7B7266"
                    strokeWidth={1.5}
                    fillOpacity={0}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {/* Inventory Table Card */}
        <div
          id="inventory"
          className={`${canViewBilling ? 'lg:col-span-1' : 'lg:col-span-3'} bg-card border border-border rounded-xl p-6 flex flex-col`}
        >
          <div className="border-b border-border pb-4 mb-4">
            <h3 className="text-[16px] font-medium text-foreground">Inventory tracker</h3>
            <p className="text-[12px] text-muted-foreground mt-0.5">Consumable clinic stock levels</p>
          </div>

          <div className="flex-1 divide-y divide-border">
            {[
              { name: 'N95 respirators', status: 'Optimal', count: '1,240', dot: 'bg-[#16A34A]' },
              { name: 'Examination gloves (M)', status: 'Low', count: '150', dot: 'bg-[#D97706]' },
              { name: 'ECG electrodes', status: 'Critical', count: '24', dot: 'bg-[#DC2626]' },
              { name: 'Saline IV (500 ml)', status: 'Optimal', count: '400', dot: 'bg-[#16A34A]' },
            ].map(item => (
              <div key={item.name} className="flex justify-between items-center py-3 first:pt-0 last:pb-0 gap-3">
                <div className="min-w-0">
                  <p className="font-medium text-[13px] text-foreground truncate">{item.name}</p>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className={`w-1.5 h-1.5 rounded-full ${item.dot}`} aria-hidden="true" />
                    <span className="text-[12px] text-muted-foreground">{item.status}</span>
                  </div>
                </div>
                <div className="font-mono text-[13px] font-medium tabular-nums text-foreground shrink-0">
                  {item.count}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Room Status Grid */}
      <section className="space-y-3">
        <h3 className="text-[16px] font-medium text-foreground">Live room grid</h3>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
          {rooms.map((room) => (
            <div
              key={room.id}
              className="border border-border bg-card rounded-xl p-4 flex flex-col justify-between gap-3 transition-colors duration-150 hover:border-foreground/25"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono font-medium text-[13px] text-foreground">{room.id}</span>
                {room.type === 'Telehealth' ? (
                  <DoorOpen className="h-4 w-4 text-muted-foreground" strokeWidth={1.5} />
                ) : (
                  <BedDouble className="h-4 w-4 text-muted-foreground" strokeWidth={1.5} />
                )}
              </div>

              <div className="space-y-1">
                <div className="flex items-center gap-1.5 text-[12px]">
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      room.status === 'available'
                        ? 'bg-[#16A34A]'
                        : room.status === 'occupied'
                          ? 'bg-primary'
                          : 'bg-[#D97706]'
                    }`}
                    aria-hidden="true"
                  />
                  <span className="capitalize text-foreground font-medium">{room.status}</span>
                </div>
                <div className="text-[12px] text-muted-foreground flex items-center justify-between gap-2 min-w-0">
                  <span className="truncate">{room.user || 'Ready for session'}</span>
                  {room.duration && <span className="font-mono tabular-nums shrink-0">{room.duration}</span>}
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
