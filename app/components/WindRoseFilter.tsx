'use client';

import {
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  Radar,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { Wind } from 'lucide-react';
import type { Flight, FlightFilters } from '@/lib/types';
import { bearingToSector } from '@/lib/geo';

const SECTORS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
const SECTOR_DEGREES: Record<string, number> = {
  N: 0, NE: 45, E: 90, SE: 135, S: 180, SW: 225, W: 270, NW: 315,
};

interface WindRoseFilterProps {
  flights: Flight[];
  filters: FlightFilters;
  onFiltersChange: (f: FlightFilters) => void;
}

export default function WindRoseFilter({ flights, filters, onFiltersChange }: WindRoseFilterProps) {
  // Count flights per wind-from sector
  const counts: Record<string, number> = Object.fromEntries(SECTORS.map((s) => [s, 0]));
  let withWind = 0;

  for (const flight of flights) {
    if (flight.windDirection == null) continue;
    withWind++;
    const sector = bearingToSector(flight.windDirection);
    counts[sector] = (counts[sector] ?? 0) + 1;
  }

  const data = SECTORS.map((sector) => ({
    sector,
    flights: counts[sector],
    pct: withWind > 0 ? Math.round((counts[sector] / withWind) * 100) : 0,
  }));

  const maxCount = Math.max(...data.map((d) => d.flights), 1);

  // Find dominant sector
  const dominant = data.reduce((a, b) => (a.flights > b.flights ? a : b));

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h4 className="text-xs font-semibold text-slate-500 uppercase flex items-center gap-1.5">
          <Wind className="w-3.5 h-3.5" /> Wind direction when flights pass
        </h4>
        {filters.windDirCenter !== null && (
          <button
            onClick={() => onFiltersChange({ ...filters, windDirCenter: null })}
            className="text-xs text-sky-600 hover:underline"
          >
            Clear wind filter
          </button>
        )}
      </div>

      {withWind === 0 ? (
        <p className="text-sm text-slate-400 py-4 text-center">
          No wind data available for these flights.
        </p>
      ) : (
        <>
          {/* Radar chart */}
          <ResponsiveContainer width="100%" height={220}>
            <RadarChart data={data} margin={{ top: 8, right: 20, bottom: 8, left: 20 }}>
              <PolarGrid stroke="#e2e8f0" />
              <PolarAngleAxis
                dataKey="sector"
                tick={{ fontSize: 11, fill: '#64748b' }}
              />
              <Radar
                name="Flights"
                dataKey="flights"
                stroke="#0284c7"
                fill="#0284c7"
                fillOpacity={0.35}
              />
              <Tooltip
                formatter={(v, _n, props) => [
                  `${v} flights (${(props.payload as { pct?: number } | undefined)?.pct ?? 0}%)`,
                  'Wind from',
                ]}
              />
            </RadarChart>
          </ResponsiveContainer>

          {/* Insight callout */}
          {dominant.pct >= 20 && (
            <div className="bg-sky-50 border border-sky-200 rounded-lg px-3 py-2 text-xs text-sky-800">
              <strong>{dominant.pct}%</strong> of flights occur when wind is from the{' '}
              <strong>{dominant.sector}</strong> — likely the active runway direction for a
              nearby airport.
            </div>
          )}

          {/* Sector bars + click-to-filter */}
          <div className="grid grid-cols-4 gap-1.5">
            {data.map((d) => {
              const isActive = filters.windDirCenter === SECTOR_DEGREES[d.sector];
              const barH = Math.round((d.flights / maxCount) * 40);
              return (
                <button
                  key={d.sector}
                  onClick={() =>
                    onFiltersChange({
                      ...filters,
                      windDirCenter: isActive ? null : SECTOR_DEGREES[d.sector],
                    })
                  }
                  className={`flex flex-col items-center gap-0.5 p-1.5 rounded-lg border transition-colors ${
                    isActive
                      ? 'bg-sky-100 border-sky-400'
                      : 'bg-white border-slate-200 hover:border-sky-300 hover:bg-sky-50'
                  }`}
                  title={`Filter: wind from ${d.sector}`}
                >
                  <div className="flex items-end justify-center w-full" style={{ height: 44 }}>
                    <div
                      className={`w-5 rounded-t transition-all ${isActive ? 'bg-sky-500' : 'bg-slate-300'}`}
                      style={{ height: Math.max(barH, 2) }}
                    />
                  </div>
                  <span className="text-xs font-semibold text-slate-700">{d.sector}</span>
                  <span className="text-xs text-slate-400">{d.flights}</span>
                </button>
              );
            })}
          </div>

          <p className="text-xs text-slate-400 text-center">
            Click a sector to filter the flight log by wind direction
          </p>
        </>
      )}
    </div>
  );
}
