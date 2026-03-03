import { useCallback, useEffect, useRef, useState } from 'react';
import * as tts from '../services/tts';

export function useTTS() {
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const queueRef = useRef<string[]>([]);
  const isProcessingRef = useRef(false);

  // Load voices on mount
  useEffect(() => {
    speechSynthesis.getVoices();
    speechSynthesis.addEventListener('voiceschanged', () => {
      speechSynthesis.getVoices();
    });
  }, []);

  const processQueue = () => {
    if (isProcessingRef.current || queueRef.current.length === 0) return;

    isProcessingRef.current = true;
    setIsSpeaking(true);

    const text = queueRef.current.shift()!;
    tts.speak(text, () => {
      isProcessingRef.current = false;
      if (queueRef.current.length > 0) {
        processQueue();
      } else {
        setIsSpeaking(false);
      }
    });
  };

  const speakText = useCallback(
    (text: string) => {
      queueRef.current.push(text);
      if (!isProcessingRef.current) {
        processQueue();
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const pause = useCallback(() => {
    tts.pause();
    setIsPaused(true);
  }, []);

  const resume = useCallback(() => {
    tts.resume();
    setIsPaused(false);
  }, []);

  const stop = useCallback(() => {
    tts.stop();
    queueRef.current = [];
    isProcessingRef.current = false;
    setIsSpeaking(false);
    setIsPaused(false);
  }, []);

  return { isSpeaking, isPaused, speakText, pause, resume, stop };
}
