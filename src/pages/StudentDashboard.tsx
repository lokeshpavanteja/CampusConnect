import {
  AlertTriangle,
  Armchair,
  ArrowRight,
  Bell,
  Bot,
  Bus,
  CalendarClock,
  CheckCheck,
  Clock,
  Compass,
  Gauge,
  LayoutDashboard,
  MapPin,
  MessageSquarePlus,
  Navigation,
  PhoneCall,
  Route as RouteIcon,
  Search,
  ShieldAlert,
  Star,
  Users,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { BusSeatMap } from '../components/BusSeatMap';
import { CampusMap } from '../components/CampusMap';
import { ConfirmModal } from '../components/ConfirmModal';
import { BusStatusBadge, OccupancyBar, SimulatedTag, StatCard } from '../components/StatusBadge';
import { BRANDING } from '../config/branding';
import { SmartAssistant } from '../features/intelligence/SmartAssistant';
import { DashboardLayout, type NavItem } from '../layouts/DashboardLayout';
import {
  calculateSmartETA,
  predictOvercrowding,
  recommendAlternativeBuses,
} from '../services/intelligence';
import { useAppStore } from '../store/useAppStore';
import type { FeedbackCategory } from '../types';
import {
  FEEDBACK_CATEGORY_LABELS,
  formatTimeAgo,
  getAvailableSeats,
  getOccupancyRatio,
} from '../utils/format';
import { getCompassLabel } from '../utils/geo';

export function StudentDashboard() {
  const [activeTab, setActiveTab] = useState('overview');
  const [sosModalOpen, setSosModalOpen] = useState(false);
  const [sosNote, setSosNote] = useState('');
  const [scheduleSearch, setScheduleSearch] = useState('');
  const [scheduleRouteFilter, setScheduleRouteFilter] = useState('all');
  const [fbCategory, setFbCategory] = useState<FeedbackCategory>('overcrowding');
  const [fbRating, setFbRating] = useState(4);
  const [fbComment, setFbComment] = useState('');

  const students = useAppStore((s) => s.students);
  const activeStudentId = useAppStore((s) => s.activeStudentId);
  const buses = useAppStore((s) => s.buses);
  const routes = useAppStore((s) => s.routes);
  const drivers = useAppStore((s) => s.drivers);
  const selectedBusId = useAppStore((s) => s.selectedBusId);
  const setSelectedBusId = useAppStore((s) => s.setSelectedBusId);
  const reservations = useAppStore((s) => s.reservations);
  const transferRequests = useAppStore((s) => s.transferRequests);
  const notifications = useAppStore((s) => s.notifications);
  const incidents = useAppStore((s) => s.incidents);
  const feedback = useAppStore((s) => s.feedback);
  const simulation = useAppStore((s) => s.simulation);

  const reserveSeat = useAppStore((s) => s.reserveSeat);
  const cancelReservation = useAppStore((s) => s.cancelReservation);
  const requestTransfer = useAppStore((s) => s.requestTransfer);
  const submitFeedback = useAppStore((s) => s.submitFeedback);
  const triggerStudentSOS = useAppStore((s) => s.triggerStudentSOS);
  const markNotificationRead = useAppStore((s) => s.markNotificationRead);
  const markAllNotificationsRead = useAppStore((s) => s.markAllNotificationsRead);

  const student = students.find((x) => x.id === activeStudentId) ?? students[0];
  const assignedBus = buses.find((b) => b.id === student.assignedBusId) ?? buses[0];
  const assignedRoute = routes.find((r) => r.id === assignedBus.routeId) ?? routes[0];
  const boardingStop =
    assignedRoute.stops.find((s) => s.id === student.boardingStopId) ?? assignedRoute.stops[0];

  const trackedBus = buses.find((b) => b.id === selectedBusId) ?? assignedBus;
  const trackedRoute = routes.find((r) => r.id === trackedBus.routeId) ?? assignedRoute;
  const trackedDriver = drivers.find((d) => d.id === trackedBus.driverId);

  const eta = useMemo(
    () => calculateSmartETA(assignedBus, assignedRoute, simulation.trafficMultiplier),
    [assignedBus, assignedRoute, simulation.trafficMultiplier]
  );
  const trackedEta = useMemo(
    () => calculateSmartETA(trackedBus, trackedRoute, simulation.trafficMultiplier),
    [trackedBus, trackedRoute, simulation.trafficMultiplier]
  );
  const overcrowding = useMemo(
    () => predictOvercrowding(assignedBus, assignedRoute, simulation.peakHourBoost),
    [assignedBus, assignedRoute, simulation.peakHourBoost]
  );
  const alternatives = useMemo(
    () => recommendAlternativeBuses(student, buses, routes, simulation.trafficMultiplier),
    [student, buses, routes, simulation.trafficMultiplier]
  );

  const activeReservation = reservations.find(
    (r) => r.studentId === student.id && r.status === 'active'
  );
  const studentTransfers = transferRequests.filter((t) => t.studentId === student.id);
  const studentNotifs = notifications.filter((n) => n.targetRoles.includes('student'));
  const unreadCount = studentNotifs.filter((n) => !n.read).length;

  const navItems: NavItem[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'tracking', label: 'Live Tracking', icon: MapPin },
    { id: 'seats', label: 'Seat Availability', icon: Armchair },
    { id: 'schedule', label: 'Bus Schedule', icon: CalendarClock },
    { id: 'recommendations', label: 'Alternatives', icon: Navigation },
    { id: 'assistant', label: 'Smart Assistant', icon: Bot },
    { id: 'notifications', label: 'Notifications', icon: Bell, badge: unreadCount },
    { id: 'feedback', label: 'Feedback', icon: MessageSquarePlus },
  ];

  const availableSeats = getAvailableSeats(
    assignedBus.occupiedSeats,
    assignedBus.capacity,
    assignedBus.unavailableSeats
  );
  const occupancyPct = getOccupancyRatio(
    assignedBus.occupiedSeats,
    assignedBus.capacity,
    assignedBus.unavailableSeats
  );

  const needsAlternative =
    assignedBus.status === 'delayed' ||
    assignedBus.status === 'overcrowded' ||
    assignedBus.status === 'breakdown' ||
    overcrowding.riskLevel === 'critical';

  const filteredScheduleBuses = useMemo(() => {
    return buses.filter((b) => {
      const r = routes.find((rt) => rt.id === b.routeId);
      const d = drivers.find((dr) => dr.id === b.driverId);
      if (scheduleRouteFilter !== 'all' && b.routeId !== scheduleRouteFilter) return false;
      if (!scheduleSearch.trim()) return true;
      const q = scheduleSearch.toLowerCase();
      return (
        b.number.toLowerCase().includes(q) ||
        (r?.name.toLowerCase().includes(q) ?? false) ||
        (r?.corridor.toLowerCase().includes(q) ?? false) ||
        (d?.name.toLowerCase().includes(q) ?? false)
      );
    });
  }, [buses, routes, drivers, scheduleRouteFilter, scheduleSearch]);

  return (
    <DashboardLayout
      role="student"
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      title="Student Dashboard"
      subtitle={`${student.name} • ${student.rollNo} • ${student.department} Year ${student.year}`}
    >
      {/* OVERVIEW TAB */}
      {activeTab === 'overview' && (
        <div className="space-y-5">
          {/* Student identity & SOS strip */}
          <div className="card p-5 bg-gradient-to-r from-navy-900 to-navy-800 text-white border-navy-700 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-sky-500/20 border border-sky-400/30 px-2.5 py-0.5 text-[11px] font-semibold text-sky-300">
                  {student.rollNo}
                </span>
                <span className="text-xs text-slate-300">
                  {student.department} • Year {student.year}
                </span>
                <SimulatedTag label="Demo Profile" />
              </div>
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight">
                Good morning, {student.name.split(' ')[0]}
              </h2>
              <p className="text-sm text-slate-300">
                Assigned: <strong className="text-white">{assignedBus.number}</strong> ({assignedRoute.name}) • Nearest Stop: <strong className="text-sky-300">{boardingStop.name}</strong>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                onClick={() => {
                  setSelectedBusId(assignedBus.id);
                  setActiveTab('tracking');
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-4 py-2.5 text-sm font-bold text-navy-950 hover:bg-sky-400 transition"
              >
                <MapPin className="h-4 w-4" />
                Track Live Bus
              </button>
              <button
                onClick={() => setSosModalOpen(true)}
                className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-red-500 transition shadow-sm"
              >
                <ShieldAlert className="h-4 w-4" />
                SOS (Simulated)
              </button>
            </div>
          </div>

          {/* Alert banner when delayed/overcrowded/breakdown */}
          {needsAlternative && (
            <div className="rounded-2xl border border-amber-300 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-500/15 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="flex items-start gap-3">
                <AlertTriangle className="h-5 w-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-sm font-bold text-amber-900 dark:text-amber-200">
                    {assignedBus.status === 'breakdown'
                      ? `${assignedBus.number} reported a breakdown — switch buses`
                      : `${assignedBus.number} needs attention (${assignedBus.status.toUpperCase()})`}
                  </h3>
                  <p className="text-xs text-amber-800 dark:text-amber-300 mt-0.5">
                    {overcrowding.explanation} {alternatives[0] ? `Top alternative: ${alternatives[0].bus.number} (${alternatives[0].availableSeats} seats open).` : ''}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setActiveTab('recommendations')}
                className="btn-primary text-xs py-2 shrink-0"
              >
                View Alternatives <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {/* KPI cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              label="Assigned Bus"
              value={assignedBus.number}
              sublabel={assignedRoute.name}
              icon={Bus}
              tone="blue"
            />
            <StatCard
              label="Estimated Arrival (ETA)"
              value={eta.etaMinutes === 0 ? 'Arrived' : `${eta.etaMinutes} min`}
              sublabel={`Est. ${eta.arrivalTimeLabel} • ${eta.remainingDistanceKm} km left`}
              icon={Clock}
              tone={assignedBus.delayMinutes >= 6 ? 'amber' : 'cyan'}
            />
            <StatCard
              label="Available Seats"
              value={availableSeats}
              sublabel={`${assignedBus.occupiedSeats}/${assignedBus.capacity - assignedBus.unavailableSeats} occupied (${occupancyPct}%)`}
              icon={Armchair}
              tone={availableSeats <= 3 ? 'red' : availableSeats <= 10 ? 'amber' : 'green'}
            />
            <StatCard
              label="Bus Status"
              value={assignedBus.status === 'running' ? 'On Time' : assignedBus.status.toUpperCase()}
              sublabel={`Speed ${assignedBus.speedKmh} km/h • Delay +${assignedBus.delayMinutes}m`}
              icon={Gauge}
              tone={assignedBus.status === 'running' ? 'green' : assignedBus.status === 'delayed' ? 'amber' : 'red'}
            />
          </div>

          {/* Two-column quick view */}
          <div className="grid gap-5 lg:grid-cols-12">
            <div className="lg:col-span-7 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-navy-900 dark:text-white flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-sky-500" />
                  Live Route Preview
                </h3>
                <button
                  onClick={() => setActiveTab('tracking')}
                  className="text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline"
                >
                  Open full map →
                </button>
              </div>
              <CampusMap
                buses={[assignedBus, ...buses.filter((b) => b.id !== assignedBus.id && b.routeId === assignedRoute.id)]}
                routes={[assignedRoute]}
                selectedBusId={assignedBus.id}
                onSelectBus={(id) => {
                  setSelectedBusId(id);
                  setActiveTab('tracking');
                }}
                incidents={incidents}
                heightClass="h-[300px]"
                showAllRoutes={false}
              />
            </div>

            <div className="lg:col-span-5 space-y-4">
              {/* Overcrowding predictor card */}
              <div className="card p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-navy-900 dark:text-white">
                    Overcrowding Forecast
                  </h3>
                  <SimulatedTag label="Simulated AI" />
                </div>
                <OccupancyBar pct={overcrowding.predictedPeakPct} />
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {overcrowding.explanation}
                </p>
                <div className="flex items-center justify-between text-xs pt-1 border-t border-slate-100 dark:border-navy-800">
                  <span className="text-slate-500">Next Stop: <strong className="text-navy-900 dark:text-white">{eta.nextStopName}</strong></span>
                  <button
                    onClick={() => setActiveTab('seats')}
                    className="font-semibold text-sky-600 dark:text-sky-400 hover:underline"
                  >
                    Reserve Seat →
                  </button>
                </div>
              </div>

              {/* Today's notifications */}
              <div className="card p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-navy-900 dark:text-white flex items-center gap-2">
                    <Bell className="h-4 w-4 text-sky-500" />
                    Today's Alerts ({unreadCount} unread)
                  </h3>
                  <button
                    onClick={() => setActiveTab('notifications')}
                    className="text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline"
                  >
                    View all
                  </button>
                </div>
                <div className="space-y-2">
                  {studentNotifs.slice(0, 3).map((n) => (
                    <div
                      key={n.id}
                      onClick={() => markNotificationRead(n.id)}
                      className={`rounded-xl border p-2.5 text-xs cursor-pointer transition ${
                        n.read
                          ? 'border-slate-200/70 dark:border-navy-700/70 bg-slate-50/50 dark:bg-navy-800/30'
                          : 'border-sky-200 dark:border-sky-500/30 bg-sky-50/60 dark:bg-sky-500/10'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-navy-900 dark:text-white truncate">{n.title}</span>
                        <span className="text-[10px] text-slate-400 shrink-0">{formatTimeAgo(n.createdAt)}</span>
                      </div>
                      <p className="text-slate-600 dark:text-slate-300 mt-0.5 line-clamp-2">{n.message}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Emergency help contact */}
              <div className="card-muted p-3.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 text-xs">
                  <PhoneCall className="h-4 w-4 text-red-500 shrink-0" />
                  <div>
                    <p className="font-semibold text-navy-900 dark:text-white">Transport Helpline</p>
                    <p className="text-slate-500 dark:text-slate-400">{BRANDING.emergencyHelpline}</p>
                  </div>
                </div>
                <SimulatedTag label="No Real Calls" />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* LIVE TRACKING TAB */}
      {activeTab === 'tracking' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {buses.map((b) => (
              <button
                key={b.id}
                onClick={() => setSelectedBusId(b.id)}
                className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition flex items-center gap-1.5 ${
                  trackedBus.id === b.id
                    ? 'border-navy-900 bg-navy-900 text-white dark:border-sky-400 dark:bg-sky-500/20 dark:text-sky-200'
                    : 'border-slate-200 dark:border-navy-700 bg-white dark:bg-navy-900 text-slate-600 dark:text-slate-300 hover:border-sky-400'
                }`}
              >
                <span>{b.number}</span>
                {b.id === assignedBus.id && <span className="text-[9px] text-sky-400">★</span>}
              </button>
            ))}
          </div>

          <div className="grid gap-5 lg:grid-cols-12">
            <div className="lg:col-span-8">
              <CampusMap
                buses={buses}
                routes={routes}
                selectedBusId={trackedBus.id}
                onSelectBus={setSelectedBusId}
                incidents={incidents}
                heightClass="h-[460px]"
              />
            </div>

            <div className="lg:col-span-4 space-y-4">
              <div className="card p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-lg font-bold text-navy-900 dark:text-white">{trackedBus.number}</h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {trackedRoute.code} • {trackedRoute.name}
                    </p>
                  </div>
                  <BusStatusBadge status={trackedBus.status} />
                </div>

                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <div className="card-muted p-2.5">
                    <span className="text-slate-500">Speed</span>
                    <p className="font-bold text-sm text-navy-900 dark:text-white tabular-nums">{trackedBus.speedKmh} km/h</p>
                  </div>
                  <div className="card-muted p-2.5">
                    <span className="text-slate-500">Direction</span>
                    <p className="font-bold text-sm text-navy-900 dark:text-white flex items-center gap-1">
                      <Compass className="h-3.5 w-3.5 text-sky-500" />
                      {getCompassLabel(trackedBus.headingDeg)} ({trackedBus.direction === 'to_campus' ? 'To AU' : 'Return'})
                    </p>
                  </div>
                  <div className="card-muted p-2.5">
                    <span className="text-slate-500">Remaining</span>
                    <p className="font-bold text-sm text-navy-900 dark:text-white tabular-nums">{trackedEta.remainingDistanceKm} km</p>
                  </div>
                  <div className="card-muted p-2.5">
                    <span className="text-slate-500">Smart ETA</span>
                    <p className="font-bold text-sm text-sky-600 dark:text-sky-400 tabular-nums">{trackedEta.etaMinutes} min</p>
                  </div>
                </div>

                <div className="text-xs text-slate-500 dark:text-slate-400 space-y-1">
                  <p>Driver: <strong className="text-navy-900 dark:text-white">{trackedDriver?.name ?? 'Unassigned'}</strong></p>
                  <p>Next Stop: <strong className="text-navy-900 dark:text-white">{trackedEta.nextStopName}</strong> (~{trackedEta.nextStopEtaMin} min)</p>
                  <p>Last Updated: <strong className="text-navy-900 dark:text-white">{formatTimeAgo(trackedBus.lastUpdated)}</strong></p>
                </div>

                <div className="pt-2 border-t border-slate-100 dark:border-navy-800 space-y-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Route Stops
                  </p>
                  <ol className="space-y-2">
                    {trackedRoute.stops.map((stop, idx) => {
                      const passed = idx < trackedBus.currentStopIndex;
                      const current = idx === trackedBus.currentStopIndex;
                      return (
                        <li key={stop.id} className="flex items-center gap-2.5 text-xs">
                          <span
                            className={`h-2.5 w-2.5 rounded-full shrink-0 ${
                              current
                                ? 'bg-sky-500 ring-4 ring-sky-500/20'
                                : passed
                                ? 'bg-emerald-500'
                                : 'bg-slate-300 dark:bg-navy-600'
                            }`}
                          />
                          <span className={`flex-1 truncate ${current ? 'font-bold text-navy-900 dark:text-white' : passed ? 'text-slate-400' : 'text-slate-600 dark:text-slate-300'}`}>
                            {stop.name}
                          </span>
                          <span className="font-mono text-[10px] text-slate-400 shrink-0">
                            {stop.scheduledMorningTime}
                          </span>
                        </li>
                      );
                    })}
                  </ol>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SEATS TAB */}
      {activeTab === 'seats' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-navy-900 dark:text-white">Smart Seat Availability & Reservation</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Select any green seat to reserve. Duplicate reservations & overbooking are prevented automatically.
              </p>
            </div>
            <select
              value={trackedBus.id}
              onChange={(e) => setSelectedBusId(e.target.value)}
              className="input-field w-auto"
              aria-label="Select bus for seating layout"
            >
              {buses.filter((b) => b.status !== 'maintenance').map((b) => (
                <option key={b.id} value={b.id}>
                  {b.number} — {routes.find((r) => r.id === b.routeId)?.name} ({getAvailableSeats(b.occupiedSeats, b.capacity, b.unavailableSeats)} open)
                </option>
              ))}
            </select>
          </div>

          <div className="card p-5">
            <BusSeatMap
              bus={trackedBus}
              activeReservation={activeReservation}
              onReserve={(seatNo) => reserveSeat(student.id, trackedBus.id, seatNo)}
              onCancel={(resId) => cancelReservation(resId)}
            />
          </div>
        </div>
      )}

      {/* SCHEDULE TAB */}
      {activeTab === 'schedule' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                value={scheduleSearch}
                onChange={(e) => setScheduleSearch(e.target.value)}
                placeholder="Search by bus number, route, corridor, or driver..."
                className="input-field pl-9"
              />
            </div>
            <select
              value={scheduleRouteFilter}
              onChange={(e) => setScheduleRouteFilter(e.target.value)}
              className="input-field sm:w-56"
              aria-label="Filter schedule by route"
            >
              <option value="all">All Routes</option>
              {routes.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.code} — {r.name}
                </option>
              ))}
            </select>
          </div>

          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-navy-800/70 text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-3">Bus</th>
                    <th className="px-4 py-3">Route & Corridor</th>
                    <th className="px-4 py-3">Morning Trip</th>
                    <th className="px-4 py-3">Evening Trip</th>
                    <th className="px-4 py-3">Driver</th>
                    <th className="px-4 py-3">Seats Open</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-navy-800">
                  {filteredScheduleBuses.map((bus) => {
                    const r = routes.find((rt) => rt.id === bus.routeId);
                    const d = drivers.find((dr) => dr.id === bus.driverId);
                    const open = getAvailableSeats(bus.occupiedSeats, bus.capacity, bus.unavailableSeats);
                    return (
                      <tr key={bus.id} className="hover:bg-slate-50/70 dark:hover:bg-navy-800/40">
                        <td className="px-4 py-3 font-bold text-navy-900 dark:text-white">{bus.number}</td>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-navy-900 dark:text-white">{r?.name}</div>
                          <div className="text-[11px] text-slate-500">{r?.corridor} • {r?.distanceKm} km</div>
                        </td>
                        <td className="px-4 py-3 font-mono">{r?.morningDeparture} → 08:33 AM</td>
                        <td className="px-4 py-3 font-mono">{r?.eveningDeparture} → ~05:25 PM</td>
                        <td className="px-4 py-3">{d?.name ?? 'Unassigned'}</td>
                        <td className="px-4 py-3 font-bold tabular-nums">{open}</td>
                        <td className="px-4 py-3"><BusStatusBadge status={bus.status} size="xs" /></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ALTERNATIVE RECOMMENDATIONS TAB */}
      {activeTab === 'recommendations' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-navy-900 dark:text-white">
                Alternative Bus Recommendations
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Ranked locally by seat availability, wait time, walking distance, route compatibility, delay & crowding.
              </p>
            </div>
            <SimulatedTag label="Algorithmic Ranking" />
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {alternatives.map((rec, idx) => {
              const pendingForThis = studentTransfers.some(
                (t) => t.toBusId === rec.bus.id && t.status === 'pending'
              );
              return (
                <div key={rec.bus.id} className="card p-5 space-y-3 flex flex-col justify-between">
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          {idx === 0 && (
                            <span className="rounded-md bg-emerald-500 px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                              Best Match
                            </span>
                          )}
                          <h3 className="text-base font-bold text-navy-900 dark:text-white">
                            {rec.bus.number} — {rec.route.name}
                          </h3>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-1">
                          <RouteIcon className="h-3.5 w-3.5" /> Nearby stop: {rec.boardingStop.name}
                        </p>
                      </div>
                      <div className="text-right">
                        <span className="text-xl font-extrabold text-sky-600 dark:text-sky-400 tabular-nums">
                          {rec.score}
                        </span>
                        <span className="block text-[10px] uppercase text-slate-400">Score</span>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-xs">
                      <div className="card-muted p-2.5 text-center">
                        <p className="text-slate-500">Seats Open</p>
                        <p className="font-bold text-emerald-600 dark:text-emerald-400">{rec.availableSeats}</p>
                      </div>
                      <div className="card-muted p-2.5 text-center">
                        <p className="text-slate-500">Est. Wait</p>
                        <p className="font-bold text-navy-900 dark:text-white">{rec.estimatedWaitMin} min</p>
                      </div>
                      <div className="card-muted p-2.5 text-center">
                        <p className="text-slate-500">Extra Walk</p>
                        <p className="font-bold text-navy-900 dark:text-white">{rec.extraWalkKm} km</p>
                      </div>
                    </div>

                    <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
                      {rec.reasons.map((rs, i) => (
                        <li key={i} className="flex items-center gap-1.5">
                          <span className="h-1.5 w-1.5 rounded-full bg-sky-500" />
                          {rs}
                        </li>
                      ))}
                    </ul>
                  </div>

                  <button
                    disabled={pendingForThis}
                    onClick={() =>
                      requestTransfer(
                        student.id,
                        rec.bus.id,
                        `Recommended transfer (${rec.score}/100) due to ${assignedBus.status} on ${assignedBus.number}.`
                      )
                    }
                    className="btn-primary w-full text-xs py-2"
                  >
                    {pendingForThis ? 'Transfer Request Pending Admin' : `Request Transfer to ${rec.bus.number}`}
                  </button>
                </div>
              );
            })}
          </div>

          {studentTransfers.length > 0 && (
            <div className="card p-4 space-y-2">
              <h3 className="text-sm font-bold text-navy-900 dark:text-white">Your Transfer Requests</h3>
              <div className="space-y-2">
                {studentTransfers.map((tr) => {
                  const fromB = buses.find((b) => b.id === tr.fromBusId);
                  const toB = buses.find((b) => b.id === tr.toBusId);
                  return (
                    <div key={tr.id} className="card-muted p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span>
                        <strong>{fromB?.number}</strong> → <strong>{toB?.number}</strong> • {tr.reason}
                      </span>
                      <span
                        className={`badge ${
                          tr.status === 'approved'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300'
                            : tr.status === 'rejected'
                            ? 'bg-red-50 text-red-700 border-red-200 dark:bg-red-500/15 dark:text-red-300'
                            : 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300'
                        }`}
                      >
                        {tr.status.toUpperCase()}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* SMART ASSISTANT TAB */}
      {activeTab === 'assistant' && <SmartAssistant />}

      {/* NOTIFICATIONS TAB */}
      {activeTab === 'notifications' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-navy-900 dark:text-white">
              Notifications ({unreadCount} unread)
            </h2>
            <button
              onClick={() => markAllNotificationsRead('student')}
              className="btn-secondary text-xs py-1.5"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              Mark all read
            </button>
          </div>
          <div className="space-y-2.5">
            {studentNotifs.map((n) => (
              <div
                key={n.id}
                onClick={() => markNotificationRead(n.id)}
                className={`card p-4 cursor-pointer transition ${
                  n.read ? 'opacity-80' : 'border-sky-300 dark:border-sky-500/40 bg-sky-50/40 dark:bg-sky-500/10'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {!n.read && <span className="h-2 w-2 rounded-full bg-sky-500 shrink-0" />}
                    <h3 className="text-sm font-bold text-navy-900 dark:text-white">{n.title}</h3>
                  </div>
                  <span className="text-[11px] text-slate-400 shrink-0">{formatTimeAgo(n.createdAt)}</span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{n.message}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* FEEDBACK TAB */}
      {activeTab === 'feedback' && (
        <div className="grid gap-5 lg:grid-cols-12">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!fbComment.trim()) return;
              submitFeedback({
                studentId: student.id,
                busId: assignedBus.id,
                category: fbCategory,
                rating: fbRating,
                comment: fbComment,
              });
              setFbComment('');
            }}
            className="card p-5 lg:col-span-5 space-y-4 h-fit"
          >
            <div>
              <h3 className="text-base font-bold text-navy-900 dark:text-white">Submit Transport Feedback</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Appears immediately in the Transport Administrator dashboard.
              </p>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 block mb-1">Category</label>
              <select
                value={fbCategory}
                onChange={(e) => setFbCategory(e.target.value as FeedbackCategory)}
                className="input-field"
              >
                {(Object.keys(FEEDBACK_CATEGORY_LABELS) as FeedbackCategory[]).map((cat) => (
                  <option key={cat} value={cat}>
                    {FEEDBACK_CATEGORY_LABELS[cat]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 block mb-1">Rating</label>
              <div className="flex items-center gap-1.5">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setFbRating(star)}
                    className={`rounded-lg p-1.5 transition ${
                      star <= fbRating
                        ? 'text-amber-500 bg-amber-50 dark:bg-amber-500/15'
                        : 'text-slate-300 dark:text-slate-600'
                    }`}
                    aria-label={`Rate ${star} stars`}
                  >
                    <Star className="h-5 w-5 fill-current" />
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 block mb-1">Comments</label>
              <textarea
                rows={4}
                required
                value={fbComment}
                onChange={(e) => setFbComment(e.target.value)}
                placeholder="Describe crowding, cleanliness, timing, or route suggestions..."
                className="input-field"
              />
            </div>
            <button type="submit" className="btn-primary w-full">
              Send Feedback
            </button>
          </form>

          <div className="card p-5 lg:col-span-7 space-y-3">
            <h3 className="text-base font-bold text-navy-900 dark:text-white flex items-center gap-2">
              <Users className="h-4 w-4 text-sky-500" />
              Recent Feedback Feed
            </h3>
            <div className="space-y-2.5">
              {feedback.slice(0, 6).map((item) => (
                <div key={item.id} className="card-muted p-3.5 text-xs space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-navy-900 dark:text-white">
                      {item.studentName} • {buses.find((b) => b.id === item.busId)?.number}
                    </span>
                    <span className="text-amber-500 font-semibold">{'★'.repeat(item.rating)}{'☆'.repeat(5 - item.rating)}</span>
                  </div>
                  <p className="text-slate-600 dark:text-slate-300">{item.comment}</p>
                  <div className="flex items-center justify-between text-[10px] text-slate-400">
                    <span>{FEEDBACK_CATEGORY_LABELS[item.category]}</span>
                    <span>{formatTimeAgo(item.createdAt)} • {item.status}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Simulated SOS Confirmation Modal */}
      <ConfirmModal
        open={sosModalOpen}
        danger
        title="Trigger Simulated Student SOS?"
        description="This creates a simulated critical emergency incident visible in the Admin Control Center with your bus's simulated GPS coordinates. No real emergency call or SMS is sent."
        confirmLabel="Confirm Simulated SOS"
        onCancel={() => setSosModalOpen(false)}
        onConfirm={() => {
          triggerStudentSOS(student.id, sosNote);
          setSosNote('');
          setSosModalOpen(false);
        }}
      >
        <input
          value={sosNote}
          onChange={(e) => setSosNote(e.target.value)}
          placeholder="Optional note (e.g., Medical assistance needed)"
          className="input-field"
        />
      </ConfirmModal>
    </DashboardLayout>
  );
}
