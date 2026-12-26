export type UserRole = 'student' | 'driver' | 'admin';

export type BusStatus =
  | 'running'
  | 'delayed'
  | 'overcrowded'
  | 'breakdown'
  | 'maintenance'
  | 'inactive'
  | 'completed';

export type TripState = 'not_started' | 'in_progress' | 'paused' | 'completed';

export type SeatStatus = 'available' | 'occupied' | 'reserved' | 'unavailable';

export interface Stop {
  id: string;
  name: string;
  lat: number;
  lng: number;
  order: number;
  isMandatory: boolean;
  isCampus?: boolean;
  scheduledMorningTime: string;
  scheduledEveningTime: string;
  expectedBoarding: number;
  expectedAlighting: number;
}

export interface Route {
  id: string;
  code: string;
  name: string;
  corridor: string;
  color: string;
  stops: Stop[];
  distanceKm: number;
  estimatedDurationMin: number;
  morningDeparture: string;
  eveningDeparture: string;
  fuelBaselineLiters: number;
  active: boolean;
  isOptimized?: boolean;
  originalDistanceKm?: number;
}

export interface Driver {
  id: string;
  name: string;
  employeeCode: string;
  phone: string;
  licenseNo: string;
  experienceYears: number;
  rating: number;
  assignedBusId: string | null;
  shift: 'Morning & Evening' | 'Morning' | 'Evening';
}

export interface SeatMapItem {
  seatNumber: number;
  row: number;
  col: number;
  status: SeatStatus;
  reservedByStudentId?: string;
}

export interface Bus {
  id: string;
  number: string;
  registrationNo: string;
  routeId: string;
  driverId: string | null;
  capacity: number;
  occupiedSeats: number;
  unavailableSeats: number;
  status: BusStatus;
  tripState: TripState;
  currentLat: number;
  currentLng: number;
  headingDeg: number;
  speedKmh: number;
  currentStopIndex: number;
  routeProgress: number; // 0 to 1 along polyline
  delayMinutes: number;
  lastUpdated: string;
  direction: 'to_campus' | 'from_campus';
  fuelEfficiencyKmPerL: number;
  seatLayout: SeatMapItem[];
}

export interface Student {
  id: string;
  rollNo: string;
  name: string;
  department: string;
  year: number;
  assignedBusId: string;
  assignedRouteId: string;
  boardingStopId: string;
  phone: string;
}

export interface SeatReservation {
  id: string;
  studentId: string;
  busId: string;
  seatNumber: number;
  createdAt: string;
  status: 'active' | 'cancelled' | 'boarded';
}

export interface TransferRequest {
  id: string;
  studentId: string;
  fromBusId: string;
  toBusId: string;
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
  resolvedAt?: string;
}

export type IncidentType =
  | 'traffic_delay'
  | 'breakdown'
  | 'overcrowding'
  | 'emergency_sos'
  | 'driver_emergency'
  | 'route_deviation';

export type IncidentSeverity = 'low' | 'medium' | 'high' | 'critical';
export type IncidentStatus = 'open' | 'acknowledged' | 'in_progress' | 'resolved';

export interface Incident {
  id: string;
  type: IncidentType;
  severity: IncidentSeverity;
  status: IncidentStatus;
  busId: string;
  routeId: string;
  reportedByRole: UserRole;
  reportedByName: string;
  title: string;
  description: string;
  lat: number;
  lng: number;
  replacementBusId?: string;
  affectedStudentsNotified: boolean;
  createdAt: string;
  updatedAt: string;
}

export type NotificationType =
  | 'approaching'
  | 'arriving'
  | 'delay'
  | 'route_change'
  | 'breakdown'
  | 'seat_confirmed'
  | 'emergency'
  | 'transfer_assigned'
  | 'info';

export interface AppNotification {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  targetRoles: UserRole[];
  busId?: string;
  studentId?: string;
  read: boolean;
  createdAt: string;
}

export type FeedbackCategory =
  | 'overcrowding'
  | 'cleanliness'
  | 'driver_behaviour'
  | 'delays'
  | 'route_issue'
  | 'other';

export interface StudentFeedback {
  id: string;
  studentId: string;
  studentName: string;
  busId: string;
  routeId: string;
  category: FeedbackCategory;
  rating: number;
  comment: string;
  status: 'new' | 'reviewed' | 'resolved';
  createdAt: string;
}

export interface DailyHistoryRecord {
  date: string;
  dayLabel: string;
  totalPassengers: number;
  onTimePercentage: number;
  avgDelayMin: number;
  fuelLitersEstimated: number;
  peakHourPassengers: number;
  incidentsCount: number;
}

export interface SimulationSettings {
  running: boolean;
  speedMultiplier: 1 | 2 | 4;
  trafficMultiplier: number; // 1.0 normal, 1.35 moderate, 1.8 heavy
  peakHourBoost: boolean;
  tickCount: number;
  lastScenario: string | null;
}

export interface GuidedDemoState {
  active: boolean;
  stage: number; // 1..10
}

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  variant: 'info' | 'success' | 'warning' | 'error';
}

export interface AssistantMessage {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  timestamp: string;
  meta?: string;
}

export interface PersistedState {
  version: number;
  theme: 'light' | 'dark';
  role: UserRole;
  activeStudentId: string;
  activeDriverId: string;
  selectedBusId: string;
  buses: Bus[];
  routes: Route[];
  drivers: Driver[];
  students: Student[];
  reservations: SeatReservation[];
  transferRequests: TransferRequest[];
  incidents: Incident[];
  notifications: AppNotification[];
  feedback: StudentFeedback[];
  history: DailyHistoryRecord[];
  simulation: SimulationSettings;
  verifiedBoardings: { studentId: string; busId: string; timestamp: string; method: 'qr_simulated' | 'manual' }[];
}

export interface ETAPrediction {
  busId: string;
  remainingDistanceKm: number;
  effectiveSpeedKmh: number;
  stopWaitMinutes: number;
  delayMinutes: number;
  etaMinutes: number;
  arrivalTimeLabel: string;
  confidenceLabel: string;
  nextStopName: string;
  nextStopEtaMin: number;
}

export interface OvercrowdingPrediction {
  busId: string;
  currentOccupancy: number;
  capacity: number;
  currentPct: number;
  predictedPeakPassengers: number;
  predictedPeakPct: number;
  criticalStopName: string | null;
  riskLevel: 'normal' | 'moderate' | 'high' | 'critical';
  explanation: string;
}

export interface BusRecommendation {
  bus: Bus;
  route: Route;
  boardingStop: Stop;
  availableSeats: number;
  estimatedWaitMin: number;
  extraWalkKm: number;
  score: number;
  reasons: string[];
}

export interface RouteOptimizationResult {
  routeId: string;
  routeName: string;
  originalStops: Stop[];
  optimizedStops: Stop[];
  originalDistanceKm: number;
  optimizedDistanceKm: number;
  distanceSavedKm: number;
  timeSavedMin: number;
  fuelSavedLitersEst: number;
  changed: boolean;
}
