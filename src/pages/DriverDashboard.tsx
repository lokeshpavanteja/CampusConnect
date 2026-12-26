import {
  AlertOctagon,
  AlertTriangle,
  Bell,
  Bus,
  CheckCircle2,
  Clock,
  Flag,
  LayoutDashboard,
  MapPin,
  Minus,
  Pause,
  Play,
  Plus,
  QrCode,
  ShieldAlert,
  Square,
  Users,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { CampusMap } from '../components/CampusMap';
import { ConfirmModal } from '../components/ConfirmModal';
import { BusStatusBadge, OccupancyBar, SimulatedTag, StatCard } from '../components/StatusBadge';
import { DashboardLayout, type NavItem } from '../layouts/DashboardLayout';
import { calculateSmartETA } from '../services/intelligence';
import { useAppStore } from '../store/useAppStore';
import { formatTimeAgo, getAvailableSeats, getOccupancyRatio } from '../utils/format';

const DEMO_QR_IDS = ['25B11CS001', '25B11EC001', '25B11EE001', '25B11ME001', '25B11CI001'];

export function DriverDashboard() {
  const [activeTab, setActiveTab] = useState('overview');
  const [qrInput, setQrInput] = useState('25B11CS001');
  const [qrFeedback, setQrFeedback] = useState<{ ok: boolean; message: string } | null>(null);
  const [countError, setCountError] = useState<string | null>(null);
  const [delayMinutes, setDelayMinutes] = useState(10);
  const [delayReason, setDelayReason] = useState('Heavy traffic signal delay near junction');
  const [modalKind, setModalKind] = useState<'breakdown' | 'emergency' | null>(null);
  const [incidentReason, setIncidentReason] = useState('');

  const drivers = useAppStore((s) => s.drivers);
  const activeDriverId = useAppStore((s) => s.activeDriverId);
  const setActiveDriverId = useAppStore((s) => s.setActiveDriverId);
  const buses = useAppStore((s) => s.buses);
  const routes = useAppStore((s) => s.routes);
  const students = useAppStore((s) => s.students);
  const notifications = useAppStore((s) => s.notifications);
  const incidents = useAppStore((s) => s.incidents);
  const verifiedBoardings = useAppStore((s) => s.verifiedBoardings);
  const simulation = useAppStore((s) => s.simulation);

  const driverStartTrip = useAppStore((s) => s.driverStartTrip);
  const driverPauseTrip = useAppStore((s) => s.driverPauseTrip);
  const driverResumeTrip = useAppStore((s) => s.driverResumeTrip);
  const driverEndTrip = useAppStore((s) => s.driverEndTrip);
  const driverMarkStopReached = useAppStore((s) => s.driverMarkStopReached);
  const driverRecordBoarding = useAppStore((s) => s.driverRecordBoarding);
  const driverRecordExit = useAppStore((s) => s.driverRecordExit);
  const driverVerifyQRBoarding = useAppStore((s) => s.driverVerifyQRBoarding);
  const driverReportDelay = useAppStore((s) => s.driverReportDelay);
  const driverReportBreakdown = useAppStore((s) => s.driverReportBreakdown);
  const driverReportEmergency = useAppStore((s) => s.driverReportEmergency);
  const markNotificationRead = useAppStore((s) => s.markNotificationRead);
  const markAllNotificationsRead = useAppStore((s) => s.markAllNotificationsRead);

  const driver = drivers.find((d) => d.id === activeDriverId) ?? drivers[0];
  const bus = buses.find((b) => b.id === driver.assignedBusId) ?? buses[0];
  const route = routes.find((r) => r.id === bus.routeId) ?? routes[0];
  const eta = useMemo(
    () => calculateSmartETA(bus, route, simulation.trafficMultiplier),
    [bus, route, simulation.trafficMultiplier]
  );

  const availSeats = getAvailableSeats(bus.occupiedSeats, bus.capacity, bus.unavailableSeats);
  const occPct = getOccupancyRatio(bus.occupiedSeats, bus.capacity, bus.unavailableSeats);
  const currentStop = route.stops[bus.currentStopIndex] ?? route.stops[0];
  const nextStop = route.stops[Math.min(route.stops.length - 1, bus.currentStopIndex + 1)] ?? currentStop;

  const driverNotifs = notifications.filter((n) => n.targetRoles.includes('driver'));
  const unreadCount = driverNotifs.filter((n) => !n.read).length;
  const busVerified = verifiedBoardings.filter((v) => v.busId === bus.id);

  const navItems: NavItem[] = [
    { id: 'overview', label: 'Trip Control', icon: LayoutDashboard },
    { id: 'qr', label: 'QR Boarding', icon: QrCode },
    { id: 'alerts', label: 'Incidents', icon: AlertTriangle },
    { id: 'notifications', label: 'Notifications', icon: Bell, badge: unreadCount },
  ];

  const handleBoard = () => {
    const res = driverRecordBoarding(bus.id, 1);
    setCountError(res.ok ? null : res.error ?? 'Blocked.');
  };
  const handleExit = () => {
    const res = driverRecordExit(bus.id, 1);
    setCountError(res.ok ? null : res.error ?? 'Blocked.');
  };

  return (
    <DashboardLayout
      role="driver"
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      title="Driver Operations Cockpit"
      subtitle={`${driver.name} (${driver.employeeCode}) • ${bus.number} • ${route.name}`}
    >
      {/* Safety Reminder Banner */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/10 px-3.5 py-2 text-xs text-amber-800 dark:text-amber-300">
        <span className="flex items-center gap-2 font-medium">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          Safety notice: Operate interactive driver controls only while the vehicle is safely stationary.
        </span>
        <select
          value={driver.id}
          onChange={(e) => setActiveDriverId(e.target.value)}
          className="rounded-lg border border-amber-300 dark:border-amber-500/40 bg-white dark:bg-navy-900 px-2.5 py-1 text-xs font-semibold text-navy-900 dark:text-white"
          aria-label="Switch demo driver profile"
        >
          {drivers.map((d) => {
            const b = buses.find((x) => x.id === d.assignedBusId);
            return (
              <option key={d.id} value={d.id}>
                {d.name} ({b?.number ?? 'No bus'})
              </option>
            );
          })}
        </select>
      </div>

      {activeTab === 'overview' && (
        <div className="space-y-5">
          {/* Status KPI Row */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <StatCard label="Assigned Bus" value={bus.number} sublabel={route.name} icon={Bus} tone="blue" />
            <StatCard label="Passengers" value={bus.occupiedSeats} sublabel={`of ${bus.capacity - bus.unavailableSeats} usable seats`} icon={Users} tone={occPct >= 93 ? 'red' : 'green'} />
            <StatCard label="Available Seats" value={availSeats} sublabel={`${occPct}% full`} icon={CheckCircle2} tone={availSeats <= 3 ? 'red' : 'cyan'} />
            <StatCard label="Trip ETA" value={`${eta.etaMinutes} min`} sublabel={eta.arrivalTimeLabel} icon={Clock} tone={bus.delayMinutes >= 6 ? 'amber' : 'green'} />
          </div>

          {/* Primary Cockpit Grid */}
          <div className="grid gap-5 lg:grid-cols-12">
            <div className="lg:col-span-6 space-y-4">
              {/* Trip controls */}
              <div className="card p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-bold text-navy-900 dark:text-white">Trip Lifecycle Controls</h2>
                    <p className="text-xs text-slate-500">State: <strong className="uppercase">{bus.tripState.replace('_', ' ')}</strong></p>
                  </div>
                  <BusStatusBadge status={bus.status} />
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <button
                    onClick={() => driverStartTrip(bus.id)}
                    disabled={bus.tripState === 'in_progress' || bus.status === 'maintenance'}
                    className="btn-primary py-3 text-xs flex-col gap-1"
                  >
                    <Play className="h-4 w-4" /> Start Trip
                  </button>
                  <button
                    onClick={() => driverPauseTrip(bus.id)}
                    disabled={bus.tripState !== 'in_progress'}
                    className="btn-secondary py-3 text-xs flex-col gap-1"
                  >
                    <Pause className="h-4 w-4" /> Pause
                  </button>
                  <button
                    onClick={() => driverResumeTrip(bus.id)}
                    disabled={bus.tripState !== 'paused'}
                    className="btn-primary py-3 text-xs flex-col gap-1 bg-emerald-600 hover:bg-emerald-700"
                  >
                    <Play className="h-4 w-4" /> Resume
                  </button>
                  <button
                    onClick={() => driverEndTrip(bus.id)}
                    disabled={bus.tripState === 'completed' || bus.tripState === 'not_started'}
                    className="btn-secondary py-3 text-xs flex-col gap-1"
                  >
                    <Square className="h-4 w-4" /> End Trip
                  </button>
                </div>

                <button
                  onClick={() => driverMarkStopReached(bus.id)}
                  disabled={bus.currentStopIndex >= route.stops.length - 1 || bus.status === 'maintenance'}
                  className="btn-primary w-full py-3 bg-navy-900 hover:bg-navy-800 dark:bg-sky-500 dark:text-navy-950 dark:hover:bg-sky-400"
                >
                  <Flag className="h-4 w-4" />
                  Mark Next Stop Reached ({nextStop.name})
                </button>
              </div>

              {/* Passenger boarding/exit counter */}
              <div className="card p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-bold text-navy-900 dark:text-white">Passenger Count</h2>
                  <span className="text-xs font-semibold text-slate-500">
                    {bus.occupiedSeats} / {bus.capacity - bus.unavailableSeats}
                  </span>
                </div>
                <OccupancyBar pct={occPct} />

                <div className="grid grid-cols-2 gap-3">
                  <button
                    onClick={handleExit}
                    className="btn-secondary py-4 text-sm font-bold flex items-center justify-center gap-2"
                  >
                    <Minus className="h-5 w-5 text-slate-600 dark:text-slate-300" />
                    Record Exit (-1)
                  </button>
                  <button
                    onClick={handleBoard}
                    className="btn-primary py-4 text-sm font-bold flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700"
                  >
                    <Plus className="h-5 w-5" />
                    Record Boarding (+1)
                  </button>
                </div>
                {countError && (
                  <p className="rounded-xl border border-red-200 bg-red-50 dark:bg-red-500/15 dark:border-red-500/30 px-3 py-2 text-xs font-medium text-red-700 dark:text-red-300">
                    {countError}
                  </p>
                )}
              </div>

              {/* Upcoming stops list */}
              <div className="card p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-navy-900 dark:text-white flex items-center gap-2">
                    <MapPin className="h-4 w-4 text-sky-500" />
                    Route Progress
                  </h3>
                  <span className="text-xs text-slate-500">
                    Stop {bus.currentStopIndex + 1}/{route.stops.length}
                  </span>
                </div>
                <div className="space-y-2">
                  {route.stops.map((stop, idx) => {
                    const done = idx < bus.currentStopIndex;
                    const current = idx === bus.currentStopIndex;
                    return (
                      <div
                        key={stop.id}
                        className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs ${
                          current
                            ? 'border-sky-400 bg-sky-50 dark:bg-sky-500/15 font-bold'
                            : done
                            ? 'border-slate-100 dark:border-navy-800 text-slate-400'
                            : 'border-slate-200 dark:border-navy-700'
                        }`}
                      >
                        <span className="truncate">
                          {idx + 1}. {stop.name}
                        </span>
                        <span className="font-mono text-[11px] shrink-0">
                          {current ? 'CURRENT' : done ? 'DONE' : stop.scheduledMorningTime}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="lg:col-span-6 space-y-4">
              <CampusMap
                buses={[bus]}
                routes={[route]}
                selectedBusId={bus.id}
                incidents={incidents}
                heightClass="h-[360px]"
                showAllRoutes={false}
              />

              {/* Quick Emergency & Delay */}
              <div className="card p-5 space-y-3">
                <h3 className="text-sm font-bold text-navy-900 dark:text-white">Quick Status Reports</h3>
                <div className="grid sm:grid-cols-2 gap-2.5">
                  <button
                    onClick={() => driverReportDelay(bus.id, 10, 'Reported from Driver Cockpit')}
                    className="btn-secondary justify-start text-xs py-3 border-amber-300 text-amber-800 dark:border-amber-500/40 dark:text-amber-300"
                  >
                    <Clock className="h-4 w-4 text-amber-500" />
                    Report +10 Min Traffic Delay
                  </button>
                  <button
                    onClick={() => {
                      setIncidentReason('');
                      setModalKind('breakdown');
                    }}
                    className="btn-secondary justify-start text-xs py-3 border-rose-300 text-rose-700 dark:border-rose-500/40 dark:text-rose-300"
                  >
                    <AlertOctagon className="h-4 w-4 text-rose-500" />
                    Report Vehicle Breakdown
                  </button>
                </div>
                <button
                  onClick={() => {
                    setIncidentReason('');
                    setModalKind('emergency');
                  }}
                  className="btn-danger w-full py-3 text-sm"
                >
                  <ShieldAlert className="h-4 w-4" />
                  Report Driver Emergency (Simulated)
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SIMULATED QR BOARDING TAB */}
      {activeTab === 'qr' && (
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="card p-5 lg:col-span-6 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-navy-900 dark:text-white flex items-center gap-2">
                  <QrCode className="h-5 w-5 text-sky-500" />
                  Simulated QR Boarding Verification
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  No camera required — select or enter a predefined demo student ID to verify boarding on {bus.number}.
                </p>
              </div>
              <SimulatedTag label="Simulated QR" />
            </div>

            {/* Mock QR scanner viewfinder */}
            <div className="rounded-2xl border-2 border-dashed border-sky-400/60 bg-navy-950 p-6 flex flex-col items-center justify-center text-center text-white space-y-2">
              <div className="h-24 w-24 rounded-2xl border-2 border-sky-400 flex items-center justify-center bg-sky-500/10">
                <QrCode className="h-14 w-14 text-sky-400" />
              </div>
              <p className="text-xs text-sky-300 font-semibold">Simulated Pass Scanner Ready</p>
              <p className="text-[11px] text-slate-400 font-mono">Target Bus: {bus.number}</p>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                setQrFeedback(driverVerifyQRBoarding(bus.id, qrInput));
              }}
              className="flex gap-2"
            >
              <input
                value={qrInput}
                onChange={(e) => setQrInput(e.target.value)}
                placeholder="Enter student Roll No (e.g. 25B11CS001)"
                className="input-field flex-1 font-mono"
              />
              <button type="submit" className="btn-primary">
                Verify Pass
              </button>
            </form>

            <div className="space-y-1.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Quick Demo Student IDs
              </p>
              <div className="flex flex-wrap gap-2">
                {DEMO_QR_IDS.map((id) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setQrInput(id);
                      setQrFeedback(driverVerifyQRBoarding(bus.id, id));
                    }}
                    className="rounded-lg border border-slate-200 dark:border-navy-700 bg-slate-50 dark:bg-navy-800 px-2.5 py-1 text-xs font-mono font-semibold text-navy-900 dark:text-sky-300 hover:border-sky-400"
                  >
                    {id}
                  </button>
                ))}
              </div>
            </div>

            {qrFeedback && (
              <div
                className={`rounded-xl border p-3 text-xs font-semibold ${
                  qrFeedback.ok
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300'
                    : 'border-red-200 bg-red-50 text-red-700 dark:border-red-500/30 dark:bg-red-500/15 dark:text-red-300'
                }`}
              >
                {qrFeedback.message}
              </div>
            )}
          </div>

          <div className="card p-5 lg:col-span-6 space-y-3">
            <h3 className="text-base font-bold text-navy-900 dark:text-white">
              Verified Boardings on {bus.number} ({busVerified.length})
            </h3>
            {busVerified.length === 0 ? (
              <p className="text-xs text-slate-500 py-8 text-center">
                No QR boardings verified yet. Tap a demo student ID on the left to test cross-role sync.
              </p>
            ) : (
              <div className="space-y-2">
                {busVerified.map((v, i) => {
                  const st = students.find((x) => x.id === v.studentId);
                  return (
                    <div key={`${v.studentId}-${i}`} className="card-muted p-3 flex items-center justify-between text-xs">
                      <span className="font-semibold text-navy-900 dark:text-white">
                        {st ? `${st.name} (${st.rollNo})` : v.studentId} • Simulated QR
                      </span>
                      <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                        Verified • {formatTimeAgo(v.timestamp)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* INCIDENTS & ETA ADJUSTMENT TAB */}
      {activeTab === 'alerts' && (
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="card p-5 space-y-4">
            <h2 className="text-base font-bold text-navy-900 dark:text-white">Update Traffic Delay / ETA</h2>
            <div>
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 block mb-1">
                Estimated Delay (minutes): <strong className="text-navy-900 dark:text-white">+{delayMinutes} min</strong>
              </label>
              <input
                type="range"
                min={0}
                max={45}
                value={delayMinutes}
                onChange={(e) => setDelayMinutes(Number(e.target.value))}
                className="w-full accent-sky-500"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 block mb-1">Reason</label>
              <input
                value={delayReason}
                onChange={(e) => setDelayReason(e.target.value)}
                className="input-field"
              />
            </div>
            <button
              onClick={() => driverReportDelay(bus.id, delayMinutes, delayReason)}
              className="btn-primary w-full"
            >
              Broadcast Updated ETA to Students & Admin
            </button>
          </div>

          <div className="card p-5 space-y-3">
            <h2 className="text-base font-bold text-navy-900 dark:text-white">Emergency & Breakdown Actions</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Both actions immediately alert the Transport Administrator with simulated GPS coordinates and trigger alternative bus recommendations for students.
            </p>
            <button
              onClick={() => {
                setIncidentReason('Engine / tyre fault — requesting backup shuttle');
                setModalKind('breakdown');
              }}
              className="btn-secondary w-full py-3 border-rose-300 text-rose-700 dark:border-rose-500/40 dark:text-rose-300"
            >
              <AlertOctagon className="h-4 w-4 text-rose-500" /> Report Vehicle Breakdown
            </button>
            <button
              onClick={() => {
                setIncidentReason('Medical or safety assistance requested (demo)');
                setModalKind('emergency');
              }}
              className="btn-danger w-full py-3"
            >
              <ShieldAlert className="h-4 w-4" /> Trigger Simulated Emergency Alert
            </button>
          </div>
        </div>
      )}

      {/* NOTIFICATIONS TAB */}
      {activeTab === 'notifications' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-navy-900 dark:text-white">Driver Notifications ({unreadCount} unread)</h2>
            <button onClick={() => markAllNotificationsRead('driver')} className="btn-secondary text-xs py-1.5">
              Mark all read
            </button>
          </div>
          {driverNotifs.map((n) => (
            <div
              key={n.id}
              onClick={() => markNotificationRead(n.id)}
              className={`card p-4 cursor-pointer ${!n.read ? 'border-sky-300 dark:border-sky-500/40 bg-sky-50/40 dark:bg-sky-500/10' : ''}`}
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-navy-900 dark:text-white">{n.title}</h3>
                <span className="text-[11px] text-slate-400">{formatTimeAgo(n.createdAt)}</span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{n.message}</p>
            </div>
          ))}
        </div>
      )}

      <ConfirmModal
        open={modalKind !== null}
        danger
        title={modalKind === 'breakdown' ? 'Report Vehicle Breakdown?' : 'Report Simulated Emergency?'}
        description={
          modalKind === 'breakdown'
            ? `This pauses ${bus.number} and notifies students & transport admin immediately to arrange a replacement.`
            : `This raises a critical simulated emergency alert in the Admin Control Center. No real emergency call is made.`
        }
        confirmLabel={modalKind === 'breakdown' ? 'Confirm Breakdown' : 'Send Simulated Alert'}
        onCancel={() => setModalKind(null)}
        onConfirm={() => {
          if (modalKind === 'breakdown') driverReportBreakdown(bus.id, incidentReason);
          if (modalKind === 'emergency') driverReportEmergency(bus.id, incidentReason);
          setModalKind(null);
        }}
      >
        <input
          value={incidentReason}
          onChange={(e) => setIncidentReason(e.target.value)}
          placeholder="Brief description of situation..."
          className="input-field"
        />
      </ConfirmModal>
    </DashboardLayout>
  );
}
