'use client';

import { useEffect } from 'react';
import {
  MapContainer,
  TileLayer,
  Marker,
  Polyline,
  Circle,
  Popup,
  useMap,
} from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { Flight } from '@/lib/types';
import { formatDateTime, degreesToCompass } from '@/lib/geo';

// Fix the default Leaflet marker icon path that breaks in Webpack builds
delete (L.Icon.Default.prototype as unknown as Record<string, unknown>)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

const propertyIcon = L.divIcon({
  className: '',
  html: `<div style="
    width:24px;height:24px;border-radius:50%;
    background:#0284c7;border:3px solid white;
    box-shadow:0 2px 8px rgba(0,0,0,0.35);
  "></div>`,
  iconSize: [24, 24],
  iconAnchor: [12, 12],
});

/** Altitude-based colour for flight path polylines */
function altitudeColour(altFt: number | null): string {
  if (altFt === null) return '#94a3b8'; // grey = unknown
  if (altFt < 3000) return '#ef4444';  // red   = very low / approach
  if (altFt < 8000) return '#f97316';  // orange = low
  if (altFt < 18000) return '#eab308'; // yellow = medium
  return '#22c55e';                    // green  = high
}

/** Move map view to the property centre */
function FlyTo({ lat, lng }: { lat: number; lng: number }) {
  const map = useMap();
  useEffect(() => {
    map.setView([lat, lng], 12);
  }, [lat, lng, map]);
  return null;
}

interface FlightMapInnerProps {
  lat: number;
  lng: number;
  radiusKm: number;
  flights: Flight[];
  highlightedId: string | null;
  onFlightClick: (id: string) => void;
}

export default function FlightMapInner({
  lat,
  lng,
  radiusKm,
  flights,
  highlightedId,
  onFlightClick,
}: FlightMapInnerProps) {
  return (
    <MapContainer
      center={[lat, lng]}
      zoom={12}
      style={{ height: '100%', width: '100%' }}
      scrollWheelZoom={true}
    >
      <FlyTo lat={lat} lng={lng} />

      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />

      {/* Property marker */}
      <Marker position={[lat, lng]} icon={propertyIcon}>
        <Popup>
          <strong>Property</strong>
          <br />
          {lat.toFixed(5)}, {lng.toFixed(5)}
        </Popup>
      </Marker>

      {/* Proximity radius circle */}
      <Circle
        center={[lat, lng]}
        radius={radiusKm * 1000}
        pathOptions={{ color: '#0284c7', fillColor: '#0284c7', fillOpacity: 0.06, weight: 2 }}
      />

      {/* Flight paths */}
      {flights.map((flight) => {
        const positions = flight.track.map((p) => [p.lat, p.lon] as [number, number]);
        if (positions.length < 2) return null;

        const isHighlighted = flight.id === highlightedId;
        const colour = altitudeColour(flight.altFtAtClosest);

        return (
          <Polyline
            key={flight.id}
            positions={positions}
            pathOptions={{
              color: isHighlighted ? '#7c3aed' : colour,
              weight: isHighlighted ? 4 : 2,
              opacity: isHighlighted ? 1 : 0.6,
            }}
            eventHandlers={{
              click: () => onFlightClick(flight.id),
            }}
          >
            <Popup>
              <div className="text-sm space-y-0.5 min-w-[180px]">
                <p className="font-semibold text-slate-800">
                  {flight.callsign || flight.icao24}
                </p>
                <p className="text-slate-500">{flight.originCountry}</p>
                <p>
                  <span className="font-medium">Time:</span>{' '}
                  {formatDateTime(flight.firstSeen)} UTC
                </p>
                <p>
                  <span className="font-medium">Closest:</span>{' '}
                  {flight.closestApproachKm} km
                </p>
                {flight.altFtAtClosest != null && (
                  <p>
                    <span className="font-medium">Altitude:</span>{' '}
                    {flight.altFtAtClosest.toLocaleString()} ft
                  </p>
                )}
                {flight.windDirection != null && (
                  <p>
                    <span className="font-medium">Wind:</span>{' '}
                    {degreesToCompass(flight.windDirection)} {flight.windSpeedKmh} km/h
                  </p>
                )}
              </div>
            </Popup>
          </Polyline>
        );
      })}

      {/* Altitude legend */}
      <div
        style={{
          position: 'absolute',
          bottom: 24,
          right: 8,
          zIndex: 1000,
          background: 'white',
          borderRadius: 8,
          padding: '8px 12px',
          boxShadow: '0 2px 8px rgba(0,0,0,0.18)',
          fontSize: 11,
          lineHeight: 1.7,
        }}
      >
        <strong style={{ display: 'block', marginBottom: 2 }}>Altitude</strong>
        {[
          ['#ef4444', '< 3,000 ft'],
          ['#f97316', '3–8k ft'],
          ['#eab308', '8–18k ft'],
          ['#22c55e', '> 18k ft'],
          ['#94a3b8', 'Unknown'],
        ].map(([colour, label]) => (
          <div key={label} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span
              style={{
                display: 'inline-block',
                width: 24,
                height: 4,
                borderRadius: 2,
                background: colour,
              }}
            />
            {label}
          </div>
        ))}
      </div>
    </MapContainer>
  );
}
