import { BrainCircuit, CheckCircle2, Fuel, Route as RouteIcon, TrendingUp, Users } from 'lucide-react';
import { useMemo } from 'react';
import { OccupancyBar, SimulatedTag } from '../../components/StatusBadge';
import {
  analyzePredictiveDemand,
  calculateSmartETA,
  optimizeRouteNearestNeighbour,
  predictOvercrowding,
} from '../../services/intelligence';
import { useAppStore } from '../../store/useAppStore';
import { SmartAssistant } from './SmartAssistant';

export function IntelligencePanel() {
  const buses = useAppStore((s) => s.buses);
  const routes = useAppStore((s) => s.routes);
  const history = useAppStore((s) => s.history);
  const simulation = useAppStore((s) => s.simulation);
  const applyRouteOptimization = useAppStore((s) => s.applyRouteOptimization);

  const etaRows = useMemo(
    () =>
      buses
        .filter((b) => b.status !== 'maintenance')
        .map((bus) => {
          const route = routes.find((r) => r.id === bus.routeId) ?? routes[0];
          return {
            bus,
            route,
            eta: calculateSmartETA(bus, route, simulation.trafficMultiplier),
            occ: predictOvercrowding(bus, route, simulation.peakHourBoost),
          };
        }),
    [buses, routes, simulation.trafficMultiplier, simulation.peakHourBoost]
  );

  const optimizations = useMemo(
    () => routes.map((r) => optimizeRouteNearestNeighbour(r)),
    [routes]
  );

  const demand = useMemo(
    () => analyzePredictiveDemand(routes, buses, history),
    [routes, buses, history]
  );

  return (
    <div className="space-y-6">
      {/* Header disclaimer */}
      <div className="card p-4 bg-gradient-to-r from-navy-900 to-navy-800 text-white border-navy-700 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-500/20 text-sky-400">
            <BrainCircuit className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold">Smart Transport Intelligence</h2>
            <p className="text-xs text-slate-300 mt-0.5">
              Deterministic local algorithms for ETA, overcrowding prediction, nearest-neighbour route optimization, and demand analytics. No external AI API or trained ML claims.
            </p>
          </div>
        </div>
        <SimulatedTag label="Algorithmic Demo" />
      </div>

      {/* Predictive demand insights */}
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="card p-5 lg:col-span-7 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-navy-900 dark:text-white flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-sky-500" />
              Predictive Demand Analysis
            </h3>
            <span className="text-[11px] text-slate-400">Peak: {demand.peakWindowLabel}</span>
          </div>
          <div className="space-y-2.5">
            {demand.highDemandRoutes.slice(0, 5).map((item) => (
              <div key={item.route.id} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-navy-900 dark:text-white">
                    {item.route.code} • {item.route.name}
                  </span>
                  <span className="text-slate-500 tabular-nums">
                    {item.totalPassengers} pax • {item.assignedBuses} bus(es)
                  </span>
                </div>
                <OccupancyBar pct={item.loadPct} />
              </div>
            ))}
          </div>
        </div>

        <div className="card p-5 lg:col-span-5 space-y-3">
          <h3 className="text-sm font-bold text-navy-900 dark:text-white flex items-center gap-2">
            <Users className="h-4 w-4 text-emerald-500" />
            Actionable Recommendations
          </h3>
          <ul className="space-y-2">
            {demand.recommendations.map((rec, i) => (
              <li key={i} className="card-muted p-3 text-xs text-slate-700 dark:text-slate-200 flex items-start gap-2">
                <CheckCircle2 className="h-4 w-4 text-sky-500 shrink-0 mt-0.5" />
                <span>{rec}</span>
              </li>
            ))}
          </ul>
          <div className="grid grid-cols-2 gap-2 pt-1 text-xs">
            <div className="card-muted p-2.5">
              <span className="text-slate-500">14-Day Avg Riders</span>
              <p className="text-lg font-bold text-navy-900 dark:text-white tabular-nums">{demand.avgDailyPassengers}</p>
            </div>
            <div className="card-muted p-2.5">
              <span className="text-slate-500">Avg On-Time</span>
              <p className="text-lg font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">{demand.avgOnTimePct}%</p>
            </div>
          </div>
        </div>
      </div>

      {/* Route Optimization (Nearest-Neighbour) */}
      <div className="card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-navy-900 dark:text-white flex items-center gap-2">
              <RouteIcon className="h-4 w-4 text-indigo-500" />
              Nearest-Neighbour Route Optimization (Estimated Savings)
            </h3>
            <p className="text-xs text-slate-500">
              Preserves mandatory origin & Aditya University destination while reordering intermediate stops for shorter estimated distance.
            </p>
          </div>
          <SimulatedTag label="Estimates Only" />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-navy-800/70 text-[11px] uppercase text-slate-500">
              <tr>
                <th className="px-3 py-2.5">Route</th>
                <th className="px-3 py-2.5">Original Est.</th>
                <th className="px-3 py-2.5">Optimized Est.</th>
                <th className="px-3 py-2.5">Est. Time Saved</th>
                <th className="px-3 py-2.5">Est. Fuel Saved</th>
                <th className="px-3 py-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-navy-800">
              {optimizations.map((opt) => (
                <tr key={opt.routeId}>
                  <td className="px-3 py-2.5 font-semibold text-navy-900 dark:text-white">{opt.routeName}</td>
                  <td className="px-3 py-2.5 tabular-nums">{opt.originalDistanceKm} km</td>
                  <td className="px-3 py-2.5 tabular-nums font-semibold text-emerald-600 dark:text-emerald-400">
                    {opt.optimizedDistanceKm} km
                  </td>
                  <td className="px-3 py-2.5 tabular-nums">{opt.timeSavedMin} min</td>
                  <td className="px-3 py-2.5 tabular-nums">
                    <span className="inline-flex items-center gap-1">
                      <Fuel className="h-3.5 w-3.5 text-sky-500" />
                      {opt.fuelSavedLitersEst} L
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    {opt.changed ? (
                      <button
                        onClick={() => applyRouteOptimization(opt.routeId)}
                        className="btn-primary py-1 px-2.5 text-[11px]"
                      >
                        Apply Optimization
                      </button>
                    ) : (
                      <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold">
                        Optimal
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* ETA + Overcrowding Matrix */}
      <div className="card p-5 space-y-3">
        <h3 className="text-sm font-bold text-navy-900 dark:text-white">
          Live Smart ETA & Overcrowding Predictor Matrix
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-navy-800/70 text-[11px] uppercase text-slate-500">
              <tr>
                <th className="px-3 py-2.5">Bus</th>
                <th className="px-3 py-2.5">Route</th>
                <th className="px-3 py-2.5">Remaining</th>
                <th className="px-3 py-2.5">Eff. Speed</th>
                <th className="px-3 py-2.5">Smart ETA</th>
                <th className="px-3 py-2.5">Pred. Peak</th>
                <th className="px-3 py-2.5">Risk</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-navy-800">
              {etaRows.map(({ bus, route, eta, occ }) => (
                <tr key={bus.id}>
                  <td className="px-3 py-2.5 font-bold text-navy-900 dark:text-white">{bus.number}</td>
                  <td className="px-3 py-2.5">{route.name}</td>
                  <td className="px-3 py-2.5 tabular-nums">{eta.remainingDistanceKm} km</td>
                  <td className="px-3 py-2.5 tabular-nums">{eta.effectiveSpeedKmh} km/h</td>
                  <td className="px-3 py-2.5 tabular-nums font-semibold text-sky-600 dark:text-sky-400">
                    {eta.etaMinutes} min ({eta.arrivalTimeLabel})
                  </td>
                  <td className="px-3 py-2.5 tabular-nums">{occ.predictedPeakPct}%</td>
                  <td className="px-3 py-2.5">
                    <span
                      className={`badge text-[10px] ${
                        occ.riskLevel === 'critical'
                          ? 'bg-red-50 text-red-700 border-red-200 dark:bg-red-500/20 dark:text-red-300'
                          : occ.riskLevel === 'high'
                          ? 'bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-500/20 dark:text-orange-300'
                          : occ.riskLevel === 'moderate'
                          ? 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/20 dark:text-amber-300'
                          : 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/20 dark:text-emerald-300'
                      }`}
                    >
                      {occ.riskLevel.toUpperCase()}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Assistant embedded */}
      <SmartAssistant />
    </div>
  );
}
