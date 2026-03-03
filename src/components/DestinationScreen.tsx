import { useCallback, useEffect, useRef, useState } from 'react';
import mapboxgl from 'mapbox-gl';
import type { GeocodingResult, Place } from '../types';
import { geocodeSearch } from '../services/mapbox';

interface DestinationScreenProps {
  childName: string;
  onLaunch: (origin: Place, destination: Place) => void;
  onBack: () => void;
}

function PlaceInput({
  label, placeholder, value, onChange,
}: {
  label: string; placeholder: string; value: Place | null; onChange: (place: Place | null) => void;
}) {
  const [query, setQuery] = useState(value?.name || '');
  const [results, setResults] = useState<GeocodingResult[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout>>(undefined);

  const handleSearch = useCallback((q: string) => {
    setQuery(q);
    onChange(null);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => {
      if (q.length >= 2) {
        const res = await geocodeSearch(q);
        setResults(res);
        setIsOpen(true);
      } else {
        setResults([]);
        setIsOpen(false);
      }
    }, 300);
  }, [onChange]);

  const handleSelect = (result: GeocodingResult) => {
    setQuery(result.fullName);
    setIsOpen(false);
    onChange({ name: result.fullName, coordinates: result.coordinates });
  };

  return (
    <div style={{ position: 'relative', width: '100%' }}>
      <label style={{ display: 'block', color: '#888', fontSize: 13, marginBottom: 4 }}>{label}</label>
      <input
        type="text" value={query} onChange={(e) => handleSearch(e.target.value)}
        onFocus={() => results.length > 0 && setIsOpen(true)}
        onBlur={() => setTimeout(() => setIsOpen(false), 200)}
        placeholder={placeholder}
        style={{
          width: '100%', padding: '14px 16px', background: '#1a1a1a', border: '1px solid #333',
          borderRadius: 12, color: '#fff', fontSize: 15, outline: 'none', fontFamily: 'inherit',
        }}
      />
      {isOpen && results.length > 0 && (
        <div style={{
          position: 'absolute', top: '100%', marginTop: 4, left: 0, right: 0,
          background: '#1a1a1a', border: '1px solid #333', borderRadius: 12,
          overflow: 'hidden', zIndex: 50, boxShadow: '0 8px 32px rgba(0,0,0,.5)',
        }}>
          {results.map((r) => (
            <button key={r.id} onMouseDown={() => handleSelect(r)} style={{
              width: '100%', textAlign: 'left', padding: '12px 16px', background: 'none',
              border: 'none', borderBottom: '1px solid #222', color: '#fff', fontSize: 14,
              cursor: 'pointer', fontFamily: 'inherit',
            }}>
              <strong>{r.name}</strong>
              <span style={{ color: '#666', marginLeft: 8, fontSize: 12 }}>{r.fullName}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function DestinationScreen({ childName, onLaunch, onBack }: DestinationScreenProps) {
  const [origin, setOrigin] = useState<Place | null>(null);
  const [destination, setDestination] = useState<Place | null>(null);
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const markersRef = useRef<mapboxgl.Marker[]>([]);

  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;
    mapboxgl.accessToken = import.meta.env.VITE_MAPBOX_TOKEN;

    const map = new mapboxgl.Map({
      container: mapContainerRef.current,
      style: 'mapbox://styles/mapbox/dark-v11',
      center: [2.3522, 46.6], zoom: 5, attributionControl: false,
    });
    mapRef.current = map;

    return () => { map.remove(); mapRef.current = null; };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];
    const points: [number, number][] = [];

    if (origin) {
      const el = document.createElement('div');
      el.style.cssText = 'width:14px;height:14px;background:#4ade80;border-radius:50%;border:2px solid #fff;';
      markersRef.current.push(new mapboxgl.Marker(el).setLngLat(origin.coordinates).addTo(map));
      points.push(origin.coordinates);
    }
    if (destination) {
      const el = document.createElement('div');
      el.style.cssText = 'width:14px;height:14px;background:#fff;border-radius:50%;border:2px solid #fff;';
      markersRef.current.push(new mapboxgl.Marker(el).setLngLat(destination.coordinates).addTo(map));
      points.push(destination.coordinates);
    }
    if (points.length === 2) {
      map.fitBounds(new mapboxgl.LngLatBounds(points[0], points[1]), { padding: 80, duration: 1000 });
    } else if (points.length === 1) {
      map.flyTo({ center: points[0], zoom: 10, duration: 1000 });
    }
  }, [origin, destination]);

  const canLaunch = origin && destination;

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column', background: '#111' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 16, padding: '16px 24px', borderBottom: '1px solid #222' }}>
        <button onClick={onBack} style={{ background: 'none', border: 'none', color: '#888', fontSize: 24, cursor: 'pointer' }}>←</button>
        <div>
          <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: '#fff' }}>Où vas-tu, {childName} ?</h2>
          <p style={{ margin: 0, color: '#666', fontSize: 13 }}>Choisis ton départ et ta destination</p>
        </div>
      </div>

      {/* Content */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'row', minHeight: 0 }}>
        {/* Map */}
        <div style={{ flex: 1, position: 'relative' }}>
          <div ref={mapContainerRef} style={{ position: 'absolute', inset: 0 }} />
        </div>

        {/* Controls */}
        <div style={{ width: 360, padding: 24, display: 'flex', flexDirection: 'column', gap: 16, borderLeft: '1px solid #222', background: '#111' }}>
          <PlaceInput label="📍 Point de départ" placeholder="D'où pars-tu ?" value={origin} onChange={setOrigin} />
          <div style={{ textAlign: 'center', color: '#444', fontSize: 20 }}>↓</div>
          <PlaceInput label="🏁 Destination" placeholder="Où vas-tu ?" value={destination} onChange={setDestination} />
          <button
            onClick={() => canLaunch && onLaunch(origin, destination)}
            disabled={!canLaunch}
            style={{
              marginTop: 16, padding: '16px 32px', background: canLaunch ? '#fff' : '#222',
              color: canLaunch ? '#111' : '#555', border: 'none', borderRadius: 16,
              fontSize: 18, fontWeight: 700, cursor: canLaunch ? 'pointer' : 'not-allowed', fontFamily: 'inherit',
            }}
          >
            Lancer l'aventure ! ✨
          </button>
        </div>
      </div>
    </div>
  );
}