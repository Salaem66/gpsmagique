import type { GeocodingResult, Place, Route, Waypoint } from '../types';

const MAPBOX_TOKEN = import.meta.env.VITE_MAPBOX_TOKEN;

export async function geocodeSearch(query: string): Promise<GeocodingResult[]> {
  if (!query || query.length < 2) return [];

  const url = `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(query)}.json?access_token=${MAPBOX_TOKEN}&language=fr&limit=5&types=poi,place,locality,neighborhood&country=fr&proximity=2.3522,48.8566`;

  const res = await fetch(url);
  const data = await res.json();

  return (data.features || []).map((f: { id: string; text: string; place_name: string; center: [number, number] }) => ({
    id: f.id,
    name: f.text,
    fullName: f.place_name,
    coordinates: f.center as [number, number],
  }));
}

export async function getRoute(origin: Place, destination: Place): Promise<Route> {
  const url = `https://api.mapbox.com/directions/v5/mapbox/driving/${origin.coordinates[0]},${origin.coordinates[1]};${destination.coordinates[0]},${destination.coordinates[1]}?access_token=${MAPBOX_TOKEN}&geometries=geojson&overview=full&steps=true`;

  const res = await fetch(url);
  const data = await res.json();
  const route = data.routes[0];

  return {
    geometry: route.geometry,
    distance: route.distance,
    duration: route.duration,
  };
}

export async function extractWaypoints(route: Route): Promise<Waypoint[]> {
  const coords = route.geometry.coordinates;
  const totalPoints = coords.length;

  // Pick ~5-8 evenly spaced points along the route for reverse geocoding
  const numWaypoints = Math.min(8, Math.max(3, Math.floor(totalPoints / 50)));
  const step = Math.floor(totalPoints / (numWaypoints + 1));

  const indices = Array.from({ length: numWaypoints }, (_, i) => step * (i + 1));

  const waypoints: Waypoint[] = [];
  const seen = new Set<string>();

  for (const idx of indices) {
    const [lng, lat] = coords[idx];
    const proportion = idx / totalPoints;

    try {
      const url = `https://api.mapbox.com/geocoding/v5/mapbox.places/${lng},${lat}.json?access_token=${MAPBOX_TOKEN}&language=fr&limit=1&types=place`;
      const res = await fetch(url);
      const data = await res.json();

      if (data.features?.[0]) {
        const name = data.features[0].text;
        if (!seen.has(name)) {
          seen.add(name);
          waypoints.push({
            name,
            coordinates: [lng, lat],
            distanceFromStart: proportion,
          });
        }
      }
    } catch {
      // Skip failed reverse geocoding
    }
  }

  return waypoints;
}

export function interpolateAlongRoute(
  route: Route,
  progress: number
): [number, number] {
  const coords = route.geometry.coordinates;
  const p = Math.max(0, Math.min(1, progress));
  const idx = Math.min(
    Math.floor(p * (coords.length - 1)),
    coords.length - 1
  );
  return coords[idx] as [number, number];
}

/**
 * Find the closest point index on the route for given coordinates.
 * Returns a proportion (0 to 1) along the route.
 */
export function findRoutePosition(
  route: Route,
  coords: [number, number]
): number {
  const routeCoords = route.geometry.coordinates;
  let minDist = Infinity;
  let bestIdx = 0;

  // Sample every 10th point for performance
  const step = Math.max(1, Math.floor(routeCoords.length / 500));
  for (let i = 0; i < routeCoords.length; i += step) {
    const [lng, lat] = routeCoords[i];
    const d = (lng - coords[0]) ** 2 + (lat - coords[1]) ** 2;
    if (d < minDist) {
      minDist = d;
      bestIdx = i;
    }
  }

  return bestIdx / (routeCoords.length - 1);
}
