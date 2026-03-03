import { useCallback, useState } from 'react';
import type { Place, Screen } from './types';
import { WelcomeScreen } from './components/WelcomeScreen';
import { DestinationScreen } from './components/DestinationScreen';
import { GPSScreen } from './components/GPSScreen';

export default function App() {
  const [screen, setScreen] = useState<Screen>('welcome');
  const [childName, setChildName] = useState('');
  const [origin, setOrigin] = useState<Place | null>(null);
  const [destination, setDestination] = useState<Place | null>(null);

  const handleWelcomeStart = useCallback((name: string) => {
    setChildName(name);
    setScreen('destination');
  }, []);

  const handleLaunch = useCallback((o: Place, d: Place) => {
    setOrigin(o);
    setDestination(d);
    setScreen('gps');
  }, []);

  const handleBackToDestination = useCallback(() => {
    setScreen('destination');
    setOrigin(null);
    setDestination(null);
  }, []);

  const handleBackToWelcome = useCallback(() => {
    setScreen('welcome');
    setChildName('');
    setOrigin(null);
    setDestination(null);
  }, []);

  return (
    <div className="h-full w-full">
      {screen === 'welcome' && (
        <WelcomeScreen onStart={handleWelcomeStart} />
      )}
      {screen === 'destination' && (
        <DestinationScreen
          childName={childName}
          onLaunch={handleLaunch}
          onBack={handleBackToWelcome}
        />
      )}
      {screen === 'gps' && origin && destination && (
        <GPSScreen
          childName={childName}
          origin={origin}
          destination={destination}
          onBack={handleBackToDestination}
        />
      )}
    </div>
  );
}
