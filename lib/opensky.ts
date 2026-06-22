import type { OpenSkyStateArray, OpenSkyStatesResponse, Sighting } from './types';

// ─── OAuth2 token management ──────────────────────────────────────────────────
// OpenSky dropped Basic Auth on 18 March 2026 and moved to OAuth2
// client credentials. Tokens are cached at module level so they survive
// across multiple requests in the same Node.js process (dev server).

const TOKEN_URL =
  'https://auth.opensky-network.org/auth/realms/opensky-network/protocol/openid-connect/token';

const TOKEN_REFRESH_MARGIN_SEC = 60; // refresh this early to avoid race conditions

let cachedToken: string | null = null;
let tokenExpiresAt: number = 0; // Unix timestamp in seconds

async function fetchToken(clientId: string, clientSecret: string): Promise<string> {
  const body = new URLSearchParams({
    grant_type: 'client_credentials',
    client_id: clientId,
    client_secret: clientSecret,
  });

  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
    cache: 'no-store',
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`AUTH_FAILED: OpenSky token request returned ${res.status}: ${text.slice(0, 200)}`);
  }

  const data = await res.json() as { access_token: string; expires_in: number };
  cachedToken = data.access_token;
  tokenExpiresAt = Math.floor(Date.now() / 1000) + data.expires_in - TOKEN_REFRESH_MARGIN_SEC;
  return cachedToken;
}

async function getValidToken(clientId: string, clientSecret: string): Promise<string> {
  const nowSec = Math.floor(Date.now() / 1000);
  if (cachedToken && nowSec < tokenExpiresAt) {
    return cachedToken;
  }
  return fetchToken(clientId, clientSecret);
}

// ─── Auth config ──────────────────────────────────────────────────────────────

export interface OpenSkyConfig {
  clientId?: string;
  clientSecret?: string;
}

async function buildAuthHeader(config: OpenSkyConfig): Promise<HeadersInit> {
  if (config.clientId && config.clientSecret) {
    const token = await getValidToken(config.clientId, config.clientSecret);
    return { Authorization: `Bearer ${token}` };
  }
  return {};
}

// ─── Core HTTP helper ─────────────────────────────────────────────────────────

const BASE_URL = 'https://opensky-network.org/api';

async function openSkyGet(path: string, config: OpenSkyConfig): Promise<unknown> {
  const headers = await buildAuthHeader(config);
  const res = await fetch(`${BASE_URL}${path}`, { headers, cache: 'no-store' });

  if (res.status === 404) return null;
  if (res.status === 429) throw new Error('RATE_LIMIT');
  if (res.status === 401 || res.status === 403) throw new Error('AUTH_REQUIRED');
  if (!res.ok) throw new Error(`OpenSky API returned ${res.status}: ${res.statusText}`);

  const text = await res.text();
  if (!text || text === 'null') return null;
  if (text.toLowerCase().includes('authenticate')) throw new Error('AUTH_REQUIRED');

  return JSON.parse(text);
}

// ─── Bounding box ────────────────────────────────────────────────────────────

export interface BoundingBox {
  lamin: number;
  lamax: number;
  lomin: number;
  lomax: number;
}

// ─── OpenSky response types ───────────────────────────────────────────────────

export interface OpenSkyFlightSummary {
  icao24: string;
  firstSeen: number;
  estDepartureAirport: string | null;
  lastSeen: number;
  estArrivalAirport: string | null;
  callsign: string | null;
}

export interface OpenSkyTrack {
  icao24: string;
  startTime: number;
  endTime: number;
  callsign: string | null;
  /** [time, lat, lon, baro_altitude_m, true_track_deg, on_ground] */
  path: [number, number, number, number | null, number | null, boolean][];
}

// ─── Public API functions ─────────────────────────────────────────────────────

function parseStates(data: OpenSkyStatesResponse): Sighting[] {
  if (!data.states) return [];
  return data.states
    .map((s: OpenSkyStateArray) => ({
      icao24: s[0],
      callsign: (s[1] ?? '').trim(),
      originCountry: s[2],
      time: data.time,
      lat: s[6] as number,
      lon: s[5] as number,
      altBaroM: s[7],
      heading: s[10],
      velocityMs: s[9],
      onGround: s[8],
    }))
    .filter((s) => s.lat != null && s.lon != null);
}

/**
 * Fetch historical state vectors at a specific Unix timestamp.
 * Requires OAuth2 credentials (authenticated requests only).
 */
export async function fetchStatesAtTime(
  unixTs: number,
  box: BoundingBox,
  config: OpenSkyConfig,
): Promise<Sighting[]> {
  const params = new URLSearchParams({
    time: String(unixTs),
    lamin: String(box.lamin),
    lamax: String(box.lamax),
    lomin: String(box.lomin),
    lomax: String(box.lomax),
  });
  const data = (await openSkyGet(`/states/all?${params}`, config)) as OpenSkyStatesResponse | null;
  if (!data) return [];
  return parseStates(data);
}

/**
 * Fetch all flights that were active within a 2-hour window (global, no bbox).
 * Works for up to 30 days of history with a registered account.
 * Max window size enforced by OpenSky: 7200 seconds (2 hours).
 */
export async function fetchFlightsInWindow(
  begin: number,
  end: number,
  config: OpenSkyConfig,
): Promise<OpenSkyFlightSummary[]> {
  const data = await openSkyGet(`/flights/all?begin=${begin}&end=${end}`, config);
  if (!data) return [];
  return data as OpenSkyFlightSummary[];
}

/**
 * Fetch all departures from a specific airport within a time range.
 * OpenSky supports windows up to 7 days for this endpoint.
 */
export async function fetchDepartures(
  airport: string,
  begin: number,
  end: number,
  config: OpenSkyConfig,
): Promise<OpenSkyFlightSummary[]> {
  const data = await openSkyGet(
    `/flights/departure?airport=${airport}&begin=${begin}&end=${end}`,
    config,
  );
  if (!data) return [];
  return data as OpenSkyFlightSummary[];
}

/**
 * Fetch all arrivals to a specific airport within a time range.
 * OpenSky supports windows up to 7 days for this endpoint.
 */
export async function fetchArrivals(
  airport: string,
  begin: number,
  end: number,
  config: OpenSkyConfig,
): Promise<OpenSkyFlightSummary[]> {
  const data = await openSkyGet(
    `/flights/arrival?airport=${airport}&begin=${begin}&end=${end}`,
    config,
  );
  if (!data) return [];
  return data as OpenSkyFlightSummary[];
}

/**
 * Fetch the full waypoint track for a specific aircraft.
 * `time` can be any Unix timestamp during the flight.
 * Returns null if no track data is available.
 */
export async function fetchTrack(
  icao24: string,
  time: number,
  config: OpenSkyConfig,
): Promise<OpenSkyTrack | null> {
  const data = await openSkyGet(`/tracks/all?icao24=${icao24}&time=${time}`, config);
  return data as OpenSkyTrack | null;
}

/**
 * Fetch LIVE state vectors (no time param). Works anonymously.
 * Used to verify connectivity and power the live-traffic panel.
 */
export async function fetchLiveStates(
  box: BoundingBox,
  config: OpenSkyConfig,
): Promise<Sighting[]> {
  const params = new URLSearchParams({
    lamin: String(box.lamin),
    lamax: String(box.lamax),
    lomin: String(box.lomin),
    lomax: String(box.lomax),
  });
  const data = (await openSkyGet(`/states/all?${params}`, config)) as OpenSkyStatesResponse | null;
  if (!data) return [];
  return parseStates(data);
}
