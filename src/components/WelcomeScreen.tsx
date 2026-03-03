import { useState } from 'react';
import { StarField } from './StarField';

interface WelcomeScreenProps {
  onStart: (name: string) => void;
}

export function WelcomeScreen({ onStart }: WelcomeScreenProps) {
  const [name, setName] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim()) onStart(name.trim());
  };

  return (
    <div style={{
      height: '100%', display: 'flex', flexDirection: 'column',
      alignItems: 'center', justifyContent: 'center', background: '#111', position: 'relative',
    }}>
      <StarField />
      <div style={{ zIndex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 32, padding: '0 24px', maxWidth: 460, width: '100%' }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 56, marginBottom: 12 }}>🧭</div>
          <h1 style={{ fontSize: 42, fontWeight: 800, color: '#fff', margin: 0 }}>GPS Magique</h1>
          <p style={{ color: '#888', marginTop: 8, fontSize: 16 }}>Chaque trajet devient une aventure extraordinaire</p>
        </div>
        <form onSubmit={handleSubmit} style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 20 }}>
          <div style={{ width: '100%' }}>
            <label style={{ display: 'block', color: '#888', fontSize: 14, marginBottom: 8, textAlign: 'center' }}>
              Quel est ton prénom, aventurier ?
            </label>
            <input
              type="text" value={name} onChange={(e) => setName(e.target.value)}
              placeholder="Entre ton prénom..." autoFocus
              style={{
                width: '100%', padding: '16px 24px', background: '#1a1a1a', border: '1px solid #333',
                borderRadius: 16, textAlign: 'center', fontSize: 20, color: '#fff', outline: 'none', fontFamily: 'inherit',
              }}
            />
          </div>
          <button type="submit" disabled={!name.trim()} style={{
            padding: '16px 48px', background: name.trim() ? '#fff' : '#333', color: name.trim() ? '#111' : '#666',
            border: 'none', borderRadius: 16, fontSize: 20, fontWeight: 700,
            cursor: name.trim() ? 'pointer' : 'not-allowed', fontFamily: 'inherit',
          }}>
            C'est parti !
          </button>
        </form>
      </div>
    </div>
  );
}