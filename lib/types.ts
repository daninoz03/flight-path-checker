// ─── Core domain types ───────────────────────────────────────────────────────

/** A single ADS-B position reading from OpenSky /states/all */
export interface Sighting {
  icao24: string;
  callsign: string;
  originCountry: string;
  time: number; // Unix timestamp
  lat: number;
  lon: number;
  altBaroM: number | null; // barometric altitude in metres (null = unknown / on ground)
  heading: number | null; // true track in degrees
  velocityMs: number | null; // velocity in m/s
  onGround: boolean;
}

/** One continuous pass of an aircraft through the monitored area */
export interface Flight {
  id: string; // `${icao24}_${firstSeen}`
  icao24: string;
  callsign: string;
  originCountry: string;
  firstSeen: number; // Unix timestamp of first sighting
  lastSeen: number; // Unix timestamp of last sighting
  /** Ordered list of sampled positions */
  track: Array<{
    time: number;
    lat: number;
    lon: number;
    altFt: number | null;
    heading: number | null;
    velocityKmh: number | null;
    onGround: boolean;
  }>;
  /** Closest approach to the property, in km */
  closestApproachKm: number;
  /** Unix timestamp at closest approach */
  closestApproachTime: number;
  /** Altitude at closest approach, in feet (null if unknown) */
  altFtAtClosest: number | null;
  /** Heading at closest approach, in degrees (null if unknown) */
  headingAtClosest: number | null;
  /** Wind direction (degrees) at time of closest approach from Open-Meteo */
  windDirection: number | null;
  /** Wind speed (km/h) at time of closest approach from Open-Meteo */
  windSpeedKmh: number | null;
}

/** Hourly wind data point from Open-Meteo */
export interface WeatherHour {
  /** ISO datetime string, e.g. "2024-03-15T14:00" */
  time: string;
  /** Wind direction in degrees (0 = N, 90 = E, 180 = S, 270 = W) */
  windDirection: number;
  /** Wind speed in km/h */
  windSpeedKmh: number;
}

// ─── API request / response types ────────────────────────────────────────────

export interface FlightsApiResponse {
  flights: Flight[];
  lat: number;
  lng: number;
  address: string;
  /** Airports queried for departures/arrivals, e.g. "EIDW (Dublin, 18 km)" */
  airportsUsed: string[];
  candidatesFound: number;
  tracksChecked: number;
  tracksLimitHit: boolean;
}

export interface WeatherApiResponse {
  hourly: WeatherHour[];
}

export interface GeocodeResult {
  lat: number;
  lng: number;
  displayName: string;
}

// ─── OpenSky raw API types ────────────────────────────────────────────────────

/**
 * Raw state vector array from OpenSky /states/all.
 * Each element is positional: [icao24, callsign, originCountry, timePosition,
 *   lastContact, longitude, latitude, baroAltitude, onGround, velocity,
 *   trueTrack, verticalRate, sensors, geoAltitude, squawk, spi, positionSource]
 */
export type OpenSkyStateArray = [
  string,          // 0  icao24
  string | null,   // 1  callsign
  string,          // 2  origin_country
  number | null,   // 3  time_position
  number,          // 4  last_contact
  number | null,   // 5  longitude
  number | null,   // 6  latitude
  number | null,   // 7  baro_altitude
  boolean,         // 8  on_ground
  number | null,   // 9  velocity
  number | null,   // 10 true_track
  number | null,   // 11 vertical_rate
  number[] | null, // 12 sensors
  number | null,   // 13 geo_altitude
  string | null,   // 14 squawk
  boolean,         // 15 spi
  number,          // 16 position_source
];

export interface OpenSkyStatesResponse {
  time: number;
  states: OpenSkyStateArray[] | null;
}

// ─── UI filter state ──────────────────────────────────────────────────────────

export interface FlightFilters {
  /** Filter to flights on specific days-of-week (0=Sun … 6=Sat). Empty = all days */
  daysOfWeek: number[];
  /** Only show flights that started at or after this hour (0-23) */
  hourFrom: number;
  /** Only show flights that started at or before this hour (0-23) */
  hourTo: number;
  /** Only include flights where wind was FROM this direction ± windDirTolerance */
  windDirCenter: number | null; // null = no filter
  /** Tolerance in degrees around windDirCenter */
  windDirTolerance: number;
  /** Minimum altitude filter in feet (0 = no min) */
  altMinFt: number;
  /** Maximum altitude filter in feet (999999 = no max) */
  altMaxFt: number;
  /** Maximum closest approach distance in km */
  maxApproachKm: number;
}

export const DEFAULT_FILTERS: FlightFilters = {
  daysOfWeek: [],
  hourFrom: 0,
  hourTo: 23,
  windDirCenter: null,
  windDirTolerance: 45,
  altMinFt: 0,
  altMaxFt: 999999,
  maxApproachKm: 999,
};
