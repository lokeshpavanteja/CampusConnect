import {
  AlertOctagon,
  AlertTriangle,
  Armchair,
  ArrowDown,
  ArrowUp,
  BarChart3,
  Bell,
  BrainCircuit,
  Bus,
  CheckCircle2,
  Clock,
  LayoutDashboard,
  MapPin,
  Plus,
  Route as RouteIcon,
  Search,
  Sparkles,
  Trash2,
  Users,
  XCircle,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { CampusMap } from '../components/CampusMap';
import { ConfirmModal } from '../components/ConfirmModal';
import { BusStatusBadge, OccupancyBar, StatCard } from '../components/StatusBadge';
import { AdminAnalytics } from '../features/admin/AdminAnalytics';
import { IntelligencePanel } from '../features/intelligence/IntelligencePanel';
import { DashboardLayout, type NavItem } from '../layouts/DashboardLayout';
import { calculateSmartETA } from '../services/intelligence';
import { useAppStore } from '../store/useAppStore';
import type { BusStatus } from '../types';
import {
  FEEDBACK_CATEGORY_LABELS,
  INCIDENT_STATUS_META,
  INCIDENT_TYPE_LABEL,
  SEVERITY_META,
  formatTimeAgo,
  getAvailableSeats,
  getOccupancyRatio,
} from '../utils/format';

export function AdminDashboard() {
  const [activeTab, setActiveTab] = useState('overview');
  const [deleteBusId, setDeleteBusId] = useState<string | null>(null);
  const [newBusForm, setNewBusForm] = useState({ number: '', registrationNo: '', routeId: 'route-1', capacity: 45 });
  const [newRouteForm, setNewRouteForm] = useState({ code: '', name: '', corridor: '', color: '#0284c7' });
  const [newStopName, setNewStopName] = useState('');
  const [selectedRouteId, setSelectedRouteId] = useState('route-1');
  const [editingRouteName, setEditingRouteName] = useState(false);
  const [routeNameDraft, setRouteNameDraft] = useState('');
  const [studentSearch, setStudentSearch] = useState('');
  const [studentRouteFilter, setStudentRouteFilter] = useState('all');
  const [redistributeFrom, setRedistributeFrom] = useState('bus-3');
  const [redistributeTo, setRedistributeTo] = useState('bus-5');
  const [redistributeCount, setRedistributeCount] = useState(4);

  const buses = useAppStore((s) => s.buses);
  const routes = useAppStore((s) => s.routes);
  const drivers = useAppStore((s) => s.drivers);
  const students = useAppStore((s) => s.students);
  const transferRequests = useAppStore((s) => s.transferRequests);
  const incidents = useAppStore((s) => s.incidents);
  const notifications = useAppStore((s) => s.notifications);
  const feedback = useAppStore((s) => s.feedback);
  const selectedBusId = useAppStore((s) => s.selectedBusId);
  const setSelectedBusId = useAppStore((s) => s.setSelectedBusId);
  const simulation = useAppStore((s) => s.simulation);

  const addBus = useAppStore((s) => s.addBus);
  const updateBus = useAppStore((s) => s.updateBus);
  const removeBus = useAppStore((s) => s.removeBus);
  const addRoute = useAppStore((s) => s.addRoute);
  const updateRouteName = useAppStore((s) => s.updateRouteName);
  const addStopToRoute = useAppStore((s) => s.addStopToRoute);
  const reorderRouteStops = useAppStore((s) => s.reorderRouteStops);
  const applyRouteOptimization = useAppStore((s) => s.applyRouteOptimization);
  const reassignStudent = useAppStore((s) => s.reassignStudent);
  const approveTransfer = useAppStore((s) => s.approveTransfer);
  const rejectTransfer = useAppStore((s) => s.rejectTransfer);
  const redistributeOvercrowded = useAppStore((s) => s.redistributeOvercrowded);
  const updateIncidentStatus = useAppStore((s) => s.updateIncidentStatus);
  const assignReplacementBus = useAppStore((s) => s.assignReplacementBus);
  const notifyIncidentStudents = useAppStore((s) => s.notifyIncidentStudents);
  const updateFeedbackStatus = useAppStore((s) => s.updateFeedbackStatus);
  const markNotificationRead = useAppStore((s) => s.markNotificationRead);
  const markAllNotificationsRead = useAppStore((s) => s.markAllNotificationsRead);
  const pushToast = useAppStore((s) => s.pushToast);

  const stats = useMemo(() => {
    const activeBuses = buses.filter((b) => b.status !== 'maintenance' && b.status !== 'inactive').length;
    const totalAvailableSeats = buses.reduce(
      (acc, b) => acc + (b.status === 'maintenance' ? 0 : getAvailableSeats(b.occupiedSeats, b.capacity, b.unavailableSeats)),
      0
    );
    const overcrowdedBuses = buses.filter((b) => b.status === 'overcrowded').length;
    const delayedBuses = buses.filter((b) => b.status === 'delayed').length;
    const completedTrips = buses.filter((b) => b.tripState === 'completed').length;
    const activeIncidents = incidents.filter((i) => i.status !== 'resolved').length;
    return {
      totalBuses: buses.length,
      activeBuses,
      totalStudents: students.length,
      activeRoutes: routes.filter((r) => r.active).length,
      totalAvailableSeats,
      overcrowdedBuses,
      delayedBuses,
      completedTrips,
      activeIncidents,
    };
  }, [buses, routes, students, incidents]);

  const pendingTransfers = transferRequests.filter((t) => t.status === 'pending');
  const openIncidents = incidents.filter((i) => i.status !== 'resolved');
  const adminNotifs = notifications.filter((n) => n.targetRoles.includes('admin'));
  const unreadCount = adminNotifs.filter((n) => !n.read).length;

  const navItems: NavItem[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'fleet', label: 'Fleet Mgmt', icon: Bus },
    { id: 'routes', label: 'Routes', icon: RouteIcon },
    { id: 'students', label: 'Students', icon: Users, badge: pendingTransfers.length },
    { id: 'live', label: 'Live Fleet Map', icon: MapPin },
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
    { id: 'intelligence', label: 'Smart AI', icon: BrainCircuit },
    { id: 'incidents', label: 'Incidents', icon: AlertTriangle, badge: openIncidents.length },
    { id: 'notifications', label: 'Alerts', icon: Bell, badge: unreadCount },
  ];

  const selectedBus = buses.find((b) => b.id === selectedBusId) ?? buses[0];
  const selectedBusRoute = routes.find((r) => r.id === selectedBus.routeId) ?? routes[0];
  const selectedBusEta = useMemo(
    () => calculateSmartETA(selectedBus, selectedBusRoute, simulation.trafficMultiplier),
    [selectedBus, selectedBusRoute, simulation.trafficMultiplier]
  );

  const selectedRoute = routes.find((r) => r.id === selectedRouteId) ?? routes[0];

  const filteredStudents = useMemo(() => {
    return students
      .filter((st) => {
        if (studentRouteFilter !== 'all' && st.assignedRouteId !== studentRouteFilter) return false;
        if (!studentSearch.trim()) return true;
        const q = studentSearch.toLowerCase();
        return st.name.toLowerCase().includes(q) || st.rollNo.toLowerCase().includes(q) || st.department.toLowerCase().includes(q);
      })
      .slice(0, 40);
  }, [students, studentRouteFilter, studentSearch]);

  return (
    <DashboardLayout
      role="admin"
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      title="Transport Control Center"
      subtitle="Aditya University Fleet Operations • Live Telemetry & Optimization"
    >
      {/* OVERVIEW TAB */}
      {activeTab === 'overview' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3.5">
            <StatCard label="Total Buses" value={stats.totalBuses} sublabel={`${stats.activeBuses} active`} icon={Bus} tone="blue" />
            <StatCard label="Total Students" value={stats.totalStudents} sublabel="Synthetic records" icon={Users} tone="cyan" />
            <StatCard label="Active Routes" value={stats.activeRoutes} sublabel="Surampalem hub" icon={RouteIcon} tone="green" />
            <StatCard label="Available Seats" value={stats.totalAvailableSeats} sublabel="Fleet-wide open" icon={Armchair} tone="green" />
            <StatCard label="Overcrowded" value={stats.overcrowdedBuses} sublabel="Requires rebalance" icon={AlertOctagon} tone={stats.overcrowdedBuses > 0 ? 'red' : 'slate'} />
            <StatCard label="Delayed Buses" value={stats.delayedBuses} sublabel="Traffic impacted" icon={Clock} tone={stats.delayedBuses > 0 ? 'amber' : 'slate'} />
            <StatCard label="Completed Trips" value={stats.completedTrips} sublabel="Today" icon={CheckCircle2} tone="cyan" />
            <StatCard label="Active Incidents" value={stats.activeIncidents} sublabel="Open / in-progress" icon={AlertTriangle} tone={stats.activeIncidents > 0 ? 'red' : 'green'} />
            <StatCard label="Pending Transfers" value={pendingTransfers.length} sublabel="Awaiting approval" icon={Sparkles} tone={pendingTransfers.length > 0 ? 'amber' : 'slate'} />
          </div>

          <div className="grid gap-5 lg:grid-cols-12">
            <div className="lg:col-span-8 space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-navy-900 dark:text-white">Live Fleet Snapshot</h2>
                <button onClick={() => setActiveTab('live')} className="text-xs font-semibold text-sky-600 hover:underline">
                  Expand map →
                </button>
              </div>
              <CampusMap
                buses={buses}
                routes={routes}
                selectedBusId={selectedBusId}
                onSelectBus={(id) => {
                  setSelectedBusId(id);
                  setActiveTab('live');
                }}
                incidents={incidents}
                heightClass="h-[360px]"
              />
            </div>

            <div className="lg:col-span-4 space-y-4">
              {/* Open incidents card */}
              <div className="card p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-navy-900 dark:text-white">Active Incidents ({openIncidents.length})</h3>
                  <button onClick={() => setActiveTab('incidents')} className="text-xs font-semibold text-sky-600 hover:underline">
                    Manage
                  </button>
                </div>
                {openIncidents.length === 0 ? (
                  <p className="text-xs text-slate-500 py-4 text-center">No active incidents.</p>
                ) : (
                  <div className="space-y-2">
                    {openIncidents.slice(0, 3).map((inc) => (
                      <div key={inc.id} className="card-muted p-3 text-xs space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-navy-900 dark:text-white truncate">{inc.title}</span>
                          <span className={`badge text-[10px] ${SEVERITY_META[inc.severity].className}`}>
                            {SEVERITY_META[inc.severity].label}
                          </span>
                        </div>
                        <p className="text-slate-500 line-clamp-2">{inc.description}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Pending transfer approvals */}
              <div className="card p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-navy-900 dark:text-white">Transfer Queue ({pendingTransfers.length})</h3>
                  <button onClick={() => setActiveTab('students')} className="text-xs font-semibold text-sky-600 hover:underline">
                    View all
                  </button>
                </div>
                {pendingTransfers.length === 0 ? (
                  <p className="text-xs text-slate-500 py-4 text-center">All transfer requests reviewed.</p>
                ) : (
                  <div className="space-y-2">
                    {pendingTransfers.slice(0, 3).map((tr) => {
                      const st = students.find((x) => x.id === tr.studentId);
                      const fromB = buses.find((b) => b.id === tr.fromBusId);
                      const toB = buses.find((b) => b.id === tr.toBusId);
                      return (
                        <div key={tr.id} className="card-muted p-3 text-xs space-y-2">
                          <div>
                            <p className="font-bold text-navy-900 dark:text-white">{st?.name}</p>
                            <p className="text-slate-500">{fromB?.number} → {toB?.number}</p>
                          </div>
                          <div className="flex gap-2">
                            <button onClick={() => approveTransfer(tr.id)} className="btn-primary py-1 px-2.5 text-[11px] flex-1">
                              Approve
                            </button>
                            <button onClick={() => rejectTransfer(tr.id)} className="btn-secondary py-1 px-2.5 text-[11px] flex-1">
                              Reject
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* FLEET MANAGEMENT */}
      {activeTab === 'fleet' && (
        <div className="space-y-5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newBusForm.number.trim()) return;
              addBus({
                number: newBusForm.number.trim().toUpperCase(),
                registrationNo: newBusForm.registrationNo.trim() || `AP 05 CC ${Math.floor(1100 + Math.random() * 800)}`,
                routeId: newBusForm.routeId,
                driverId: null,
                capacity: Number(newBusForm.capacity),
                status: 'inactive',
              });
              setNewBusForm({ number: '', registrationNo: '', routeId: 'route-1', capacity: 45 });
            }}
            className="card p-4 grid gap-3 sm:grid-cols-5 items-end"
          >
            <div>
              <label className="text-[11px] font-semibold text-slate-500 block mb-1">Bus Number</label>
              <input value={newBusForm.number} onChange={(e) => setNewBusForm({ ...newBusForm, number: e.target.value })} placeholder="CC-11" className="input-field" required />
            </div>
            <div>
              <label className="text-[11px] font-semibold text-slate-500 block mb-1">Reg No</label>
              <input value={newBusForm.registrationNo} onChange={(e) => setNewBusForm({ ...newBusForm, registrationNo: e.target.value })} placeholder="AP 05 CC 1011" className="input-field" />
            </div>
            <div>
              <label className="text-[11px] font-semibold text-slate-500 block mb-1">Route</label>
              <select value={newBusForm.routeId} onChange={(e) => setNewBusForm({ ...newBusForm, routeId: e.target.value })} className="input-field">
                {routes.map((r) => <option key={r.id} value={r.id}>{r.code} — {r.name}</option>)}
              </select>
            </div>
            <div>
              <label className="text-[11px] font-semibold text-slate-500 block mb-1">Capacity</label>
              <input type="number" min={20} max={70} value={newBusForm.capacity} onChange={(e) => setNewBusForm({ ...newBusForm, capacity: Number(e.target.value) })} className="input-field" />
            </div>
            <button type="submit" className="btn-primary h-[38px]">
              <Plus className="h-4 w-4" /> Add Bus
            </button>
          </form>

          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-navy-800/70 text-[11px] uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Bus</th>
                    <th className="px-4 py-3">Route</th>
                    <th className="px-4 py-3">Driver</th>
                    <th className="px-4 py-3">Capacity / Load</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-navy-800">
                  {buses.map((bus) => (
                    <tr key={bus.id}>
                      <td className="px-4 py-3">
                        <div className="font-bold text-navy-900 dark:text-white">{bus.number}</div>
                        <div className="text-[10px] text-slate-400">{bus.registrationNo}</div>
                      </td>
                      <td className="px-4 py-3">
                        <select
                          value={bus.routeId}
                          onChange={(e) => updateBus(bus.id, { routeId: e.target.value })}
                          className="rounded-lg border border-slate-200 dark:border-navy-700 bg-white dark:bg-navy-950 px-2 py-1 text-xs"
                        >
                          {routes.map((r) => <option key={r.id} value={r.id}>{r.code} • {r.name}</option>)}
                        </select>
                      </td>
                      <td className="px-4 py-3">
                        <select
                          value={bus.driverId ?? ''}
                          onChange={(e) => updateBus(bus.id, { driverId: e.target.value || null })}
                          className="rounded-lg border border-slate-200 dark:border-navy-700 bg-white dark:bg-navy-950 px-2 py-1 text-xs"
                        >
                          <option value="">Unassigned</option>
                          {drivers.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                        </select>
                      </td>
                      <td className="px-4 py-3 min-w-[165px]">
                        <div className="flex items-center justify-between gap-2 text-[11px] mb-1">
                          <span className="flex items-center gap-1">
                            {bus.occupiedSeats}/
                            <input
                              type="number"
                              min={Math.max(10, bus.occupiedSeats)}
                              max={75}
                              value={bus.capacity}
                              aria-label={`Capacity for ${bus.number}`}
                              onChange={(e) => {
                                const val = Number(e.target.value);
                                if (!Number.isFinite(val)) return;
                                const res = updateBus(bus.id, { capacity: val });
                                if (!res.ok) pushToast({ title: 'Capacity blocked', description: res.error, variant: 'error' });
                              }}
                              className="w-12 rounded border border-slate-200 dark:border-navy-700 bg-white dark:bg-navy-950 px-1 py-0.5 text-[11px] font-semibold tabular-nums"
                            />
                          </span>
                          <span>{getOccupancyRatio(bus.occupiedSeats, bus.capacity, bus.unavailableSeats)}%</span>
                        </div>
                        <OccupancyBar pct={getOccupancyRatio(bus.occupiedSeats, bus.capacity, bus.unavailableSeats)} showLabel={false} />
                      </td>
                      <td className="px-4 py-3">
                        <select
                          value={bus.status}
                          onChange={(e) => updateBus(bus.id, { status: e.target.value as BusStatus })}
                          className="rounded-lg border border-slate-200 dark:border-navy-700 bg-white dark:bg-navy-950 px-2 py-1 text-xs font-semibold"
                        >
                          {(['running', 'delayed', 'overcrowded', 'breakdown', 'maintenance', 'inactive', 'completed'] as BusStatus[]).map((st) => (
                            <option key={st} value={st}>{st}</option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={() => setDeleteBusId(bus.id)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/20"
                          title="Remove bus"
                          aria-label={`Remove ${bus.number}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ROUTE MANAGEMENT */}
      {activeTab === 'routes' && (
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="lg:col-span-5 space-y-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newRouteForm.code.trim() || !newRouteForm.name.trim()) return;
                addRoute({
                  code: newRouteForm.code,
                  name: newRouteForm.name,
                  corridor: newRouteForm.corridor || `${newRouteForm.name} → Surampalem`,
                  color: newRouteForm.color,
                  morningDeparture: '07:55 AM',
                  eveningDeparture: '04:45 PM',
                });
                setNewRouteForm({ code: '', name: '', corridor: '', color: '#0284c7' });
              }}
              className="card p-4 space-y-3"
            >
              <h3 className="text-sm font-bold text-navy-900 dark:text-white">Add New Route</h3>
              <div className="grid grid-cols-3 gap-2">
                <input value={newRouteForm.code} onChange={(e) => setNewRouteForm({ ...newRouteForm, code: e.target.value })} placeholder="R9" className="input-field" required />
                <input value={newRouteForm.name} onChange={(e) => setNewRouteForm({ ...newRouteForm, name: e.target.value })} placeholder="Route name" className="input-field col-span-2" required />
              </div>
              <input value={newRouteForm.corridor} onChange={(e) => setNewRouteForm({ ...newRouteForm, corridor: e.target.value })} placeholder="Corridor (e.g. Tuni → Surampalem)" className="input-field" />
              <button type="submit" className="btn-primary w-full text-xs">
                <Plus className="h-4 w-4" /> Create Route
              </button>
            </form>

            <div className="space-y-2">
              {routes.map((r) => (
                <button
                  key={r.id}
                  onClick={() => setSelectedRouteId(r.id)}
                  className={`w-full card p-3.5 text-left transition ${selectedRoute.id === r.id ? 'border-sky-500 ring-1 ring-sky-400/40' : 'hover:border-sky-300'}`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="h-3 w-3 rounded-full" style={{ backgroundColor: r.color }} />
                      <span className="font-bold text-sm text-navy-900 dark:text-white">{r.code} • {r.name}</span>
                    </div>
                    <span className="text-xs font-mono text-slate-500">{r.distanceKm} km</span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">{r.stops.length} stops • ~{r.estimatedDurationMin} min</p>
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-7 card p-5 space-y-4 h-fit">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex-1 min-w-0">
                {editingRouteName ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (routeNameDraft.trim()) {
                        updateRouteName(selectedRoute.id, routeNameDraft.trim());
                        pushToast({ title: 'Route updated', description: `Renamed to ${routeNameDraft.trim()}.`, variant: 'success' });
                      }
                      setEditingRouteName(false);
                    }}
                    className="flex items-center gap-2"
                  >
                    <input
                      value={routeNameDraft}
                      onChange={(e) => setRouteNameDraft(e.target.value)}
                      className="input-field py-1 max-w-xs"
                      aria-label="Edit route name"
                      autoFocus
                    />
                    <button type="submit" className="btn-primary py-1 px-2.5 text-xs">Save</button>
                    <button type="button" onClick={() => setEditingRouteName(false)} className="btn-secondary py-1 px-2.5 text-xs">Cancel</button>
                  </form>
                ) : (
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-bold text-navy-900 dark:text-white truncate">{selectedRoute.code}: {selectedRoute.name}</h3>
                    <button
                      type="button"
                      onClick={() => {
                        setRouteNameDraft(selectedRoute.name);
                        setEditingRouteName(true);
                      }}
                      className="text-[11px] font-semibold text-sky-600 dark:text-sky-400 hover:underline"
                    >
                      Rename
                    </button>
                  </div>
                )}
                <p className="text-xs text-slate-500">{selectedRoute.corridor} • {selectedRoute.distanceKm} km</p>
              </div>
              <button onClick={() => applyRouteOptimization(selectedRoute.id)} className="btn-primary text-xs py-1.5">
                <Sparkles className="h-3.5 w-3.5" /> Auto-Optimize Stops
              </button>
            </div>

            <div className="space-y-2">
              {selectedRoute.stops.map((stop, idx) => (
                <div key={stop.id} className="card-muted p-3 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <p className="font-semibold text-navy-900 dark:text-white truncate">
                      {idx + 1}. {stop.name} {stop.isCampus && <span className="text-sky-500">(Campus)</span>}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      AM {stop.scheduledMorningTime} • Est. boarding: {stop.expectedBoarding}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      disabled={idx === 0 || stop.isCampus}
                      onClick={() => {
                        const ids = selectedRoute.stops.map((s) => s.id);
                        [ids[idx - 1], ids[idx]] = [ids[idx], ids[idx - 1]];
                        reorderRouteStops(selectedRoute.id, ids);
                      }}
                      className="rounded-lg p-1 hover:bg-slate-200 dark:hover:bg-navy-700 disabled:opacity-30"
                      aria-label="Move stop up"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      disabled={idx >= selectedRoute.stops.length - 2 || stop.isCampus}
                      onClick={() => {
                        const ids = selectedRoute.stops.map((s) => s.id);
                        [ids[idx + 1], ids[idx]] = [ids[idx], ids[idx + 1]];
                        reorderRouteStops(selectedRoute.id, ids);
                      }}
                      className="rounded-lg p-1 hover:bg-slate-200 dark:hover:bg-navy-700 disabled:opacity-30"
                      aria-label="Move stop down"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newStopName.trim()) return;
                const ref = selectedRoute.stops[0];
                addStopToRoute(selectedRoute.id, {
                  name: newStopName.trim(),
                  lat: ref.lat + (Math.random() - 0.5) * 0.03,
                  lng: ref.lng + (Math.random() - 0.5) * 0.03,
                  isMandatory: false,
                  scheduledMorningTime: '08:12 AM',
                  scheduledEveningTime: '05:05 PM',
                  expectedBoarding: 8,
                  expectedAlighting: 0,
                });
                setNewStopName('');
                pushToast({ title: 'Stop added', description: `${newStopName} appended to ${selectedRoute.name}.`, variant: 'success' });
              }}
              className="flex gap-2"
            >
              <input value={newStopName} onChange={(e) => setNewStopName(e.target.value)} placeholder="Add intermediate boarding stop name..." className="input-field flex-1" />
              <button type="submit" className="btn-secondary">Add Stop</button>
            </form>
          </div>
        </div>
      )}

      {/* STUDENT ALLOCATION & TRANSFERS */}
      {activeTab === 'students' && (
        <div className="space-y-5">
          {/* Pending Transfers */}
          <div className="card p-5 space-y-3">
            <h3 className="text-sm font-bold text-navy-900 dark:text-white">
              Student Transfer Requests ({pendingTransfers.length} pending)
            </h3>
            {transferRequests.length === 0 ? (
              <p className="text-xs text-slate-500">No transfer requests yet.</p>
            ) : (
              <div className="space-y-2">
                {transferRequests.map((tr) => {
                  const st = students.find((x) => x.id === tr.studentId);
                  const fromB = buses.find((b) => b.id === tr.fromBusId);
                  const toB = buses.find((b) => b.id === tr.toBusId);
                  return (
                    <div key={tr.id} className="card-muted p-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                      <div>
                        <p className="font-bold text-navy-900 dark:text-white">
                          {st?.name} ({st?.rollNo}) — {fromB?.number} → {toB?.number}
                        </p>
                        <p className="text-slate-500">{tr.reason}</p>
                      </div>
                      {tr.status === 'pending' ? (
                        <div className="flex gap-2">
                          <button onClick={() => approveTransfer(tr.id)} className="btn-primary py-1.5 px-3 text-xs">
                            <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                          </button>
                          <button onClick={() => rejectTransfer(tr.id)} className="btn-secondary py-1.5 px-3 text-xs">
                            <XCircle className="h-3.5 w-3.5" /> Reject
                          </button>
                        </div>
                      ) : (
                        <span className="badge bg-slate-100 text-slate-600 dark:bg-navy-700 dark:text-slate-300 uppercase">
                          {tr.status}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Bulk redistribution tool */}
          <div className="card p-4 grid gap-3 sm:grid-cols-4 items-end">
            <div>
              <label className="text-[11px] font-semibold text-slate-500 block mb-1">From Overcrowded Bus</label>
              <select value={redistributeFrom} onChange={(e) => setRedistributeFrom(e.target.value)} className="input-field">
                {buses.filter((b) => b.status !== 'maintenance').map((b) => <option key={b.id} value={b.id}>{b.number} ({b.occupiedSeats}/{b.capacity})</option>)}
              </select>
            </div>
            <div>
              <label className="text-[11px] font-semibold text-slate-500 block mb-1">To Eligible Bus</label>
              <select value={redistributeTo} onChange={(e) => setRedistributeTo(e.target.value)} className="input-field">
                {buses.filter((b) => b.status !== 'maintenance').map((b) => <option key={b.id} value={b.id}>{b.number} ({getAvailableSeats(b.occupiedSeats, b.capacity, b.unavailableSeats)} open)</option>)}
              </select>
            </div>
            <div>
              <label className="text-[11px] font-semibold text-slate-500 block mb-1">Students to Move</label>
              <input type="number" min={1} max={15} value={redistributeCount} onChange={(e) => setRedistributeCount(Number(e.target.value))} className="input-field" />
            </div>
            <button onClick={() => redistributeOvercrowded(redistributeFrom, redistributeTo, redistributeCount)} className="btn-primary h-[38px]">
              Redistribute Load
            </button>
          </div>

          {/* Student search & allocation table */}
          <div className="card overflow-hidden">
            <div className="p-4 flex flex-col sm:flex-row gap-3 border-b border-slate-100 dark:border-navy-800">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input value={studentSearch} onChange={(e) => setStudentSearch(e.target.value)} placeholder="Search students by name, roll no, or department..." className="input-field pl-9" />
              </div>
              <select value={studentRouteFilter} onChange={(e) => setStudentRouteFilter(e.target.value)} className="input-field sm:w-52">
                <option value="all">All Routes</option>
                {routes.map((r) => <option key={r.id} value={r.id}>{r.code} — {r.name}</option>)}
              </select>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-navy-800/70 text-[11px] uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-2.5">Roll No</th>
                    <th className="px-4 py-2.5">Name</th>
                    <th className="px-4 py-2.5">Dept</th>
                    <th className="px-4 py-2.5">Assigned Bus (Reassign)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-navy-800">
                  {filteredStudents.map((st) => (
                    <tr key={st.id}>
                      <td className="px-4 py-2.5 font-mono font-semibold">{st.rollNo}</td>
                      <td className="px-4 py-2.5 font-semibold text-navy-900 dark:text-white">{st.name}</td>
                      <td className="px-4 py-2.5">{st.department} Y{st.year}</td>
                      <td className="px-4 py-2.5">
                        <select
                          value={st.assignedBusId}
                          onChange={(e) => {
                            const res = reassignStudent(st.id, e.target.value);
                            if (!res.ok) pushToast({ title: 'Blocked', description: res.error, variant: 'error' });
                            else pushToast({ title: 'Student reassigned', variant: 'success' });
                          }}
                          className="rounded-lg border border-slate-200 dark:border-navy-700 bg-white dark:bg-navy-950 px-2 py-1 text-xs"
                        >
                          {buses.filter((b) => b.status !== 'maintenance').map((b) => (
                            <option key={b.id} value={b.id}>
                              {b.number} ({getAvailableSeats(b.occupiedSeats, b.capacity, b.unavailableSeats)} open)
                            </option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="px-4 py-2 text-[11px] text-slate-400 border-t border-slate-100 dark:border-navy-800">
              Showing first {filteredStudents.length} matching records out of {students.length} synthetic student records.
            </p>
          </div>
        </div>
      )}

      {/* LIVE FLEET MAP */}
      {activeTab === 'live' && (
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <CampusMap buses={buses} routes={routes} selectedBusId={selectedBus.id} onSelectBus={setSelectedBusId} incidents={incidents} heightClass="h-[520px]" />
          </div>
          <div className="lg:col-span-4 space-y-4">
            <div className="card p-5 space-y-3">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-lg font-bold text-navy-900 dark:text-white">{selectedBus.number}</h3>
                  <p className="text-xs text-slate-500">{selectedBusRoute.name}</p>
                </div>
                <BusStatusBadge status={selectedBus.status} />
              </div>
              <OccupancyBar pct={getOccupancyRatio(selectedBus.occupiedSeats, selectedBus.capacity, selectedBus.unavailableSeats)} />
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="card-muted p-2.5"><span className="text-slate-500">Speed</span><p className="font-bold">{selectedBus.speedKmh} km/h</p></div>
                <div className="card-muted p-2.5"><span className="text-slate-500">Smart ETA</span><p className="font-bold text-sky-600">{selectedBusEta.etaMinutes} min</p></div>
                <div className="card-muted p-2.5"><span className="text-slate-500">Delay</span><p className="font-bold">+{selectedBus.delayMinutes} min</p></div>
                <div className="card-muted p-2.5"><span className="text-slate-500">Open Seats</span><p className="font-bold">{getAvailableSeats(selectedBus.occupiedSeats, selectedBus.capacity, selectedBus.unavailableSeats)}</p></div>
              </div>
              <p className="text-xs text-slate-500">Driver: <strong className="text-navy-900 dark:text-white">{drivers.find((d) => d.id === selectedBus.driverId)?.name ?? 'Unassigned'}</strong></p>
              <p className="text-xs text-slate-500">Next Stop: <strong className="text-navy-900 dark:text-white">{selectedBusEta.nextStopName}</strong></p>
              <p className="text-xs text-slate-500">Last Update: <strong>{formatTimeAgo(selectedBus.lastUpdated)}</strong></p>
            </div>
            <div className="card p-4 max-h-[250px] overflow-y-auto space-y-1.5">
              <p className="text-[11px] font-semibold uppercase text-slate-400 mb-2">All Buses</p>
              {buses.map((b) => (
                <button
                  key={b.id}
                  onClick={() => setSelectedBusId(b.id)}
                  className={`w-full flex items-center justify-between rounded-lg px-2.5 py-2 text-xs transition ${b.id === selectedBus.id ? 'bg-navy-900 text-white dark:bg-sky-500/20' : 'hover:bg-slate-100 dark:hover:bg-navy-800'}`}
                >
                  <span className="font-bold">{b.number}</span>
                  <BusStatusBadge status={b.status} size="xs" />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ANALYTICS */}
      {activeTab === 'analytics' && <AdminAnalytics />}

      {/* INTELLIGENCE */}
      {activeTab === 'intelligence' && <IntelligencePanel />}

      {/* INCIDENTS & FEEDBACK */}
      {activeTab === 'incidents' && (
        <div className="space-y-6">
          <div className="space-y-3">
            <h2 className="text-base font-bold text-navy-900 dark:text-white">Reported Incidents ({incidents.length})</h2>
            <div className="space-y-3">
              {incidents.map((inc) => {
                const bus = buses.find((b) => b.id === inc.busId);
                return (
                  <div key={inc.id} className={`card p-4 space-y-3 ${inc.severity === 'critical' && inc.status !== 'resolved' ? 'border-red-400 dark:border-red-500/60' : ''}`}>
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={`badge text-[10px] ${SEVERITY_META[inc.severity].className}`}>{SEVERITY_META[inc.severity].label}</span>
                          <span className={`badge text-[10px] ${INCIDENT_STATUS_META[inc.status].className}`}>{INCIDENT_STATUS_META[inc.status].label}</span>
                          <span className="text-xs font-semibold text-slate-500">{INCIDENT_TYPE_LABEL[inc.type]}</span>
                        </div>
                        <h3 className="text-sm font-bold text-navy-900 dark:text-white mt-1.5">{inc.title}</h3>
                        <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">{inc.description}</p>
                        <p className="text-[11px] text-slate-400 mt-1">
                          Bus: {bus?.number} • Reported by {inc.reportedByName} • Coords: {inc.lat.toFixed(4)}, {inc.lng.toFixed(4)} • {formatTimeAgo(inc.createdAt)}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-navy-800">
                      {inc.status === 'open' && (
                        <button onClick={() => updateIncidentStatus(inc.id, 'acknowledged')} className="btn-secondary text-xs py-1.5">
                          Acknowledge
                        </button>
                      )}
                      <select
                        value={inc.replacementBusId ?? ''}
                        onChange={(e) => e.target.value && assignReplacementBus(inc.id, e.target.value)}
                        className="rounded-xl border border-slate-200 dark:border-navy-700 bg-white dark:bg-navy-950 px-2.5 py-1.5 text-xs"
                      >
                        <option value="">Assign replacement bus...</option>
                        {buses.filter((b) => b.id !== inc.busId && b.status !== 'maintenance' && b.status !== 'breakdown').map((b) => (
                          <option key={b.id} value={b.id}>{b.number} ({getAvailableSeats(b.occupiedSeats, b.capacity, b.unavailableSeats)} open)</option>
                        ))}
                      </select>
                      <button onClick={() => notifyIncidentStudents(inc.id)} className="btn-secondary text-xs py-1.5">
                        {inc.affectedStudentsNotified ? 'Re-notify Students' : 'Notify Students'}
                      </button>
                      {inc.status !== 'resolved' && (
                        <button onClick={() => updateIncidentStatus(inc.id, 'resolved')} className="btn-primary text-xs py-1.5 bg-emerald-600 hover:bg-emerald-700">
                          Resolve Incident
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="space-y-3">
            <h2 className="text-base font-bold text-navy-900 dark:text-white">Student Feedback Queue ({feedback.length})</h2>
            <div className="grid gap-3 md:grid-cols-2">
              {feedback.map((fb) => (
                <div key={fb.id} className="card p-4 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-navy-900 dark:text-white">{fb.studentName} • {buses.find((b) => b.id === fb.busId)?.number}</span>
                    <span className="text-amber-500 font-bold">{'★'.repeat(fb.rating)}</span>
                  </div>
                  <p className="text-slate-600 dark:text-slate-300">{fb.comment}</p>
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[11px] text-slate-400">{FEEDBACK_CATEGORY_LABELS[fb.category]}</span>
                    <select
                      value={fb.status}
                      onChange={(e) => updateFeedbackStatus(fb.id, e.target.value as 'new' | 'reviewed' | 'resolved')}
                      className="rounded-lg border border-slate-200 dark:border-navy-700 bg-white dark:bg-navy-950 px-2 py-0.5 text-[11px]"
                    >
                      <option value="new">New</option>
                      <option value="reviewed">Reviewed</option>
                      <option value="resolved">Resolved</option>
                    </select>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* NOTIFICATIONS */}
      {activeTab === 'notifications' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-navy-900 dark:text-white">Admin Alerts ({unreadCount} unread)</h2>
            <button onClick={() => markAllNotificationsRead('admin')} className="btn-secondary text-xs py-1.5">Mark all read</button>
          </div>
          {adminNotifs.map((n) => (
            <div key={n.id} onClick={() => markNotificationRead(n.id)} className={`card p-4 cursor-pointer ${!n.read ? 'border-sky-300 dark:border-sky-500/40 bg-sky-50/40 dark:bg-sky-500/10' : ''}`}>
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-navy-900 dark:text-white">{n.title}</h3>
                <span className="text-[11px] text-slate-400">{formatTimeAgo(n.createdAt)}</span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{n.message}</p>
            </div>
          ))}
        </div>
      )}

      <ConfirmModal
        open={deleteBusId !== null}
        danger
        title="Remove Bus from Fleet?"
        description="Buses with assigned students cannot be removed until students are reassigned."
        confirmLabel="Remove Bus"
        onCancel={() => setDeleteBusId(null)}
        onConfirm={() => {
          if (deleteBusId) {
            const res = removeBus(deleteBusId);
            if (!res.ok) pushToast({ title: 'Cannot remove bus', description: res.error, variant: 'error' });
          }
          setDeleteBusId(null);
        }}
      />
    </DashboardLayout>
  );
}
