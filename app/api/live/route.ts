/**
 * Live traffic snapshot — no credentials required.
 * Returns all aircraft currently in the bounding box around the property.
 * The frontend polls this every 60 seconds in "live mode".
 */
import { NextRequest, NextResponse } from 'next/server';
import { fetchLiveStates } from '@/lib/opensky';
import { buildBoundingBox, haversineDistanceKm, metersToFeet, msToKmh } from '@/lib/geo';

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const lat = parseFloat(searchParams.get('lat') ?? '');
  const lng = parseFloat(searchParams.get('lng') ?? '');
  const radiusKm = parseFloat(searchParams.get('radiusKm') ?? '10');

  if (isNaN(lat) || isNaN(lng)) {
    return NextResponse.json({ error: 'Missing lat/lng' }, { status: 400 });
  }

  const config = {
    clientId: process.env.OPENSKY_CLIENT_ID,
    clientSecret: process.env.OPENSKY_CLIENT_SECRET,
  };

  const box = buildBoundingBox(lat, lng, 55);

  try {
    const sightings = await fetchLiveStates(box, config);
    const nearby = sightings
      .filter((s) => haversineDistanceKm(lat, lng, s.lat, s.lon) <= radiusKm)
      .map((s) => ({
        icao24: s.icao24,
        callsign: s.callsign,
        originCountry: s.originCountry,
        lat: s.lat,
        lon: s.lon,
        altFt: s.altBaroM != null ? metersToFeet(s.altBaroM) : null,
        heading: s.heading,
        velocityKmh: s.velocityMs != null ? msToKmh(s.velocityMs) : null,
        onGround: s.onGround,
        distanceKm: Math.round(haversineDistanceKm(lat, lng, s.lat, s.lon) * 10) / 10,
      }));

    return NextResponse.json({ aircraft: nearby, total: sightings.length, timestamp: Date.now() });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unknown error';
    return NextResponse.json({ error: msg }, { status: 502 });
  }
}
