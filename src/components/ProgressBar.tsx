interface ProgressBarProps {
  progress: number;
  originName: string;
  destinationName: string;
}

export function ProgressBar({ progress, originName, destinationName }: ProgressBarProps) {
  const percent = Math.round(progress * 100);
  return (
    <div style={{ padding: '12px 16px', borderTop: '1px solid #222', background: '#111' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#666', marginBottom: 6 }}>
        <span>📍 {originName}</span>
        <span style={{ color: '#fff', fontWeight: 700 }}>{percent}%</span>
        <span>🏁 {destinationName}</span>
      </div>
      <div style={{ height: 6, background: '#222', borderRadius: 3, overflow: 'hidden' }}>
        <div style={{
          height: '100%', width: `${percent}%`, background: '#fff', borderRadius: 3,
          transition: 'width 0.3s',
        }} />
      </div>
    </div>
  );
}