import type { WeatherHour } from './types';

const ARCHIVE_URL = 'https://archive-api.open-meteo.com/v1/archive';
const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';

/**
 * Fetch hourly wind direction and speed for a lat/lng over a date range.
 *
 * Open-Meteo archive API has a ~5-day lag, so for very recent dates we fall
 * back to the forecast API using `past_days`.
 */
export async function fetchWindData(
  lat: number,
  lng: number,
  startDate: string, // 'YYYY-MM-DD'
  endDate: string,   // 'YYYY-MM-DD'
): Promise<WeatherHour[]> {
  const todayMs = Date.now();
  const lagDays = 5;
  const archiveCutoff = new Date(todayMs - lagDays * 86_400_000)
    .toISOString()
    .slice(0, 10);

  // If the entire range is recent, use forecast API with past_days
  if (startDate >= archiveCutoff) {
    return fetchFromForecast(lat, lng, startDate, endDate);
  }

  // If the range straddles the cutoff, use archive for the old part and
  // forecast for the recent part, then merge.
  if (endDate >= archiveCutoff) {
    const [archivePart, forecastPart] = await Promise.all([
      fetchFromArchive(lat, lng, startDate, archiveCutoff),
      fetchFromForecast(lat, lng, archiveCutoff, endDate),
    ]);
    // Deduplicate by time key
    const seen = new Set(archivePart.map((h) => h.time));
    return [...archivePart, ...forecastPart.filter((h) => !seen.has(h.time))];
  }

  // Everything is old enough for the archive
  return fetchFromArchive(lat, lng, startDate, endDate);
}

async function fetchFromArchive(
  lat: number,
  lng: number,
  startDate: string,
  endDate: string,
): Promise<WeatherHour[]> {
  const params = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lng),
    start_date: startDate,
    end_date: endDate,
    hourly: 'wind_direction_10m,wind_speed_10m',
    wind_speed_unit: 'kmh',
    timezone: 'UTC',
  });

  const res = await fetch(`${ARCHIVE_URL}?${params}`, { cache: 'no-store' });
  if (!res.ok) throw new Error(`Open-Meteo archive error: ${res.status}`);
  return parseOpenMeteoResponse(await res.json());
}

async function fetchFromForecast(
  lat: number,
  lng: number,
  startDate: string,
  endDate: string,
): Promise<WeatherHour[]> {
  const today = new Date().toISOString().slice(0, 10);
  const startMs = new Date(startDate).getTime();
  const todayMs = new Date(today).getTime();
  const pastDays = Math.ceil((todayMs - startMs) / 86_400_000) + 1;

  const params = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lng),
    hourly: 'wind_direction_10m,wind_speed_10m',
    wind_speed_unit: 'kmh',
    timezone: 'UTC',
    past_days: String(Math.min(pastDays, 92)), // API max 92 past days
    forecast_days: '1',
  });

  const res = await fetch(`${FORECAST_URL}?${params}`, { cache: 'no-store' });
  if (!res.ok) throw new Error(`Open-Meteo forecast error: ${res.status}`);

  const all = parseOpenMeteoResponse(await res.json());
  // Trim to requested date range
  return all.filter((h) => h.time.slice(0, 10) >= startDate && h.time.slice(0, 10) <= endDate);
}

interface OpenMeteoHourlyResponse {
  hourly: {
    time: string[];
    wind_direction_10m: number[];
    wind_speed_10m: number[];
  };
}

function parseOpenMeteoResponse(data: OpenMeteoHourlyResponse): WeatherHour[] {
  const { time, wind_direction_10m, wind_speed_10m } = data.hourly;
  return time.map((t, i) => ({
    time: t,
    windDirection: wind_direction_10m[i] ?? 0,
    windSpeedKmh: wind_speed_10m[i] ?? 0,
  }));
}

/**
 * Given a list of weather hours and a Unix timestamp, return the closest
 * hourly weather reading. Returns null if the list is empty.
 */
export function getWindAtTime(
  hours: WeatherHour[],
  unixTs: number,
): { windDirection: number; windSpeedKmh: number } | null {
  if (hours.length === 0) return null;

  // Open-Meteo time strings are 'YYYY-MM-DDTHH:00' (UTC)
  const target = new Date(unixTs * 1000);
  target.setUTCMinutes(0, 0, 0); // round down to hour
  const targetStr = target.toISOString().slice(0, 16); // 'YYYY-MM-DDTHH:MM'

  const match = hours.find((h) => h.time === targetStr);
  if (match) return { windDirection: match.windDirection, windSpeedKmh: match.windSpeedKmh };

  // Fallback: find nearest
  let best = hours[0];
  let bestDiff = Infinity;
  for (const h of hours) {
    const diff = Math.abs(new Date(h.time).getTime() - unixTs * 1000);
    if (diff < bestDiff) {
      bestDiff = diff;
      best = h;
    }
  }
  return { windDirection: best.windDirection, windSpeedKmh: best.windSpeedKmh };
}
