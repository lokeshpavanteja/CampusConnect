import { Armchair, ShieldAlert } from 'lucide-react';
import { useState } from 'react';
import type { Bus, SeatMapItem, SeatReservation } from '../types';
import { getAvailableSeats, getOccupancyRatio } from '../utils/format';

interface BusSeatMapProps {
  bus: Bus;
  activeReservation?: SeatReservation;
  onReserve?: (seatNumber: number) => { ok: boolean; error?: string };
  onCancel?: (reservationId: string) => void;
  readOnly?: boolean;
}

export function BusSeatMap({
  bus,
  activeReservation,
  onReserve,
  onCancel,
  readOnly = false,
}: BusSeatMapProps) {
  const [selectedSeat, setSelectedSeat] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const usableCapacity = Math.max(0, bus.capacity - bus.unavailableSeats);
  const availableCount = getAvailableSeats(bus.occupiedSeats, bus.capacity, bus.unavailableSeats);
  const occupancyPct = getOccupancyRatio(bus.occupiedSeats, bus.capacity, bus.unavailableSeats);

  const rows: SeatMapItem[][] = [];
  for (let i = 0; i < bus.seatLayout.length; i += 4) {
    rows.push(bus.seatLayout.slice(i, i + 4));
  }

  const crowding =
    occupancyPct >= 93
      ? { label: 'Overcrowded', cls: 'text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-500/15 border-red-200 dark:border-red-500/30' }
      : occupancyPct >= 75
      ? { label: 'Moderate', cls: 'text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-500/15 border-amber-200 dark:border-amber-500/30' }
      : { label: 'Comfortable', cls: 'text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200 dark:border-emerald-500/30' };

  const handleSeatClick = (seat: SeatMapItem) => {
    setErrorMsg(null);
    if (readOnly) return;
    if (seat.status !== 'available') {
      setErrorMsg(`Seat #${seat.seatNumber} is ${seat.status}. Please select a green available seat.`);
      return;
    }
    setSelectedSeat(seat.seatNumber);
  };

  const handleConfirmReserve = () => {
    if (!selectedSeat || !onReserve) return;
    const res = onReserve(selectedSeat);
    if (!res.ok) {
      setErrorMsg(res.error ?? 'Could not reserve seat.');
    } else {
      setSelectedSeat(null);
      setErrorMsg(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Metrics bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="card-muted p-3">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Total Capacity</p>
          <p className="text-xl font-bold text-navy-900 dark:text-white tabular-nums">{bus.capacity}</p>
          <p className="text-[11px] text-slate-400">{usableCapacity} usable</p>
        </div>
        <div className="card-muted p-3">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Occupied</p>
          <p className="text-xl font-bold text-red-600 dark:text-red-400 tabular-nums">{bus.occupiedSeats}</p>
          <p className="text-[11px] text-slate-400">{occupancyPct}% filled</p>
        </div>
        <div className="card-muted p-3">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Available</p>
          <p className="text-xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">{availableCount}</p>
          <p className="text-[11px] text-slate-400">Open seats</p>
        </div>
        <div className="card-muted p-3 flex flex-col justify-between">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Crowding</p>
          <span className={`badge w-fit ${crowding.cls}`}>{crowding.label}</span>
          <p className="text-[11px] text-slate-400">{bus.number}</p>
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-600 dark:text-slate-300">
        <span className="flex items-center gap-1.5">
          <span className="h-3.5 w-3.5 rounded border border-emerald-500 bg-emerald-500/20" /> Available
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-3.5 w-3.5 rounded border border-red-500 bg-red-500/25" /> Occupied
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-3.5 w-3.5 rounded border border-blue-500 bg-blue-500/25" /> Reserved
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-3.5 w-3.5 rounded border border-slate-400 bg-slate-300/60 dark:bg-slate-600/50" /> Unavailable
        </span>
      </div>

      {/* Cabin layout */}
      <div className="rounded-2xl border border-slate-200 dark:border-navy-700 bg-slate-50 dark:bg-navy-950/60 p-4 max-w-md mx-auto">
        <div className="mb-3 flex items-center justify-between border-b border-dashed border-slate-300 dark:border-navy-700 pb-2 text-xs text-slate-500 dark:text-slate-400">
          <span className="font-semibold uppercase tracking-wider">Front Entrance</span>
          <span className="rounded-md bg-navy-900 px-2 py-0.5 text-[10px] font-semibold text-white dark:bg-sky-500/20 dark:text-sky-300">
            Driver
          </span>
        </div>

        <div className="space-y-2">
          {rows.map((row, rowIdx) => (
            <div key={rowIdx} className="grid grid-cols-5 gap-2 items-center">
              {[0, 1].map((idx) => {
                const seat = row[idx];
                if (!seat) return <div key={`e-${idx}`} />;
                return (
                  <SeatButton
                    key={seat.seatNumber}
                    seat={seat}
                    selected={selectedSeat === seat.seatNumber}
                    readOnly={readOnly}
                    onClick={() => handleSeatClick(seat)}
                  />
                );
              })}
              <div className="text-center text-[10px] font-mono text-slate-400 select-none">
                {rowIdx + 1}
              </div>
              {[2, 3].map((idx) => {
                const seat = row[idx];
                if (!seat) return <div key={`e-${idx}`} />;
                return (
                  <SeatButton
                    key={seat.seatNumber}
                    seat={seat}
                    selected={selectedSeat === seat.seatNumber}
                    readOnly={readOnly}
                    onClick={() => handleSeatClick(seat)}
                  />
                );
              })}
            </div>
          ))}
        </div>
      </div>

      {/* Action / Error area */}
      {errorMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 dark:bg-red-500/15 dark:border-red-500/30 px-3 py-2 text-xs font-medium text-red-700 dark:text-red-300">
          <ShieldAlert className="h-4 w-4 shrink-0" />
          {errorMsg}
        </div>
      )}

      {!readOnly && activeReservation && activeReservation.busId !== bus.id && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 dark:bg-amber-500/15 dark:border-amber-500/30 p-3">
          <div className="text-xs">
            <span className="font-semibold text-amber-900 dark:text-amber-200">
              You already hold Seat #{activeReservation.seatNumber} on another bus.
            </span>
            <p className="text-amber-700 dark:text-amber-300 mt-0.5">
              Cancel that reservation first to book on {bus.number} (duplicate reservations blocked).
            </p>
          </div>
          {onCancel && (
            <button onClick={() => onCancel(activeReservation.id)} className="btn-secondary text-xs py-1.5">
              Cancel Existing
            </button>
          )}
        </div>
      )}

      {!readOnly && activeReservation && activeReservation.busId === bus.id && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50 dark:bg-blue-500/15 dark:border-blue-500/30 p-3">
          <div className="text-sm">
            <span className="font-semibold text-blue-800 dark:text-blue-200">
              Active Reservation: Seat #{activeReservation.seatNumber}
            </span>
            <p className="text-xs text-blue-600 dark:text-blue-300">
              Synced with driver and transport admin dashboards.
            </p>
          </div>
          {onCancel && (
            <button onClick={() => onCancel(activeReservation.id)} className="btn-secondary text-xs py-1.5">
              Cancel Reservation
            </button>
          )}
        </div>
      )}

      {!readOnly && selectedSeat !== null && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 dark:bg-emerald-500/15 dark:border-emerald-500/30 p-3">
          <div className="text-sm">
            <span className="font-semibold text-emerald-800 dark:text-emerald-200">
              Request Seat #{selectedSeat} on {bus.number}?
            </span>
            <p className="text-xs text-emerald-700 dark:text-emerald-300">
              Duplicate reservations and overbooking are automatically blocked.
            </p>
          </div>
          <div className="flex gap-2">
            <button onClick={() => setSelectedSeat(null)} className="btn-secondary text-xs py-1.5">
              Clear
            </button>
            <button onClick={handleConfirmReserve} className="btn-primary text-xs py-1.5">
              Reserve Seat #{selectedSeat}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function SeatButton({
  seat,
  selected,
  readOnly,
  onClick,
}: {
  seat: SeatMapItem;
  selected: boolean;
  readOnly: boolean;
  onClick: () => void;
}) {
  const clsMap = {
    available: selected
      ? 'border-emerald-600 bg-emerald-500 text-white ring-2 ring-emerald-400/50'
      : 'border-emerald-400 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-500/20 dark:text-emerald-300 dark:hover:bg-emerald-500/30',
    occupied:
      'border-red-300 bg-red-100 text-red-700 dark:border-red-500/40 dark:bg-red-500/20 dark:text-red-300',
    reserved:
      'border-blue-400 bg-blue-100 text-blue-700 dark:border-blue-500/40 dark:bg-blue-500/25 dark:text-blue-200',
    unavailable:
      'border-slate-300 bg-slate-200 text-slate-500 dark:border-slate-600 dark:bg-slate-700/60 dark:text-slate-400',
  };

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={readOnly && seat.status !== 'available'}
      title={`Seat #${seat.seatNumber} (${seat.status})`}
      className={`flex flex-col items-center justify-center rounded-lg border py-1.5 px-1 text-[10px] font-bold transition ${clsMap[seat.status]} ${
        readOnly ? 'cursor-default' : seat.status === 'available' ? 'cursor-pointer active:scale-95' : 'cursor-not-allowed opacity-90'
      }`}
      aria-label={`Seat ${seat.seatNumber}, ${seat.status}`}
    >
      <Armchair className="h-3.5 w-3.5" />
      <span className="mt-0.5 tabular-nums">{seat.seatNumber}</span>
    </button>
  );
}
