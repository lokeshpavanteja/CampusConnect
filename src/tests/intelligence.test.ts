import { describe, expect, it } from 'vitest';
import { createSeedState } from '../data/seed';
import {
  calculateSmartETA,
  optimizeRouteNearestNeighbour,
  predictOvercrowding,
  querySmartAssistant,
  recommendAlternativeBuses,
} from '../services/intelligence';

describe('Smart Intelligence Algorithms (Simulated)', () => {
  it('recalculates ETA higher when traffic multiplier or delay increases', () => {
    const seed = createSeedState();
    const bus = seed.buses[0];
    const route = seed.routes.find((r) => r.id === bus.routeId)!;

    const normalEta = calculateSmartETA(bus, route, 1.0);
    const heavyEta = calculateSmartETA({ ...bus, delayMinutes: 12 }, route, 1.75);

    expect(heavyEta.etaMinutes).toBeGreaterThan(normalEta.etaMinutes);
    expect(heavyEta.effectiveSpeedKmh).toBeLessThan(normalEta.effectiveSpeedKmh);
  });

  it('predicts critical overcrowding when bus approaches full usable capacity', () => {
    const seed = createSeedState();
    const bus3 = seed.buses.find((b) => b.id === 'bus-3')!;
    const route3 = seed.routes.find((r) => r.id === bus3.routeId)!;

    const prediction = predictOvercrowding(bus3, route3, true);
    expect(prediction.riskLevel).toBe('critical');
    expect(prediction.predictedPeakPct).toBeGreaterThanOrEqual(90);
  });

  it('recommends eligible alternative buses excluding assigned and maintenance buses', () => {
    const seed = createSeedState();
    const student = seed.students[0];
    const recs = recommendAlternativeBuses(student, seed.buses, seed.routes, 1.0);

    expect(recs.length).toBeGreaterThan(0);
    expect(recs.every((r) => r.bus.id !== student.assignedBusId)).toBe(true);
    expect(recs.every((r) => r.bus.status !== 'maintenance')).toBe(true);
    expect(recs.every((r) => r.reasons.length > 0)).toBe(true);
  });

  it('preserves origin and campus terminus during nearest-neighbour optimization', () => {
    const seed = createSeedState();
    for (const route of seed.routes) {
      const opt = optimizeRouteNearestNeighbour(route);
      expect(opt.optimizedStops[0].id).toBe(opt.originalStops[0].id);
      expect(opt.optimizedStops[opt.optimizedStops.length - 1].isCampus).toBe(true);
      expect(opt.optimizedDistanceKm).toBeLessThanOrEqual(opt.originalDistanceKm);
    }
  });

  it('answers English and Telugu queries via local rule-based assistant', () => {
    const seed = createSeedState();
    const student = seed.students[0];
    const bus = seed.buses.find((b) => b.id === student.assignedBusId)!;
    const route = seed.routes.find((r) => r.id === bus.routeId)!;

    const en = querySmartAssistant('Where is my bus?', {
      student,
      assignedBus: bus,
      assignedRoute: route,
      buses: seed.buses,
      routes: seed.routes,
      trafficMultiplier: 1.0,
      peakHourBoost: false,
    });
    expect(en.text).toContain(bus.number);

    const te = querySmartAssistant('నా బస్సు ఎక్కడ ఉంది?', {
      student,
      assignedBus: bus,
      assignedRoute: route,
      buses: seed.buses,
      routes: seed.routes,
      trafficMultiplier: 1.0,
      peakHourBoost: false,
    });
    expect(te.text).toContain(bus.number);
  });
});
