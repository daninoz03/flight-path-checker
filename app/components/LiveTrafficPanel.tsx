'use client';

import { useState, useEffect, useCallback } from 'react';
import { Radio, Plane, RefreshCw, MapPin } from 'lucide-react';
import { degreesToCompass } from '@/lib/geo';

interface LiveAircraft {
  icao24: string;
  callsign: string;
  originCountry: string;
  lat: number;
  lon: number;
  altFt: number | null;
  heading: number | null;
  velocityKmh: number | null;
  onGround: boolean;
  distanceKm: number;
}

interface LiveTrafficPanelProps {
  lat: number;
  lng: number;
  radiusKm: number;
}

const POLL_INTERVAL_MS = 60_000; // refresh every 60 s

export default function LiveTrafficPanel({ lat, lng, radiusKm }: LiveTrafficPanelProps) {
  const [aircraft, setAircraft] = useState<LiveAircraft[]>([]);
  const [loading, setLoading] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fetch_ = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/live?lat=${lat}&lng=${lng}&radiusKm=${radiusKm}`,
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'API error');
      setAircraft(data.aircraft);
      setLastUpdated(new Date());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  }, [lat, lng, radiusKm]);

  useEffect(() => {
    fetch_();
    const id = setInterval(fetch_, POLL_INTERVAL_MS);
    return () => clearInterval(id);
  }, [fetch_]);

  return (
    <div className="bg-white rounded-2xl border border-emerald-200 shadow-sm p-4">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-semibold text-slate-700 flex items-center gap-1.5">
          <Radio className="w-4 h-4 text-emerald-500 animate-pulse" />
          Live Traffic Now
          <span className="text-xs font-normal text-slate-400">(no account needed)</span>
        </h3>
        <button
          onClick={fetch_}
          disabled={loading}
          className="text-xs flex items-center gap-1 text-slate-500 hover:text-slate-700 disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {error && (
        <p className="text-xs text-red-600 mb-2">{error}</p>
      )}

      {aircraft.length === 0 && !loading && !error && (
        <div className="flex flex-col items-center gap-2 py-6 text-slate-400 text-sm">
          <Plane className="w-6 h-6" />
          <p>No aircraft within {radiusKm} km right now</p>
        </div>
      )}

      {aircraft.length > 0 && (
        <div className="flex flex-col gap-1.5">
          {aircraft
            .sort((a, b) => a.distanceKm - b.distanceKm)
            .map((ac) => (
              <div
                key={ac.icao24}
                className="flex items-center justify-between text-xs bg-slate-50 rounded-lg px-3 py-2"
              >
                <div className="flex items-center gap-2">
                  <Plane
                    className="w-3.5 h-3.5 text-sky-500 shrink-0"
                    style={{
                      transform: ac.heading != null ? `rotate(${ac.heading - 45}deg)` : undefined,
                    }}
                  />
                  <div>
                    <span className="font-semibold text-slate-800">
                      {ac.callsign || ac.icao24}
                    </span>
                    <span className="text-slate-400 ml-1">{ac.originCountry}</span>
                  </div>
                </div>
                <div className="text-right text-slate-500 space-y-0.5">
                  <div className="flex items-center gap-2 justify-end">
                    <span className="flex items-center gap-0.5">
                      <MapPin className="w-2.5 h-2.5" />
                      {ac.distanceKm} km away
                    </span>
                    {ac.altFt != null && (
                      <span className={
                        ac.altFt < 3000 ? 'text-red-600 font-medium' :
                        ac.altFt < 8000 ? 'text-orange-500 font-medium' : 'text-slate-500'
                      }>
                        {ac.altFt.toLocaleString()} ft
                      </span>
                    )}
                  </div>
                  {ac.heading != null && (
                    <div className="text-slate-400">
                      {degreesToCompass(ac.heading)} · {ac.velocityKmh ?? '?'} km/h
                    </div>
                  )}
                </div>
              </div>
            ))}
        </div>
      )}

      {lastUpdated && (
        <p className="text-xs text-slate-400 mt-2 text-center">
          Updated {lastUpdated.toLocaleTimeString()} · refreshes every 60 s
        </p>
      )}
    </div>
  );
}
