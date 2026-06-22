'use client';

import { useState, useCallback } from 'react';
import { Plane, AlertCircle, Info, KeyRound, Copy, Check, Gauge } from 'lucide-react';
import SearchForm from './components/SearchForm';
import FlightMap from './components/FlightMap';
import FlightLogTable from './components/FlightLogTable';
import StatsPanel from './components/StatsPanel';
import WindRoseFilter from './components/WindRoseFilter';
import LiveTrafficPanel from './components/LiveTrafficPanel';
import type { Flight, FlightFilters, FlightsApiResponse } from '@/lib/types';
import { DEFAULT_FILTERS } from '@/lib/types';

interface SearchState {
  lat: number;
  lng: number;
  address: string;
  radiusKm: number;
}

type ErrorType = 'AUTH_REQUIRED' | 'RATE_LIMIT' | 'API_UNREACHABLE' | 'NO_AIRPORTS' | 'GENERIC';

interface AppError {
  type: ErrorType;
  message: string;
}

function parseError(status: number, body: { error?: string; message?: string }): AppError {
  if (body.error === 'AUTH_REQUIRED' || status === 401) {
    return { type: 'AUTH_REQUIRED', message: body.message ?? '' };
  }
  if (body.error === 'RATE_LIMIT' || status === 429) {
    return { type: 'RATE_LIMIT', message: body.message ?? '' };
  }
  if (body.error === 'API_UNREACHABLE') {
    return { type: 'API_UNREACHABLE', message: body.message ?? '' };
  }
  if (body.error === 'NO_AIRPORTS') {
    return { type: 'NO_AIRPORTS', message: body.message ?? '' };
  }
  return { type: 'GENERIC', message: body.message ?? body.error ?? 'Unknown error' };
}

export default function Home() {
  const [isLoading, setIsLoading] = useState(false);
  const [appError, setAppError] = useState<AppError | null>(null);
  const [flights, setFlights] = useState<Flight[]>([]);
  const [meta, setMeta] = useState<{
    airportsUsed: string[];
    candidatesFound: number;
    tracksChecked: number;
    tracksLimitHit: boolean;
  } | null>(null);
  const [searchState, setSearchState] = useState<SearchState | null>(null);
  const [liveState, setLiveState] = useState<SearchState | null>(null);
  const [filters, setFilters] = useState<FlightFilters>(DEFAULT_FILTERS);
  const [highlightedId, setHighlightedId] = useState<string | null>(null);

  const handleSearch = useCallback(
    async (params: {
      lat: number;
      lng: number;
      address: string;
      startDate: string;
      endDate: string;
      radiusKm: number;
    }) => {
      setIsLoading(true);
      setAppError(null);
      setFlights([]);
      setMeta(null);
      setHighlightedId(null);
      setFilters(DEFAULT_FILTERS);
      // Show live panel immediately for this location
      setLiveState({ lat: params.lat, lng: params.lng, address: params.address, radiusKm: params.radiusKm });

      try {
        const qs = new URLSearchParams({
          lat: String(params.lat),
          lng: String(params.lng),
          radiusKm: String(params.radiusKm),
          startDate: params.startDate,
          endDate: params.endDate,
          address: params.address,
        });

        const res = await fetch(`/api/flights?${qs}`);
        const body = await res.json();

        if (!res.ok) {
          setAppError(parseError(res.status, body));
          return;
        }

        const data: FlightsApiResponse = body;
        setFlights(data.flights);
        setMeta({
          airportsUsed: data.airportsUsed ?? [],
          candidatesFound: data.candidatesFound ?? 0,
          tracksChecked: data.tracksChecked ?? 0,
          tracksLimitHit: data.tracksLimitHit ?? false,
        });
        setSearchState({
          lat: params.lat,
          lng: params.lng,
          address: params.address,
          radiusKm: params.radiusKm,
        });
      } catch {
        setAppError({ type: 'GENERIC', message: 'Network error — check your connection.' });
      } finally {
        setIsLoading(false);
      }
    },
    [],
  );

  const hasResults = flights.length > 0 || (meta !== null && !isLoading);

  return (
    <div className="flex flex-col min-h-screen">
      {/* Header */}
      <header className="border-b border-slate-200 bg-white shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex items-center gap-3">
          <div className="flex items-center justify-center w-9 h-9 rounded-lg bg-sky-600 text-white">
            <Plane className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900 leading-tight">Flight Path Checker</h1>
            <p className="text-xs text-slate-500">Check overhead flight frequency before buying a property</p>
          </div>
        </div>
      </header>

      {/* Search panel */}
      <div className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5">
          <SearchForm onSearch={handleSearch} isLoading={isLoading} />
        </div>
      </div>

      <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 py-6 flex flex-col gap-6">

        {/* Loading */}
        {isLoading && (
          <div className="flex flex-col items-center justify-center py-16 gap-4">
            <Plane className="w-10 h-10 text-sky-600 animate-bounce" />
            <div className="text-center">
              <p className="font-medium text-slate-700">Querying ADS-B data…</p>
              <p className="text-sm text-slate-500 mt-1">
                Fetching departure &amp; arrival records from nearby airports, then checking individual flight tracks. This may take 1–2 minutes.
              </p>
            </div>
            {/* Show live panel while historical query runs */}
            {liveState && (
              <div className="w-full max-w-lg mt-4">
                <LiveTrafficPanel lat={liveState.lat} lng={liveState.lng} radiusKm={liveState.radiusKm} />
              </div>
            )}
          </div>
        )}

        {/* Error states */}
        {!isLoading && appError && (
          <>
            {appError.type === 'AUTH_REQUIRED' ? (
              <AuthRequiredCard />
            ) : appError.type === 'RATE_LIMIT' ? (
              <ErrorCard icon="rate" message={appError.message} />
            ) : (
              <ErrorCard icon="generic" message={appError.message} />
            )}
            {/* Still show live traffic even if historical query fails */}
            {liveState && (
              <LiveTrafficPanel lat={liveState.lat} lng={liveState.lng} radiusKm={liveState.radiusKm} />
            )}
          </>
        )}

        {/* Empty result */}
        {!isLoading && !appError && meta !== null && flights.length === 0 && (
          <>
            <div className="flex items-start gap-3 bg-amber-50 border border-amber-200 rounded-xl px-4 py-4 text-sm text-amber-700">
              <Info className="w-4 h-4 mt-0.5 shrink-0" />
              <div>
                <p className="font-medium">No flights passed within the selected radius</p>
                <p className="mt-0.5">
                  Checked {meta.tracksChecked} flight tracks from {meta.airportsUsed.join(', ')}.
                  Try increasing the radius or extending the date range.
                </p>
                {meta.tracksLimitHit && (
                  <p className="mt-1 text-xs font-medium">
                    Note: track limit reached — some flights may not have been checked. Try a shorter date range.
                  </p>
                )}
              </div>
            </div>
            {liveState && (
              <LiveTrafficPanel lat={liveState.lat} lng={liveState.lng} radiusKm={liveState.radiusKm} />
            )}
          </>
        )}

        {/* Results */}
        {!isLoading && hasResults && searchState && flights.length > 0 && (
          <>
            <div className="flex items-center justify-between text-xs text-slate-500 -mb-2">
              <span>
                <strong className="text-slate-700">{flights.length}</strong> flights detected near{' '}
                <strong className="text-slate-700">
                  {searchState.address.split(',').slice(0, 2).join(',')}
                </strong>{' '}
                within {searchState.radiusKm} km horizontal radius
              </span>
              {meta && (
                <span className="flex items-center gap-1" title={`Airports: ${meta.airportsUsed.join(', ')}`}>
                  <Gauge className="w-3 h-3" />
                  {meta.tracksChecked} tracks checked · {meta.airportsUsed.length} airport{meta.airportsUsed.length !== 1 ? 's' : ''}
                </span>
              )}
            </div>

            {/* Map + sidebar */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              <div
                className="lg:col-span-2 rounded-2xl overflow-hidden border border-slate-200 shadow-sm"
                style={{ height: 440 }}
              >
                <FlightMap
                  lat={searchState.lat}
                  lng={searchState.lng}
                  radiusKm={searchState.radiusKm}
                  flights={flights}
                  highlightedId={highlightedId}
                  onFlightClick={setHighlightedId}
                />
              </div>

              <div className="flex flex-col gap-5">
                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4">
                  <h3 className="text-sm font-semibold text-slate-700 mb-3">Summary</h3>
                  <StatsPanel flights={flights} />
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4">
                  <WindRoseFilter
                    flights={flights}
                    filters={filters}
                    onFiltersChange={setFilters}
                  />
                </div>

                {/* Live panel alongside historical results */}
                <LiveTrafficPanel
                  lat={searchState.lat}
                  lng={searchState.lng}
                  radiusKm={searchState.radiusKm}
                />
              </div>
            </div>

            {/* Flight log */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4">
              <div className="flex items-start justify-between mb-3">
                <h3 className="text-sm font-semibold text-slate-700">Flight Log</h3>
                <p className="text-xs text-slate-400 max-w-xs text-right">
                  Radius is <strong>horizontal (2D)</strong> distance from the property.
                  Use the altitude filter to focus on low-flying / audible aircraft.
                </p>
              </div>
              <FlightLogTable
                flights={flights}
                filters={filters}
                onFiltersChange={setFilters}
                onRowClick={(id) => setHighlightedId((prev) => (prev === id ? null : id))}
                highlightedId={highlightedId}
              />
            </div>
          </>
        )}

        {/* Landing state */}
        {!isLoading && !appError && meta === null && (
          <LandingState />
        )}
      </main>

      <footer className="border-t border-slate-200 py-4 text-center text-xs text-slate-400">
        Flight data from{' '}
        <a href="https://opensky-network.org" target="_blank" rel="noopener noreferrer" className="hover:underline">
          OpenSky Network
        </a>{' '}
        · Weather from{' '}
        <a href="https://open-meteo.com" target="_blank" rel="noopener noreferrer" className="hover:underline">
          Open-Meteo
        </a>{' '}
        · For personal / non-commercial use only
      </footer>
    </div>
  );
}

// ─── Sub-components ────────────────────────────────────────────────────────────

function AuthRequiredCard() {
  const [copied, setCopied] = useState(false);
  const snippet = 'OPENSKY_CLIENT_ID=your_client_id\nOPENSKY_CLIENT_SECRET=your_client_secret';

  function copySnippet() {
    navigator.clipboard.writeText(snippet);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 flex flex-col gap-4">
      <div className="flex items-start gap-3">
        <KeyRound className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
        <div>
          <h3 className="font-semibold text-amber-800">API client credentials required</h3>
          <p className="text-sm text-amber-700 mt-1">
            OpenSky removed username/password auth in March 2026 and now uses OAuth2 client credentials.
            You need to create an API client on your account page and add those credentials here.
          </p>
        </div>
      </div>

      <ol className="text-sm text-amber-800 space-y-2 list-decimal list-inside">
        <li>
          Log in at{' '}
          <a href="https://opensky-network.org/my-opensky/account" target="_blank" rel="noopener noreferrer"
            className="text-sky-600 hover:underline font-medium">
            opensky-network.org → Account
          </a>
        </li>
        <li>Under <strong>API Client Credentials</strong>, click <strong>Create new client</strong></li>
        <li>Download the <code className="bg-amber-100 px-1 rounded">credentials.json</code> file</li>
        <li>Open it — it contains a <code className="bg-amber-100 px-1 rounded">client_id</code> and <code className="bg-amber-100 px-1 rounded">client_secret</code></li>
        <li>
          Add them to <code className="bg-amber-100 px-1.5 py-0.5 rounded text-amber-900">.env.local</code>{' '}
          in the project root (click to copy):
        </li>
      </ol>

      <div className="relative">
        <pre className="bg-slate-900 text-emerald-400 rounded-xl px-4 py-3 text-sm font-mono">
          {snippet}
        </pre>
        <button
          onClick={copySnippet}
          className="absolute top-2 right-2 p-1.5 rounded-md bg-slate-700 hover:bg-slate-600 text-white transition-colors"
          title="Copy to clipboard"
        >
          {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
        </button>
      </div>

      <p className="text-xs text-amber-600">
        After editing <code>.env.local</code>, restart the dev server for the changes to load.
      </p>
    </div>
  );
}

function ErrorCard({ icon, message }: { icon: string; message: string }) {
  return (
    <div className="flex items-start gap-3 bg-red-50 border border-red-200 rounded-xl px-4 py-4 text-sm text-red-700">
      <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
      <div>
        <p className="font-medium">
          {icon === 'rate' ? 'Rate limit reached' : 'Query failed'}
        </p>
        <p className="mt-0.5 whitespace-pre-line">{message}</p>
      </div>
    </div>
  );
}

function LandingState() {
  return (
    <div className="flex flex-col items-center justify-center py-20 text-center gap-5">
      <div className="w-16 h-16 rounded-2xl bg-sky-100 flex items-center justify-center">
        <Plane className="w-8 h-8 text-sky-600" />
      </div>
      <div>
        <h2 className="text-xl font-semibold text-slate-800">Know the skies before you buy</h2>
        <p className="mt-2 text-slate-500 max-w-md text-sm">
          Enter a property address above to see how often aircraft pass overhead, at what altitude,
          and how wind direction affects the flight patterns in the area.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-xl w-full text-left">
        <div className="bg-white border border-slate-200 rounded-xl p-4 text-sm">
          <h4 className="font-semibold text-slate-700 mb-2 flex items-center gap-1.5">
            <KeyRound className="w-4 h-4 text-amber-500" />
            Historical data (7+ days)
          </h4>
          <p className="text-slate-500 text-xs">
            Requires OAuth2 client credentials from your{' '}
            <a href="https://opensky-network.org/my-opensky/account" target="_blank" rel="noopener noreferrer" className="text-sky-600 hover:underline">
              OpenSky account page
            </a>.
            Add <code className="bg-slate-100 px-1 rounded">OPENSKY_CLIENT_ID</code> and{' '}
            <code className="bg-slate-100 px-1 rounded">OPENSKY_CLIENT_SECRET</code> to{' '}
            <code className="bg-slate-100 px-1 rounded">.env.local</code>, then restart.
          </p>
        </div>
        <div className="bg-white border border-emerald-200 rounded-xl p-4 text-sm">
          <h4 className="font-semibold text-slate-700 mb-2 flex items-center gap-1.5">
            <Plane className="w-4 h-4 text-emerald-500" />
            Live traffic (right now)
          </h4>
          <p className="text-slate-500 text-xs">
            Works immediately — no account needed. Enter an address and the live panel
            shows any aircraft currently overhead, updated every 60 seconds.
          </p>
        </div>
      </div>

      <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 max-w-md w-full text-xs text-slate-600 text-left">
        <p className="font-semibold text-slate-700 mb-1">Why the radius is horizontal (2D)</p>
        <p>
          A plane at 35,000 ft directly above your house is genuinely overhead — altitude doesn't
          change whether it's "over" the property. Use the{' '}
          <strong>altitude filter</strong> in the flight log to focus on low-flying (&lt; 3,000 ft)
          aircraft that are actually audible from the ground.
        </p>
      </div>
    </div>
  );
}
