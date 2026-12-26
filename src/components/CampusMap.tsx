import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { Layers, Map as MapIcon, Navigation } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { CircleMarker, MapContainer, Marker, Polyline, Popup, TileLayer, Tooltip, useMap } from 'react-leaflet';
import { BRANDING } from '../config/branding';
import type { Bus, Incident, Route } from '../types';
import { BUS_STATUS_META } from '../utils/format';

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function createBusDivIcon(bus: Bus, isSelected: boolean) {
  const color = BUS_STATUS_META[bus.status].markerHex;
  const ring = isSelected || bus.status === 'breakdown'
    ? `<span class="bus-pulse-ring" style="position:absolute;inset:-5px;border-radius:9999px;border:2px solid ${color};"></span>`
    : '';
  const size = isSelected ? 36 : 30;
  const label = escapeHtml(bus.number.replace('CC-', '').slice(0, 4));
  return L.divIcon({
    className: 'campus-bus-marker',
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    html: `
      <div style="position:relative;width:${size}px;height:${size}px;display:flex;align-items:center;justify-content:center;">
        ${ring}
        <div style="width:${size}px;height:${size}px;border-radius:9999px;background:${color};border:2.5px solid #ffffff;box-shadow:0 3px 10px rgba(6,13,31,0.35);display:flex;align-items:center;justify-content:center;color:white;font-weight:800;font-size:${isSelected ? 10 : 9}px;letter-spacing:-0.02em;">
          ${label}
        </div>
      </div>
    `,
  });
}

function createCampusIcon() {
  return L.divIcon({
    className: 'campus-bus-marker',
    iconSize: [34, 34],
    iconAnchor: [17, 17],
    html: `
      <div style="width:34px;height:34px;border-radius:10px;background:#0b1530;border:2.5px solid #38bdf8;box-shadow:0 4px 12px rgba(6,13,31,0.4);display:flex;align-items:center;justify-content:center;color:#38bdf8;font-weight:800;font-size:11px;">
        AU
      </div>
    `,
  });
}

function MapRecenter({ target }: { target: [number, number] | null }) {
  const map = useMap();
  useEffect(() => {
    if (target) {
      map.panTo(target, { animate: true, duration: 0.6 });
    }
  }, [map, target]);
  return null;
}

interface CampusMapProps {
  buses: Bus[];
  routes: Route[];
  selectedBusId?: string;
  onSelectBus?: (busId: string) => void;
  incidents?: Incident[];
  heightClass?: string;
  showAllRoutes?: boolean;
  defaultSchematic?: boolean;
}

export function CampusMap({
  buses,
  routes,
  selectedBusId,
  onSelectBus,
  incidents = [],
  heightClass = 'h-[420px]',
  showAllRoutes = true,
  defaultSchematic = false,
}: CampusMapProps) {
  const [schematicMode, setSchematicMode] = useState(defaultSchematic);
  const [tileErrors, setTileErrors] = useState(0);
  const [focusTarget, setFocusTarget] = useState<[number, number] | null>(null);

  const selectedBus = buses.find((b) => b.id === selectedBusId);
  const visibleRoutes = useMemo(() => {
    if (showAllRoutes) return routes;
    return selectedBus ? routes.filter((r) => r.id === selectedBus.routeId) : routes.slice(0, 1);
  }, [routes, selectedBus, showAllRoutes]);

  useEffect(() => {
    if (tileErrors >= 6 && !schematicMode) {
      setSchematicMode(true);
    }
  }, [tileErrors, schematicMode]);

  const campusIcon = useMemo(() => createCampusIcon(), []);

  const handleRecenterSelected = () => {
    if (selectedBus) {
      setFocusTarget([selectedBus.currentLat, selectedBus.currentLng]);
    } else {
      setFocusTarget(BRANDING.campusCoords);
    }
  };

  return (
    <div className="relative overflow-hidden rounded-2xl border border-slate-200 dark:border-navy-700 bg-slate-100 dark:bg-navy-950">
      {/* Top overlay controls */}
      <div className="absolute left-3 top-3 z-[400] flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setSchematicMode((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-navy-600 bg-white/95 dark:bg-navy-900/95 px-2.5 py-1.5 text-xs font-semibold text-navy-900 dark:text-white shadow-sm backdrop-blur hover:bg-slate-50 dark:hover:bg-navy-800"
        >
          {schematicMode ? <MapIcon className="h-3.5 w-3.5 text-sky-500" /> : <Layers className="h-3.5 w-3.5 text-sky-500" />}
          {schematicMode ? 'Live OSM Tiles' : 'Schematic View'}
        </button>
        {!schematicMode && (
          <button
            type="button"
            onClick={handleRecenterSelected}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-navy-600 bg-white/95 dark:bg-navy-900/95 px-2.5 py-1.5 text-xs font-semibold text-navy-900 dark:text-white shadow-sm backdrop-blur hover:bg-slate-50 dark:hover:bg-navy-800"
          >
            <Navigation className="h-3.5 w-3.5 text-emerald-500" />
            Center
          </button>
        )}
      </div>

      {/* Simulated GPS badge */}
      <div className="absolute right-3 top-3 z-[400] rounded-xl border border-sky-300/60 bg-navy-900/90 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-sky-300 backdrop-blur">
        Simulated GPS
      </div>

      {schematicMode ? (
        <SchematicRouteMap
          buses={buses}
          routes={visibleRoutes}
          selectedBusId={selectedBusId}
          onSelectBus={onSelectBus}
          incidents={incidents}
          heightClass={heightClass}
        />
      ) : (
        <div className={heightClass}>
          <MapContainer
            center={BRANDING.campusCoords}
            zoom={11}
            scrollWheelZoom={true}
            className="h-full w-full"
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              eventHandlers={{
                tileerror: () => setTileErrors((c) => c + 1),
              }}
            />
            <MapRecenter target={focusTarget} />

            {/* Route Polylines & Stops */}
            {visibleRoutes.map((route) => {
              const positions = route.stops.map((s) => [s.lat, s.lng] as [number, number]);
              const isHighlighted = selectedBus?.routeId === route.id;
              return (
                <div key={route.id}>
                  <Polyline
                    positions={positions}
                    pathOptions={{
                      color: route.color,
                      weight: isHighlighted ? 5 : 3,
                      opacity: isHighlighted ? 0.92 : 0.5,
                      dashArray: isHighlighted ? undefined : '5,6',
                    }}
                  />
                  {route.stops
                    .filter((s) => !s.isCampus)
                    .map((stop) => (
                      <CircleMarker
                        key={stop.id}
                        center={[stop.lat, stop.lng]}
                        radius={isHighlighted ? 5 : 3.5}
                        pathOptions={{
                          color: route.color,
                          fillColor: '#ffffff',
                          fillOpacity: 1,
                          weight: 2,
                        }}
                      >
                        <Tooltip direction="top" offset={[0, -4]}>
                          <div className="text-xs font-semibold">{stop.name}</div>
                          <div className="text-[10px] text-slate-500">
                            {route.code} • AM {stop.scheduledMorningTime}
                          </div>
                        </Tooltip>
                      </CircleMarker>
                    ))}
                </div>
              );
            })}

            {/* Campus Terminus */}
            <Marker position={BRANDING.campusCoords} icon={campusIcon}>
              <Popup>
                <div className="text-xs">
                  <p className="font-bold text-navy-900">{BRANDING.campusLabel}</p>
                  <p className="text-slate-600">Primary destination for all demo routes</p>
                </div>
              </Popup>
            </Marker>

            {/* Bus Markers */}
            {buses.map((bus) => {
              const route = routes.find((r) => r.id === bus.routeId);
              const isSelected = bus.id === selectedBusId;
              return (
                <Marker
                  key={bus.id}
                  position={[bus.currentLat, bus.currentLng]}
                  icon={createBusDivIcon(bus, isSelected)}
                  eventHandlers={{
                    click: () => onSelectBus?.(bus.id),
                  }}
                >
                  <Popup>
                    <div className="min-w-[160px] text-xs space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-sm">{bus.number}</span>
                        <span
                          className="rounded-full px-2 py-0.5 text-[10px] font-semibold text-white"
                          style={{ background: BUS_STATUS_META[bus.status].markerHex }}
                        >
                          {BUS_STATUS_META[bus.status].label}
                        </span>
                      </div>
                      <p className="text-slate-600">{route?.name ?? bus.routeId}</p>
                      <p>Speed: <strong>{bus.speedKmh} km/h</strong> • Delay: <strong>{bus.delayMinutes}m</strong></p>
                      <p>Load: <strong>{bus.occupiedSeats}/{Math.max(0, bus.capacity - bus.unavailableSeats)}</strong></p>
                    </div>
                  </Popup>
                </Marker>
              );
            })}
          </MapContainer>
        </div>
      )}

      {/* Map legend */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 dark:border-navy-700 bg-white dark:bg-navy-900 px-3 py-2 text-[11px] text-slate-600 dark:text-slate-300">
        <div className="flex flex-wrap items-center gap-3">
          {(['running', 'delayed', 'overcrowded', 'breakdown', 'maintenance', 'completed'] as const).map((st) => (
            <span key={st} className="flex items-center gap-1">
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: BUS_STATUS_META[st].markerHex }}
              />
              {BUS_STATUS_META[st].label}
            </span>
          ))}
        </div>
        <span className="text-[10px] text-slate-400">
          {tileErrors >= 6 ? 'Auto-switched to offline schematic view' : 'Illustrative coordinates • OpenStreetMap'}
        </span>
      </div>
    </div>
  );
}

function SchematicRouteMap({
  buses,
  routes,
  selectedBusId,
  onSelectBus,
  incidents,
  heightClass,
}: {
  buses: Bus[];
  routes: Route[];
  selectedBusId?: string;
  onSelectBus?: (busId: string) => void;
  incidents: Incident[];
  heightClass: string;
}) {
  const width = 860;
  const height = 460;
  const padLeft = 90;
  const padRight = 128;
  const padTop = 76;
  const padBottom = 60;

  const allPoints = useMemo(() => {
    const pts: Array<{ lat: number; lng: number }> = [
      { lat: BRANDING.campusCoords[0], lng: BRANDING.campusCoords[1] },
    ];
    for (const r of routes) {
      for (const s of r.stops) pts.push({ lat: s.lat, lng: s.lng });
    }
    for (const b of buses) pts.push({ lat: b.currentLat, lng: b.currentLng });
    return pts;
  }, [routes, buses]);

  const bounds = useMemo(() => {
    let minLat = Infinity, maxLat = -Infinity, minLng = Infinity, maxLng = -Infinity;
    for (const p of allPoints) {
      minLat = Math.min(minLat, p.lat);
      maxLat = Math.max(maxLat, p.lat);
      minLng = Math.min(minLng, p.lng);
      maxLng = Math.max(maxLng, p.lng);
    }
    return {
      minLat,
      maxLat: maxLat === minLat ? minLat + 0.1 : maxLat,
      minLng,
      maxLng: maxLng === minLng ? minLng + 0.1 : maxLng,
    };
  }, [allPoints]);

  const project = (lat: number, lng: number) => {
    const x = padLeft + ((lng - bounds.minLng) / (bounds.maxLng - bounds.minLng)) * (width - padLeft - padRight);
    const y = padTop + (1 - (lat - bounds.minLat) / (bounds.maxLat - bounds.minLat)) * (height - padTop - padBottom);
    return { x, y };
  };

  const campusPt = project(BRANDING.campusCoords[0], BRANDING.campusCoords[1]);

  return (
    <div className={`${heightClass} w-full bg-slate-900 relative overflow-hidden`}>
      <svg viewBox={`0 0 ${width} ${height}`} className="h-full w-full">
        {/* Subtle coordinate grid */}
        <defs>
          <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
            <path d="M 40 0 L 0 0 0 40" fill="none" stroke="rgba(56,189,248,0.08)" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width={width} height={height} fill="url(#grid)" />

        {/* Routes */}
        {routes.map((r) => {
          const pts = r.stops.map((s) => project(s.lat, s.lng));
          const d = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
          const isSelectedRoute = buses.find((b) => b.id === selectedBusId)?.routeId === r.id;
          return (
            <g key={r.id}>
              <path
                d={d}
                fill="none"
                stroke={r.color}
                strokeWidth={isSelectedRoute ? 4.5 : 2.5}
                strokeOpacity={isSelectedRoute ? 0.95 : 0.45}
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeDasharray={isSelectedRoute ? undefined : '6 5'}
              />
              {r.stops.filter((s) => !s.isCampus).map((stop) => {
                const pt = project(stop.lat, stop.lng);
                const nearRight = pt.x > width - 190;
                return (
                  <g key={stop.id}>
                    <circle cx={pt.x} cy={pt.y} r={isSelectedRoute ? 4.5 : 3} fill="#0b1530" stroke={r.color} strokeWidth={2} />
                    {isSelectedRoute && (
                      <text
                        x={nearRight ? pt.x - 9 : pt.x + 9}
                        y={pt.y + 4}
                        textAnchor={nearRight ? 'end' : 'start'}
                        fontSize="11"
                        fill="#e2e8f0"
                        fontWeight="600"
                      >
                        {stop.name}
                      </text>
                    )}
                  </g>
                );
              })}
            </g>
          );
        })}

        {/* Active incidents pulse */}
        {incidents
          .filter((i) => i.status !== 'resolved' && i.severity === 'critical')
          .map((inc) => {
            const p = project(inc.lat, inc.lng);
            return (
              <circle
                key={inc.id}
                cx={p.x}
                cy={p.y}
                r={22}
                fill="rgba(239,68,68,0.18)"
                stroke="#ef4444"
                strokeWidth={1.5}
                strokeDasharray="3 3"
              />
            );
          })}

        {/* Campus Hub */}
        <g transform={`translate(${campusPt.x}, ${campusPt.y})`}>
          <rect x={-16} y={-16} width={32} height={32} rx={8} fill="#0b1530" stroke="#38bdf8" strokeWidth={2.5} />
          <text textAnchor="middle" dominantBaseline="central" fontSize="11" fontWeight="800" fill="#38bdf8">
            AU
          </text>
          <text y={28} textAnchor="middle" fontSize="11" fontWeight="700" fill="#e2e8f0">
            AU Campus
          </text>
        </g>

        {/* Moving Buses */}
        {buses.map((bus) => {
          const pt = project(bus.currentLat, bus.currentLng);
          const color = BUS_STATUS_META[bus.status].markerHex;
          const isSelected = bus.id === selectedBusId;
          return (
            <g
              key={bus.id}
              transform={`translate(${pt.x}, ${pt.y})`}
              onClick={() => onSelectBus?.(bus.id)}
              className="cursor-pointer"
            >
              {isSelected && <circle r={19} fill="none" stroke={color} strokeWidth={2} strokeOpacity={0.6} />}
              <circle r={isSelected ? 14 : 11} fill={color} stroke="#ffffff" strokeWidth={2} />
              <text textAnchor="middle" dominantBaseline="central" fontSize={isSelected ? '9' : '8'} fontWeight="800" fill="#ffffff">
                {bus.number.replace('CC-', '')}
              </text>
              {isSelected && (
                <text y={-18} textAnchor="middle" fontSize="10" fontWeight="700" fill="#ffffff">
                  {bus.number}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
