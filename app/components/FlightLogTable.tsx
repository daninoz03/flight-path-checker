'use client';

import { useMemo, useState } from 'react';
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  getFilteredRowModel,
  flexRender,
  createColumnHelper,
  type SortingState,
} from '@tanstack/react-table';
import {
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Wind,
  Gauge,
  Clock,
  Download,
} from 'lucide-react';
import type { Flight, FlightFilters } from '@/lib/types';
import {
  formatDateTime,
  degreesToCompass,
  unixToHour,
  unixToDayOfWeek,
  isWindInSector,
} from '@/lib/geo';

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

interface FlightLogTableProps {
  flights: Flight[];
  filters: FlightFilters;
  onFiltersChange: (f: FlightFilters) => void;
  onRowClick: (id: string) => void;
  highlightedId: string | null;
}

const col = createColumnHelper<Flight>();

const columns = [
  col.accessor('firstSeen', {
    header: 'Date / Time (UTC)',
    cell: (info) => (
      <span className="whitespace-nowrap font-mono text-xs">
        {formatDateTime(info.getValue())}
      </span>
    ),
  }),
  col.accessor('callsign', {
    header: 'Callsign',
    cell: (info) => (
      <span className="font-semibold text-slate-800">
        {info.getValue() || <span className="text-slate-400 font-normal">{info.row.original.icao24}</span>}
      </span>
    ),
  }),
  col.accessor('originCountry', {
    header: 'Country',
    cell: (info) => <span className="text-slate-600">{info.getValue()}</span>,
  }),
  col.accessor('altFtAtClosest', {
    header: 'Altitude (ft)',
    cell: (info) => {
      const v = info.getValue();
      if (v == null) return <span className="text-slate-400">—</span>;
      const colour =
        v < 3000 ? 'text-red-600' :
        v < 8000 ? 'text-orange-500' :
        v < 18000 ? 'text-amber-500' : 'text-green-600';
      return <span className={`font-mono font-medium ${colour}`}>{v.toLocaleString()}</span>;
    },
    sortUndefined: 'last',
  }),
  col.accessor('closestApproachKm', {
    header: 'Closest (km)',
    cell: (info) => (
      <span className="font-mono">{info.getValue().toFixed(1)}</span>
    ),
  }),
  col.accessor('headingAtClosest', {
    header: 'Heading',
    cell: (info) => {
      const v = info.getValue();
      if (v == null) return <span className="text-slate-400">—</span>;
      return (
        <span className="font-mono">
          {Math.round(v)}° {degreesToCompass(v)}
        </span>
      );
    },
  }),
  col.accessor('windDirection', {
    header: 'Wind Dir',
    cell: (info) => {
      const dir = info.getValue();
      const spd = info.row.original.windSpeedKmh;
      if (dir == null) return <span className="text-slate-400">—</span>;
      return (
        <span className="inline-flex items-center gap-1 font-mono text-xs">
          <Wind className="w-3 h-3 text-sky-500" />
          {degreesToCompass(dir)} {spd != null ? `${spd} km/h` : ''}
        </span>
      );
    },
  }),
];

export default function FlightLogTable({
  flights,
  filters,
  onFiltersChange,
  onRowClick,
  highlightedId,
}: FlightLogTableProps) {
  const [sorting, setSorting] = useState<SortingState>([
    { id: 'firstSeen', desc: true },
  ]);

  const filtered = useMemo(
    () => applyFilters(flights, filters),
    [flights, filters],
  );

  const table = useReactTable({
    data: filtered,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
  });

  function exportCsv() {
    const header = ['Date (UTC)', 'Callsign', 'ICAO24', 'Country', 'Alt (ft)',
                    'Closest (km)', 'Heading', 'Wind Dir (°)', 'Wind Speed (km/h)'];
    const rows = filtered.map((f) => [
      formatDateTime(f.firstSeen),
      f.callsign,
      f.icao24,
      f.originCountry,
      f.altFtAtClosest ?? '',
      f.closestApproachKm,
      f.headingAtClosest ?? '',
      f.windDirection ?? '',
      f.windSpeedKmh ?? '',
    ]);
    const csv = [header, ...rows].map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'flights.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="flex flex-col gap-3">
      {/* Filter bar */}
      <FilterBar filters={filters} onChange={onFiltersChange} total={flights.length} shown={filtered.length} />

      {/* Export */}
      <div className="flex justify-between items-center">
        <p className="text-sm text-slate-500">
          Showing <strong>{filtered.length}</strong> of {flights.length} flights
        </p>
        <button
          onClick={exportCsv}
          className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-md border border-slate-300 hover:bg-slate-50 text-slate-600 transition-colors"
        >
          <Download className="w-3.5 h-3.5" /> Export CSV
        </button>
      </div>

      {/* Table */}
      <div className="overflow-x-auto rounded-xl border border-slate-200">
        <table className="w-full text-sm border-collapse">
          <thead>
            {table.getHeaderGroups().map((hg) => (
              <tr key={hg.id} className="bg-slate-50 border-b border-slate-200">
                {hg.headers.map((header) => (
                  <th
                    key={header.id}
                    className="px-3 py-2.5 text-left text-xs font-semibold text-slate-600 uppercase tracking-wide whitespace-nowrap cursor-pointer select-none hover:bg-slate-100"
                    onClick={header.column.getToggleSortingHandler()}
                  >
                    <span className="inline-flex items-center gap-1">
                      {flexRender(header.column.columnDef.header, header.getContext())}
                      {header.column.getIsSorted() === 'asc' ? (
                        <ArrowUp className="w-3 h-3" />
                      ) : header.column.getIsSorted() === 'desc' ? (
                        <ArrowDown className="w-3 h-3" />
                      ) : (
                        <ArrowUpDown className="w-3 h-3 opacity-30" />
                      )}
                    </span>
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody>
            {table.getRowModel().rows.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="px-4 py-12 text-center text-slate-400">
                  No flights match the current filters.
                </td>
              </tr>
            ) : (
              table.getRowModel().rows.map((row) => (
                <tr
                  key={row.id}
                  onClick={() => onRowClick(row.original.id)}
                  className={`border-b border-slate-100 cursor-pointer transition-colors ${
                    row.original.id === highlightedId
                      ? 'bg-violet-50 hover:bg-violet-100'
                      : 'hover:bg-sky-50'
                  }`}
                >
                  {row.getVisibleCells().map((cell) => (
                    <td key={cell.id} className="px-3 py-2">
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ─── Filter bar ────────────────────────────────────────────────────────────────

interface FilterBarProps {
  filters: FlightFilters;
  onChange: (f: FlightFilters) => void;
  total: number;
  shown: number;
}

function FilterBar({ filters, onChange }: FilterBarProps) {
  function toggleDay(d: number) {
    const next = filters.daysOfWeek.includes(d)
      ? filters.daysOfWeek.filter((x) => x !== d)
      : [...filters.daysOfWeek, d];
    onChange({ ...filters, daysOfWeek: next });
  }

  return (
    <div className="flex flex-wrap gap-4 p-3 rounded-xl bg-slate-50 border border-slate-200">
      {/* Day of week */}
      <div>
        <p className="text-xs font-semibold text-slate-500 uppercase mb-1.5">Day of week</p>
        <div className="flex gap-1">
          {DAY_NAMES.map((name, i) => (
            <button
              key={name}
              onClick={() => toggleDay(i)}
              className={`px-2 py-0.5 text-xs rounded-md border transition-colors ${
                filters.daysOfWeek.includes(i) || filters.daysOfWeek.length === 0
                  ? 'bg-sky-100 border-sky-300 text-sky-700 font-medium'
                  : 'bg-white border-slate-300 text-slate-500'
              }`}
            >
              {name}
            </button>
          ))}
        </div>
      </div>

      {/* Time of day */}
      <div className="flex items-end gap-2">
        <div>
          <label className="text-xs font-semibold text-slate-500 uppercase mb-1.5 flex items-center gap-1">
            <Clock className="w-3 h-3" /> Hour from
          </label>
          <input
            type="number"
            min={0}
            max={23}
            value={filters.hourFrom}
            onChange={(e) => onChange({ ...filters, hourFrom: Number(e.target.value) })}
            className="w-14 px-2 py-1 rounded border border-slate-300 text-sm text-center"
          />
        </div>
        <span className="pb-1 text-slate-400">–</span>
        <div>
          <label className="text-xs font-semibold text-slate-500 uppercase mb-1.5">to</label>
          <input
            type="number"
            min={0}
            max={23}
            value={filters.hourTo}
            onChange={(e) => onChange({ ...filters, hourTo: Number(e.target.value) })}
            className="w-14 px-2 py-1 rounded border border-slate-300 text-sm text-center"
          />
        </div>
      </div>

      {/* Wind direction */}
      <div>
        <label className="text-xs font-semibold text-slate-500 uppercase mb-1.5 flex items-center gap-1">
          <Wind className="w-3 h-3" /> Wind from
        </label>
        <div className="flex items-center gap-2">
          <select
            value={filters.windDirCenter ?? ''}
            onChange={(e) =>
              onChange({
                ...filters,
                windDirCenter: e.target.value === '' ? null : Number(e.target.value),
              })
            }
            className="px-2 py-1 rounded border border-slate-300 text-sm bg-white"
          >
            <option value="">Any</option>
            <option value="0">N (0°)</option>
            <option value="45">NE (45°)</option>
            <option value="90">E (90°)</option>
            <option value="135">SE (135°)</option>
            <option value="180">S (180°)</option>
            <option value="225">SW (225°)</option>
            <option value="270">W (270°)</option>
            <option value="315">NW (315°)</option>
          </select>
          {filters.windDirCenter !== null && (
            <span className="text-xs text-slate-500">
              ±{filters.windDirTolerance}°
              <input
                type="range"
                min={15}
                max={90}
                step={15}
                value={filters.windDirTolerance}
                onChange={(e) => onChange({ ...filters, windDirTolerance: Number(e.target.value) })}
                className="ml-1 w-20 accent-sky-500"
              />
            </span>
          )}
        </div>
      </div>

      {/* Altitude range */}
      <div>
        <label className="text-xs font-semibold text-slate-500 uppercase mb-1.5 flex items-center gap-1">
          <Gauge className="w-3 h-3" /> Alt (ft)
        </label>
        <div className="flex items-center gap-1">
          <input
            type="number"
            min={0}
            step={500}
            value={filters.altMinFt}
            onChange={(e) => onChange({ ...filters, altMinFt: Number(e.target.value) })}
            className="w-20 px-2 py-1 rounded border border-slate-300 text-sm text-center"
            placeholder="Min"
          />
          <span className="text-slate-400">–</span>
          <input
            type="number"
            min={0}
            step={500}
            value={filters.altMaxFt >= 999999 ? '' : filters.altMaxFt}
            onChange={(e) =>
              onChange({ ...filters, altMaxFt: e.target.value === '' ? 999999 : Number(e.target.value) })
            }
            className="w-20 px-2 py-1 rounded border border-slate-300 text-sm text-center"
            placeholder="Max"
          />
        </div>
      </div>

      {/* Reset */}
      <button
        onClick={() =>
          onChange({
            daysOfWeek: [],
            hourFrom: 0,
            hourTo: 23,
            windDirCenter: null,
            windDirTolerance: 45,
            altMinFt: 0,
            altMaxFt: 999999,
            maxApproachKm: 999,
          })
        }
        className="self-end text-xs text-sky-600 hover:underline"
      >
        Reset filters
      </button>
    </div>
  );
}

// ─── Filter logic ──────────────────────────────────────────────────────────────

function applyFilters(flights: Flight[], f: FlightFilters): Flight[] {
  return flights.filter((flight) => {
    const hour = unixToHour(flight.firstSeen);
    const day = unixToDayOfWeek(flight.firstSeen);

    if (f.daysOfWeek.length > 0 && !f.daysOfWeek.includes(day)) return false;
    if (hour < f.hourFrom || hour > f.hourTo) return false;

    if (f.windDirCenter !== null && flight.windDirection !== null) {
      if (!isWindInSector(flight.windDirection, f.windDirCenter, f.windDirTolerance)) {
        return false;
      }
    }

    const alt = flight.altFtAtClosest;
    if (alt !== null) {
      if (alt < f.altMinFt || alt > f.altMaxFt) return false;
    }

    if (flight.closestApproachKm > f.maxApproachKm) return false;

    return true;
  });
}
