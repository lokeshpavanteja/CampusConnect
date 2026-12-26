import { beforeEach, describe, expect, it } from 'vitest';
import { STORAGE_KEY } from '../data/seed';
import { useAppStore } from '../store/useAppStore';

describe('CampusConnect Store & Cross-Role Synchronization', () => {
  beforeEach(() => {
    localStorage.clear();
    useAppStore.getState().resetDemo();
  });

  it('seeds realistic dataset (10 buses, 8 routes, 40 stops, 10 drivers, 300 students, 30 days history)', () => {
    const s = useAppStore.getState();
    expect(s.buses.length).toBe(10);
    expect(s.routes.length).toBe(8);
    expect(s.routes.reduce((a, r) => a + r.stops.length, 0)).toBe(40);
    expect(s.drivers.length).toBe(10);
    expect(s.students.length).toBe(300);
    expect(s.history.length).toBe(30);
    expect(s.buses.filter((b) => b.status === 'maintenance').length).toBe(1);
  });

  it('reserves available seat, blocks duplicate reservations, and allows cancellation', () => {
    const bus1 = useAppStore.getState().buses.find((b) => b.id === 'bus-1')!;
    const availSeat = bus1.seatLayout.find((x) => x.status === 'available')!;
    const initialOcc = bus1.occupiedSeats;

    const first = useAppStore.getState().reserveSeat('student-1', 'bus-1', availSeat.seatNumber);
    expect(first.ok).toBe(true);
    expect(useAppStore.getState().buses.find((b) => b.id === 'bus-1')!.occupiedSeats).toBe(initialOcc + 1);

    // Duplicate reservation blocked
    const secondSeat = useAppStore.getState().buses.find((b) => b.id === 'bus-1')!.seatLayout.find((x) => x.status === 'available')!;
    const dup = useAppStore.getState().reserveSeat('student-1', 'bus-1', secondSeat.seatNumber);
    expect(dup.ok).toBe(false);

    // Cancel frees seat
    const resId = useAppStore.getState().reservations.find((r) => r.studentId === 'student-1' && r.status === 'active')!.id;
    useAppStore.getState().cancelReservation(resId);
    expect(useAppStore.getState().buses.find((b) => b.id === 'bus-1')!.occupiedSeats).toBe(initialOcc);
  });

  it('prevents driver passenger counts from becoming negative or exceeding capacity', () => {
    const bus = useAppStore.getState().buses.find((b) => b.id === 'bus-5')!;
    const usable = bus.capacity - bus.unavailableSeats;

    const overRes = useAppStore.getState().driverRecordBoarding('bus-5', usable + 5);
    expect(overRes.ok).toBe(false);

    const negRes = useAppStore.getState().driverRecordExit('bus-5', bus.occupiedSeats + 5);
    expect(negRes.ok).toBe(false);
  });

  it('approves student transfer request and updates both buses and student assignment', () => {
    const beforeFrom = useAppStore.getState().buses.find((b) => b.id === 'bus-1')!.occupiedSeats;
    const beforeTo = useAppStore.getState().buses.find((b) => b.id === 'bus-9')!.occupiedSeats;

    const req = useAppStore.getState().requestTransfer('student-1', 'bus-9', 'Test transfer');
    expect(req.ok).toBe(true);

    const tr = useAppStore.getState().transferRequests.find((t) => t.studentId === 'student-1' && t.status === 'pending')!;
    const appRes = useAppStore.getState().approveTransfer(tr.id);
    expect(appRes.ok).toBe(true);

    expect(useAppStore.getState().students.find((x) => x.id === 'student-1')!.assignedBusId).toBe('bus-9');
    expect(useAppStore.getState().buses.find((b) => b.id === 'bus-1')!.occupiedSeats).toBe(beforeFrom - 1);
    expect(useAppStore.getState().buses.find((b) => b.id === 'bus-9')!.occupiedSeats).toBe(beforeTo + 1);
  });

  it('moves simulated bus markers on tick and persists to LocalStorage', () => {
    const before = useAppStore.getState().buses[0].routeProgress;
    useAppStore.getState().tickSimulation();
    const after = useAppStore.getState().buses[0].routeProgress;
    expect(after).toBeGreaterThan(before);

    const raw = localStorage.getItem(STORAGE_KEY);
    expect(raw).toBeTruthy();
    expect(JSON.parse(raw!).buses[0].routeProgress).toBeCloseTo(after, 4);
  });

  it('runs breakdown and emergency SOS scenarios updating incidents and notifications', () => {
    useAppStore.getState().runScenario('breakdown');
    expect(useAppStore.getState().buses.find((b) => b.id === 'bus-1')!.status).toBe('breakdown');
    expect(useAppStore.getState().incidents.some((i) => i.type === 'breakdown')).toBe(true);

    useAppStore.getState().runScenario('student_sos');
    expect(useAppStore.getState().incidents.some((i) => i.type === 'emergency_sos')).toBe(true);
  });

  it('handles corrupted LocalStorage gracefully without crashing', () => {
    localStorage.setItem(STORAGE_KEY, '{corrupted_json!!!');
    useAppStore.getState().hydrateFromStorage();
    expect(useAppStore.getState().buses.length).toBe(10);
  });

  it('does not double-count reserved students during simulated QR boarding verification', () => {
    const bus = useAppStore.getState().buses.find((b) => b.id === 'bus-1')!;
    const availSeat = bus.seatLayout.find((s) => s.status === 'available')!;
    const initialOcc = bus.occupiedSeats;

    const r = useAppStore.getState().reserveSeat('student-1', 'bus-1', availSeat.seatNumber);
    expect(r.ok).toBe(true);
    expect(useAppStore.getState().buses.find((b) => b.id === 'bus-1')!.occupiedSeats).toBe(initialOcc + 1);

    const qr = useAppStore.getState().driverVerifyQRBoarding('bus-1', '25B11CS001');
    expect(qr.ok).toBe(true);
    // Should still be initialOcc + 1 (not +2!)
    expect(useAppStore.getState().buses.find((b) => b.id === 'bus-1')!.occupiedSeats).toBe(initialOcc + 1);
  });

  it('keeps seatLayout synchronized with occupiedSeats on student reassignment and maintenance toggle', () => {
    useAppStore.getState().reassignStudent('student-1', 'bus-9');
    const b1 = useAppStore.getState().buses.find((b) => b.id === 'bus-1')!;
    const b9 = useAppStore.getState().buses.find((b) => b.id === 'bus-9')!;
    const b1Filled = b1.seatLayout.filter((s) => s.status === 'occupied' || s.status === 'reserved').length;
    const b9Filled = b9.seatLayout.filter((s) => s.status === 'occupied' || s.status === 'reserved').length;
    expect(b1Filled).toBe(b1.occupiedSeats);
    expect(b9Filled).toBe(b9.occupiedSeats);

    useAppStore.getState().updateBus('bus-5', { status: 'maintenance' });
    const b5Maint = useAppStore.getState().buses.find((b) => b.id === 'bus-5')!;
    expect(b5Maint.unavailableSeats).toBe(b5Maint.capacity);
    expect(b5Maint.occupiedSeats).toBe(0);

    useAppStore.getState().updateBus('bus-5', { status: 'running' });
    const b5Active = useAppStore.getState().buses.find((b) => b.id === 'bus-5')!;
    expect(b5Active.unavailableSeats).toBeLessThan(b5Active.capacity);
  });

  it('resets route progress when restarting a completed trip', () => {
    useAppStore.getState().driverEndTrip('bus-2');
    expect(useAppStore.getState().buses.find((b) => b.id === 'bus-2')!.routeProgress).toBe(1);
    useAppStore.getState().driverStartTrip('bus-2');
    expect(useAppStore.getState().buses.find((b) => b.id === 'bus-2')!.routeProgress).toBe(0);
    expect(useAppStore.getState().buses.find((b) => b.id === 'bus-2')!.currentStopIndex).toBe(0);
  });
});
