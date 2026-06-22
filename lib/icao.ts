/**
 * Returns the two-character ICAO airport prefixes most likely to be relevant
 * for a given lat/lng. Used to pre-filter /flights/all results before fetching
 * individual tracks, reducing the number of API calls needed.
 *
 * A flight is considered a candidate if its departure OR arrival airport starts
 * with one of the returned prefixes, or if both airports are null (general aviation).
 *
 * An empty array means "include all" (used for locations outside known regions).
 */
export function getIcaoPrefixes(lat: number, lng: number): string[] {
  // Northern Europe
  if (inBox(lat, lng, 47, 72, -28, 35)) {
    const prefixes: string[] = [];

    if (inBox(lat, lng, 51, 56, -11, -5)) prefixes.push('EI', 'EG');       // Ireland
    else if (inBox(lat, lng, 49, 62, -9, 3)) prefixes.push('EG', 'EI', 'LF'); // UK
    else if (inBox(lat, lng, 42, 52, -6, 9)) prefixes.push('LF', 'EG', 'EB'); // France
    else if (inBox(lat, lng, 47, 56, 5, 16)) prefixes.push('ED', 'ET', 'EH', 'EB', 'LO', 'LK'); // Germany
    else if (inBox(lat, lng, 50, 54, 3, 8)) prefixes.push('EH', 'EB', 'ED', 'EG'); // Netherlands/Belgium
    else if (inBox(lat, lng, 54, 58, 7, 16)) prefixes.push('EK', 'ED', 'EN', 'ES'); // Denmark
    else if (inBox(lat, lng, 55, 72, 4, 32)) prefixes.push('EN', 'ES', 'EF');       // Norway/Sweden/Finland
    else if (inBox(lat, lng, 49, 55, 13, 25)) prefixes.push('EP', 'ED', 'LK');     // Poland/Czech

    // Fallback: whole European E region
    if (prefixes.length === 0) prefixes.push('E');
    return prefixes;
  }

  // Southern Europe
  if (inBox(lat, lng, 34, 50, -12, 40)) {
    if (inBox(lat, lng, 35, 44, -10, 4)) return ['LE', 'GE', 'LF', 'LP']; // Spain
    if (inBox(lat, lng, 36, 42, -10, -5)) return ['LP', 'LE'];             // Portugal
    if (inBox(lat, lng, 36, 48, 6, 20)) return ['LI', 'LF', 'LD', 'LJ'];  // Italy
    if (inBox(lat, lng, 46, 50, 6, 11)) return ['LS', 'LO', 'LI', 'LF', 'ED']; // Switzerland/Austria
    return ['L'];
  }

  // North America
  if (inBox(lat, lng, 15, 85, -170, -50)) {
    if (lat > 49) return ['CY', 'CZ', 'K'];  // Canada
    if (lat < 32) return ['K', 'MM', 'MH'];  // Southern US / Mexico
    return ['K', 'P'];                        // Continental US
  }

  // Australia / New Zealand
  if (inBox(lat, lng, -55, -10, 110, 180)) {
    if (lng > 165 && lat < -30) return ['NZ'];
    return ['Y', 'NZ'];
  }

  // East Asia
  if (inBox(lat, lng, 20, 50, 120, 150)) return ['RJ', 'RK', 'ZS', 'ZB'];

  // No region matched — return empty to include all flights (fallback)
  return [];
}

function inBox(
  lat: number, lng: number,
  minLat: number, maxLat: number,
  minLng: number, maxLng: number,
): boolean {
  return lat >= minLat && lat <= maxLat && lng >= minLng && lng <= maxLng;
}

/** Return true if an airport ICAO code starts with any of the given prefixes */
export function matchesPrefix(airport: string | null, prefixes: string[]): boolean {
  if (!airport) return false;
  return prefixes.some((p) => airport.startsWith(p));
}
