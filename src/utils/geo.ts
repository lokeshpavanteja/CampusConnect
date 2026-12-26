import type { Stop } from '../types';

const EARTH_RADIUS_KM = 6371;

export function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_KM * c;
}

export function calculateBearing(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const y = Math.sin(toRadians(lng2 - lng1)) * Math.cos(toRadians(lat2));
  const x =
    Math.cos(toRadians(lat1)) * Math.sin(toRadians(lat2)) -
    Math.sin(toRadians(lat1)) * Math.cos(toRadians(lat2)) * Math.cos(toRadians(lng2 - lng1));
  const brng = (Math.atan2(y, x) * 180) / Math.PI;
  return (brng + 360) % 360;
}

export function getRouteTotalDistanceKm(stops: Stop[]): number {
  if (stops.length < 2) return 0;
  let total = 0;
  for (let i = 0; i < stops.length - 1; i++) {
    // Multiply by 1.24 road winding factor over straight-line distance
    total += haversineKm(stops[i].lat, stops[i].lng, stops[i + 1].lat, stops[i + 1].lng) * 1.24;
  }
  return Math.round(total * 10) / 10;
}

export function interpolateAlongStops(
  stops: Stop[],
  progress: number
): { lat: number; lng: number; headingDeg: number; currentStopIndex: number } {
  if (stops.length === 0) {
    return { lat: 17.0897, lng: 82.0668, headingDeg: 0, currentStopIndex: 0 };
  }
  if (stops.length === 1) {
    return { lat: stops[0].lat, lng: stops[0].lng, headingDeg: 0, currentStopIndex: 0 };
  }

  const clamped = Math.max(0, Math.min(1, progress));
  const segmentLengths: number[] = [];
  let total = 0;
  for (let i = 0; i < stops.length - 1; i++) {
    const d = haversineKm(stops[i].lat, stops[i].lng, stops[i + 1].lat, stops[i + 1].lng);
    segmentLengths.push(d);
    total += d;
  }
  if (total === 0) {
    return { lat: stops[0].lat, lng: stops[0].lng, headingDeg: 0, currentStopIndex: 0 };
  }

  const targetDist = clamped * total;
  let accum = 0;
  for (let i = 0; i < segmentLengths.length; i++) {
    const segLen = segmentLengths[i];
    if (accum + segLen >= targetDist || i === segmentLengths.length - 1) {
      const t = segLen > 0 ? Math.max(0, Math.min(1, (targetDist - accum) / segLen)) : 0;
      const from = stops[i];
      const to = stops[i + 1];
      return {
        lat: from.lat + (to.lat - from.lat) * t,
        lng: from.lng + (to.lng - from.lng) * t,
        headingDeg: calculateBearing(from.lat, from.lng, to.lat, to.lng),
        currentStopIndex: t > 0.85 ? i + 1 : i,
      };
    }
    accum += segLen;
  }

  const last = stops[stops.length - 1];
  return { lat: last.lat, lng: last.lng, headingDeg: 0, currentStopIndex: stops.length - 1 };
}

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function getCompassLabel(deg: number): string {
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return dirs[Math.round(deg / 45) % 8];
}
