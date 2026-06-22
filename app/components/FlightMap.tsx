'use client';

import dynamic from 'next/dynamic';
import type { Flight } from '@/lib/types';

// Leaflet does not support SSR — load the actual map component on client only
const FlightMapInner = dynamic(() => import('./FlightMapInner'), {
  ssr: false,
  loading: () => (
    <div className="flex items-center justify-center h-full bg-slate-100 rounded-xl text-slate-500 text-sm">
      Loading map…
    </div>
  ),
});

interface FlightMapProps {
  lat: number;
  lng: number;
  radiusKm: number;
  flights: Flight[];
  highlightedId: string | null;
  onFlightClick: (id: string) => void;
}

export default function FlightMap(props: FlightMapProps) {
  return <FlightMapInner {...props} />;
}
