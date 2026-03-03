import { useEffect, useRef } from 'react';
import type { StoryChapter } from '../types';

interface StoryPanelProps {
  chapters: StoryChapter[];
  currentChapterIndex: number;
  isGenerating: boolean;
  childName: string;
  onChapterClick?: (index: number) => void;
}

export function StoryPanel({ chapters, currentChapterIndex, isGenerating, childName, onChapterClick }: StoryPanelProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      const activeEl = scrollRef.current.querySelector('[data-active="true"]');
      activeEl?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [currentChapterIndex, chapters.length]);

  if (chapters.length === 0 && isGenerating) {
    return (
      <div style={{ height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 24, textAlign: 'center' }}>
        <div style={{ fontSize: 40, marginBottom: 16 }}>📖✨</div>
        <p style={{ color: '#888', fontSize: 16 }}>Le conteur prépare ton histoire, {childName}...</p>
      </div>
    );
  }

  if (chapters.length === 0) {
    return (
      <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
        <p style={{ color: '#555', fontSize: 14 }}>L'histoire apparaîtra ici</p>
      </div>
    );
  }

  return (
    <div ref={scrollRef} className="story-scroll" style={{ height: '100%', overflowY: 'auto', padding: 16 }}>
      {chapters.map((chapter, idx) => {
        const isActive = idx === currentChapterIndex;
        const isPast = idx < currentChapterIndex;
        return (
          <div
            key={idx}
            data-active={isActive}
            onClick={() => onChapterClick?.(idx)}
            style={{
              padding: 16, borderRadius: 12, marginBottom: 12, cursor: 'pointer',
              background: isActive ? '#1a1a1a' : '#0d0d0d',
              border: isActive ? '1px solid #444' : '1px solid #1a1a1a',
              opacity: isActive ? 1 : isPast ? 0.6 : 0.4,
              transition: 'all 0.3s',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
              <span style={{ fontSize: 14 }}>{isActive ? '📖' : isPast ? '✅' : '📕'}</span>
              <h3 style={{ margin: 0, fontSize: 14, fontWeight: 700, color: isActive ? '#fff' : '#888' }}>
                {chapter.title}
              </h3>
            </div>
            <p style={{ margin: 0, fontSize: 14, lineHeight: 1.7, color: isActive ? '#ddd' : '#666' }}>
              {chapter.content}
            </p>
            {chapter.waypointName && (
              <p style={{ margin: '8px 0 0', fontSize: 12, color: isActive ? '#888' : '#444' }}>
                📍 {chapter.waypointName}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}