import { create } from 'zustand';
import { createSeedState, STATE_VERSION, STORAGE_KEY } from '../data/seed';
import { optimizeRouteNearestNeighbour, recommendAlternativeBuses } from '../services/intelligence';
import type {
  AppNotification,
  Bus,
  BusStatus,
  FeedbackCategory,
  GuidedDemoState,
  Incident,
  IncidentStatus,
  PersistedState,
  Route,
  SeatReservation,
  Stop,
  ToastMessage,
  UserRole,
} from '../types';
import { getAvailableSeats, getOccupancyRatio, uid } from '../utils/format';
import { clamp, getRouteTotalDistanceKm, interpolateAlongStops } from '../utils/geo';

function loadPersistedState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createSeedState();
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    if (
      !parsed ||
      parsed.version !== STATE_VERSION ||
      !Array.isArray(parsed.buses) ||
      !Array.isArray(parsed.routes) ||
      !Array.isArray(parsed.students) ||
      parsed.buses.length === 0 ||
      parsed.routes.length === 0
    ) {
      return createSeedState();
    }
    return {
      ...createSeedState(),
      ...parsed,
    } as PersistedState;
  } catch {
    return createSeedState();
  }
}

function savePersistedState(state: PersistedState) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors in constrained environments
  }
}

function pickPersisted(s: AppStore): PersistedState {
  return {
    version: s.version,
    theme: s.theme,
    role: s.role,
    activeStudentId: s.activeStudentId,
    activeDriverId: s.activeDriverId,
    selectedBusId: s.selectedBusId,
    buses: s.buses,
    routes: s.routes,
    drivers: s.drivers,
    students: s.students,
    reservations: s.reservations,
    transferRequests: s.transferRequests,
    incidents: s.incidents,
    notifications: s.notifications,
    feedback: s.feedback,
    history: s.history,
    simulation: s.simulation,
    verifiedBoardings: s.verifiedBoardings,
  };
}

function syncSeatLayoutToOccupancy(
  seatLayout: Bus['seatLayout'],
  targetOccupied: number,
  unavailableCount: number
): Bus['seatLayout'] {
  const layout = seatLayout.map((s) => ({ ...s }));
  // Re-apply unavailable count from end
  for (let i = 0; i < layout.length; i++) {
    const isUnavail = i >= layout.length - unavailableCount;
    if (isUnavail) {
      layout[i].status = 'unavailable';
      layout[i].reservedByStudentId = undefined;
    } else if (layout[i].status === 'unavailable') {
      layout[i].status = 'available';
    }
  }
  const currentFilled = layout.filter((s) => s.status === 'occupied' || s.status === 'reserved').length;
  let diff = targetOccupied - currentFilled;
  if (diff > 0) {
    for (let i = 0; i < layout.length && diff > 0; i++) {
      if (layout[i].status === 'available') {
        layout[i].status = 'occupied';
        diff--;
      }
    }
  } else if (diff < 0) {
    for (let i = layout.length - 1; i >= 0 && diff < 0; i--) {
      if (layout[i].status === 'occupied') {
        layout[i].status = 'available';
        diff++;
      }
    }
  }
  return layout;
}

function syncBusStatusFromOccupancy(bus: Bus): BusStatus {
  if (bus.status === 'breakdown' || bus.status === 'maintenance' || bus.status === 'inactive') {
    return bus.status;
  }
  if (bus.tripState === 'completed') return 'completed';
  const pct = getOccupancyRatio(bus.occupiedSeats, bus.capacity, bus.unavailableSeats);
  if (pct >= 93) return 'overcrowded';
  if (bus.delayMinutes >= 6) return 'delayed';
  return 'running';
}

export type DemoScenarioId =
  | 'start_normal'
  | 'traffic_congestion'
  | 'bus_delay'
  | 'overcrowding'
  | 'breakdown'
  | 'student_sos'
  | 'generate_alt'
  | 'route_optimization'
  | 'peak_hour'
  | 'reset_demo';

export interface AppStore extends PersistedState {
  toasts: ToastMessage[];
  guidedDemo: GuidedDemoState;
  demoPanelOpen: boolean;

  // UI & navigation state
  setTheme: (theme: 'light' | 'dark') => void;
  toggleTheme: () => void;
  setRole: (role: UserRole) => void;
  setSelectedBusId: (busId: string) => void;
  setActiveStudentId: (studentId: string) => void;
  setActiveDriverId: (driverId: string) => void;
  setDemoPanelOpen: (open: boolean) => void;
  pushToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;
  hydrateFromStorage: () => void;

  // Guided demo
  startGuidedDemo: () => void;
  setGuidedStage: (stage: number) => void;
  nextGuidedStage: () => void;
  prevGuidedStage: () => void;
  exitGuidedDemo: () => void;

  // Simulation engine
  tickSimulation: () => void;
  setSimulationRunning: (running: boolean) => void;
  setSimulationSpeed: (speed: 1 | 2 | 4) => void;
  runScenario: (scenario: DemoScenarioId) => void;
  resetDemo: () => void;

  // Student actions
  reserveSeat: (studentId: string, busId: string, seatNumber: number) => { ok: boolean; error?: string };
  cancelReservation: (reservationId: string) => void;
  requestTransfer: (studentId: string, toBusId: string, reason: string) => { ok: boolean; error?: string };
  submitFeedback: (payload: {
    studentId: string;
    busId: string;
    category: FeedbackCategory;
    rating: number;
    comment: string;
  }) => void;
  triggerStudentSOS: (studentId: string, message: string) => void;

  // Notifications
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: (role: UserRole) => void;

  // Driver actions
  driverStartTrip: (busId: string) => void;
  driverPauseTrip: (busId: string) => void;
  driverResumeTrip: (busId: string) => void;
  driverEndTrip: (busId: string) => void;
  driverMarkStopReached: (busId: string) => void;
  driverRecordBoarding: (busId: string, count?: number) => { ok: boolean; error?: string };
  driverRecordExit: (busId: string, count?: number) => { ok: boolean; error?: string };
  driverVerifyQRBoarding: (busId: string, rollNo: string) => { ok: boolean; message: string };
  driverReportDelay: (busId: string, minutes: number, reason: string) => void;
  driverReportBreakdown: (busId: string, reason: string) => void;
  driverReportEmergency: (busId: string, reason: string) => void;

  // Admin actions
  addBus: (payload: {
    number: string;
    registrationNo: string;
    routeId: string;
    driverId: string | null;
    capacity: number;
    status: BusStatus;
  }) => void;
  updateBus: (busId: string, updates: Partial<Pick<Bus, 'number' | 'registrationNo' | 'routeId' | 'driverId' | 'capacity' | 'status' | 'unavailableSeats'>>) => { ok: boolean; error?: string };
  removeBus: (busId: string) => { ok: boolean; error?: string };

  addRoute: (payload: { name: string; code: string; corridor: string; color: string; morningDeparture: string; eveningDeparture: string }) => void;
  updateRouteName: (routeId: string, name: string) => void;
  addStopToRoute: (routeId: string, stop: Omit<Stop, 'id' | 'order'>) => void;
  reorderRouteStops: (routeId: string, orderedStopIds: string[]) => void;
  applyRouteOptimization: (routeId: string) => void;

  reassignStudent: (studentId: string, targetBusId: string) => { ok: boolean; error?: string };
  approveTransfer: (transferId: string) => { ok: boolean; error?: string };
  rejectTransfer: (transferId: string) => void;
  redistributeOvercrowded: (fromBusId: string, toBusId: string, count: number) => { ok: boolean; message: string };

  updateIncidentStatus: (incidentId: string, status: IncidentStatus) => void;
  assignReplacementBus: (incidentId: string, replacementBusId: string) => void;
  notifyIncidentStudents: (incidentId: string) => void;
  updateFeedbackStatus: (feedbackId: string, status: 'new' | 'reviewed' | 'resolved') => void;
}

const initial = loadPersistedState();

function makeNotification(
  partial: Omit<AppNotification, 'id' | 'read' | 'createdAt'>
): AppNotification {
  return {
    id: uid('notif'),
    read: false,
    createdAt: new Date().toISOString(),
    ...partial,
  };
}

export const useAppStore = create<AppStore>((set, get) => {
  const commit = (updater: (state: AppStore) => Partial<AppStore>) => {
    set((state) => {
      const patch = updater(state);
      const next = { ...state, ...patch };
      savePersistedState(pickPersisted(next));
      return patch;
    });
  };

  return {
    ...initial,
    toasts: [],
    guidedDemo: { active: false, stage: 1 },
    demoPanelOpen: false,

    setTheme: (theme) => commit(() => ({ theme })),
    toggleTheme: () => commit((s) => ({ theme: s.theme === 'dark' ? 'light' : 'dark' })),
    setRole: (role) => commit(() => ({ role })),
    setSelectedBusId: (selectedBusId) => commit(() => ({ selectedBusId })),
    setActiveStudentId: (activeStudentId) => commit(() => ({ activeStudentId })),
    setActiveDriverId: (activeDriverId) => commit(() => ({ activeDriverId })),
    setDemoPanelOpen: (demoPanelOpen) => set({ demoPanelOpen }),

    pushToast: (toast) => {
      const id = uid('toast');
      set((s) => ({ toasts: [...s.toasts.slice(-3), { ...toast, id }] }));
      setTimeout(() => {
        set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
      }, 4200);
    },
    dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

    hydrateFromStorage: () => {
      const loaded = loadPersistedState();
      set({ ...loaded });
    },

    // Guided demo
    startGuidedDemo: () => {
      get().resetDemo();
      set({ guidedDemo: { active: true, stage: 1 }, role: 'student', selectedBusId: 'bus-1' });
      get().pushToast({ title: 'Guided Demo Started', description: 'Follow stages 1–10 with Next / Previous.', variant: 'info' });
    },
    setGuidedStage: (stage) => {
      const s = clamp(stage, 1, 10);
      set({ guidedDemo: { active: true, stage: s } });
      if (s === 1) set({ role: 'student', selectedBusId: 'bus-1' });
      if (s === 2) set({ role: 'student', selectedBusId: 'bus-1' });
      if (s === 3) {
        get().runScenario('bus_delay');
        set({ role: 'student', selectedBusId: 'bus-1' });
      }
      if (s === 4) {
        get().runScenario('overcrowding');
        set({ role: 'student', selectedBusId: 'bus-1' });
      }
      if (s === 5) set({ role: 'student', selectedBusId: 'bus-1' });
      if (s === 6) {
        const st = get();
        const existing = st.transferRequests.find((t) => t.studentId === 'student-1' && t.status === 'pending');
        if (!existing) {
          st.requestTransfer('student-1', 'bus-9', 'Guided Demo: CC-01 delayed & predicted overcrowded.');
        }
        set({ role: 'student' });
      }
      if (s === 7) set({ role: 'admin' });
      if (s === 8) {
        const st = get();
        const pending = st.transferRequests.find((t) => t.studentId === 'student-1' && t.status === 'pending');
        if (pending) st.approveTransfer(pending.id);
        set({ role: 'driver', activeDriverId: 'driver-9' });
      }
      if (s === 9) {
        get().driverVerifyQRBoarding('bus-9', '25B11CS001');
        set({ role: 'student', selectedBusId: 'bus-9' });
      }
      if (s === 10) set({ role: 'admin' });
    },
    nextGuidedStage: () => {
      const cur = get().guidedDemo.stage;
      if (cur < 10) get().setGuidedStage(cur + 1);
      else get().exitGuidedDemo();
    },
    prevGuidedStage: () => {
      const cur = get().guidedDemo.stage;
      if (cur > 1) get().setGuidedStage(cur - 1);
    },
    exitGuidedDemo: () => set({ guidedDemo: { active: false, stage: 1 } }),

    // Simulation engine
    tickSimulation: () => {
      commit((s) => {
        if (!s.simulation.running) return {};
        const nowIso = new Date().toISOString();
        const stepBase = 0.012 * s.simulation.speedMultiplier;

        const nextBuses = s.buses.map((bus) => {
          if (
            bus.tripState !== 'in_progress' ||
            bus.status === 'breakdown' ||
            bus.status === 'maintenance' ||
            bus.status === 'inactive'
          ) {
            return bus;
          }
          const route = s.routes.find((r) => r.id === bus.routeId);
          if (!route || route.stops.length < 2) return bus;

          const speedFactor = bus.status === 'delayed' ? 0.65 : 1 / Math.max(0.9, s.simulation.trafficMultiplier * 0.85);
          let nextProgress = bus.routeProgress + stepBase * speedFactor;
          let nextDirection = bus.direction;

          // Loop gracefully on campus arrival so demo stays lively
          if (nextProgress >= 1) {
            nextProgress = 0.04;
            nextDirection = bus.direction === 'to_campus' ? 'from_campus' : 'to_campus';
          }

          const orientedStops = nextDirection === 'to_campus' ? route.stops : [...route.stops].reverse();
          const pos = interpolateAlongStops(orientedStops, nextProgress);
          const jitter = Math.round(((s.simulation.tickCount + bus.number.charCodeAt(4)) % 5) - 2);
          const baseSpeed = bus.status === 'delayed' ? 24 : Math.round(39 / Math.max(0.9, s.simulation.trafficMultiplier * 0.8));

          return {
            ...bus,
            routeProgress: nextProgress,
            direction: nextDirection,
            currentLat: pos.lat,
            currentLng: pos.lng,
            headingDeg: pos.headingDeg,
            currentStopIndex: nextDirection === 'to_campus' ? pos.currentStopIndex : Math.max(0, route.stops.length - 1 - pos.currentStopIndex),
            speedKmh: clamp(baseSpeed + jitter, 14, 52),
            lastUpdated: nowIso,
          };
        });

        return {
          buses: nextBuses,
          simulation: { ...s.simulation, tickCount: s.simulation.tickCount + 1 },
        };
      });
    },

    setSimulationRunning: (running) =>
      commit((s) => ({ simulation: { ...s.simulation, running } })),

    setSimulationSpeed: (speedMultiplier) =>
      commit((s) => ({ simulation: { ...s.simulation, speedMultiplier } })),

    runScenario: (scenario) => {
      if (scenario === 'reset_demo') {
        get().resetDemo();
        return;
      }

      commit((s) => {
        const nowIso = new Date().toISOString();
        let buses = [...s.buses];
        let routes = [...s.routes];
        let incidents = [...s.incidents];
        let notifications = [...s.notifications];
        let history = [...s.history];
        let simulation = { ...s.simulation, lastScenario: scenario };

        if (scenario === 'start_normal') {
          simulation = { ...simulation, running: true, trafficMultiplier: 1.0, peakHourBoost: false };
          buses = buses.map((b) =>
            b.status === 'maintenance'
              ? b
              : {
                  ...b,
                  tripState: 'in_progress',
                  delayMinutes: 0,
                  speedKmh: 38,
                  status: getOccupancyRatio(b.occupiedSeats, b.capacity, b.unavailableSeats) >= 93 ? 'overcrowded' : 'running',
                  lastUpdated: nowIso,
                }
          );
          notifications = [
            makeNotification({
              type: 'info',
              title: 'Normal campus operations resumed',
              message: 'Simulation traffic reset to 1.0x across all active corridors.',
              targetRoles: ['student', 'driver', 'admin'],
            }),
            ...notifications,
          ];
        } else if (scenario === 'traffic_congestion') {
          simulation = { ...simulation, trafficMultiplier: 1.75 };
          buses = buses.map((b) =>
            b.status === 'maintenance' || b.status === 'breakdown'
              ? b
              : {
                  ...b,
                  delayMinutes: Math.max(b.delayMinutes, 9),
                  speedKmh: Math.max(16, b.speedKmh - 12),
                  status: b.status === 'overcrowded' ? 'overcrowded' : 'delayed',
                  lastUpdated: nowIso,
                }
          );
          notifications = [
            makeNotification({
              type: 'delay',
              title: 'Simulated traffic congestion (1.75x)',
              message: 'Heavy highway congestion affecting morning corridors. Smart ETAs recalculated.',
              targetRoles: ['student', 'driver', 'admin'],
            }),
            ...notifications,
          ];
        } else if (scenario === 'bus_delay') {
          buses = buses.map((b) =>
            b.id === 'bus-1'
              ? { ...b, delayMinutes: 14, speedKmh: 20, status: 'delayed', lastUpdated: nowIso }
              : b
          );
          const target = buses.find((b) => b.id === 'bus-1')!;
          incidents = [
            {
              id: uid('inc'),
              type: 'traffic_delay',
              severity: 'medium',
              status: 'open',
              busId: target.id,
              routeId: target.routeId,
              reportedByRole: 'driver',
              reportedByName: 'Simulation Engine',
              title: 'CC-01 delayed +14 min near Bhanugudi',
              description: 'Simulated signal backlog increased arrival time on Kakinada Express.',
              lat: target.currentLat,
              lng: target.currentLng,
              affectedStudentsNotified: true,
              createdAt: nowIso,
              updatedAt: nowIso,
            },
            ...incidents,
          ];
          notifications = [
            makeNotification({
              type: 'delay',
              title: 'CC-01 delayed by 14 minutes',
              message: 'Kakinada Express encountered heavy traffic. Check recommended alternatives.',
              targetRoles: ['student', 'admin'],
              busId: 'bus-1',
            }),
            ...notifications,
          ];
        } else if (scenario === 'overcrowding') {
          buses = buses.map((b) => {
            if (b.id !== 'bus-1') return b;
            const targetOcc = Math.min(b.capacity - b.unavailableSeats, Math.round((b.capacity - b.unavailableSeats) * 0.96));
            const seatLayout = b.seatLayout.map((seat, idx) =>
              seat.status === 'unavailable' || seat.status === 'reserved'
                ? seat
                : { ...seat, status: idx < targetOcc ? ('occupied' as const) : ('available' as const) }
            );
            return {
              ...b,
              occupiedSeats: targetOcc,
              seatLayout,
              status: 'overcrowded',
              lastUpdated: nowIso,
            };
          });
          const b1 = buses.find((b) => b.id === 'bus-1')!;
          incidents = [
            {
              id: uid('inc'),
              type: 'overcrowding',
              severity: 'high',
              status: 'open',
              busId: b1.id,
              routeId: b1.routeId,
              reportedByRole: 'admin',
              reportedByName: 'Overcrowding Predictor',
              title: 'CC-01 predicted overcrowding (96%+)',
              description: 'Upcoming boarding stop demand exceeds comfortable seating limit.',
              lat: b1.currentLat,
              lng: b1.currentLng,
              affectedStudentsNotified: true,
              createdAt: nowIso,
              updatedAt: nowIso,
            },
            ...incidents,
          ];
          notifications = [
            makeNotification({
              type: 'route_change',
              title: 'Overcrowding Alert: CC-01',
              message: 'CC-01 is at near-full capacity. CC-09 on Kakinada Express has open seats.',
              targetRoles: ['student', 'driver', 'admin'],
              busId: 'bus-1',
            }),
            ...notifications,
          ];
        } else if (scenario === 'breakdown') {
          buses = buses.map((b) =>
            b.id === 'bus-1'
              ? { ...b, status: 'breakdown', tripState: 'paused', speedKmh: 0, delayMinutes: 25, lastUpdated: nowIso }
              : b
          );
          const b1 = buses.find((b) => b.id === 'bus-1')!;
          incidents = [
            {
              id: uid('inc'),
              type: 'breakdown',
              severity: 'critical',
              status: 'open',
              busId: b1.id,
              routeId: b1.routeId,
              reportedByRole: 'driver',
              reportedByName: 'Ramesh Naidu (Demo)',
              title: 'Simulated tyre/engine breakdown on CC-01',
              description: 'Vehicle safely parked off corridor. Dispatching backup bus recommended.',
              lat: b1.currentLat,
              lng: b1.currentLng,
              affectedStudentsNotified: true,
              createdAt: nowIso,
              updatedAt: nowIso,
            },
            ...incidents,
          ];
          notifications = [
            makeNotification({
              type: 'breakdown',
              title: 'URGENT: CC-01 breakdown reported',
              message: 'Please board recommended alternative CC-09 or wait for admin dispatch.',
              targetRoles: ['student', 'driver', 'admin'],
              busId: 'bus-1',
            }),
            ...notifications,
          ];
        } else if (scenario === 'student_sos') {
          const st = s.students.find((x) => x.id === s.activeStudentId) ?? s.students[0];
          const b = buses.find((x) => x.id === st.assignedBusId) ?? buses[0];
          incidents = [
            {
              id: uid('inc'),
              type: 'emergency_sos',
              severity: 'critical',
              status: 'open',
              busId: b.id,
              routeId: b.routeId,
              reportedByRole: 'student',
              reportedByName: st.name,
              title: `SIMULATED SOS from ${st.name}`,
              description: 'Demo emergency alert triggered from Demo Control Panel (no real call placed).',
              lat: b.currentLat,
              lng: b.currentLng,
              affectedStudentsNotified: true,
              createdAt: nowIso,
              updatedAt: nowIso,
            },
            ...incidents,
          ];
          notifications = [
            makeNotification({
              type: 'emergency',
              title: `SIMULATED SOS: ${st.name} (${b.number})`,
              message: 'Transport control center alerted with live simulated coordinates.',
              targetRoles: ['admin', 'driver', 'student'],
              busId: b.id,
            }),
            ...notifications,
          ];
        } else if (scenario === 'generate_alt') {
          const st = s.students.find((x) => x.id === s.activeStudentId) ?? s.students[0];
          const recs = recommendAlternativeBuses(st, buses, routes, simulation.trafficMultiplier);
          const top = recs[0];
          if (top) {
            notifications = [
              makeNotification({
                type: 'transfer_assigned',
                title: `Recommended alternative: ${top.bus.number}`,
                message: `${top.availableSeats} seats open on ${top.route.name}, ~${top.estimatedWaitMin} min wait (Score ${top.score}/100).`,
                targetRoles: ['student', 'admin'],
                busId: top.bus.id,
                studentId: st.id,
              }),
              ...notifications,
            ];
          }
        } else if (scenario === 'route_optimization') {
          let totalSaved = 0;
          routes = routes.map((r) => {
            const opt = optimizeRouteNearestNeighbour(r);
            if (opt.changed) {
              totalSaved += opt.distanceSavedKm;
              return {
                ...r,
                stops: opt.optimizedStops,
                distanceKm: opt.optimizedDistanceKm,
                isOptimized: true,
              };
            }
            return r;
          });
          notifications = [
            makeNotification({
              type: 'route_change',
              title: 'Nearest-neighbour optimization applied',
              message: `Estimated total reduction: ${totalSaved.toFixed(1)} km across eligible routes (simulated estimate).`,
              targetRoles: ['admin', 'driver'],
            }),
            ...notifications,
          ];
        } else if (scenario === 'peak_hour') {
          simulation = { ...simulation, peakHourBoost: true, trafficMultiplier: Math.max(1.35, simulation.trafficMultiplier) };
          const last = history[history.length - 1];
          if (last) {
            history = [
              ...history.slice(0, -1),
              {
                ...last,
                totalPassengers: last.totalPassengers + 65,
                peakHourPassengers: last.peakHourPassengers + 52,
                avgDelayMin: Number((last.avgDelayMin + 2.4).toFixed(1)),
              },
            ];
          }
          notifications = [
            makeNotification({
              type: 'info',
              title: 'Peak-hour demand surge simulated',
              message: 'Passenger demand forecast boosted +25% and analytics updated.',
              targetRoles: ['admin', 'driver'],
            }),
            ...notifications,
          ];
        }

        return { buses, routes, incidents, notifications, history, simulation };
      });

      const labelMap: Record<DemoScenarioId, string> = {
        start_normal: 'Normal journey active',
        traffic_congestion: 'Traffic congestion simulated (1.75x)',
        bus_delay: 'CC-01 delay (+14 min) simulated',
        overcrowding: 'CC-01 overcrowding simulated',
        breakdown: 'CC-01 breakdown reported',
        student_sos: 'Simulated Student SOS triggered',
        generate_alt: 'Alternative bus recommendation generated',
        route_optimization: 'Route optimization applied (estimated)',
        peak_hour: 'Peak-hour demand surge simulated',
        reset_demo: 'Demo reset',
      };
      get().pushToast({
        title: labelMap[scenario],
        description: 'All dashboards, maps, and notifications updated.',
        variant: scenario === 'breakdown' || scenario === 'student_sos' ? 'error' : scenario === 'bus_delay' || scenario === 'overcrowding' || scenario === 'traffic_congestion' ? 'warning' : 'success',
      });
    },

    resetDemo: () => {
      const fresh = createSeedState();
      const theme = get().theme;
      const next = { ...fresh, theme };
      savePersistedState(next);
      set({ ...next, guidedDemo: { active: false, stage: 1 } });
      get().pushToast({ title: 'Demo data reset', description: 'Restored original seeded CampusConnect dataset.', variant: 'info' });
    },

    // Student actions
    reserveSeat: (studentId, busId, seatNumber) => {
      const st = get();
      const existing = st.reservations.find((r) => r.studentId === studentId && r.status === 'active');
      if (existing) {
        return { ok: false, error: `You already have an active reservation (Seat #${existing.seatNumber}). Cancel it first.` };
      }
      const bus = st.buses.find((b) => b.id === busId);
      if (!bus) return { ok: false, error: 'Bus not found.' };
      if (bus.status === 'maintenance' || bus.status === 'breakdown') {
        return { ok: false, error: `Cannot reserve seat while bus is in ${bus.status}.` };
      }
      const avail = getAvailableSeats(bus.occupiedSeats, bus.capacity, bus.unavailableSeats);
      if (avail <= 0) {
        return { ok: false, error: 'Bus is at full capacity. Overbooking prevented.' };
      }
      const seat = bus.seatLayout.find((x) => x.seatNumber === seatNumber);
      if (!seat || seat.status !== 'available') {
        return { ok: false, error: `Seat #${seatNumber} is not available.` };
      }

      const reservation: SeatReservation = {
        id: uid('res'),
        studentId,
        busId,
        seatNumber,
        createdAt: new Date().toISOString(),
        status: 'active',
      };

      const student = st.students.find((x) => x.id === studentId);
      commit((s) => ({
        reservations: [reservation, ...s.reservations],
        buses: s.buses.map((b) => {
          if (b.id !== busId) return b;
          const nextOcc = Math.min(b.capacity - b.unavailableSeats, b.occupiedSeats + 1);
          const nextLayout = b.seatLayout.map((item) =>
            item.seatNumber === seatNumber
              ? { ...item, status: 'reserved' as const, reservedByStudentId: studentId }
              : item
          );
          const updated = { ...b, occupiedSeats: nextOcc, seatLayout: nextLayout, lastUpdated: new Date().toISOString() };
          return { ...updated, status: syncBusStatusFromOccupancy(updated) };
        }),
        notifications: [
          makeNotification({
            type: 'seat_confirmed',
            title: `Seat #${seatNumber} reserved on ${bus.number}`,
            message: `${student?.name ?? 'Student'} reserved seat #${seatNumber}. Driver & Admin updated.`,
            targetRoles: ['student', 'driver', 'admin'],
            busId,
            studentId,
          }),
          ...s.notifications,
        ],
      }));
      get().pushToast({ title: `Seat #${seatNumber} confirmed`, description: `Reserved on ${bus.number}.`, variant: 'success' });
      return { ok: true };
    },

    cancelReservation: (reservationId) => {
      const res = get().reservations.find((r) => r.id === reservationId && r.status === 'active');
      if (!res) return;
      commit((s) => ({
        reservations: s.reservations.map((r) =>
          r.id === reservationId ? { ...r, status: 'cancelled' } : r
        ),
        buses: s.buses.map((b) => {
          if (b.id !== res.busId) return b;
          const nextOcc = Math.max(0, b.occupiedSeats - 1);
          const nextLayout = b.seatLayout.map((item) =>
            item.seatNumber === res.seatNumber
              ? { ...item, status: 'available' as const, reservedByStudentId: undefined }
              : item
          );
          const updated = { ...b, occupiedSeats: nextOcc, seatLayout: nextLayout, lastUpdated: new Date().toISOString() };
          return { ...updated, status: syncBusStatusFromOccupancy(updated) };
        }),
        notifications: [
          makeNotification({
            type: 'info',
            title: `Seat #${res.seatNumber} reservation cancelled`,
            message: 'Seat is now open for other students.',
            targetRoles: ['student', 'driver', 'admin'],
            busId: res.busId,
          }),
          ...s.notifications,
        ],
      }));
      get().pushToast({ title: 'Reservation cancelled', description: `Seat #${res.seatNumber} released.`, variant: 'info' });
    },

    requestTransfer: (studentId, toBusId, reason) => {
      const st = get();
      const student = st.students.find((x) => x.id === studentId);
      if (!student) return { ok: false, error: 'Student not found.' };
      if (student.assignedBusId === toBusId) return { ok: false, error: 'Already assigned to this bus.' };
      const dup = st.transferRequests.find((t) => t.studentId === studentId && t.status === 'pending');
      if (dup) return { ok: false, error: 'You already have a pending transfer request.' };

      const targetBus = st.buses.find((b) => b.id === toBusId);
      if (!targetBus) return { ok: false, error: 'Target bus not found.' };

      commit((s) => ({
        transferRequests: [
          {
            id: uid('tr'),
            studentId,
            fromBusId: student.assignedBusId,
            toBusId,
            reason: reason.trim() || 'Requested alternative bus due to crowding or delay.',
            status: 'pending',
            createdAt: new Date().toISOString(),
          },
          ...s.transferRequests,
        ],
        notifications: [
          makeNotification({
            type: 'transfer_assigned',
            title: `Transfer request: ${student.name}`,
            message: `Requested move to ${targetBus.number}. Awaiting admin approval.`,
            targetRoles: ['admin', 'student'],
            busId: toBusId,
            studentId,
          }),
          ...s.notifications,
        ],
      }));
      get().pushToast({ title: 'Transfer requested', description: `Sent to admin for ${targetBus.number}.`, variant: 'success' });
      return { ok: true };
    },

    submitFeedback: ({ studentId, busId, category, rating, comment }) => {
      const st = get();
      const student = st.students.find((x) => x.id === studentId) ?? st.students[0];
      const bus = st.buses.find((x) => x.id === busId) ?? st.buses[0];
      commit((s) => ({
        feedback: [
          {
            id: uid('fb'),
            studentId: student.id,
            studentName: student.name,
            busId: bus.id,
            routeId: bus.routeId,
            category,
            rating,
            comment: comment.trim(),
            status: 'new',
            createdAt: new Date().toISOString(),
          },
          ...s.feedback,
        ],
        notifications: [
          makeNotification({
            type: 'info',
            title: `New student feedback (${category})`,
            message: `${student.name} rated ${bus.number}: ${rating}/5.`,
            targetRoles: ['admin'],
            busId: bus.id,
          }),
          ...s.notifications,
        ],
      }));
      get().pushToast({ title: 'Feedback submitted', description: 'Now visible in the Transport Admin dashboard.', variant: 'success' });
    },

    triggerStudentSOS: (studentId, message) => {
      const st = get();
      const student = st.students.find((x) => x.id === studentId) ?? st.students[0];
      const bus = st.buses.find((x) => x.id === student.assignedBusId) ?? st.buses[0];
      const nowIso = new Date().toISOString();
      commit((s) => ({
        incidents: [
          {
            id: uid('inc'),
            type: 'emergency_sos',
            severity: 'critical',
            status: 'open',
            busId: bus.id,
            routeId: bus.routeId,
            reportedByRole: 'student',
            reportedByName: student.name,
            title: `SIMULATED SOS — ${student.name}`,
            description: message || 'Emergency SOS pressed by student (simulated demo alert, no real emergency call).',
            lat: bus.currentLat,
            lng: bus.currentLng,
            affectedStudentsNotified: true,
            createdAt: nowIso,
            updatedAt: nowIso,
          },
          ...s.incidents,
        ],
        notifications: [
          makeNotification({
            type: 'emergency',
            title: `SIMULATED EMERGENCY SOS (${bus.number})`,
            message: `${student.name} raised a simulated SOS alert. Admin control alerted.`,
            targetRoles: ['admin', 'driver', 'student'],
            busId: bus.id,
          }),
          ...s.notifications,
        ],
      }));
      get().pushToast({ title: 'Simulated SOS sent', description: 'No real emergency call placed. Admin alerted.', variant: 'error' });
    },

    // Notifications
    markNotificationRead: (id) =>
      commit((s) => ({
        notifications: s.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
      })),
    markAllNotificationsRead: (role) =>
      commit((s) => ({
        notifications: s.notifications.map((n) =>
          n.targetRoles.includes(role) ? { ...n, read: true } : n
        ),
      })),

    // Driver actions
    driverStartTrip: (busId) =>
      commit((s) => ({
        buses: s.buses.map((b) => {
          if (b.id !== busId) return b;
          const route = s.routes.find((r) => r.id === b.routeId);
          const restarting = b.tripState === 'completed' || b.routeProgress >= 0.99;
          const startStop = route?.stops[0];
          return {
            ...b,
            tripState: 'in_progress',
            status: b.status === 'maintenance' ? 'maintenance' : 'running',
            speedKmh: 36,
            routeProgress: restarting ? 0 : b.routeProgress,
            currentStopIndex: restarting ? 0 : b.currentStopIndex,
            currentLat: restarting && startStop ? startStop.lat : b.currentLat,
            currentLng: restarting && startStop ? startStop.lng : b.currentLng,
            lastUpdated: new Date().toISOString(),
          };
        }),
        notifications: [
          makeNotification({
            type: 'info',
            title: `${s.buses.find((b) => b.id === busId)?.number ?? busId} started trip`,
            message: 'Live GPS simulation active.',
            targetRoles: ['student', 'admin'],
            busId,
          }),
          ...s.notifications,
        ],
      })),
    driverPauseTrip: (busId) =>
      commit((s) => ({
        buses: s.buses.map((b) =>
          b.id === busId ? { ...b, tripState: 'paused', speedKmh: 0, lastUpdated: new Date().toISOString() } : b
        ),
      })),
    driverResumeTrip: (busId) =>
      commit((s) => ({
        buses: s.buses.map((b) =>
          b.id === busId ? { ...b, tripState: 'in_progress', speedKmh: 35, lastUpdated: new Date().toISOString() } : b
        ),
      })),
    driverEndTrip: (busId) =>
      commit((s) => ({
        buses: s.buses.map((b) =>
          b.id === busId ? { ...b, tripState: 'completed', status: 'completed', speedKmh: 0, routeProgress: 1, lastUpdated: new Date().toISOString() } : b
        ),
        notifications: [
          makeNotification({
            type: 'arriving',
            title: `${s.buses.find((b) => b.id === busId)?.number ?? busId} trip completed`,
            message: 'Arrived safely at Aditya University Campus.',
            targetRoles: ['student', 'admin'],
            busId,
          }),
          ...s.notifications,
        ],
      })),
    driverMarkStopReached: (busId) => {
      const st = get();
      const bus = st.buses.find((b) => b.id === busId);
      if (!bus) return;
      const route = st.routes.find((r) => r.id === bus.routeId);
      if (!route) return;
      const nextIdx = Math.min(route.stops.length - 1, bus.currentStopIndex + 1);
      const nextProgress = Math.min(1, nextIdx / Math.max(1, route.stops.length - 1));
      const stop = route.stops[nextIdx];
      commit((s) => ({
        buses: s.buses.map((b) =>
          b.id === busId
            ? {
                ...b,
                currentStopIndex: nextIdx,
                routeProgress: nextProgress,
                currentLat: stop.lat,
                currentLng: stop.lng,
                lastUpdated: new Date().toISOString(),
              }
            : b
        ),
        notifications: [
          makeNotification({
            type: 'arriving',
            title: `${bus.number} reached ${stop.name}`,
            message: `Updated stop progress (${nextIdx + 1}/${route.stops.length}).`,
            targetRoles: ['student', 'admin'],
            busId,
          }),
          ...s.notifications,
        ],
      }));
      get().pushToast({ title: 'Stop reached', description: `${bus.number} marked at ${stop.name}.`, variant: 'success' });
    },

    driverRecordBoarding: (busId, count = 1) => {
      const bus = get().buses.find((b) => b.id === busId);
      if (!bus) return { ok: false, error: 'Bus not found.' };
      if (bus.status === 'maintenance' || bus.status === 'breakdown') {
        return { ok: false, error: `Boarding blocked while ${bus.number} is in ${bus.status}.` };
      }
      const usable = Math.max(0, bus.capacity - bus.unavailableSeats);
      if (bus.occupiedSeats + count > usable) {
        return { ok: false, error: `Capacity limit (${usable}) reached. Boarding blocked to prevent overcrowding.` };
      }
      commit((s) => ({
        buses: s.buses.map((b) => {
          if (b.id !== busId) return b;
          const nextOcc = Math.min(usable, b.occupiedSeats + count);
          const seatLayout = b.seatLayout.map((seat) => {
            if (seat.status === 'available' && count > 0) {
              return { ...seat };
            }
            return seat;
          });
          let left = count;
          for (const item of seatLayout) {
            if (left > 0 && item.status === 'available') {
              item.status = 'occupied';
              left--;
            }
          }
          const updated = { ...b, occupiedSeats: nextOcc, seatLayout, lastUpdated: new Date().toISOString() };
          return { ...updated, status: syncBusStatusFromOccupancy(updated) };
        }),
      }));
      return { ok: true };
    },

    driverRecordExit: (busId, count = 1) => {
      const bus = get().buses.find((b) => b.id === busId);
      if (!bus) return { ok: false, error: 'Bus not found.' };
      if (bus.occupiedSeats - count < 0) {
        return { ok: false, error: 'Passenger count cannot be negative.' };
      }
      commit((s) => ({
        buses: s.buses.map((b) => {
          if (b.id !== busId) return b;
          const nextOcc = Math.max(0, b.occupiedSeats - count);
          const seatLayout = b.seatLayout.map((seat) => ({ ...seat }));
          let left = count;
          for (let i = seatLayout.length - 1; i >= 0 && left > 0; i--) {
            if (seatLayout[i].status === 'occupied') {
              seatLayout[i].status = 'available';
              left--;
            }
          }
          const updated = { ...b, occupiedSeats: nextOcc, seatLayout, lastUpdated: new Date().toISOString() };
          return { ...updated, status: syncBusStatusFromOccupancy(updated) };
        }),
      }));
      return { ok: true };
    },

    driverVerifyQRBoarding: (busId, rollNo) => {
      const st = get();
      const student = st.students.find((x) => x.rollNo.toLowerCase() === rollNo.trim().toLowerCase());
      if (!student) {
        return { ok: false, message: `Demo student ID "${rollNo}" not found. Try 25B11CS001 or 25B11EC001.` };
      }
      const bus = st.buses.find((b) => b.id === busId);
      if (!bus) return { ok: false, message: 'Bus not found.' };

      const already = st.verifiedBoardings.find((v) => v.studentId === student.id && v.busId === busId);
      if (already) {
        return { ok: true, message: `${student.name} (${student.rollNo}) already verified on ${bus.number}.` };
      }

      // Avoid double-counting occupancy if student already reserved a seat on this bus
      const hasReservationOnBus = st.reservations.some(
        (r) => r.studentId === student.id && r.busId === busId && r.status === 'active'
      );
      const res = hasReservationOnBus ? { ok: true } : get().driverRecordBoarding(busId, 1);
      commit((s) => ({
        verifiedBoardings: [
          { studentId: student.id, busId, timestamp: new Date().toISOString(), method: 'qr_simulated' },
          ...s.verifiedBoardings,
        ],
        reservations: s.reservations.map((r) =>
          r.studentId === student.id && r.busId === busId && r.status === 'active'
            ? { ...r, status: 'boarded' }
            : r
        ),
        notifications: [
          makeNotification({
            type: 'info',
            title: `QR Boarding Verified: ${student.name}`,
            message: `Simulated QR pass validated for ${bus.number}. Occupancy updated.`,
            targetRoles: ['student', 'admin', 'driver'],
            busId,
            studentId: student.id,
          }),
          ...s.notifications,
        ],
      }));
      if (!res.ok) {
        return { ok: true, message: `Verified ${student.name} (${student.rollNo}) — bus already at cap, check standing limit.` };
      }
      return { ok: true, message: `Verified ${student.name} (${student.rollNo}) on ${bus.number} (simulated QR).` };
    },

    driverReportDelay: (busId, minutes, reason) => {
      const bus = get().buses.find((b) => b.id === busId);
      if (!bus) return;
      const nowIso = new Date().toISOString();
      commit((s) => ({
        buses: s.buses.map((b) =>
          b.id === busId
            ? { ...b, delayMinutes: minutes, status: minutes >= 6 ? 'delayed' : b.status, speedKmh: Math.max(18, b.speedKmh - 8), lastUpdated: nowIso }
            : b
        ),
        incidents: [
          {
            id: uid('inc'),
            type: 'traffic_delay',
            severity: minutes >= 12 ? 'high' : 'medium',
            status: 'open',
            busId,
            routeId: bus.routeId,
            reportedByRole: 'driver',
            reportedByName: s.drivers.find((d) => d.id === bus.driverId)?.name ?? 'Driver',
            title: `${bus.number} delay: +${minutes} min`,
            description: reason || 'Traffic delay reported by driver.',
            lat: bus.currentLat,
            lng: bus.currentLng,
            affectedStudentsNotified: true,
            createdAt: nowIso,
            updatedAt: nowIso,
          },
          ...s.incidents,
        ],
        notifications: [
          makeNotification({
            type: 'delay',
            title: `${bus.number} delayed +${minutes} min`,
            message: reason || 'Updated ETA available on live map.',
            targetRoles: ['student', 'admin'],
            busId,
          }),
          ...s.notifications,
        ],
      }));
      get().pushToast({ title: 'Delay reported', description: `${bus.number} ETA updated (+${minutes} min).`, variant: 'warning' });
    },

    driverReportBreakdown: (busId, reason) => {
      const bus = get().buses.find((b) => b.id === busId);
      if (!bus) return;
      const nowIso = new Date().toISOString();
      commit((s) => ({
        buses: s.buses.map((b) =>
          b.id === busId ? { ...b, status: 'breakdown', tripState: 'paused', speedKmh: 0, lastUpdated: nowIso } : b
        ),
        incidents: [
          {
            id: uid('inc'),
            type: 'breakdown',
            severity: 'critical',
            status: 'open',
            busId,
            routeId: bus.routeId,
            reportedByRole: 'driver',
            reportedByName: s.drivers.find((d) => d.id === bus.driverId)?.name ?? 'Driver',
            title: `Breakdown reported: ${bus.number}`,
            description: reason || 'Vehicle unable to proceed; replacement requested.',
            lat: bus.currentLat,
            lng: bus.currentLng,
            affectedStudentsNotified: true,
            createdAt: nowIso,
            updatedAt: nowIso,
          },
          ...s.incidents,
        ],
        notifications: [
          makeNotification({
            type: 'breakdown',
            title: `BREAKDOWN: ${bus.number}`,
            message: 'Alternative buses are recommended in the Student Dashboard.',
            targetRoles: ['student', 'admin', 'driver'],
            busId,
          }),
          ...s.notifications,
        ],
      }));
      get().pushToast({ title: 'Breakdown reported', description: 'Admin notified to assign replacement bus.', variant: 'error' });
    },

    driverReportEmergency: (busId, reason) => {
      const bus = get().buses.find((b) => b.id === busId);
      if (!bus) return;
      const nowIso = new Date().toISOString();
      commit((s) => ({
        incidents: [
          {
            id: uid('inc'),
            type: 'driver_emergency',
            severity: 'critical',
            status: 'open',
            busId,
            routeId: bus.routeId,
            reportedByRole: 'driver',
            reportedByName: s.drivers.find((d) => d.id === bus.driverId)?.name ?? 'Driver',
            title: `SIMULATED DRIVER EMERGENCY: ${bus.number}`,
            description: reason || 'Driver reported simulated emergency assistance needed.',
            lat: bus.currentLat,
            lng: bus.currentLng,
            affectedStudentsNotified: true,
            createdAt: nowIso,
            updatedAt: nowIso,
          },
          ...s.incidents,
        ],
        notifications: [
          makeNotification({
            type: 'emergency',
            title: `SIMULATED EMERGENCY: ${bus.number}`,
            message: reason || 'Immediate admin attention requested (demo only).',
            targetRoles: ['admin', 'driver'],
            busId,
          }),
          ...s.notifications,
        ],
      }));
      get().pushToast({ title: 'Emergency alert logged', description: 'Simulated alert pushed to Admin.', variant: 'error' });
    },

    // Admin Fleet
    addBus: (payload) => {
      const route = get().routes.find((r) => r.id === payload.routeId) ?? get().routes[0];
      const startStop = route.stops[0];
      const seatLayout = Array.from({ length: payload.capacity }, (_, i) => ({
        seatNumber: i + 1,
        row: Math.ceil((i + 1) / 4),
        col: (i % 4) + 1,
        status: 'available' as const,
      }));
      const newBus: Bus = {
        id: uid('bus'),
        number: payload.number,
        registrationNo: payload.registrationNo,
        routeId: payload.routeId,
        driverId: payload.driverId,
        capacity: payload.capacity,
        occupiedSeats: 0,
        unavailableSeats: payload.status === 'maintenance' ? payload.capacity : 0,
        status: payload.status,
        tripState: payload.status === 'running' ? 'in_progress' : 'not_started',
        currentLat: startStop.lat,
        currentLng: startStop.lng,
        headingDeg: 0,
        speedKmh: payload.status === 'running' ? 32 : 0,
        currentStopIndex: 0,
        routeProgress: 0,
        delayMinutes: 0,
        lastUpdated: new Date().toISOString(),
        direction: 'to_campus',
        fuelEfficiencyKmPerL: 4.8,
        seatLayout,
      };
      commit((s) => ({ buses: [...s.buses, newBus] }));
      get().pushToast({ title: `Added bus ${payload.number}`, description: 'Added to active fleet directory.', variant: 'success' });
    },

    updateBus: (busId, updates) => {
      const bus = get().buses.find((b) => b.id === busId);
      if (!bus) return { ok: false, error: 'Bus not found.' };
      if (updates.capacity !== undefined && updates.capacity < bus.occupiedSeats) {
        return { ok: false, error: `Capacity cannot be less than occupied seats (${bus.occupiedSeats}).` };
      }
      commit((s) => ({
        buses: s.buses.map((b) => {
          if (b.id !== busId) return b;
          const cap = updates.capacity ?? b.capacity;
          let seatLayout = b.seatLayout;
          let nextUnavailable = updates.unavailableSeats ?? b.unavailableSeats;
          let nextOccupied = b.occupiedSeats;
          if (updates.status === 'maintenance' && b.status !== 'maintenance') {
            nextUnavailable = cap;
            nextOccupied = 0;
          } else if (updates.status && updates.status !== 'maintenance' && b.status === 'maintenance') {
            nextUnavailable = Math.min(2, Math.max(0, cap - 1));
          }
          if (cap !== b.seatLayout.length) {
            if (cap > seatLayout.length) {
              const extras = Array.from({ length: cap - seatLayout.length }, (_, idx) => {
                const sn = seatLayout.length + idx + 1;
                return { seatNumber: sn, row: Math.ceil(sn / 4), col: ((sn - 1) % 4) + 1, status: 'available' as const };
              });
              seatLayout = [...seatLayout, ...extras];
            } else {
              seatLayout = seatLayout.slice(0, cap);
            }
          }
          seatLayout = syncSeatLayoutToOccupancy(seatLayout, nextOccupied, nextUnavailable);
          return {
            ...b,
            ...updates,
            capacity: cap,
            unavailableSeats: nextUnavailable,
            occupiedSeats: nextOccupied,
            seatLayout,
            lastUpdated: new Date().toISOString(),
          };
        }),
      }));
      return { ok: true };
    },

    removeBus: (busId) => {
      const st = get();
      const assigned = st.students.filter((x) => x.assignedBusId === busId).length;
      if (assigned > 0) {
        return { ok: false, error: `Cannot remove bus with ${assigned} assigned students. Reassign them first.` };
      }
      commit((s) => ({
        buses: s.buses.filter((b) => b.id !== busId),
      }));
      get().pushToast({ title: 'Bus removed', variant: 'info' });
      return { ok: true };
    },

    // Admin Routes
    addRoute: (payload) => {
      const newRoute: Route = {
        id: uid('route'),
        code: payload.code.toUpperCase(),
        name: payload.name,
        corridor: payload.corridor,
        color: payload.color,
        morningDeparture: payload.morningDeparture,
        eveningDeparture: payload.eveningDeparture,
        estimatedDurationMin: 35,
        fuelBaselineLiters: 6.5,
        active: true,
        stops: [
          {
            id: uid('stop'),
            name: `${payload.name} Origin`,
            lat: 17.04 + Math.random() * 0.08,
            lng: 81.98 + Math.random() * 0.16,
            order: 0,
            isMandatory: true,
            scheduledMorningTime: payload.morningDeparture,
            scheduledEveningTime: payload.eveningDeparture,
            expectedBoarding: 10,
            expectedAlighting: 0,
          },
          {
            id: uid('stop'),
            name: 'Aditya University Campus (Surampalem)',
            lat: 17.0897,
            lng: 82.0668,
            order: 1,
            isMandatory: true,
            isCampus: true,
            scheduledMorningTime: '08:30 AM',
            scheduledEveningTime: payload.eveningDeparture,
            expectedBoarding: 0,
            expectedAlighting: 25,
          },
        ],
        distanceKm: 18.4,
        originalDistanceKm: 18.4,
      };
      commit((s) => ({ routes: [...s.routes, newRoute] }));
      get().pushToast({ title: `Route ${payload.code} created`, description: payload.name, variant: 'success' });
    },

    updateRouteName: (routeId, name) =>
      commit((s) => ({ routes: s.routes.map((r) => (r.id === routeId ? { ...r, name } : r)) })),

    addStopToRoute: (routeId, stop) =>
      commit((s) => ({
        routes: s.routes.map((r) => {
          if (r.id !== routeId) return r;
          const campusIdx = r.stops.findIndex((x) => x.isCampus);
          const insertAt = campusIdx >= 0 ? campusIdx : r.stops.length;
          const created: Stop = { ...stop, id: uid('stop'), order: insertAt };
          const nextStops = [...r.stops];
          nextStops.splice(insertAt, 0, created);
          const reindexed = nextStops.map((x, idx) => ({ ...x, order: idx }));
          return {
            ...r,
            stops: reindexed,
            distanceKm: getRouteTotalDistanceKm(reindexed),
          };
        }),
      })),

    reorderRouteStops: (routeId, orderedStopIds) =>
      commit((s) => ({
        routes: s.routes.map((r) => {
          if (r.id !== routeId) return r;
          const map = new Map(r.stops.map((st) => [st.id, st]));
          const reordered = orderedStopIds
            .map((id) => map.get(id))
            .filter((x): x is Stop => Boolean(x))
            .map((st, idx) => ({ ...st, order: idx }));
          return {
            ...r,
            stops: reordered,
            distanceKm: getRouteTotalDistanceKm(reordered),
          };
        }),
      })),

    applyRouteOptimization: (routeId) => {
      const route = get().routes.find((r) => r.id === routeId);
      if (!route) return;
      const result = optimizeRouteNearestNeighbour(route);
      if (!result.changed) {
        get().pushToast({ title: 'Route already optimal', description: `${route.name} is already shortest under nearest-neighbour.`, variant: 'info' });
        return;
      }
      commit((s) => ({
        routes: s.routes.map((r) =>
          r.id === routeId
            ? { ...r, stops: result.optimizedStops, distanceKm: result.optimizedDistanceKm, isOptimized: true }
            : r
        ),
      }));
      get().pushToast({
        title: `Optimized ${route.name}`,
        description: `Est. -${result.distanceSavedKm} km / ~${result.fuelSavedLitersEst} L saved (simulated).`,
        variant: 'success',
      });
    },

    // Admin Students & Transfers
    reassignStudent: (studentId, targetBusId) => {
      const st = get();
      const student = st.students.find((x) => x.id === studentId);
      const targetBus = st.buses.find((b) => b.id === targetBusId);
      if (!student || !targetBus) return { ok: false, error: 'Student or target bus not found.' };
      if (targetBus.status === 'maintenance') return { ok: false, error: 'Target bus is in maintenance.' };
      const avail = getAvailableSeats(targetBus.occupiedSeats, targetBus.capacity, targetBus.unavailableSeats);
      if (avail <= 0) return { ok: false, error: `${targetBus.number} is at capacity. Assignment blocked.` };

      const fromBusId = student.assignedBusId;
      commit((s) => ({
        students: s.students.map((x) =>
          x.id === studentId ? { ...x, assignedBusId: targetBusId, assignedRouteId: targetBus.routeId } : x
        ),
        buses: s.buses.map((b) => {
          if (b.id === fromBusId) {
            const occ = Math.max(0, b.occupiedSeats - 1);
            const u = { ...b, occupiedSeats: occ, seatLayout: syncSeatLayoutToOccupancy(b.seatLayout, occ, b.unavailableSeats) };
            return { ...u, status: syncBusStatusFromOccupancy(u) };
          }
          if (b.id === targetBusId) {
            const occ = Math.min(b.capacity - b.unavailableSeats, b.occupiedSeats + 1);
            const u = { ...b, occupiedSeats: occ, seatLayout: syncSeatLayoutToOccupancy(b.seatLayout, occ, b.unavailableSeats) };
            return { ...u, status: syncBusStatusFromOccupancy(u) };
          }
          return b;
        }),
        notifications: [
          makeNotification({
            type: 'transfer_assigned',
            title: `Bus reassigned to ${targetBus.number}`,
            message: `${student.name} moved to ${targetBus.number}.`,
            targetRoles: ['student', 'driver', 'admin'],
            busId: targetBusId,
            studentId,
          }),
          ...s.notifications,
        ],
      }));
      return { ok: true };
    },

    approveTransfer: (transferId) => {
      const tr = get().transferRequests.find((t) => t.id === transferId && t.status === 'pending');
      if (!tr) return { ok: false, error: 'Transfer request not found or already processed.' };
      const res = get().reassignStudent(tr.studentId, tr.toBusId);
      if (!res.ok) return res;
      commit((s) => ({
        transferRequests: s.transferRequests.map((t) =>
          t.id === transferId ? { ...t, status: 'approved', resolvedAt: new Date().toISOString() } : t
        ),
      }));
      get().pushToast({ title: 'Transfer approved', description: 'Student assignment and occupancy updated.', variant: 'success' });
      return { ok: true };
    },

    rejectTransfer: (transferId) => {
      commit((s) => ({
        transferRequests: s.transferRequests.map((t) =>
          t.id === transferId ? { ...t, status: 'rejected', resolvedAt: new Date().toISOString() } : t
        ),
      }));
      get().pushToast({ title: 'Transfer rejected', variant: 'info' });
    },

    redistributeOvercrowded: (fromBusId, toBusId, count) => {
      const st = get();
      const from = st.buses.find((b) => b.id === fromBusId);
      const to = st.buses.find((b) => b.id === toBusId);
      if (!from || !to || from.id === to.id) return { ok: false, message: 'Select two distinct buses.' };
      const avail = getAvailableSeats(to.occupiedSeats, to.capacity, to.unavailableSeats);
      const movable = Math.min(count, avail, from.occupiedSeats);
      if (movable <= 0) return { ok: false, message: 'No eligible seats available on target bus.' };

      const candidates = st.students.filter((x) => x.assignedBusId === fromBusId).slice(0, movable).map((x) => x.id);
      commit((s) => ({
        students: s.students.map((x) =>
          candidates.includes(x.id) ? { ...x, assignedBusId: toBusId, assignedRouteId: to.routeId } : x
        ),
        buses: s.buses.map((b) => {
          if (b.id === fromBusId) {
            const occ = Math.max(0, b.occupiedSeats - movable);
            const u = { ...b, occupiedSeats: occ, seatLayout: syncSeatLayoutToOccupancy(b.seatLayout, occ, b.unavailableSeats) };
            return { ...u, status: syncBusStatusFromOccupancy(u) };
          }
          if (b.id === toBusId) {
            const occ = Math.min(b.capacity - b.unavailableSeats, b.occupiedSeats + movable);
            const u = { ...b, occupiedSeats: occ, seatLayout: syncSeatLayoutToOccupancy(b.seatLayout, occ, b.unavailableSeats) };
            return { ...u, status: syncBusStatusFromOccupancy(u) };
          }
          return b;
        }),
        notifications: [
          makeNotification({
            type: 'transfer_assigned',
            title: `Load balanced: ${from.number} → ${to.number}`,
            message: `${movable} students redistributed to ease overcrowding.`,
            targetRoles: ['admin', 'driver', 'student'],
          }),
          ...s.notifications,
        ],
      }));
      get().pushToast({ title: 'Students redistributed', description: `Moved ${movable} from ${from.number} to ${to.number}.`, variant: 'success' });
      return { ok: true, message: `Moved ${movable} students successfully.` };
    },

    // Incidents & feedback
    updateIncidentStatus: (incidentId, status) =>
      commit((s) => ({
        incidents: s.incidents.map((inc) =>
          inc.id === incidentId ? { ...inc, status, updatedAt: new Date().toISOString() } : inc
        ),
      })),

    assignReplacementBus: (incidentId, replacementBusId) => {
      const bus = get().buses.find((b) => b.id === replacementBusId);
      if (!bus) return;
      commit((s) => ({
        incidents: s.incidents.map((inc) =>
          inc.id === incidentId
            ? { ...inc, replacementBusId, status: 'in_progress', updatedAt: new Date().toISOString() }
            : inc
        ),
        notifications: [
          makeNotification({
            type: 'transfer_assigned',
            title: `Replacement bus ${bus.number} dispatched`,
            message: `Assigned to handle active incident #${incidentId.slice(-4)}.`,
            targetRoles: ['student', 'driver', 'admin'],
            busId: replacementBusId,
          }),
          ...s.notifications,
        ],
      }));
      get().pushToast({ title: `Dispatched ${bus.number}`, description: 'Replacement linked to incident.', variant: 'success' });
    },

    notifyIncidentStudents: (incidentId) => {
      const inc = get().incidents.find((i) => i.id === incidentId);
      if (!inc) return;
      commit((s) => ({
        incidents: s.incidents.map((i) =>
          i.id === incidentId ? { ...i, affectedStudentsNotified: true, updatedAt: new Date().toISOString() } : i
        ),
        notifications: [
          makeNotification({
            type: inc.type === 'emergency_sos' || inc.type === 'driver_emergency' ? 'emergency' : 'delay',
            title: `Advisory: ${inc.title}`,
            message: inc.description,
            targetRoles: ['student', 'driver'],
            busId: inc.busId,
          }),
          ...s.notifications,
        ],
      }));
      get().pushToast({ title: 'Students notified', description: 'Simulated alert broadcast pushed.', variant: 'info' });
    },

    updateFeedbackStatus: (feedbackId, status) =>
      commit((s) => ({
        feedback: s.feedback.map((f) => (f.id === feedbackId ? { ...f, status } : f)),
      })),
  };
});

export function getIncidentMapCoords(incidents: Incident[]) {
  return incidents.filter((i) => i.status !== 'resolved');
}
