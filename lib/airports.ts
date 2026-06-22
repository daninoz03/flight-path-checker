import { haversineDistanceKm } from './geo';

export interface Airport {
  icao: string;
  name: string;
  lat: number;
  lng: number;
}

/** Major commercial airports. Add more as needed for other regions. */
const AIRPORTS: Airport[] = [
  // Ireland
  { icao: 'EIDW', name: 'Dublin',          lat: 53.4213,  lng: -6.2700  },
  { icao: 'EICK', name: 'Cork',            lat: 51.8413,  lng: -8.4911  },
  { icao: 'EINN', name: 'Shannon',         lat: 52.7021,  lng: -8.9248  },
  { icao: 'EIDL', name: 'Donegal',         lat: 55.0441,  lng: -8.3411  },
  { icao: 'EIKY', name: 'Kerry',           lat: 52.1809,  lng: -9.5228  },
  { icao: 'EIWF', name: 'Waterford',       lat: 52.1872,  lng: -7.0869  },
  // UK
  { icao: 'EGLL', name: 'London Heathrow', lat: 51.4775,  lng: -0.4614  },
  { icao: 'EGKK', name: 'London Gatwick',  lat: 51.1481,  lng: -0.1903  },
  { icao: 'EGSS', name: 'London Stansted', lat: 51.8850,  lng:  0.2350  },
  { icao: 'EGGW', name: 'Luton',           lat: 51.8747,  lng: -0.3683  },
  { icao: 'EGCC', name: 'Manchester',      lat: 53.3536,  lng: -2.2750  },
  { icao: 'EGPH', name: 'Edinburgh',       lat: 55.9500,  lng: -3.3725  },
  { icao: 'EGPF', name: 'Glasgow',         lat: 55.8719,  lng: -4.4331  },
  { icao: 'EGAC', name: 'Belfast City',    lat: 54.6181,  lng: -5.8725  },
  { icao: 'EGAA', name: 'Belfast Intl',    lat: 54.6575,  lng: -6.2158  },
  { icao: 'EGBB', name: 'Birmingham',      lat: 52.4539,  lng: -1.7480  },
  { icao: 'EGFF', name: 'Cardiff',         lat: 51.3967,  lng: -3.3433  },
  { icao: 'EGHI', name: 'Southampton',     lat: 50.9503,  lng: -1.3567  },
  { icao: 'EGPD', name: 'Aberdeen',        lat: 57.2019,  lng: -2.1978  },
  { icao: 'EGNT', name: 'Newcastle',       lat: 55.0375,  lng: -1.6917  },
  { icao: 'EGNX', name: 'East Midlands',   lat: 52.8311,  lng: -1.3281  },
  { icao: 'EGGD', name: 'Bristol',         lat: 51.3827,  lng: -2.7191  },
  // France
  { icao: 'LFPG', name: 'Paris CDG',       lat: 49.0097,  lng:  2.5479  },
  { icao: 'LFPO', name: 'Paris Orly',      lat: 48.7233,  lng:  2.3794  },
  { icao: 'LFML', name: 'Marseille',       lat: 43.4367,  lng:  5.2150  },
  { icao: 'LFLL', name: 'Lyon',            lat: 45.7256,  lng:  5.0811  },
  { icao: 'LFMN', name: 'Nice',            lat: 43.6584,  lng:  7.2159  },
  { icao: 'LFRN', name: 'Rennes',          lat: 48.0694,  lng: -1.7347  },
  // Germany
  { icao: 'EDDF', name: 'Frankfurt',       lat: 50.0333,  lng:  8.5706  },
  { icao: 'EDDM', name: 'Munich',          lat: 48.3538,  lng: 11.7861  },
  { icao: 'EDDB', name: 'Berlin',          lat: 52.3667,  lng: 13.5033  },
  { icao: 'EDDH', name: 'Hamburg',         lat: 53.6303,  lng:  9.9882  },
  { icao: 'EDDL', name: 'Dusseldorf',      lat: 51.2895,  lng:  6.7668  },
  // Netherlands / Belgium
  { icao: 'EHAM', name: 'Amsterdam',       lat: 52.3086,  lng:  4.7639  },
  { icao: 'EBBR', name: 'Brussels',        lat: 50.9014,  lng:  4.4844  },
  // Spain / Portugal
  { icao: 'LEMD', name: 'Madrid',          lat: 40.4936,  lng: -3.5668  },
  { icao: 'LEBL', name: 'Barcelona',       lat: 41.2971,  lng:  2.0785  },
  { icao: 'LPPT', name: 'Lisbon',          lat: 38.7756,  lng: -9.1359  },
  { icao: 'LEPA', name: 'Palma',           lat: 39.5517,  lng:  2.7388  },
  { icao: 'GCLP', name: 'Gran Canaria',    lat: 27.9319,  lng: -15.3869 },
  // Italy
  { icao: 'LIRF', name: 'Rome Fiumicino',  lat: 41.8003,  lng: 12.2389  },
  { icao: 'LIMC', name: 'Milan Malpensa',  lat: 45.6306,  lng:  8.7281  },
  // Scandinavia
  { icao: 'EKCH', name: 'Copenhagen',      lat: 55.6180,  lng: 12.6561  },
  { icao: 'ENGM', name: 'Oslo',            lat: 60.1939,  lng: 11.1004  },
  { icao: 'ESSA', name: 'Stockholm',       lat: 59.6519,  lng: 17.9186  },
  { icao: 'EFHK', name: 'Helsinki',        lat: 60.3172,  lng: 24.9633  },
  // North America
  { icao: 'KJFK', name: 'New York JFK',    lat: 40.6398,  lng: -73.7789 },
  { icao: 'KEWR', name: 'Newark',          lat: 40.6925,  lng: -74.1687 },
  { icao: 'KORD', name: "Chicago O'Hare",  lat: 41.9742,  lng: -87.9073 },
  { icao: 'KLAX', name: 'Los Angeles',     lat: 33.9425,  lng: -118.408 },
  { icao: 'KBOS', name: 'Boston',          lat: 42.3629,  lng: -71.0064 },
  { icao: 'KATL', name: 'Atlanta',         lat: 33.6367,  lng: -84.4281 },
  { icao: 'KDFW', name: 'Dallas/FW',       lat: 32.8998,  lng: -97.0403 },
  { icao: 'KSFO', name: 'San Francisco',   lat: 37.6189,  lng: -122.375 },
  { icao: 'CYYZ', name: 'Toronto',         lat: 43.6772,  lng: -79.6306 },
  { icao: 'CYVR', name: 'Vancouver',       lat: 49.1939,  lng: -123.184 },
  { icao: 'CYMX', name: 'Montreal',        lat: 45.5197,  lng: -73.7408 },
  // Australia / NZ
  { icao: 'YSSY', name: 'Sydney',          lat: -33.9461, lng: 151.1772 },
  { icao: 'YMML', name: 'Melbourne',       lat: -37.6690, lng: 144.8410 },
  { icao: 'YBBN', name: 'Brisbane',        lat: -27.3842, lng: 153.1175 },
  { icao: 'YPPH', name: 'Perth',           lat: -31.9403, lng: 115.9669 },
  { icao: 'NZAA', name: 'Auckland',        lat: -37.0082, lng: 174.7850 },
  // Middle East
  { icao: 'OMDB', name: 'Dubai',           lat: 25.2528,  lng: 55.3644  },
  { icao: 'LLBG', name: 'Tel Aviv',        lat: 32.0114,  lng: 34.8867  },
  // Asia
  { icao: 'VHHH', name: 'Hong Kong',       lat: 22.3089,  lng: 113.9139 },
  { icao: 'WSSS', name: 'Singapore',       lat:  1.3644,  lng: 103.9915 },
  { icao: 'RJTT', name: 'Tokyo Haneda',    lat: 35.5494,  lng: 139.7798 },
  { icao: 'ZBAA', name: 'Beijing',         lat: 40.0800,  lng: 116.5847 },
  { icao: 'ZSPD', name: 'Shanghai',        lat: 31.1434,  lng: 121.8052 },
  { icao: 'VIDP', name: 'Delhi',           lat: 28.5562,  lng: 77.1000  },
];

export interface AirportWithDist extends Airport {
  distKm: number;
}

/**
 * Returns airports within maxDistKm of the given coordinates, sorted nearest first.
 * Up to maxResults airports are returned.
 */
export function findNearbyAirports(
  lat: number,
  lng: number,
  maxDistKm = 150,
  maxResults = 3,
): AirportWithDist[] {
  return AIRPORTS
    .map((a) => ({ ...a, distKm: haversineDistanceKm(lat, lng, a.lat, a.lng) }))
    .filter((a) => a.distKm <= maxDistKm)
    .sort((a, b) => a.distKm - b.distKm)
    .slice(0, maxResults);
}
