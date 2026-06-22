import { NextRequest, NextResponse } from 'next/server';
import { fetchWindData } from '@/lib/weather';

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const lat = parseFloat(searchParams.get('lat') ?? '');
  const lng = parseFloat(searchParams.get('lng') ?? '');
  const startDate = searchParams.get('startDate') ?? '';
  const endDate = searchParams.get('endDate') ?? '';

  if (isNaN(lat) || isNaN(lng) || !startDate || !endDate) {
    return NextResponse.json({ error: 'Missing or invalid parameters' }, { status: 400 });
  }

  try {
    const hourly = await fetchWindData(lat, lng, startDate, endDate);
    return NextResponse.json({ hourly });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
