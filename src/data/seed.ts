import { BRANDING } from '../config/branding';
import type {
  AppNotification,
  Bus,
  DailyHistoryRecord,
  Driver,
  Incident,
  PersistedState,
  Route,
  SeatMapItem,
  Stop,
  Student,
  StudentFeedback,
  TransferRequest,
} from '../types';
import { getRouteTotalDistanceKm, interpolateAlongStops } from '../utils/geo';

export const STORAGE_KEY = 'campusconnect_state_v1';
export const STATE_VERSION = 2;

// Deterministic pseudo-random helper so seeds are reproducible
function createRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeSeatLayout(
  capacity: number,
  occupiedCount: number,
  unavailableCount: number,
  rng: () => number,
  reservedSeat?: { seatNumber: number; studentId: string }
): SeatMapItem[] {
  const cols = 4; // 2 + aisle + 2 layout
  const seats: SeatMapItem[] = [];
  for (let i = 1; i <= capacity; i++) {
    seats.push({
      seatNumber: i,
      row: Math.ceil(i / cols),
      col: ((i - 1) % cols) + 1,
      status: 'available',
    });
  }

  // Mark rear/selected seats unavailable
  for (let i = 0; i < unavailableCount && i < seats.length; i++) {
    seats[seats.length - 1 - i].status = 'unavailable';
  }

  // Mark reserved seat if specified
  if (reservedSeat) {
    const target = seats.find((s) => s.seatNumber === reservedSeat.seatNumber && s.status === 'available');
    if (target) {
      target.status = 'reserved';
      target.reservedByStudentId = reservedSeat.studentId;
    }
  }

  // Fill occupied seats deterministically from front with light variation
  let left = occupiedCount;
  for (let i = 0; i < seats.length && left > 0; i++) {
    if (seats[i].status === 'available') {
      if (rng() < 0.85 || seats.length - i <= left + 2) {
        seats[i].status = 'occupied';
        left--;
      }
    }
  }
  for (let i = 0; i < seats.length && left > 0; i++) {
    if (seats[i].status === 'available') {
      seats[i].status = 'occupied';
      left--;
    }
  }
  return seats;
}

const CAMPUS_STOP = (routeCode: string, morning: string, evening: string): Stop => ({
  id: `${routeCode}-stop-5`,
  name: BRANDING.campusLabel,
  lat: BRANDING.campusCoords[0],
  lng: BRANDING.campusCoords[1],
  order: 4,
  isMandatory: true,
  isCampus: true,
  scheduledMorningTime: morning,
  scheduledEveningTime: evening,
  expectedBoarding: 0,
  expectedAlighting: 42,
});

function buildRoutes(): Route[] {
  const raw: Omit<Route, 'distanceKm' | 'originalDistanceKm'>[] = [
    {
      id: 'route-1',
      code: 'R1',
      name: 'Kakinada Express',
      corridor: 'Kakinada → Surampalem',
      color: '#0284c7',
      estimatedDurationMin: 48,
      morningDeparture: '07:45 AM',
      eveningDeparture: '04:45 PM',
      fuelBaselineLiters: 9.2,
      active: true,
      stops: [
        { id: 'R1-stop-1', name: 'Kakinada Main Town', lat: 16.9604, lng: 82.2381, order: 0, isMandatory: true, scheduledMorningTime: '07:45 AM', scheduledEveningTime: '05:35 PM', expectedBoarding: 14, expectedAlighting: 0 },
        { id: 'R1-stop-2', name: 'Bhanugudi Junction', lat: 16.9891, lng: 82.2475, order: 1, isMandatory: false, scheduledMorningTime: '07:55 AM', scheduledEveningTime: '05:22 PM', expectedBoarding: 12, expectedAlighting: 0 },
        { id: 'R1-stop-3', name: 'Sarpavaram Junction', lat: 17.0182, lng: 82.2121, order: 2, isMandatory: false, scheduledMorningTime: '08:08 AM', scheduledEveningTime: '05:09 PM', expectedBoarding: 10, expectedAlighting: 1 },
        { id: 'R1-stop-4', name: 'Vadlamuru Cross', lat: 17.0558, lng: 82.1384, order: 3, isMandatory: false, scheduledMorningTime: '08:20 AM', scheduledEveningTime: '04:57 PM', expectedBoarding: 9, expectedAlighting: 1 },
        CAMPUS_STOP('R1', '08:33 AM', '04:45 PM'),
      ],
    },
    {
      id: 'route-2',
      code: 'R2',
      name: 'Samalkot Link',
      corridor: 'Samalkot → Surampalem',
      color: '#10b981',
      estimatedDurationMin: 34,
      morningDeparture: '08:00 AM',
      eveningDeparture: '04:45 PM',
      fuelBaselineLiters: 6.1,
      active: true,
      stops: [
        { id: 'R2-stop-1', name: 'Samalkot Railway Station', lat: 17.0531, lng: 82.1763, order: 0, isMandatory: true, scheduledMorningTime: '08:00 AM', scheduledEveningTime: '05:20 PM', expectedBoarding: 13, expectedAlighting: 0 },
        { id: 'R2-stop-2', name: 'ADB Road Circle', lat: 17.0439, lng: 82.1541, order: 1, isMandatory: false, scheduledMorningTime: '08:09 AM', scheduledEveningTime: '05:10 PM', expectedBoarding: 10, expectedAlighting: 0 },
        { id: 'R2-stop-3', name: 'Biccavolu Turn', lat: 17.0609, lng: 82.1265, order: 2, isMandatory: false, scheduledMorningTime: '08:17 AM', scheduledEveningTime: '05:02 PM', expectedBoarding: 8, expectedAlighting: 0 },
        { id: 'R2-stop-4', name: 'Rajanagaram Bypass East', lat: 17.0785, lng: 82.0942, order: 3, isMandatory: false, scheduledMorningTime: '08:26 AM', scheduledEveningTime: '04:53 PM', expectedBoarding: 7, expectedAlighting: 1 },
        CAMPUS_STOP('R2', '08:34 AM', '04:45 PM'),
      ],
    },
    {
      id: 'route-3',
      code: 'R3',
      name: 'Pithapuram Corridor',
      corridor: 'Pithapuram → Surampalem',
      color: '#8b5cf6',
      estimatedDurationMin: 46,
      morningDeparture: '07:45 AM',
      eveningDeparture: '04:45 PM',
      fuelBaselineLiters: 8.6,
      active: true,
      stops: [
        { id: 'R3-stop-1', name: 'Pithapuram Bus Stand', lat: 17.1165, lng: 82.2533, order: 0, isMandatory: true, scheduledMorningTime: '07:45 AM', scheduledEveningTime: '05:32 PM', expectedBoarding: 15, expectedAlighting: 0 },
        { id: 'R3-stop-2', name: 'Gollaprolu Center', lat: 17.1432, lng: 82.2261, order: 1, isMandatory: false, scheduledMorningTime: '07:57 AM', scheduledEveningTime: '05:19 PM', expectedBoarding: 11, expectedAlighting: 0 },
        { id: 'R3-stop-3', name: 'Kirlampudi Checkpost', lat: 17.1298, lng: 82.1652, order: 2, isMandatory: false, scheduledMorningTime: '08:09 AM', scheduledEveningTime: '05:07 PM', expectedBoarding: 9, expectedAlighting: 0 },
        { id: 'R3-stop-4', name: 'Gandepalli Cross', lat: 17.1105, lng: 82.1045, order: 3, isMandatory: false, scheduledMorningTime: '08:21 AM', scheduledEveningTime: '04:55 PM', expectedBoarding: 12, expectedAlighting: 0 },
        CAMPUS_STOP('R3', '08:31 AM', '04:45 PM'),
      ],
    },
    {
      id: 'route-4',
      code: 'R4',
      name: 'Rajahmundry Highway',
      corridor: 'Rajahmundry → Surampalem',
      color: '#f59e0b',
      estimatedDurationMin: 56,
      morningDeparture: '07:35 AM',
      eveningDeparture: '04:45 PM',
      fuelBaselineLiters: 11.4,
      active: true,
      stops: [
        { id: 'R4-stop-1', name: 'Rajahmundry Kotipalli', lat: 17.0005, lng: 81.8040, order: 0, isMandatory: true, scheduledMorningTime: '07:35 AM', scheduledEveningTime: '05:42 PM', expectedBoarding: 18, expectedAlighting: 0 },
        { id: 'R4-stop-2', name: 'Danavaipeta Circle', lat: 17.0124, lng: 81.8398, order: 1, isMandatory: false, scheduledMorningTime: '07:47 AM', scheduledEveningTime: '05:29 PM', expectedBoarding: 14, expectedAlighting: 0 },
        { id: 'R4-stop-3', name: 'Morampudi Junction', lat: 17.0315, lng: 81.8942, order: 2, isMandatory: false, scheduledMorningTime: '08:01 AM', scheduledEveningTime: '05:14 PM', expectedBoarding: 12, expectedAlighting: 0 },
        { id: 'R4-stop-4', name: 'Rajanagaram Town', lat: 17.0642, lng: 81.9765, order: 3, isMandatory: false, scheduledMorningTime: '08:17 AM', scheduledEveningTime: '04:58 PM', expectedBoarding: 9, expectedAlighting: 1 },
        CAMPUS_STOP('R4', '08:31 AM', '04:45 PM'),
      ],
    },
    {
      id: 'route-5',
      code: 'R5',
      name: 'Peddapuram Shuttle',
      corridor: 'Peddapuram → Surampalem',
      color: '#06b6d4',
      estimatedDurationMin: 28,
      morningDeparture: '08:05 AM',
      eveningDeparture: '04:45 PM',
      fuelBaselineLiters: 4.8,
      active: true,
      stops: [
        { id: 'R5-stop-1', name: 'Peddapuram Clock Tower', lat: 17.0786, lng: 82.1381, order: 0, isMandatory: true, scheduledMorningTime: '08:05 AM', scheduledEveningTime: '05:15 PM', expectedBoarding: 11, expectedAlighting: 0 },
        { id: 'R5-stop-2', name: 'Jaggampeta Road Turn', lat: 17.1012, lng: 82.1264, order: 1, isMandatory: false, scheduledMorningTime: '08:12 AM', scheduledEveningTime: '05:06 PM', expectedBoarding: 9, expectedAlighting: 0 },
        { id: 'R5-stop-3', name: 'Kandrakota Gate', lat: 17.0938, lng: 82.1048, order: 2, isMandatory: false, scheduledMorningTime: '08:19 AM', scheduledEveningTime: '04:58 PM', expectedBoarding: 8, expectedAlighting: 0 },
        { id: 'R5-stop-4', name: 'Surampalem East Gate', lat: 17.0862, lng: 82.0825, order: 3, isMandatory: false, scheduledMorningTime: '08:26 AM', scheduledEveningTime: '04:51 PM', expectedBoarding: 6, expectedAlighting: 0 },
        CAMPUS_STOP('R5', '08:33 AM', '04:45 PM'),
      ],
    },
    {
      id: 'route-6',
      code: 'R6',
      name: 'Anaparthi Feeder',
      corridor: 'Anaparthi → Surampalem',
      color: '#ec4899',
      estimatedDurationMin: 42,
      morningDeparture: '07:50 AM',
      eveningDeparture: '04:45 PM',
      fuelBaselineLiters: 7.4,
      active: true,
      stops: [
        { id: 'R6-stop-1', name: 'Anaparthi Main Road', lat: 16.9428, lng: 81.9585, order: 0, isMandatory: true, scheduledMorningTime: '07:50 AM', scheduledEveningTime: '05:30 PM', expectedBoarding: 12, expectedAlighting: 0 },
        { id: 'R6-stop-2', name: 'Balabhadrapuram', lat: 16.9812, lng: 81.9912, order: 1, isMandatory: false, scheduledMorningTime: '08:01 AM', scheduledEveningTime: '05:18 PM', expectedBoarding: 10, expectedAlighting: 0 },
        { id: 'R6-stop-3', name: 'Ramavaram Junction', lat: 17.0158, lng: 82.0221, order: 2, isMandatory: false, scheduledMorningTime: '08:12 AM', scheduledEveningTime: '05:06 PM', expectedBoarding: 9, expectedAlighting: 0 },
        { id: 'R6-stop-4', name: 'Surya Rao Peta', lat: 17.0564, lng: 82.0491, order: 3, isMandatory: false, scheduledMorningTime: '08:22 AM', scheduledEveningTime: '04:56 PM', expectedBoarding: 7, expectedAlighting: 0 },
        CAMPUS_STOP('R6', '08:32 AM', '04:45 PM'),
      ],
    },
    {
      id: 'route-7',
      code: 'R7',
      name: 'Jaggampeta Loop',
      corridor: 'Jaggampeta → Surampalem',
      color: '#14b8a6',
      estimatedDurationMin: 38,
      morningDeparture: '07:55 AM',
      eveningDeparture: '04:45 PM',
      fuelBaselineLiters: 6.9,
      active: true,
      stops: [
        { id: 'R7-stop-1', name: 'Jaggampeta Center', lat: 17.1695, lng: 82.0531, order: 0, isMandatory: true, scheduledMorningTime: '07:55 AM', scheduledEveningTime: '05:24 PM', expectedBoarding: 12, expectedAlighting: 0 },
        { id: 'R7-stop-2', name: 'Katravulapalli', lat: 17.1394, lng: 82.0785, order: 1, isMandatory: false, scheduledMorningTime: '08:05 AM', scheduledEveningTime: '05:14 PM', expectedBoarding: 10, expectedAlighting: 0 },
        { id: 'R7-stop-3', name: 'Singampalli Cross', lat: 17.1525, lng: 82.0218, order: 2, isMandatory: false, scheduledMorningTime: '08:14 AM', scheduledEveningTime: '05:05 PM', expectedBoarding: 8, expectedAlighting: 0 },
        { id: 'R7-stop-4', name: 'Surampalem North Arc', lat: 17.1142, lng: 82.0492, order: 3, isMandatory: false, scheduledMorningTime: '08:24 AM', scheduledEveningTime: '04:54 PM', expectedBoarding: 7, expectedAlighting: 0 },
        CAMPUS_STOP('R7', '08:33 AM', '04:45 PM'),
      ],
    },
    {
      id: 'route-8',
      code: 'R8',
      name: 'Yeleswaram Connector',
      corridor: 'Yeleswaram → Surampalem',
      color: '#6366f1',
      estimatedDurationMin: 52,
      morningDeparture: '07:40 AM',
      eveningDeparture: '04:45 PM',
      fuelBaselineLiters: 9.8,
      active: true,
      stops: [
        { id: 'R8-stop-1', name: 'Yeleswaram Bus Depot', lat: 17.2798, lng: 82.1032, order: 0, isMandatory: true, scheduledMorningTime: '07:40 AM', scheduledEveningTime: '05:38 PM', expectedBoarding: 11, expectedAlighting: 0 },
        { id: 'R8-stop-2', name: 'Prathipadu Highway', lat: 17.2328, lng: 82.1895, order: 1, isMandatory: false, scheduledMorningTime: '07:56 AM', scheduledEveningTime: '05:22 PM', expectedBoarding: 9, expectedAlighting: 0 },
        { id: 'R8-stop-3', name: 'Lingampalli Turn', lat: 17.1812, lng: 82.1415, order: 2, isMandatory: false, scheduledMorningTime: '08:09 AM', scheduledEveningTime: '05:09 PM', expectedBoarding: 8, expectedAlighting: 0 },
        { id: 'R8-stop-4', name: 'Mallam Crossroad', lat: 17.1292, lng: 82.1095, order: 3, isMandatory: false, scheduledMorningTime: '08:21 AM', scheduledEveningTime: '04:57 PM', expectedBoarding: 6, expectedAlighting: 0 },
        CAMPUS_STOP('R8', '08:32 AM', '04:45 PM'),
      ],
    },
  ];

  return raw.map((r) => {
    const distanceKm = getRouteTotalDistanceKm(r.stops);
    return {
      ...r,
      distanceKm,
      originalDistanceKm: distanceKm,
    };
  });
}

function buildDrivers(): Driver[] {
  const names = [
    'Ramesh Naidu (Demo)',
    'Srinivas Rao (Demo)',
    'Venkatesh Babu (Demo)',
    'Satish Kumar (Demo)',
    'Prakash Reddy (Demo)',
    'Nageswara Rao (Demo)',
    'Murali Krishna (Demo)',
    'Subba Rao (Demo)',
    'Harish Varma (Demo)',
    'Kiran Raju (Demo)',
  ];
  return names.map((name, idx) => ({
    id: `driver-${idx + 1}`,
    name,
    employeeCode: `DRV-${101 + idx}`,
    phone: `+91 90000 001${idx.toString().padStart(2, '0')}`,
    licenseNo: `AP05-DEMO-${2020 + idx}`,
    experienceYears: 4 + (idx % 10),
    rating: Number((4.2 + ((idx * 3) % 8) * 0.1).toFixed(1)),
    assignedBusId: `bus-${idx + 1}`,
    shift: idx % 5 === 0 ? 'Morning' : 'Morning & Evening',
  }));
}

function buildBuses(routes: Route[], rng: () => number): Bus[] {
  const specs: Array<{
    id: string;
    number: string;
    reg: string;
    routeId: string;
    driverId: string | null;
    capacity: number;
    occupied: number;
    unavailable: number;
    status: Bus['status'];
    tripState: Bus['tripState'];
    progress: number;
    speed: number;
    delay: number;
    eff: number;
  }> = [
    { id: 'bus-1', number: 'CC-01', reg: 'AP 05 CC 1001', routeId: 'route-1', driverId: 'driver-1', capacity: 50, occupied: 38, unavailable: 2, status: 'running', tripState: 'in_progress', progress: 0.34, speed: 38, delay: 0, eff: 4.5 },
    { id: 'bus-2', number: 'CC-02', reg: 'AP 05 CC 1002', routeId: 'route-2', driverId: 'driver-2', capacity: 45, occupied: 29, unavailable: 1, status: 'running', tripState: 'in_progress', progress: 0.48, speed: 41, delay: 0, eff: 4.8 },
    { id: 'bus-3', number: 'CC-03', reg: 'AP 05 CC 1003', routeId: 'route-3', driverId: 'driver-3', capacity: 50, occupied: 46, unavailable: 2, status: 'overcrowded', tripState: 'in_progress', progress: 0.56, speed: 32, delay: 5, eff: 4.1 },
    { id: 'bus-4', number: 'CC-04', reg: 'AP 05 CC 1004', routeId: 'route-4', driverId: 'driver-4', capacity: 55, occupied: 49, unavailable: 1, status: 'delayed', tripState: 'in_progress', progress: 0.28, speed: 24, delay: 11, eff: 4.2 },
    { id: 'bus-5', number: 'CC-05', reg: 'AP 05 CC 1005', routeId: 'route-5', driverId: 'driver-5', capacity: 40, occupied: 22, unavailable: 1, status: 'running', tripState: 'in_progress', progress: 0.62, speed: 36, delay: 0, eff: 5.1 },
    { id: 'bus-6', number: 'CC-06', reg: 'AP 05 CC 1006', routeId: 'route-6', driverId: 'driver-6', capacity: 45, occupied: 31, unavailable: 2, status: 'running', tripState: 'in_progress', progress: 0.42, speed: 39, delay: 2, eff: 4.6 },
    { id: 'bus-7', number: 'CC-07', reg: 'AP 05 CC 1007', routeId: 'route-7', driverId: 'driver-7', capacity: 45, occupied: 27, unavailable: 1, status: 'running', tripState: 'in_progress', progress: 0.51, speed: 37, delay: 0, eff: 4.7 },
    { id: 'bus-8', number: 'CC-08', reg: 'AP 05 CC 1008', routeId: 'route-8', driverId: 'driver-8', capacity: 50, occupied: 34, unavailable: 2, status: 'delayed', tripState: 'in_progress', progress: 0.31, speed: 26, delay: 8, eff: 4.3 },
    { id: 'bus-9', number: 'CC-09', reg: 'AP 05 CC 1009', routeId: 'route-1', driverId: 'driver-9', capacity: 45, occupied: 18, unavailable: 1, status: 'running', tripState: 'in_progress', progress: 0.22, speed: 40, delay: 0, eff: 4.9 },
    { id: 'bus-10', number: 'CC-10', reg: 'AP 05 CC 1010', routeId: 'route-2', driverId: 'driver-10', capacity: 45, occupied: 0, unavailable: 45, status: 'maintenance', tripState: 'not_started', progress: 0.0, speed: 0, delay: 0, eff: 4.6 },
  ];

  const now = new Date().toISOString();

  return specs.map((sp) => {
    const route = routes.find((r) => r.id === sp.routeId) ?? routes[0];
    const pos = interpolateAlongStops(route.stops, sp.progress);
    const seatLayout = makeSeatLayout(sp.capacity, sp.occupied, sp.unavailable, rng);
    return {
      id: sp.id,
      number: sp.number,
      registrationNo: sp.reg,
      routeId: sp.routeId,
      driverId: sp.driverId,
      capacity: sp.capacity,
      occupiedSeats: sp.occupied,
      unavailableSeats: sp.unavailable,
      status: sp.status,
      tripState: sp.tripState,
      currentLat: pos.lat,
      currentLng: pos.lng,
      headingDeg: pos.headingDeg,
      speedKmh: sp.speed,
      currentStopIndex: pos.currentStopIndex,
      routeProgress: sp.progress,
      delayMinutes: sp.delay,
      lastUpdated: now,
      direction: 'to_campus',
      fuelEfficiencyKmPerL: sp.eff,
      seatLayout,
    };
  });
}

function buildStudents(buses: Bus[], routes: Route[], rng: () => number): Student[] {
  const firstNames = [
    'Aarav', 'Ananya', 'Karthik', 'Divya', 'Sai', 'Lakshmi', 'Vamsi', 'Sneha', 'Rohith', 'Pooja',
    'Chaitanya', 'Bhavya', 'Teja', 'Harika', 'Manoj', 'Swathi', 'Nikhil', 'Keerthi', 'Pranav', 'Roshni',
    'Surya', 'Pavani', 'Akhil', 'Mounika', 'Vikram', 'Deepika', 'Arjun', 'Sindhu', 'Tarun', 'Nandini',
  ];
  const lastNames = [
    'Reddy', 'Rao', 'Naidu', 'Sharma', 'Varma', 'Chowdary', 'Kumar', 'Devi', 'Prasad', 'Murthy',
  ];
  const departments = ['CSE', 'ECE', 'MECH', 'CIVIL', 'EEE'];
  const codes = ['CS', 'EC', 'ME', 'CI', 'EE'];

  const activeBuses = buses.filter((b) => b.status !== 'maintenance');
  const students: Student[] = [];

  for (let i = 0; i < 300; i++) {
    // Make student-1 deterministic for demo clarity (on CC-01 / Kakinada Express)
    if (i === 0) {
      students.push({
        id: 'student-1',
        rollNo: '25B11CS001',
        name: 'Ananya Reddy (Demo)',
        department: 'CSE',
        year: 2,
        assignedBusId: 'bus-1',
        assignedRouteId: 'route-1',
        boardingStopId: 'R1-stop-2',
        phone: '+91 90001 00001',
      });
      continue;
    }
    if (i === 1) {
      students.push({
        id: 'student-2',
        rollNo: '25B11EC001',
        name: 'Karthik Naidu (Demo)',
        department: 'ECE',
        year: 2,
        assignedBusId: 'bus-3',
        assignedRouteId: 'route-3',
        boardingStopId: 'R3-stop-2',
        phone: '+91 90001 00002',
      });
      continue;
    }

    const bus = activeBuses[i % activeBuses.length];
    const route = routes.find((r) => r.id === bus.routeId) ?? routes[0];
    const boardingStops = route.stops.filter((s) => !s.isCampus);
    const stop = boardingStops[Math.floor(rng() * boardingStops.length)] ?? route.stops[0];
    const fname = firstNames[i % firstNames.length];
    const lname = lastNames[Math.floor(rng() * lastNames.length)];
    const dept = departments[i % departments.length];
    const year = 2;
    students.push({
      id: `student-${i + 1}`,
      rollNo: `25B11${codes[i % 5]}${String(Math.floor(i / 5) + 1).padStart(3, '0')}`,
      name: `${fname} ${lname}`,
      department: dept,
      year,
      assignedBusId: bus.id,
      assignedRouteId: route.id,
      boardingStopId: stop.id,
      phone: `+91 90001 ${String(10000 + i)}`,
    });
  }

  return students;
}

function buildHistory(rng: () => number): DailyHistoryRecord[] {
  const records: DailyHistoryRecord[] = [];
  const baseDate = new Date();
  for (let i = 29; i >= 0; i--) {
    const d = new Date(baseDate);
    d.setDate(baseDate.getDate() - i);
    const isWeekend = d.getDay() === 0 || d.getDay() === 6;
    const totalPassengers = isWeekend
      ? Math.round(110 + rng() * 60)
      : Math.round(480 + rng() * 140);
    const avgDelayMin = Number((2.4 + rng() * 5.2).toFixed(1));
    const onTimePercentage = Math.round(Math.max(68, Math.min(97, 98 - avgDelayMin * 3 + (rng() * 4 - 2))));
    const fuelLitersEstimated = Number(((isWeekend ? 42 : 118) + rng() * 24).toFixed(1));
    const peakHourPassengers = Math.round(totalPassengers * (0.42 + rng() * 0.1));
    records.push({
      date: d.toISOString().slice(0, 10),
      dayLabel: d.toLocaleDateString([], { month: 'short', day: 'numeric' }),
      totalPassengers,
      onTimePercentage,
      avgDelayMin,
      fuelLitersEstimated,
      peakHourPassengers,
      incidentsCount: rng() > 0.65 ? Math.ceil(rng() * 2) : 0,
    });
  }
  return records;
}

function buildInitialIncidents(buses: Bus[]): Incident[] {
  const now = Date.now();
  const bus4 = buses.find((b) => b.id === 'bus-4')!;
  const bus3 = buses.find((b) => b.id === 'bus-3')!;
  return [
    {
      id: 'inc-1',
      type: 'traffic_delay',
      severity: 'medium',
      status: 'acknowledged',
      busId: bus4.id,
      routeId: bus4.routeId,
      reportedByRole: 'driver',
      reportedByName: 'Satish Kumar (Demo)',
      title: 'Heavy signal congestion near Morampudi',
      description: 'NH-16 lane diversion slowing morning approach by ~11 minutes (simulated).',
      lat: bus4.currentLat,
      lng: bus4.currentLng,
      affectedStudentsNotified: true,
      createdAt: new Date(now - 14 * 60000).toISOString(),
      updatedAt: new Date(now - 8 * 60000).toISOString(),
    },
    {
      id: 'inc-2',
      type: 'overcrowding',
      severity: 'high',
      status: 'open',
      busId: bus3.id,
      routeId: bus3.routeId,
      reportedByRole: 'admin',
      reportedByName: 'Automated Predictor (Demo)',
      title: 'Projected overcrowding on Pithapuram Corridor',
      description: 'CC-03 at 96% usable occupancy with 12 expected students waiting at Gandepalli Cross.',
      lat: bus3.currentLat,
      lng: bus3.currentLng,
      affectedStudentsNotified: false,
      createdAt: new Date(now - 6 * 60000).toISOString(),
      updatedAt: new Date(now - 6 * 60000).toISOString(),
    },
  ];
}

function buildInitialNotifications(): AppNotification[] {
  const now = Date.now();
  return [
    {
      id: 'notif-1',
      type: 'approaching',
      title: 'CC-01 approaching Bhanugudi Junction',
      message: 'Your assigned bus CC-01 on Kakinada Express is ~6 min away with 10 seats available.',
      targetRoles: ['student'],
      busId: 'bus-1',
      studentId: 'student-1',
      read: false,
      createdAt: new Date(now - 3 * 60000).toISOString(),
    },
    {
      id: 'notif-2',
      type: 'delay',
      title: 'Traffic delay on Rajahmundry Highway',
      message: 'CC-04 is delayed by 11 min near Morampudi Junction. Alternative bus options available.',
      targetRoles: ['student', 'admin'],
      busId: 'bus-4',
      read: false,
      createdAt: new Date(now - 12 * 60000).toISOString(),
    },
    {
      id: 'notif-3',
      type: 'info',
      title: 'Morning fleet check complete',
      message: '9 of 10 buses active. CC-10 is scheduled for preventive brake maintenance.',
      targetRoles: ['admin', 'driver'],
      busId: 'bus-10',
      read: true,
      createdAt: new Date(now - 45 * 60000).toISOString(),
    },
    {
      id: 'notif-4',
      type: 'route_change',
      title: 'Smart route preview available',
      message: 'Nearest-neighbour stop ordering identified estimated distance savings on 3 corridors.',
      targetRoles: ['admin'],
      read: false,
      createdAt: new Date(now - 22 * 60000).toISOString(),
    },
  ];
}

function buildInitialFeedback(): StudentFeedback[] {
  const now = Date.now();
  return [
    {
      id: 'fb-1',
      studentId: 'student-2',
      studentName: 'Karthik Naidu (Demo)',
      busId: 'bus-3',
      routeId: 'route-3',
      category: 'overcrowding',
      rating: 2,
      comment: 'Morning pickup at Gollaprolu is almost full most days. An extra shuttle would really help.',
      status: 'new',
      createdAt: new Date(now - 120 * 60000).toISOString(),
    },
    {
      id: 'fb-2',
      studentId: 'student-5',
      studentName: 'Sai Varma',
      busId: 'bus-1',
      routeId: 'route-1',
      category: 'cleanliness',
      rating: 5,
      comment: 'CC-01 is clean, punctual, and the live stop ETA made mornings much easier.',
      status: 'reviewed',
      createdAt: new Date(now - 26 * 3600000).toISOString(),
    },
    {
      id: 'fb-3',
      studentId: 'student-9',
      studentName: 'Rohith Prasad',
      busId: 'bus-4',
      routeId: 'route-4',
      category: 'delays',
      rating: 3,
      comment: 'Traffic near Morampudi frequently pushes arrival past 8:40 AM.',
      status: 'new',
      createdAt: new Date(now - 48 * 3600000).toISOString(),
    },
    {
      id: 'fb-4',
      studentId: 'student-12',
      studentName: 'Bhavya Devi',
      busId: 'bus-2',
      routeId: 'route-2',
      category: 'driver_behaviour',
      rating: 5,
      comment: 'Driver waits safely for students running late at ADB Road Circle.',
      status: 'resolved',
      createdAt: new Date(now - 72 * 3600000).toISOString(),
    },
  ];
}

function buildInitialTransfers(): TransferRequest[] {
  return [
    {
      id: 'tr-1',
      studentId: 'student-2',
      fromBusId: 'bus-3',
      toBusId: 'bus-5',
      reason: 'CC-03 is overcrowded on morning peak.',
      status: 'pending',
      createdAt: new Date(Date.now() - 18 * 60000).toISOString(),
    },
  ];
}

export function createSeedState(): PersistedState {
  const rng = createRng(20261225);
  const routes = buildRoutes();
  const drivers = buildDrivers();
  const buses = buildBuses(routes, rng);
  const students = buildStudents(buses, routes, rng);
  const history = buildHistory(rng);

  return {
    version: STATE_VERSION,
    theme: 'light',
    role: 'student',
    activeStudentId: 'student-1',
    activeDriverId: 'driver-1',
    selectedBusId: 'bus-1',
    buses,
    routes,
    drivers,
    students,
    reservations: [],
    transferRequests: buildInitialTransfers(),
    incidents: buildInitialIncidents(buses),
    notifications: buildInitialNotifications(),
    feedback: buildInitialFeedback(),
    history,
    simulation: {
      running: true,
      speedMultiplier: 1,
      trafficMultiplier: 1.0,
      peakHourBoost: false,
      tickCount: 0,
      lastScenario: null,
    },
    verifiedBoardings: [],
  };
}
