# Flight Path Checker

A personal-use Next.js web app for checking how often aircraft pass over a specific property address — ideal for home buyers who want to understand flight traffic before purchasing.

## Features

- **Address search** with autocomplete (powered by OpenStreetMap Nominatim)
- **Interactive map** showing all flight paths colour-coded by altitude
- **Filterable flight log** — filter by day of week, time of day, altitude range, and wind direction
- **Wind direction correlation** — radar chart showing which wind conditions bring the most overhead traffic (key for properties near airports, which change approach direction based on wind)
- **Flight statistics** — flights per day, peak-hour heatmap, average altitude
- **CSV export** of the filtered flight log
- Powered by **OpenSky Network ADS-B data** (free, non-commercial)

## Getting Started

### 1. Create an OpenSky Account

Sign up for a free account at [opensky-network.org](https://opensky-network.org).  
Anonymous access works but is limited to ~400 API calls/day.  
A registered account gives 4,000 calls/day per endpoint — enough for 30-day queries.

### 2. Configure credentials

```bash
cp .env.local.example .env.local
# Then edit .env.local and fill in your OpenSky username and password
```

### 3. Install and run

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## How it Works

1. Enter the property address — the app geocodes it to lat/lng using OpenStreetMap
2. Choose a date range (default: last 7 days) and proximity radius (default: 5 km)
3. The app samples the sky every **10 minutes** within a ±55 km bounding box around the property, pulling ADS-B state vectors from OpenSky
4. Aircraft sightings are grouped into "passes" (consecutive readings within 60 minutes)
5. Only passes that come within your chosen radius are kept
6. Each flight is joined with historical wind data from [Open-Meteo](https://open-meteo.com) at the time of closest approach
7. Results are displayed on the map + in the filterable log table

## Rate Limits

| Date range | API calls (10-min interval) |
|---|---|
| 7 days | ~1,008 calls |
| 14 days | ~2,016 calls |
| 30 days | ~4,320 calls |

The registered OpenSky limit is 4,000 credits/day for the states endpoint. For 30-day queries, use a registered account and run the query in two halves if needed. The app warns you in the UI when the estimated call count exceeds 4,000.

## The Wind Direction Insight

Airports operate different runway configurations depending on wind direction — pilots prefer to take off and land into the wind. This means:

- When wind blows from the **west**, aircraft on final approach may fly east-to-west over certain neighbourhoods
- When wind shifts to the **east**, the same airport uses the opposite runway and those same neighbourhoods are free of traffic

The wind rose chart in the app shows you exactly which wind directions correlate with the most overhead traffic for a specific property, so you can understand whether a house is under the flight path year-round or only on windy days from a particular direction.

## Tech Stack

- [Next.js 16](https://nextjs.org) (App Router)
- [React-Leaflet](https://react-leaflet.js.org) — interactive map
- [TanStack Table](https://tanstack.com/table) — sortable/filterable data grid
- [Recharts](https://recharts.org) — bar charts and wind rose radar chart
- [OpenSky Network API](https://openskynetwork.github.io/opensky-api/) — ADS-B flight data
- [Open-Meteo](https://open-meteo.com) — free historical weather
- [Nominatim](https://nominatim.org) — address geocoding

## Data Limitations

- OpenSky coverage depends on the density of volunteer ADS-B receivers in the area. Urban areas have excellent coverage; rural areas may have gaps.
- Historical state data is available for approximately the last 30 days via the REST API.
- Very fast, high-altitude aircraft (cruise speed > 900 km/h) may be missed by the 10-minute sampling interval if the bounding box is small. These are typically above 35,000 ft and not audible from the ground.
- For personal, non-commercial use only per the [OpenSky Terms of Use](https://opensky-network.org/about/terms-of-use).
