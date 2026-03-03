import { useCallback, useState } from 'react';
import type { StoryChapter, Waypoint, Place } from '../types';
import { generateStory } from '../services/gemini';

export function useStoryGeneration() {
  const [chapters, setChapters] = useState<StoryChapter[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const generate = useCallback(
    async (
      childName: string,
      origin: Place,
      destination: Place,
      waypoints: Waypoint[]
    ) => {
      setChapters([]);
      setIsGenerating(true);
      setError(null);

      try {
        const result = await generateStory(childName, origin, destination, waypoints);
        setChapters(result);
      } catch (err) {
        console.error('[Story] Generation error:', err);
        setError(
          err instanceof Error
            ? err.message
            : "Une erreur est survenue lors de la génération de l'histoire"
        );
      } finally {
        setIsGenerating(false);
      }
    },
    []
  );

  return { chapters, isGenerating, error, generate };
}
