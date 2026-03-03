import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import mapboxgl from 'mapbox-gl';
import type { Place, Route, StoryChapter } from '../types';
import { getRoute, extractWaypoints, interpolateAlongRoute, findRoutePosition } from '../services/mapbox';
import { useStoryGeneration } from '../hooks/useStoryGeneration';
import { useTTS } from '../hooks/useTTS';
import { ProgressBar } from './ProgressBar';

interface GPSScreenProps {
  childName: string;
  origin: Place;
  destination: Place;
  onBack: () => void;
}

/**
 * For each chapter, compute where it sits on the route (0-1).
 * Returns an array of route proportions, one per chapter.
 */
function computeChapterRoutePositions(chapters: StoryChapter[], route: Route): number[] {
  return chapters.map((ch) => findRoutePosition(route, ch.coordinates));
}

/**
 * Given scroll progress (0-1) and chapter positions on the scroll (evenly spaced),
 * map to the actual route position by interpolating between chapter route positions.
 *
 * scrollProgress 0..1 maps to chapters evenly.
 * Each chapter has a known route position.
 * We interpolate between them for smooth car movement.
 */
function scrollToRouteProgress(
  scrollProgress: number,
  chapterRoutePositions: number[],
): number {
  const n = chapterRoutePositions.length;
  if (n === 0) return 0;
  if (n === 1) return chapterRoutePositions[0];

  // The scroll is divided into n equal segments (one per chapter).
  // The car should reach the last chapter's position when scroll is at ~85%,
  // leaving 15% as comfortable padding.
  const effectiveScroll = Math.min(scrollProgress / 0.85, 1);

  const chapterFloat = effectiveScroll * (n - 1);
  const chapterIdx = Math.floor(chapterFloat);
  const frac = chapterFloat - chapterIdx;

  if (chapterIdx >= n - 1) return chapterRoutePositions[n - 1];

  const from = chapterRoutePositions[chapterIdx];
  const to = chapterRoutePositions[chapterIdx + 1];
  return from + (to - from) * frac;
}

export function GPSScreen({ childName, origin, destination, onBack }: GPSScreenProps) {
  const [route, setRoute] = useState<Route | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [hasArrived, setHasArrived] = useState(false);
  const [showConfetti, setShowConfetti] = useState(false);

  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const markerRef = useRef<mapboxgl.Marker | null>(null);
  const storyRef = useRef<HTMLDivElement>(null);
  const initRef = useRef(false);

  const { chapters, isGenerating, error, generate } = useStoryGeneration();
  const { isSpeaking, speakText, stop: stopTTS } = useTTS();
  const lastSpokenChapter = useRef(-1);

  // Compute where each chapter sits on the route
  const chapterRoutePositions = useMemo(() => {
    if (!route || chapters.length === 0) return [];
    return computeChapterRoutePositions(chapters, route);
  }, [chapters, route]);

  // Current route progress based on scroll + chapter positions
  const routeProgress = useMemo(() => {
    if (chapterRoutePositions.length === 0) return 0;
    return scrollToRouteProgress(scrollProgress, chapterRoutePositions);
  }, [scrollProgress, chapterRoutePositions]);

  // Current chapter index based on scroll
  const currentChapterIndex = useMemo(() => {
    if (chapters.length === 0) return 0;
    const effectiveScroll = Math.min(scrollProgress / 0.85, 1);
    return Math.min(
      Math.floor(effectiveScroll * chapters.length),
      chapters.length - 1
    );
  }, [scrollProgress, chapters.length]);

  // Init map
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;
    mapboxgl.accessToken = import.meta.env.VITE_MAPBOX_TOKEN;

    const map = new mapboxgl.Map({
      container: mapContainerRef.current,
      style: 'mapbox://styles/mapbox/dark-v11',
      center: origin.coordinates, zoom: 7, attributionControl: false,
    });
    mapRef.current = map;

    map.on('load', () => {
      new mapboxgl.Marker(makeMarkerEl('📍', 22)).setLngLat(origin.coordinates).addTo(map);
      new mapboxgl.Marker(makeMarkerEl('🏁', 22)).setLngLat(destination.coordinates).addTo(map);
      const carEl = makeMarkerEl('🚗', 30);
      carEl.style.filter = 'drop-shadow(0 0 8px rgba(255,255,255,.7))';
      markerRef.current = new mapboxgl.Marker(carEl).setLngLat(origin.coordinates).addTo(map);
    });

    return () => { map.remove(); mapRef.current = null; };
  }, [origin, destination]);

  // Fetch route + story
  useEffect(() => {
    if (initRef.current) return;
    initRef.current = true;

    (async () => {
      setIsLoading(true);
      try {
        const r = await getRoute(origin, destination);
        setRoute(r);

        const map = mapRef.current;
        if (map) {
          const addRoute = () => addRouteToMap(map, r);
          if (map.isStyleLoaded()) addRoute(); else map.on('load', addRoute);
          const bounds = new mapboxgl.LngLatBounds(origin.coordinates, destination.coordinates);
          r.geometry.coordinates.forEach((c) => bounds.extend(c as [number, number]));
          map.fitBounds(bounds, { padding: 60, duration: 1500 });
        }

        const wp = await extractWaypoints(r);
        await generate(childName, origin, destination, wp);
      } catch (err) {
        console.error('Failed to initialize:', err);
      } finally {
        setIsLoading(false);
      }
    })();
  }, [origin, destination, childName, generate]);

  // Move car based on route progress
  useEffect(() => {
    if (!route || !markerRef.current || !mapRef.current) return;
    const pos = interpolateAlongRoute(route, routeProgress);
    markerRef.current.setLngLat(pos);
    mapRef.current.easeTo({ center: pos, duration: 400 });
  }, [routeProgress, route]);

  // Narrate new chapters
  useEffect(() => {
    if (chapters.length === 0) return;
    if (currentChapterIndex > lastSpokenChapter.current) {
      lastSpokenChapter.current = currentChapterIndex;
      const ch = chapters[currentChapterIndex];
      if (ch) speakText(`${ch.title}. ${ch.content}`);
    }
  }, [currentChapterIndex, chapters, speakText]);

  // Handle scroll
  const handleScroll = useCallback(() => {
    const el = storyRef.current;
    if (!el) return;
    const max = el.scrollHeight - el.clientHeight;
    if (max <= 0) return;
    setScrollProgress(el.scrollTop / max);
  }, []);

  const handleStop = useCallback(() => { stopTTS(); onBack(); }, [stopTTS, onBack]);

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column', background: '#111' }}>
      {/* Top bar */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 16px', borderBottom: '1px solid #222', flexShrink: 0 }}>
        <button onClick={handleStop} style={{ background: 'none', border: 'none', color: '#888', fontSize: 14, cursor: 'pointer', fontFamily: 'inherit' }}>← Quitter</button>
        <span style={{ fontSize: 14, fontWeight: 700, color: '#fff' }}>L'aventure de {childName}</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {isSpeaking && <span style={{ fontSize: 12, color: '#666' }}>🔊</span>}
        </div>
      </div>

      {/* Main */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'row', minHeight: 0, overflow: 'hidden' }}>
        {/* Map */}
        <div style={{ flex: 1, position: 'relative' }}>
          <div ref={mapContainerRef} style={{ position: 'absolute', inset: 0 }} />

          {isLoading && (
            <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(0,0,0,.7)', zIndex: 10 }}>
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontSize: 48, marginBottom: 16 }}>🗺️</div>
                <p style={{ color: '#aaa', fontSize: 16 }}>Préparation du voyage...</p>
                {isGenerating && <p style={{ color: '#666', fontSize: 13, marginTop: 8 }}>Le conteur écrit ton histoire...</p>}
              </div>
            </div>
          )}

          {/* Current location indicator */}
          {chapters.length > 0 && !isLoading && chapters[currentChapterIndex] && (
            <div style={{
              position: 'absolute', bottom: 16, left: 16, right: 16, zIndex: 10,
              background: 'rgba(0,0,0,.75)', backdropFilter: 'blur(8px)',
              borderRadius: 12, padding: '12px 16px',
            }}>
              <div style={{ fontSize: 12, color: '#888', marginBottom: 4 }}>
                📍 {chapters[currentChapterIndex].waypointName}
              </div>
              <div style={{ fontSize: 13, color: '#ccc', fontWeight: 600 }}>
                {chapters[currentChapterIndex].title}
              </div>
            </div>
          )}
        </div>

        {/* Story panel */}
        <div style={{ width: 420, display: 'flex', flexDirection: 'column', borderLeft: '1px solid #222', background: '#111', minHeight: 0 }}>
          <div style={{ padding: '10px 16px', borderBottom: '1px solid #222', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: 14, fontWeight: 700, color: '#fff' }}>📖 L'histoire</span>
            <span style={{ fontSize: 11, color: '#555' }}>Défile pour avancer ↓</span>
          </div>

          <div
            ref={storyRef}
            onScroll={handleScroll}
            className="story-scroll"
            style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '24px 20px' }}
          >
            {chapters.length === 0 && isGenerating && (
              <div style={{ textAlign: 'center', padding: 40 }}>
                <div style={{ fontSize: 40, marginBottom: 16 }}>📖✨</div>
                <p style={{ color: '#888', fontSize: 16 }}>Le conteur prépare ton histoire, {childName}...</p>
              </div>
            )}

            {chapters.map((chapter, idx) => {
              const isActive = idx === currentChapterIndex;
              const isPast = idx < currentChapterIndex;
              return (
                <div key={idx} style={{
                  marginBottom: 40,
                  opacity: isActive ? 1 : isPast ? 0.5 : 0.3,
                  transition: 'opacity 0.5s',
                }}>
                  <div style={{ fontSize: 11, color: '#555', marginBottom: 6, letterSpacing: 1, textTransform: 'uppercase' }}>
                    {chapter.waypointName}
                  </div>
                  <p style={{
                    margin: 0, fontSize: 16, lineHeight: 1.8,
                    color: isActive ? '#e0e0e0' : isPast ? '#888' : '#555',
                    transition: 'color 0.5s',
                  }}>
                    {chapter.content}
                  </p>
                </div>
              );
            })}

            {/* Arrival card at the end */}
            {chapters.length > 0 && (
              <div style={{
                marginTop: 20, padding: '48px 24px', textAlign: 'center',
                borderTop: '1px solid #222', minHeight: '50vh',
                display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
              }}>
                {!hasArrived ? (
                  <>
                    <div style={{ fontSize: 14, color: '#555', marginBottom: 20 }}>Fin de l'histoire</div>
                    <button
                      onClick={() => {
                        setHasArrived(true);
                        setShowConfetti(true);
                        stopTTS();
                        setTimeout(() => setShowConfetti(false), 4000);
                      }}
                      style={{
                        padding: '18px 48px', background: '#fff', color: '#111', border: 'none',
                        borderRadius: 50, fontSize: 20, fontWeight: 700, cursor: 'pointer',
                        fontFamily: 'inherit', transition: 'transform 0.2s',
                      }}
                      onMouseEnter={(e) => (e.currentTarget.style.transform = 'scale(1.05)')}
                      onMouseLeave={(e) => (e.currentTarget.style.transform = 'scale(1)')}
                    >
                      Je suis arrivé !
                    </button>
                  </>
                ) : (
                  <div style={{ animation: 'fadeIn 0.6s ease' }}>
                    <div style={{ fontSize: 64, marginBottom: 16 }}>🎉</div>
                    <h2 style={{ color: '#fff', fontSize: 26, margin: '0 0 8px', fontWeight: 800 }}>
                      Bravo {childName} !
                    </h2>
                    <p style={{ color: '#888', fontSize: 15, marginBottom: 8 }}>
                      Tu es arrivé à {destination.name.split(',')[0]} !
                    </p>
                    <p style={{ color: '#555', fontSize: 13, marginBottom: 32, lineHeight: 1.6 }}>
                      Tu as terminé ta quête magique. Ton compagnon de voyage te dit au revoir... jusqu'à la prochaine aventure !
                    </p>
                    <button
                      onClick={onBack}
                      style={{
                        padding: '16px 40px', background: '#fff', color: '#111', border: 'none',
                        borderRadius: 50, fontSize: 18, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit',
                      }}
                    >
                      Nouvelle aventure
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Progress */}
      {route && chapters.length > 0 && (
        <ProgressBar
          progress={routeProgress}
          originName={origin.name.split(',')[0]}
          destinationName={destination.name.split(',')[0]}
        />
      )}

      {error && (
        <div style={{ padding: '8px 16px', background: '#331111', color: '#ff6666', fontSize: 13, textAlign: 'center' }}>
          {error}
        </div>
      )}

      {/* Confetti overlay */}
      {showConfetti && <Confetti />}
    </div>
  );
}

function makeMarkerEl(emoji: string, size: number) {
  const el = document.createElement('div');
  el.innerHTML = emoji;
  el.style.fontSize = `${size}px`;
  el.style.lineHeight = '1';
  return el;
}

function Confetti() {
  const [pieces] = useState(() => {
    const emojis = ['🎉', '✨', '⭐', '🌟', '🎊', '💫'];
    return Array.from({ length: 30 }, (_, i) => ({
      id: i,
      emoji: emojis[i % emojis.length],
      left: Math.random() * 100,
      delay: Math.random() * 2,
      duration: 2 + Math.random() * 2,
      size: 16 + Math.random() * 20,
    }));
  });

  return (
    <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 100, overflow: 'hidden' }}>
      {pieces.map((p) => (
        <div
          key={p.id}
          style={{
            position: 'absolute',
            left: `${p.left}%`,
            top: -30,
            fontSize: p.size,
            animation: `confetti-fall ${p.duration}s ${p.delay}s ease-in forwards`,
          }}
        >
          {p.emoji}
        </div>
      ))}
    </div>
  );
}

function addRouteToMap(map: mapboxgl.Map, route: Route) {
  const data: GeoJSON.Feature = { type: 'Feature', properties: {}, geometry: route.geometry };
  if (map.getSource('route')) {
    (map.getSource('route') as mapboxgl.GeoJSONSource).setData(data);
  } else {
    map.addSource('route', { type: 'geojson', data });
    map.addLayer({
      id: 'route-glow', type: 'line', source: 'route',
      layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: { 'line-color': '#fff', 'line-width': 10, 'line-opacity': 0.15, 'line-blur': 8 },
    });
    map.addLayer({
      id: 'route-line', type: 'line', source: 'route',
      layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: { 'line-color': '#fff', 'line-width': 3, 'line-opacity': 0.8 },
    });
  }
}