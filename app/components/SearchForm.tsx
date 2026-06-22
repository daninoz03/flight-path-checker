'use client';

import { useState, useRef, useEffect } from 'react';
import { MapPin, Search, Loader2, CalendarDays, Radius } from 'lucide-react';
import type { GeocodeResult } from '@/lib/types';

interface SearchFormProps {
  onSearch: (params: {
    lat: number;
    lng: number;
    address: string;
    startDate: string;
    endDate: string;
    radiusKm: number;
  }) => void;
  isLoading: boolean;
}

const DEFAULT_RADIUS = 5;

function getDefaultDates() {
  const end = new Date();
  end.setDate(end.getDate() - 2); // 2-day lag for OpenSky historical data
  const start = new Date(end);
  start.setDate(start.getDate() - 6); // 7-day window by default
  return {
    startDate: start.toISOString().slice(0, 10),
    endDate: end.toISOString().slice(0, 10),
  };
}

export default function SearchForm({ onSearch, isLoading }: SearchFormProps) {
  const { startDate: defaultStart, endDate: defaultEnd } = getDefaultDates();

  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<GeocodeResult[]>([]);
  const [selected, setSelected] = useState<GeocodeResult | null>(null);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [geocoding, setGeocoding] = useState(false);
  const [startDate, setStartDate] = useState(defaultStart);
  const [endDate, setEndDate] = useState(defaultEnd);
  const [radiusKm, setRadiusKm] = useState(DEFAULT_RADIUS);

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);

  // Close suggestions on outside click
  useEffect(() => {
    function onPointerDown(e: PointerEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setShowSuggestions(false);
      }
    }
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, []);

  async function fetchSuggestions(q: string) {
    if (q.length < 3) {
      setSuggestions([]);
      return;
    }
    setGeocoding(true);
    try {
      const res = await fetch(`/api/geocode?q=${encodeURIComponent(q)}`);
      if (res.ok) {
        const data: GeocodeResult[] = await res.json();
        setSuggestions(data);
        setShowSuggestions(true);
      }
    } finally {
      setGeocoding(false);
    }
  }

  function onQueryChange(value: string) {
    setQuery(value);
    setSelected(null);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => fetchSuggestions(value), 400);
  }

  function onSelectSuggestion(result: GeocodeResult) {
    setSelected(result);
    setQuery(result.displayName.split(',').slice(0, 3).join(','));
    setShowSuggestions(false);
    setSuggestions([]);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selected) return;
    onSearch({
      lat: selected.lat,
      lng: selected.lng,
      address: selected.displayName,
      startDate,
      endDate,
      radiusKm,
    });
  }

  const maxDate = new Date();
  maxDate.setDate(maxDate.getDate() - 1);
  const maxDateStr = maxDate.toISOString().slice(0, 10);

  const daysDiff = Math.round(
    (new Date(endDate).getTime() - new Date(startDate).getTime()) / 86_400_000,
  ) + 1;
  const estimatedCalls = daysDiff * 24 * (60 / 10); // 10-min interval

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      {/* Address search */}
      <div ref={wrapperRef} className="relative">
        <label className="block text-sm font-medium text-slate-700 mb-1">
          Property Address
        </label>
        <div className="relative flex items-center">
          <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            onFocus={() => suggestions.length > 0 && setShowSuggestions(true)}
            placeholder="e.g. 14 Maple Street, Dublin"
            className="w-full pl-9 pr-4 py-2.5 rounded-lg border border-slate-300 bg-white text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-transparent text-sm"
            autoComplete="off"
          />
          {geocoding && (
            <Loader2 className="absolute right-3 w-4 h-4 text-slate-400 animate-spin" />
          )}
        </div>

        {/* Autocomplete dropdown */}
        {showSuggestions && suggestions.length > 0 && (
          <ul className="absolute z-50 mt-1 w-full rounded-lg border border-slate-200 bg-white shadow-lg max-h-60 overflow-auto text-sm">
            {suggestions.map((s, i) => (
              <li key={i}>
                <button
                  type="button"
                  onClick={() => onSelectSuggestion(s)}
                  className="w-full text-left px-3 py-2 hover:bg-sky-50 text-slate-700 border-b border-slate-100 last:border-0"
                >
                  {s.displayName}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Date range + radius row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className="flex items-center gap-1.5 text-sm font-medium text-slate-700 mb-1">
            <CalendarDays className="w-3.5 h-3.5" /> From
          </label>
          <input
            type="date"
            value={startDate}
            max={endDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="w-full px-3 py-2.5 rounded-lg border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500 text-sm"
          />
        </div>
        <div>
          <label className="flex items-center gap-1.5 text-sm font-medium text-slate-700 mb-1">
            <CalendarDays className="w-3.5 h-3.5" /> To
          </label>
          <input
            type="date"
            value={endDate}
            min={startDate}
            max={maxDateStr}
            onChange={(e) => setEndDate(e.target.value)}
            className="w-full px-3 py-2.5 rounded-lg border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500 text-sm"
          />
        </div>
        <div>
          <label className="flex items-center gap-1.5 text-sm font-medium text-slate-700 mb-1">
            <Radius className="w-3.5 h-3.5" /> Radius: {radiusKm} km
          </label>
          <input
            type="range"
            min={1}
            max={20}
            step={1}
            value={radiusKm}
            onChange={(e) => setRadiusKm(Number(e.target.value))}
            className="w-full accent-sky-500 mt-2"
          />
          <div className="flex justify-between text-xs text-slate-400 mt-0.5">
            <span>1 km</span>
            <span>20 km</span>
          </div>
        </div>
      </div>

      {/* Estimate + submit */}
      <div className="flex items-center justify-between gap-4 pt-1">
        <p className="text-xs text-slate-500">
          {daysDiff} day{daysDiff !== 1 ? 's' : ''} selected · ~{estimatedCalls.toLocaleString()} API samples
          {estimatedCalls > 4000 && (
            <span className="ml-1 text-amber-600 font-medium">
              (may hit daily rate limit — use registered OpenSky account)
            </span>
          )}
        </p>
        <button
          type="submit"
          disabled={!selected || isLoading}
          className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-sky-600 text-white text-sm font-medium hover:bg-sky-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          {isLoading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" /> Querying…
            </>
          ) : (
            <>
              <Search className="w-4 h-4" /> Search Flights
            </>
          )}
        </button>
      </div>
    </form>
  );
}
