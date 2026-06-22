const EARTH_RADIUS_KM = 6371;

function toRad(deg: number): number {
  return deg * (Math.PI / 180);
}

/** Haversine distance between two lat/lng points, in kilometres */
export function haversineDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return EARTH_RADIUS_KM * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/** Build a lat/lng bounding box around a centre point given a radius in km */
export function buildBoundingBox(
  lat: number,
  lng: number,
  radiusKm: number,
): { lamin: number; lamax: number; lomin: number; lomax: number } {
  // 1° latitude ≈ 111.32 km everywhere
  const latDelta = radiusKm / 111.32;
  // 1° longitude varies by latitude
  const lonDelta = radiusKm / (111.32 * Math.cos(toRad(lat)));
  return {
    lamin: lat - latDelta,
    lamax: lat + latDelta,
    lomin: lng - lonDelta,
    lomax: lng + lonDelta,
  };
}

/** Convert metres to feet */
export function metersToFeet(m: number): number {
  return Math.round(m * 3.28084);
}

/** Convert m/s to km/h */
export function msToKmh(ms: number): number {
  return Math.round(ms * 3.6);
}

/** Convert a bearing in degrees to a human-readable compass point */
export function degreesToCompass(degrees: number): string {
  const dirs = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE',
                 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
  const index = Math.round(((degrees % 360) + 360) % 360 / 22.5) % 16;
  return dirs[index];
}

/**
 * Check whether a wind direction (degrees FROM) is within tolerance of a target.
 * Handles wrap-around at 0°/360°.
 */
export function isWindInSector(
  windDir: number,
  centerDeg: number,
  toleranceDeg: number,
): boolean {
  const diff = Math.abs(((windDir - centerDeg + 540) % 360) - 180);
  return diff <= toleranceDeg;
}

/** Format a Unix timestamp as a localised date/time string */
export function formatDateTime(unixTs: number): string {
  return new Date(unixTs * 1000).toLocaleString('en-IE', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'UTC',
  });
}

/** Format a Unix timestamp as HH:MM UTC */
export function formatTime(unixTs: number): string {
  return new Date(unixTs * 1000).toLocaleTimeString('en-IE', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'UTC',
  });
}

/** Get ISO date string (YYYY-MM-DD) from a Unix timestamp */
export function unixToDate(unixTs: number): string {
  return new Date(unixTs * 1000).toISOString().slice(0, 10);
}

/** Get UTC hour (0-23) from a Unix timestamp */
export function unixToHour(unixTs: number): number {
  return new Date(unixTs * 1000).getUTCHours();
}

/** Get UTC day of week (0=Sun … 6=Sat) from a Unix timestamp */
export function unixToDayOfWeek(unixTs: number): number {
  return new Date(unixTs * 1000).getUTCDay();
}

/** Bin a bearing (0-359) into one of 8 compass sectors (N, NE, E, …) */
export function bearingToSector(degrees: number): string {
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const index = Math.round(((degrees % 360) + 360) % 360 / 45) % 8;
  return dirs[index];
}
