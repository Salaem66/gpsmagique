export type Screen = 'welcome' | 'destination' | 'gps';

export interface JourneyState {
  childName: string;
  origin: Place | null;
  destination: Place | null;
  route: Route | null;
  waypoints: Waypoint[];
  story: StoryChapter[];
  currentChapterIndex: number;
  progress: number; // 0 to 1
  isPlaying: boolean;
}

export interface Place {
  name: string;
  coordinates: [number, number]; // [lng, lat]
}

export interface Route {
  geometry: GeoJSON.LineString;
  distance: number; // meters
  duration: number; // seconds
}

export interface Waypoint {
  name: string;
  coordinates: [number, number];
  distanceFromStart: number; // 0 to 1 (proportion)
}

export interface StoryChapter {
  title: string;
  content: string;
  waypointName: string;
  coordinates: [number, number]; // position on the route for this chapter
}

export interface GeocodingResult {
  id: string;
  name: string;
  fullName: string;
  coordinates: [number, number];
}
