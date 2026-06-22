import { NextRequest, NextResponse } from 'next/server';
import { fetchDepartures, fetchArrivals, fetchTrack, fetchLiveStates } from '@/lib/opensky';
import { fetchWindData, getWindAtTime } from '@/lib/weather';
import { haversineDistanceKm, metersToFeet } from '@/lib/geo';
import { findNearbyAirports } from '@/lib/airports';
import type { Flight, WeatherHour } from '@/lib/types';

// ─── In-process result cache ──────────────────────────────────────────────────
// Keyed by "lat_lng_radiusKm_startDate_endDate". Results survive for up to
// CACHE_TTL_MS so identical searches never burn API credits twice in a session.
const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour

interface CacheEntry {
  data: unknown;
  expiresAt: number;
}
const resultCache = new Map<string, CacheEntry>();

/**
 * OpenSky /flights/departure and /flights/arrival support windows up to 7 days.
 * We split the user's range into ≤6-day chunks for safety.
 */
const CHUNK_DAYS = 6;

/**
 * Parallel track requests per batch. Keeping this moderate avoids saturating
 * the OpenSky rate limiter on the tracks endpoint.
 */
const CONCURRENCY = 8;

/**
 * Hard cap on total track fetches per search to prevent exhausting the daily
 * 4 000 API-credit quota in a single request.
 */
const MAX_TRACKS = 600;

/**
 * Search radius for finding nearby airports. Flights to/from these airports
 * are the candidates whose full tracks we check against the property radius.
 */
const AIRPORT_SEARCH_KM = 150;

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const lat = parseFloat(searchParams.get('lat') ?? '');
  const lng = parseFloat(searchParams.get('lng') ?? '');
  const radiusKm = parseFloat(searchParams.get('radiusKm') ?? '5');
  const startDate = searchParams.get('startDate') ?? '';
  const endDate = searchParams.get('endDate') ?? '';

  if (isNaN(lat) || isNaN(lng) || !startDate || !endDate) {
    return NextResponse.json({ error: 'Missing or invalid parameters' }, { status: 400 });
  }

  // ── Cache check ───────────────────────────────────────────────────────────
  const cacheKey = `${lat.toFixed(4)}_${lng.toFixed(4)}_${radiusKm}_${startDate}_${endDate}`;
  const cached = resultCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return NextResponse.json(cached.data);
  }

  const config = {
    clientId: process.env.OPENSKY_CLIENT_ID,
    clientSecret: process.env.OPENSKY_CLIENT_SECRET,
  };

  // ── 0. Connectivity check (live, no credentials needed) ───────────────────
  try {
    await fetchLiveStates(
      { lamin: lat - 0.5, lamax: lat + 0.5, lomin: lng - 0.5, lomax: lng + 0.5 },
      config,
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (msg === 'RATE_LIMIT') {
      return NextResponse.json(
        { error: 'RATE_LIMIT', message: 'OpenSky API rate limit reached. Wait a few minutes and try again.' },
        { status: 429 },
      );
    }
    return NextResponse.json(
      { error: 'API_UNREACHABLE', message: 'Cannot reach the OpenSky Network API. Check your internet connection.' },
      { status: 502 },
    );
  }

  if (!config.clientId || !config.clientSecret) {
    return NextResponse.json(
      {
        error: 'AUTH_REQUIRED',
        message:
          'OpenSky Network requires a free account to access historical flight data. ' +
          'Create an account at opensky-network.org, generate an API client in your profile, ' +
          'and add OPENSKY_CLIENT_ID and OPENSKY_CLIENT_SECRET to .env.local.',
      },
      { status: 401 },
    );
  }

  // ── 1. Find nearby airports ───────────────────────────────────────────────
  const nearbyAirports = findNearbyAirports(lat, lng, AIRPORT_SEARCH_KM);

  if (nearbyAirports.length === 0) {
    return NextResponse.json(
      {
        error: 'NO_AIRPORTS',
        message:
          `No major airports found within ${AIRPORT_SEARCH_KM} km of this location. ` +
          'Flight data is sourced from departure/arrival records at commercial airports.',
      },
      { status: 422 },
    );
  }

  // ── 2. Build ≤6-day date chunks ───────────────────────────────────────────
  const startTs = Math.floor(new Date(`${startDate}T00:00:00Z`).getTime() / 1000);
  const endTs = Math.floor(new Date(`${endDate}T23:59:59Z`).getTime() / 1000);
  const chunkSec = CHUNK_DAYS * 86400;

  const chunks: Array<{ begin: number; end: number }> = [];
  for (let t = startTs; t < endTs; t += chunkSec) {
    chunks.push({ begin: t, end: Math.min(t + chunkSec, endTs) });
  }

  // ── 3. Collect candidate flights (keyed by icao24_firstSeen) ──────────────
  // Using a Map ensures each unique flight pass is tracked exactly once,
  // even if the same aircraft flies multiple times in the date range.
  const candidateMap = new Map<string, { icao24: string; time: number }>();
  let authFailed = false;
  let rateLimited = false;

  for (const airport of nearbyAirports) {
    for (const chunk of chunks) {
      if (authFailed || rateLimited) break;

      // Fetch departures and arrivals for this airport + time chunk in parallel
      const [depResult, arrResult] = await Promise.allSettled([
        fetchDepartures(airport.icao, chunk.begin, chunk.end, config),
        fetchArrivals(airport.icao, chunk.begin, chunk.end, config),
      ]);

      for (const result of [depResult, arrResult]) {
        if (result.status === 'rejected') {
          const msg = result.reason instanceof Error ? result.reason.message : '';
          if (msg === 'AUTH_REQUIRED') authFailed = true;
          if (msg === 'RATE_LIMIT') rateLimited = true;
          continue;
        }
        for (const f of result.value) {
          const key = `${f.icao24}_${f.firstSeen}`;
          if (!candidateMap.has(key)) {
            candidateMap.set(key, { icao24: f.icao24, time: f.firstSeen });
          }
        }
      }
    }
  }

  if (authFailed) {
    return NextResponse.json(
      {
        error: 'AUTH_REQUIRED',
        message:
          'OpenSky rejected the credentials while fetching flight lists. ' +
          'Verify OPENSKY_CLIENT_ID and OPENSKY_CLIENT_SECRET in .env.local and restart the dev server.',
      },
      { status: 401 },
    );
  }
  if (rateLimited) {
    return NextResponse.json(
      {
        error: 'RATE_LIMIT',
        message: 'OpenSky rate limit reached while fetching flight lists. Try a shorter date range or wait a few minutes.',
      },
      { status: 429 },
    );
  }

  // ── 4. Fetch weather data ─────────────────────────────────────────────────
  let weatherHours: WeatherHour[] = [];
  try {
    weatherHours = await fetchWindData(lat, lng, startDate, endDate);
  } catch {
    weatherHours = [];
  }

  // ── 5. Fetch tracks for each candidate and filter by proximity ────────────
  const candidates = Array.from(candidateMap.values()).slice(0, MAX_TRACKS);
  const flights: Flight[] = [];
  let trackCallsMade = 0;

  for (let i = 0; i < candidates.length; i += CONCURRENCY) {
    const batch = candidates.slice(i, i + CONCURRENCY);

    const results = await Promise.allSettled(
      batch.map((c) => fetchTrack(c.icao24, c.time, config)),
    );

    for (let j = 0; j < batch.length; j++) {
      const candidate = batch[j];
      const result = results[j];
      trackCallsMade++;

      if (result.status === 'rejected') {
        const msg = result.reason instanceof Error ? result.reason.message : '';
        if (msg === 'AUTH_REQUIRED') { authFailed = true; break; }
        if (msg === 'RATE_LIMIT') { rateLimited = true; break; }
        continue;
      }

      const track = result.value;
      if (!track || !track.path || track.path.length === 0) continue;

      // Find the closest point along the track to the property
      let minDist = Infinity;
      let closestIdx = 0;

      for (let k = 0; k < track.path.length; k++) {
        const [, ptLat, ptLon] = track.path[k];
        if (ptLat == null || ptLon == null) continue;
        const dist = haversineDistanceKm(lat, lng, ptLat, ptLon);
        if (dist < minDist) {
          minDist = dist;
          closestIdx = k;
        }
      }

      if (minDist > radiusKm) continue;

      const [closestTime, , , closestAltM, closestHeading] = track.path[closestIdx];
      const wind = getWindAtTime(weatherHours, closestTime);

      flights.push({
        id: `${candidate.icao24}_${track.startTime}`,
        icao24: candidate.icao24,
        callsign: track.callsign ?? '',
        originCountry: '',
        firstSeen: track.startTime,
        lastSeen: track.endTime,
        track: track.path.map(([time, ptLat, ptLon, altM, heading, onGround]) => ({
          time,
          lat: ptLat,
          lon: ptLon,
          altFt: altM != null ? metersToFeet(altM) : null,
          heading: heading ?? null,
          velocityKmh: null,
          onGround: onGround ?? false,
        })),
        closestApproachKm: Math.round(minDist * 100) / 100,
        closestApproachTime: closestTime,
        altFtAtClosest: closestAltM != null ? metersToFeet(closestAltM) : null,
        headingAtClosest: closestHeading ?? null,
        windDirection: wind?.windDirection ?? null,
        windSpeedKmh: wind?.windSpeedKmh ?? null,
      });
    }

    if (authFailed || rateLimited) break;
  }

  flights.sort((a, b) => b.firstSeen - a.firstSeen);

  const responseBody = {
    flights,
    lat,
    lng,
    address: searchParams.get('address') ?? '',
    airportsUsed: nearbyAirports.map((a) => `${a.icao} (${a.name}, ${Math.round(a.distKm)} km)`),
    candidatesFound: candidateMap.size,
    tracksChecked: trackCallsMade,
    tracksLimitHit: candidateMap.size > MAX_TRACKS,
  };

  // Cache successful results to avoid burning credits on repeated identical searches
  resultCache.set(cacheKey, { data: responseBody, expiresAt: Date.now() + CACHE_TTL_MS });

  return NextResponse.json(responseBody);
}
