import React, { useState } from 'react';
import { GameCanvas } from './components/GameCanvas';
import { GameUI } from './components/GameUI';
import { GameState, DogState, ToyType } from './types';

export default function App() {
  const [score, setScore] = useState(0);
  const [dogState, setDogState] = useState<DogState>(DogState.IDLE);
  const [launchTrigger, setLaunchTrigger] = useState(0);
  const [currentToy, setCurrentToy] = useState<ToyType>(ToyType.BALL);

  const gameState: GameState = {
    score,
    dogState,
    currentToy
  };

  const handleToyAction = (toy: ToyType) => {
    setCurrentToy(toy);
    // Always throw immediately, interrupting any current action
    setLaunchTrigger(prev => prev + 1);
  };

  const handleLaunch = () => {
    // Always throw immediately
    setLaunchTrigger(prev => prev + 1);
  };

  return (
    <div className="w-screen h-screen overflow-hidden bg-sky-400 select-none">
      <GameCanvas 
        score={score}
        setScore={setScore}
        dogState={dogState}
        setDogState={setDogState}
        isGestureMode={true} // Always enable gesture mode for better UX
        triggerLaunch={launchTrigger}
        currentToy={currentToy}
      />
      
      <GameUI 
        gameState={gameState}
        onLaunch={handleLaunch}
        onSelectToy={handleToyAction}
      />
    </div>
  );
}