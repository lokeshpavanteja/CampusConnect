import type {
  Bus,
  BusRecommendation,
  DailyHistoryRecord,
  ETAPrediction,
  OvercrowdingPrediction,
  Route,
  RouteOptimizationResult,
  Stop,
  Student,
} from '../types';
import { formatClock, getAvailableSeats, getOccupancyRatio } from '../utils/format';
import { getRouteTotalDistanceKm, haversineKm } from '../utils/geo';

/**
 * Deterministic local Smart ETA Estimator (Simulated AI).
 * Inputs: remaining route distance, bus speed, traffic multiplier, stop dwell time, reported delay.
 */
export function calculateSmartETA(
  bus: Bus,
  route: Route,
  trafficMultiplier: number
): ETAPrediction {
  const totalDist = Math.max(1, route.distanceKm);
  const remainingDist = Math.max(0, Number((totalDist * (1 - bus.routeProgress)).toFixed(1)));
  const baseSpeed = bus.speedKmh > 5 ? bus.speedKmh : 32;
  const effectiveSpeed = Math.max(12, Math.round(baseSpeed / Math.max(0.8, trafficMultiplier)));
  const remainingStops = Math.max(0, route.stops.length - 1 - bus.currentStopIndex);
  const stopWaitMinutes = remainingStops * 1.5;

  const travelMin = (remainingDist / effectiveSpeed) * 60;
  const etaMinutes =
    bus.tripState === 'completed' || bus.routeProgress >= 0.99
      ? 0
      : Math.max(1, Math.round(travelMin + stopWaitMinutes + bus.delayMinutes));

  const arrival = new Date(Date.now() + etaMinutes * 60000);
  const nextStopIdx = Math.min(route.stops.length - 1, bus.currentStopIndex + 1);
  const nextStop = route.stops[nextStopIdx];
  const distToNext = nextStop
    ? Math.max(0.2, haversineKm(bus.currentLat, bus.currentLng, nextStop.lat, nextStop.lng) * 1.24)
    : 0;
  const nextStopEtaMin =
    bus.tripState === 'completed'
      ? 0
      : Math.max(1, Math.round((distToNext / effectiveSpeed) * 60 + bus.delayMinutes * 0.25));

  const confidenceLabel =
    bus.status === 'breakdown'
      ? 'Low (Breakdown reported)'
      : trafficMultiplier > 1.4 || bus.delayMinutes > 8
      ? 'Moderate (Traffic variance)'
      : 'High (Steady corridor)';

  return {
    busId: bus.id,
    remainingDistanceKm: remainingDist,
    effectiveSpeedKmh: effectiveSpeed,
    stopWaitMinutes: Math.round(stopWaitMinutes),
    delayMinutes: bus.delayMinutes,
    etaMinutes,
    arrivalTimeLabel: etaMinutes === 0 ? 'Arrived' : formatClock(arrival),
    confidenceLabel,
    nextStopName: nextStop?.name ?? 'Campus Terminus',
    nextStopEtaMin,
  };
}

/**
 * Deterministic local Overcrowding Predictor (Simulated AI).
 * Projects occupancy across upcoming stops using expected boardings/alightings and demand multiplier.
 */
export function predictOvercrowding(
  bus: Bus,
  route: Route,
  peakHourBoost = false
): OvercrowdingPrediction {
  const usableCapacity = Math.max(1, bus.capacity - bus.unavailableSeats);
  const demandFactor = peakHourBoost ? 1.25 : 1.0;
  let runningCount = bus.occupiedSeats;
  let peakCount = runningCount;
  let criticalStopName: string | null = null;

  for (let i = bus.currentStopIndex + 1; i < route.stops.length; i++) {
    const stop = route.stops[i];
    if (stop.isCampus) break;
    // Scale expected boarding softly so predictions stay realistic
    const delta = Math.round(stop.expectedBoarding * 0.45 * demandFactor) - stop.expectedAlighting;
    runningCount = Math.max(0, runningCount + delta);
    if (runningCount > peakCount) {
      peakCount = runningCount;
      criticalStopName = stop.name;
    }
  }

  const currentPct = getOccupancyRatio(bus.occupiedSeats, bus.capacity, bus.unavailableSeats);
  const predictedPeakPct = Math.round((peakCount / usableCapacity) * 100);

  let riskLevel: OvercrowdingPrediction['riskLevel'] = 'normal';
  if (predictedPeakPct >= 100 || bus.status === 'overcrowded') {
    riskLevel = 'critical';
  } else if (predictedPeakPct >= 88) {
    riskLevel = 'high';
  } else if (predictedPeakPct >= 75) {
    riskLevel = 'moderate';
  }

  const explanation =
    riskLevel === 'critical'
      ? `Predicted load ${peakCount}/${usableCapacity} (${predictedPeakPct}%) exceeds safe seating${criticalStopName ? ` near ${criticalStopName}` : ''}. Consider dispatching backup or redirecting students.`
      : riskLevel === 'high'
      ? `Approaching full capacity (${predictedPeakPct}%)${criticalStopName ? ` by ${criticalStopName}` : ''}. Recommend monitoring next stop.`
      : riskLevel === 'moderate'
      ? `Moderate demand expected (${predictedPeakPct}% peak). Seating remains manageable.`
      : `Comfortable seating projected (${predictedPeakPct}% peak).`;

  return {
    busId: bus.id,
    currentOccupancy: bus.occupiedSeats,
    capacity: usableCapacity,
    currentPct,
    predictedPeakPassengers: peakCount,
    predictedPeakPct,
    criticalStopName,
    riskLevel,
    explanation,
  };
}

/**
 * Deterministic multi-factor alternative bus recommendation engine.
 */
export function recommendAlternativeBuses(
  student: Student,
  buses: Bus[],
  routes: Route[],
  trafficMultiplier: number
): BusRecommendation[] {
  const currentRoute = routes.find((r) => r.id === student.assignedRouteId);
  const currentStop = currentRoute?.stops.find((s) => s.id === student.boardingStopId);
  const refLat = currentStop?.lat ?? 16.9891;
  const refLng = currentStop?.lng ?? 82.2475;

  const candidates: BusRecommendation[] = [];

  for (const bus of buses) {
    if (bus.id === student.assignedBusId) continue;
    if (bus.status === 'breakdown' || bus.status === 'maintenance' || bus.status === 'inactive') continue;
    if (bus.tripState === 'completed') continue;

    const availableSeats = getAvailableSeats(bus.occupiedSeats, bus.capacity, bus.unavailableSeats);
    if (availableSeats < 2) continue;

    const route = routes.find((r) => r.id === bus.routeId);
    if (!route) continue;

    // Find closest non-campus stop to student's boarding stop
    let closestStop = route.stops[0];
    let minWalkKm = Infinity;
    for (const stop of route.stops) {
      if (stop.isCampus) continue;
      const d = haversineKm(refLat, refLng, stop.lat, stop.lng);
      if (d < minWalkKm) {
        minWalkKm = d;
        closestStop = stop;
      }
    }

    const eta = calculateSmartETA(bus, route, trafficMultiplier);
    const occPct = getOccupancyRatio(bus.occupiedSeats, bus.capacity, bus.unavailableSeats);
    const sameCorridor = bus.routeId === student.assignedRouteId;
    const extraWalkKm = Number((minWalkKm === Infinity ? 0 : minWalkKm).toFixed(2));
    const estimatedWaitMin = Math.max(2, Math.min(28, eta.nextStopEtaMin + Math.round(extraWalkKm * 3)));

    // Weighted deterministic score (higher is better)
    const seatScore = Math.min(35, availableSeats * 1.4);
    const walkScore = Math.max(0, 25 - extraWalkKm * 2.2);
    const waitScore = Math.max(0, 20 - estimatedWaitMin * 0.7);
    const routeScore = sameCorridor ? 15 : 6;
    const delayPenalty = bus.delayMinutes * 1.3;
    const occPenalty = occPct > 85 ? 12 : occPct > 70 ? 4 : 0;
    const score = Math.round(Math.max(10, Math.min(99, seatScore + walkScore + waitScore + routeScore - delayPenalty - occPenalty)));

    const reasons: string[] = [];
    if (sameCorridor) reasons.push('Same corridor as your assigned route');
    if (availableSeats >= 10) reasons.push(`${availableSeats} seats currently open (low crowding)`);
    else reasons.push(`${availableSeats} seats available`);
    if (bus.delayMinutes === 0) reasons.push('Operating on schedule');
    else reasons.push(`Minor delay of ${bus.delayMinutes} min`);
    if (extraWalkKm <= 2.5) reasons.push(`Nearby pickup (${extraWalkKm} km walk/link)`);
    else reasons.push(`Alternate corridor (${extraWalkKm} km connector)`);

    candidates.push({
      bus,
      route,
      boardingStop: closestStop,
      availableSeats,
      estimatedWaitMin,
      extraWalkKm,
      score,
      reasons,
    });
  }

  return candidates.sort((a, b) => b.score - a.score).slice(0, 4);
}

/**
 * Nearest-neighbour route optimization preserving start mandatory stop and campus destination.
 */
export function optimizeRouteNearestNeighbour(route: Route): RouteOptimizationResult {
  const originalStops = [...route.stops].sort((a, b) => a.order - b.order);
  const originalDistanceKm = getRouteTotalDistanceKm(originalStops);

  if (originalStops.length <= 3) {
    return {
      routeId: route.id,
      routeName: route.name,
      originalStops,
      optimizedStops: originalStops,
      originalDistanceKm,
      optimizedDistanceKm: originalDistanceKm,
      distanceSavedKm: 0,
      timeSavedMin: 0,
      fuelSavedLitersEst: 0,
      changed: false,
    };
  }

  const start = originalStops[0];
  const end = originalStops[originalStops.length - 1];
  const middle = originalStops.slice(1, originalStops.length - 1);

  const visited: Stop[] = [start];
  const remaining = [...middle];

  while (remaining.length > 0) {
    const current = visited[visited.length - 1];
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < remaining.length; i++) {
      const d = haversineKm(current.lat, current.lng, remaining[i].lat, remaining[i].lng);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    visited.push(remaining.splice(bestIdx, 1)[0]);
  }
  visited.push(end);

  const optimizedStops = visited.map((s, idx) => ({ ...s, order: idx }));
  const optimizedDistanceKm = getRouteTotalDistanceKm(optimizedStops);

  // Use the strictly shorter order
  if (optimizedDistanceKm < originalDistanceKm) {
    const savedKm = Number((originalDistanceKm - optimizedDistanceKm).toFixed(1));
    const timeSavedMin = Math.max(1, Math.round((savedKm / 34) * 60));
    const fuelSavedLitersEst = Number((savedKm / 4.5).toFixed(2));
    return {
      routeId: route.id,
      routeName: route.name,
      originalStops,
      optimizedStops,
      originalDistanceKm,
      optimizedDistanceKm,
      distanceSavedKm: savedKm,
      timeSavedMin,
      fuelSavedLitersEst,
      changed: true,
    };
  }

  return {
    routeId: route.id,
    routeName: route.name,
    originalStops,
    optimizedStops: originalStops,
    originalDistanceKm,
    optimizedDistanceKm: originalDistanceKm,
    distanceSavedKm: 0,
    timeSavedMin: 0,
    fuelSavedLitersEst: 0,
    changed: false,
  };
}

export interface DemandInsight {
  highDemandRoutes: Array<{ route: Route; loadPct: number; assignedBuses: number; totalPassengers: number }>;
  underutilizedBuses: Array<{ bus: Bus; route: Route; loadPct: number; availableSeats: number }>;
  peakWindowLabel: string;
  avgDailyPassengers: number;
  avgOnTimePct: number;
  recommendations: string[];
}

export function analyzePredictiveDemand(
  routes: Route[],
  buses: Bus[],
  history: DailyHistoryRecord[]
): DemandInsight {
  const highDemandRoutes = routes
    .map((route) => {
      const routeBuses = buses.filter((b) => b.routeId === route.id && b.status !== 'maintenance');
      const totalCap = routeBuses.reduce((acc, b) => acc + Math.max(0, b.capacity - b.unavailableSeats), 0);
      const totalPassengers = routeBuses.reduce((acc, b) => acc + b.occupiedSeats, 0);
      const loadPct = totalCap > 0 ? Math.round((totalPassengers / totalCap) * 100) : 0;
      return { route, loadPct, assignedBuses: routeBuses.length, totalPassengers };
    })
    .sort((a, b) => b.loadPct - a.loadPct);

  const underutilizedBuses = buses
    .filter((b) => b.status !== 'maintenance' && b.status !== 'breakdown')
    .map((bus) => {
      const route = routes.find((r) => r.id === bus.routeId) ?? routes[0];
      const loadPct = getOccupancyRatio(bus.occupiedSeats, bus.capacity, bus.unavailableSeats);
      return {
        bus,
        route,
        loadPct,
        availableSeats: getAvailableSeats(bus.occupiedSeats, bus.capacity, bus.unavailableSeats),
      };
    })
    .filter((x) => x.loadPct < 60)
    .sort((a, b) => a.loadPct - b.loadPct);

  const recent = history.slice(-14);
  const avgDailyPassengers = Math.round(
    recent.reduce((acc, d) => acc + d.totalPassengers, 0) / Math.max(1, recent.length)
  );
  const avgOnTimePct = Math.round(
    recent.reduce((acc, d) => acc + d.onTimePercentage, 0) / Math.max(1, recent.length)
  );

  const recommendations: string[] = [];
  const top = highDemandRoutes[0];
  if (top && top.loadPct >= 82) {
    recommendations.push(
      `Deploy supplemental morning shuttle on ${top.route.name} (${top.loadPct}% current utilization).`
    );
  }
  if (underutilizedBuses.length > 0 && top && top.loadPct >= 80) {
    const spare = underutilizedBuses[0];
    recommendations.push(
      `Reallocate ${spare.bus.number} (${spare.loadPct}% load, ${spare.availableSeats} open seats) to relieve high-demand corridors.`
    );
  }
  recommendations.push('Stagger 07:45 AM & 08:00 AM departures by 5 minutes to smooth campus gate arrival queue.');
  recommendations.push('Apply nearest-neighbour stop sequencing on corridors with >1 km avoidable detour (estimated savings only).');

  return {
    highDemandRoutes,
    underutilizedBuses,
    peakWindowLabel: '07:55 AM – 08:30 AM & 04:45 PM – 05:25 PM',
    avgDailyPassengers,
    avgOnTimePct,
    recommendations,
  };
}

export interface AssistantContext {
  student: Student;
  assignedBus: Bus;
  assignedRoute: Route;
  buses: Bus[];
  routes: Route[];
  trafficMultiplier: number;
  peakHourBoost: boolean;
}

/**
 * Local rule-based transport assistant (English + basic Telugu queries).
 */
export function querySmartAssistant(query: string, ctx: AssistantContext): { text: string; meta: string } {
  const q = query.trim().toLowerCase();
  const eta = calculateSmartETA(ctx.assignedBus, ctx.assignedRoute, ctx.trafficMultiplier);
  const occ = predictOvercrowding(ctx.assignedBus, ctx.assignedRoute, ctx.peakHourBoost);
  const avail = getAvailableSeats(
    ctx.assignedBus.occupiedSeats,
    ctx.assignedBus.capacity,
    ctx.assignedBus.unavailableSeats
  );
  const recs = recommendAlternativeBuses(ctx.student, ctx.buses, ctx.routes, ctx.trafficMultiplier);
  const isTelugu =
    /[\u0C00-\u0C7F]/.test(q) ||
    /\b(ekkada|epudu|eppudu|seatlu|seatu|delay|late|route|busu|vellali|stop|alternative|vera)\b/.test(q);

  if (q.includes('where') || q.includes('location') || q.includes('ekkada') || q.includes('ఎక్కడ')) {
    const curStop = ctx.assignedRoute.stops[ctx.assignedBus.currentStopIndex]?.name ?? 'route corridor';
    return {
      meta: 'Rule-based Live Telemetry',
      text: isTelugu
        ? `మీ బస్సు ${ctx.assignedBus.number} (${ctx.assignedRoute.name}) ప్రస్తుతం ${curStop} దగ్గర ఉంది. వేగం: ${ctx.assignedBus.speedKmh} km/h. తదుపరి స్టాప్: ${eta.nextStopName} (~${eta.nextStopEtaMin} నిమిషాల్లో).`
        : `Your bus ${ctx.assignedBus.number} (${ctx.assignedRoute.name}) is currently near ${curStop}, moving at ${ctx.assignedBus.speedKmh} km/h. Next stop: ${eta.nextStopName} (~${eta.nextStopEtaMin} min away).`,
    };
  }

  if (q.includes('when') || q.includes('arrive') || q.includes('eta') || q.includes('time') || q.includes('epudu') || q.includes('eppudu') || q.includes('ఎప్పుడు')) {
    return {
      meta: 'Simulated ETA Engine',
      text: isTelugu
        ? `${ctx.assignedBus.number} క్యాంపస్‌కు చేరే అంచనా సమయం: ${eta.etaMinutes} నిమిషాలు (${eta.arrivalTimeLabel}). మిగిలిన దూరం: ${eta.remainingDistanceKm} km. ఆలస్యం: ${eta.delayMinutes} నిమిషాలు.`
        : `${ctx.assignedBus.number} is estimated to reach campus in ${eta.etaMinutes} min (${eta.arrivalTimeLabel}). Remaining distance: ${eta.remainingDistanceKm} km, effective speed: ${eta.effectiveSpeedKmh} km/h, reported delay: ${eta.delayMinutes} min.`,
    };
  }

  if (q.includes('seat') || q.includes('available') || q.includes('empty') || q.includes('crowd') || q.includes('సీట్') || q.includes('seatlu')) {
    return {
      meta: 'Simulated Occupancy Predictor',
      text: isTelugu
        ? `${ctx.assignedBus.number} లో ప్రస్తుతం ${avail} సీట్లు ఖాళీగా ఉన్నాయి (${occ.currentPct}% నిండింది). అంచనా పీక్ రద్దీ: ${occ.predictedPeakPct}% (${occ.riskLevel}).`
        : `${ctx.assignedBus.number} currently has ${avail} available seats (${occ.currentPct}% occupied). Forecast peak occupancy: ${occ.predictedPeakPct}% (${occ.riskLevel.toUpperCase()} risk). ${occ.explanation}`,
    };
  }

  if (q.includes('delay') || q.includes('late') || q.includes('traffic') || q.includes('ఆలస్యం')) {
    if (ctx.assignedBus.status === 'breakdown') {
      return {
        meta: 'Incident Monitor',
        text: `Alert: ${ctx.assignedBus.number} has a reported breakdown! Check the Recommendations tab—${recs[0] ? `${recs[0].bus.number} (${recs[0].availableSeats} seats open)` : 'alternative buses'} are available.`,
      };
    }
    return {
      meta: 'Delay & Traffic Check',
      text: isTelugu
        ? ctx.assignedBus.delayMinutes > 0
          ? `${ctx.assignedBus.number} ప్రస్తుతం ${ctx.assignedBus.delayMinutes} నిమిషాలు ఆలస్యంగా నడుస్తోంది (ట్రాఫిక్ గుణకం ${ctx.trafficMultiplier}x).`
          : `${ctx.assignedBus.number} సరైన సమయానికే నడుస్తోంది. ఆలస్యం లేదు!`
        : ctx.assignedBus.delayMinutes > 0
        ? `${ctx.assignedBus.number} is currently delayed by ${ctx.assignedBus.delayMinutes} min (traffic multiplier ${ctx.trafficMultiplier}x). ${recs[0] ? `Alternative: ${recs[0].bus.number} with ${recs[0].availableSeats} seats.` : ''}`
        : `${ctx.assignedBus.number} is running on time with no reported delays!`,
    };
  }

  if (q.includes('alternative') || q.includes('other') || q.includes('which bus') || q.includes('should i take') || q.includes('vera') || q.includes('వేరే') || q.includes('ఏ బస్సు')) {
    if (recs.length === 0) {
      return {
        meta: 'Alternative Bus Ranker',
        text: 'No alternative eligible buses with spare seats are currently active. Please contact the transport office (demo).',
      };
    }
    const top = recs.slice(0, 2);
    const list = top
      .map((r) => `• ${r.bus.number} (${r.route.name}) — ${r.availableSeats} seats, ~${r.estimatedWaitMin} min wait, ${r.extraWalkKm} km away (score ${r.score}/100)`)
      .join('\n');
    return {
      meta: 'Multi-factor Recommendation',
      text: isTelugu
        ? `ప్రత్యామ్నాయ బస్సులు:\n${list}`
        : `Recommended alternative buses right now:\n${list}\nYou can request a transfer directly from the Recommendations section.`,
    };
  }

  if (q.includes('overcrowd') || q.includes('full') || q.includes('busy') || q.includes('రద్దీ')) {
    const crowded = ctx.buses
      .filter((b) => predictOvercrowding(b, ctx.routes.find((r) => r.id === b.routeId) ?? ctx.assignedRoute, ctx.peakHourBoost).riskLevel === 'critical' || b.status === 'overcrowded')
      .map((b) => {
        const r = ctx.routes.find((rt) => rt.id === b.routeId);
        return `${b.number} (${r?.name ?? b.routeId})`;
      });
    return {
      meta: 'Fleet Overcrowding Scan',
      text:
        crowded.length > 0
          ? `Currently overcrowded / critical forecast buses: ${crowded.join(', ')}. Transport admins can redistribute load or dispatch backup shuttles.`
          : 'All active corridors are currently within safe seating thresholds.',
    };
  }

  if (q.includes('next stop') || q.includes('stop') || q.includes('స్టాప్')) {
    return {
      meta: 'Stop Telemetry',
      text: `The next stop for ${ctx.assignedBus.number} is ${eta.nextStopName}, expected in ~${eta.nextStopEtaMin} min.`,
    };
  }

  if (q.includes('route') || q.includes('show') || q.includes('రూట్')) {
    const stopsText = ctx.assignedRoute.stops.map((s, i) => `${i + 1}. ${s.name}`).join(' → ');
    return {
      meta: 'Route Directory',
      text: `Your assigned route is ${ctx.assignedRoute.code}: ${ctx.assignedRoute.name} (${ctx.assignedRoute.distanceKm} km).\nStops: ${stopsText}`,
    };
  }

  return {
    meta: 'Local Rule-Based Assistant',
    text: `I am a local rule-based demo assistant (supports English & basic Telugu). Try asking: "Where is my bus?", "When will my bus arrive?", "Are seats available?", "Is my bus delayed?", "Which routes are overcrowded?", or "నా బస్సు ఎక్కడ ఉంది?".`,
  };
}
