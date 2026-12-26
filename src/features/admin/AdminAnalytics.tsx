import { useMemo } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { SimulatedTag } from '../../components/StatusBadge';
import { useAppStore } from '../../store/useAppStore';
import { FEEDBACK_CATEGORY_LABELS, getOccupancyRatio } from '../../utils/format';

const PIE_COLORS = ['#0284c7', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#64748b'];

export function AdminAnalytics() {
  const buses = useAppStore((s) => s.buses);
  const routes = useAppStore((s) => s.routes);
  const history = useAppStore((s) => s.history);
  const feedback = useAppStore((s) => s.feedback);
  const simulation = useAppStore((s) => s.simulation);

  const occupancyData = useMemo(
    () =>
      buses
        .filter((b) => b.status !== 'maintenance')
        .map((b) => ({
          name: b.number,
          occupancyPct: getOccupancyRatio(b.occupiedSeats, b.capacity, b.unavailableSeats),
          passengers: b.occupiedSeats,
        })),
    [buses]
  );

  const routeDemandData = useMemo(
    () =>
      routes.map((r) => {
        const riders = buses
          .filter((b) => b.routeId === r.id)
          .reduce((acc, b) => acc + b.occupiedSeats, 0);
        const estFuel = Number((r.distanceKm / 4.5).toFixed(1));
        return {
          name: r.code,
          route: r.name,
          riders,
          estFuel,
        };
      }),
    [routes, buses]
  );

  const weeklyData = useMemo(() => history.slice(-10), [history]);

  const peakHoursData = useMemo(() => {
    const boost = simulation.peakHourBoost ? 1.25 : 1.0;
    return [
      { hour: '07:00', riders: Math.round(45 * boost) },
      { hour: '07:30', riders: Math.round(130 * boost) },
      { hour: '08:00', riders: Math.round(240 * boost) },
      { hour: '08:30', riders: Math.round(180 * boost) },
      { hour: '12:30', riders: Math.round(70 * boost) },
      { hour: '16:45', riders: Math.round(230 * boost) },
      { hour: '17:15', riders: Math.round(190 * boost) },
      { hour: '18:00', riders: Math.round(62 * boost) },
    ];
  }, [simulation.peakHourBoost]);

  const feedbackData = useMemo(() => {
    const counts = new Map<string, number>();
    for (const f of feedback) {
      counts.set(f.category, (counts.get(f.category) ?? 0) + 1);
    }
    return Array.from(counts.entries()).map(([cat, value]) => ({
      name: FEEDBACK_CATEGORY_LABELS[cat as keyof typeof FEEDBACK_CATEGORY_LABELS] ?? cat,
      value,
    }));
  }, [feedback]);

  const fuelData = useMemo(() => history.slice(-7), [history]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-navy-900 dark:text-white">
            Transport Analytics & KPIs
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Interactive charts backed by 30-day synthetic historical data and live simulation events.
          </p>
        </div>
        <SimulatedTag label="Synthetic History" />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Bus Occupancy */}
        <div className="card p-4 space-y-3">
          <h3 className="text-sm font-bold text-navy-900 dark:text-white">Live Bus Occupancy (%)</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={occupancyData}>
                <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="occupancyPct" name="Occupancy %" radius={[6, 6, 0, 0]}>
                  {occupancyData.map((entry, i) => (
                    <Cell
                      key={i}
                      fill={
                        entry.occupancyPct >= 93
                          ? '#ef4444'
                          : entry.occupancyPct >= 78
                          ? '#f59e0b'
                          : '#0284c7'
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Route-wise Student Demand */}
        <div className="card p-4 space-y-3">
          <h3 className="text-sm font-bold text-navy-900 dark:text-white">Route-wise Student Demand</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={routeDemandData}>
                <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="riders" name="Students" fill="#10b981" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* On-time % & Avg Delay */}
        <div className="card p-4 space-y-3">
          <h3 className="text-sm font-bold text-navy-900 dark:text-white">On-Time Arrival (%) & Avg Delay (min)</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={weeklyData}>
                <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
                <XAxis dataKey="dayLabel" tick={{ fontSize: 10 }} />
                <YAxis yAxisId="left" domain={[50, 100]} tick={{ fontSize: 11 }} />
                <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Line yAxisId="left" type="monotone" dataKey="onTimePercentage" name="On-Time %" stroke="#10b981" strokeWidth={2.5} dot={{ r: 3 }} />
                <Line yAxisId="right" type="monotone" dataKey="avgDelayMin" name="Avg Delay (m)" stroke="#f59e0b" strokeWidth={2.5} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Peak Travel Hours */}
        <div className="card p-4 space-y-3">
          <h3 className="text-sm font-bold text-navy-900 dark:text-white">
            Peak Travel Hours {simulation.peakHourBoost && <span className="text-xs text-amber-500">(+25% Surge Active)</span>}
          </h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={peakHoursData}>
                <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
                <XAxis dataKey="hour" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Area type="monotone" dataKey="riders" name="Expected Riders" stroke="#0284c7" fill="#38bdf8" fillOpacity={0.28} strokeWidth={2.5} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Weekly Transport Usage & Fuel */}
        <div className="card p-4 space-y-3">
          <h3 className="text-sm font-bold text-navy-900 dark:text-white">Estimated Daily Fuel Consumption (L)</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={fuelData}>
                <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
                <XAxis dataKey="dayLabel" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="fuelLitersEstimated" name="Est. Fuel (L)" fill="#6366f1" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Feedback Categories */}
        <div className="card p-4 space-y-3">
          <h3 className="text-sm font-bold text-navy-900 dark:text-white">Student Feedback Categories</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={feedbackData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={84} label>
                  {feedbackData.map((_, i) => (
                    <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
