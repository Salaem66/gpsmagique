import { useCallback, useEffect, useRef, useState } from 'react';
import type { Route } from '../types';
import { interpolateAlongRoute } from '../services/mapbox';

interface UseJourneySimulationOptions {
  route: Route | null;
  isPlaying: boolean;
  speedMultiplier?: number; // How fast to simulate (1 = real time, 60 = 1 minute per second)
}

export function useJourneySimulation({
  route,
  isPlaying,
  speedMultiplier = 120,
}: UseJourneySimulationOptions) {
  const [progress, setProgress] = useState(0);
  const animFrameRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number | null>(null);

  const reset = useCallback(() => {
    setProgress(0);
    lastTimeRef.current = null;
    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (!route || !isPlaying) {
      lastTimeRef.current = null;
      if (animFrameRef.current) {
        cancelAnimationFrame(animFrameRef.current);
        animFrameRef.current = null;
      }
      return;
    }

    const animate = (timestamp: number) => {
      if (lastTimeRef.current === null) {
        lastTimeRef.current = timestamp;
      }

      const deltaMs = timestamp - lastTimeRef.current;
      lastTimeRef.current = timestamp;

      // Calculate progress increment based on route duration and speed
      const realDuration = route.duration; // seconds
      const simulatedDuration = realDuration / speedMultiplier; // seconds
      const increment = deltaMs / 1000 / simulatedDuration;

      setProgress((prev) => {
        const next = Math.min(prev + increment, 1);
        return next;
      });

      animFrameRef.current = requestAnimationFrame(animate);
    };

    animFrameRef.current = requestAnimationFrame(animate);

    return () => {
      if (animFrameRef.current) {
        cancelAnimationFrame(animFrameRef.current);
      }
    };
  }, [route, isPlaying, speedMultiplier]);

  const currentPosition = route ? interpolateAlongRoute(route, progress) : null;

  return { progress, currentPosition, reset };
}
