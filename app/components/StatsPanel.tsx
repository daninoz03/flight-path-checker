'use client';

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from 'recharts';
import { Plane, Clock, TrendingUp, Calendar } from 'lucide-react';
import type { Flight } from '@/lib/types';
import { unixToHour, unixToDate } from '@/lib/geo';

interface StatsPanelProps {
  flights: Flight[];
}

export default function StatsPanel({ flights }: StatsPanelProps) {
  if (flights.length === 0) {
    return (
      <div className="flex items-center justify-center h-40 text-slate-400 text-sm">
        No flight data to display.
      </div>
    );
  }

  // ── Summary stats ──────────────────────────────────────────────────────────
  const dates = [...new Set(flights.map((f) => unixToDate(f.firstSeen)))].sort();
  const dayCount = dates.length || 1;
  const avgPerDay = (flights.length / dayCount).toFixed(1);

  const hours = flights.map((f) => unixToHour(f.firstSeen));
  const busiest = hours.sort((a, b) =>
    hours.filter((h) => h === b).length - hours.filter((h) => h === a).length,
  )[0];

  const alts = flights.map((f) => f.altFtAtClosest).filter((a) => a != null) as number[];
  const avgAlt = alts.length > 0 ? Math.round(alts.reduce((s, a) => s + a, 0) / alts.length) : null;

  // ── Per-day bar chart ──────────────────────────────────────────────────────
  const perDay: { date: string; count: number }[] = dates.map((date) => ({
    date: date.slice(5), // 'MM-DD'
    count: flights.filter((f) => unixToDate(f.firstSeen) === date).length,
  }));

  // ── Per-hour bar chart ─────────────────────────────────────────────────────
  const perHour: { hour: string; count: number }[] = Array.from({ length: 24 }, (_, h) => ({
    hour: String(h).padStart(2, '0'),
    count: flights.filter((f) => unixToHour(f.firstSeen) === h).length,
  }));

  return (
    <div className="flex flex-col gap-5">
      {/* Summary cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <StatCard icon={<Plane className="w-4 h-4" />} label="Total flights" value={flights.length} />
        <StatCard icon={<Calendar className="w-4 h-4" />} label="Avg per day" value={avgPerDay} />
        <StatCard
          icon={<Clock className="w-4 h-4" />}
          label="Peak hour"
          value={`${String(busiest).padStart(2, '0')}:00 UTC`}
        />
        <StatCard
          icon={<TrendingUp className="w-4 h-4" />}
          label="Avg altitude"
          value={avgAlt != null ? `${avgAlt.toLocaleString()} ft` : '—'}
        />
      </div>

      {/* Flights per day */}
      <div>
        <h4 className="text-xs font-semibold text-slate-500 uppercase mb-2">Flights per day</h4>
        <ResponsiveContainer width="100%" height={120}>
          <BarChart data={perDay} margin={{ top: 0, right: 0, bottom: 0, left: -20 }}>
            <XAxis dataKey="date" tick={{ fontSize: 10 }} />
            <YAxis tick={{ fontSize: 10 }} allowDecimals={false} />
            <Tooltip
              contentStyle={{ fontSize: 12, borderRadius: 8 }}
              formatter={(v) => [v, 'flights']}
            />
            <Bar dataKey="count" radius={[4, 4, 0, 0]}>
              {perDay.map((_, i) => (
                <Cell key={i} fill="#0284c7" />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Flights per hour */}
      <div>
        <h4 className="text-xs font-semibold text-slate-500 uppercase mb-2">Flights by hour of day (UTC)</h4>
        <ResponsiveContainer width="100%" height={120}>
          <BarChart data={perHour} margin={{ top: 0, right: 0, bottom: 0, left: -20 }}>
            <XAxis
              dataKey="hour"
              tick={{ fontSize: 9 }}
              interval={2}
              tickFormatter={(v) => `${v}h`}
            />
            <YAxis tick={{ fontSize: 10 }} allowDecimals={false} />
            <Tooltip
              contentStyle={{ fontSize: 12, borderRadius: 8 }}
              formatter={(v) => [v, 'flights']}
              labelFormatter={(l) => `${l}:00 UTC`}
            />
            <Bar dataKey="count" radius={[4, 4, 0, 0]}>
              {perHour.map((d, i) => {
                const hour = parseInt(d.hour);
                // Night (22-06) = dark, morning rush (06-10) = sky, midday = blue, evening = amber
                const fill =
                  hour < 6 || hour >= 22 ? '#1e293b' :
                  hour < 10 ? '#0284c7' :
                  hour < 18 ? '#3b82f6' : '#f59e0b';
                return <Cell key={i} fill={fill} />;
              })}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

function StatCard({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string | number;
}) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-3 flex flex-col gap-1">
      <div className="flex items-center gap-1.5 text-sky-600">{icon}</div>
      <p className="text-xs text-slate-500 leading-tight">{label}</p>
      <p className="text-lg font-semibold text-slate-900 leading-tight">{value}</p>
    </div>
  );
}
