import { useState } from 'react';

export function StarField() {
  const [stars] = useState(() =>
    Array.from({ length: 40 }, (_, i) => ({
      id: i,
      left: `${Math.random() * 100}%`,
      top: `${Math.random() * 100}%`,
      size: Math.random() * 2 + 1,
      dur: Math.random() * 3 + 2,
      del: Math.random() * 3,
    }))
  );

  return (
    <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 0 }}>
      {stars.map((s) => (
        <div
          key={s.id}
          style={{
            position: 'absolute',
            left: s.left,
            top: s.top,
            width: s.size,
            height: s.size,
            borderRadius: '50%',
            backgroundColor: '#555',
            animation: `twinkle ${s.dur}s ease-in-out ${s.del}s infinite`,
          }}
        />
      ))}
      <style>{`@keyframes twinkle { 0%,100%{opacity:.2} 50%{opacity:.9} }`}</style>
    </div>
  );
}
