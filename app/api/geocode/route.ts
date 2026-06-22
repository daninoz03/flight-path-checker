import { NextRequest, NextResponse } from 'next/server';
import type { GeocodeResult } from '@/lib/types';

const NOMINATIM_URL = 'https://nominatim.openstreetmap.org/search';

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get('q');
  if (!q || q.trim().length < 3) {
    return NextResponse.json({ error: 'Query too short' }, { status: 400 });
  }

  const params = new URLSearchParams({
    q: q.trim(),
    format: 'json',
    limit: '5',
    addressdetails: '1',
  });

  const res = await fetch(`${NOMINATIM_URL}?${params}`, {
    headers: {
      // Nominatim requires a descriptive user-agent per their usage policy
      'User-Agent': 'FlightPathChecker/1.0 (personal-use)',
    },
    cache: 'no-store',
  });

  if (!res.ok) {
    return NextResponse.json({ error: 'Geocoding service unavailable' }, { status: 502 });
  }

  interface NominatimResult {
    lat: string;
    lon: string;
    display_name: string;
    type: string;
    importance: number;
  }

  const data = (await res.json()) as NominatimResult[];

  const results: GeocodeResult[] = data.map((r) => ({
    lat: parseFloat(r.lat),
    lng: parseFloat(r.lon),
    displayName: r.display_name,
  }));

  return NextResponse.json(results);
}
