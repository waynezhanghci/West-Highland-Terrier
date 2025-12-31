import React, { useEffect, useState } from 'react';
import { GameState, ToyType } from '../types';

interface GameUIProps {
  gameState: GameState;
  onLaunch: () => void;
  onSelectToy: (toy: ToyType) => void;
}

// Mini-component for floating hearts
const ScoreHeartEffect = () => {
    const [hearts, setHearts] = useState<{id: number, left: number}[]>([]);

    useEffect(() => {
        const interval = setInterval(() => {
            const id = Date.now();
            // Random horizontal position around the text
            const left = Math.random() * 60; // 0 to 60px roughly
            setHearts(prev => [...prev.slice(-4), { id, left }]);
        }, 800);
        return () => clearInterval(interval);
    }, []);

    return (
        <div className="absolute top-0 left-0 w-full h-full overflow-visible pointer-events-none">
            {hearts.map(h => (
                <div 
                    key={h.id}
                    className="absolute text-pink-500 animate-[floatUpFade_2s_ease-out_forwards]"
                    style={{ 
                        left: `${h.left}%`,
                        top: '-10px',
                    }}
                >
                    {/* CSS Pixel Heart */}
                     <div className="w-3 h-3 grid grid-cols-5 grid-rows-4 gap-0 scale-75">
                         <div className="col-start-2 bg-pink-500"/><div className="col-start-4 bg-pink-500"/>
                         <div className="col-span-5 row-start-2 bg-pink-500 h-full"/>
                         <div className="col-start-2 col-span-3 row-start-3 bg-pink-500"/>
                         <div className="col-start-3 row-start-4 bg-pink-500"/>
                     </div>
                </div>
            ))}
            <style>{`
                @keyframes floatUpFade {
                    0% { transform: translateY(0) scale(1); opacity: 1; }
                    100% { transform: translateY(-50px) scale(1.2); opacity: 0; }
                }
            `}</style>
        </div>
    );
};

export const GameUI: React.FC<GameUIProps> = ({ 
  gameState, 
  onLaunch, 
  onSelectToy
}) => {
  
  // Helper to render pixel icons for UI
  const PixelIcon = ({ type }: { type: ToyType }) => {
      // Simple CSS representation of the pixel art
      if (type === ToyType.BALL) {
          return (
              <div className="grid grid-cols-3 gap-[1px] w-6 h-6">
                  <div className="bg-red-500"/><div className="bg-red-500"/><div className="bg-green-500"/>
                  <div className="bg-blue-500"/><div className="bg-red-500"/><div className="bg-red-500"/>
                  <div className="bg-yellow-500"/><div className="bg-green-500"/><div className="bg-blue-500"/>
              </div>
          );
      }
      if (type === ToyType.FRISBEE) {
          return (
              <div className="flex flex-col gap-[2px] w-8 items-center">
                  <div className="w-4 h-1 bg-pink-600"></div>
                  <div className="w-8 h-2 bg-pink-400 border border-pink-700"></div>
              </div>
          );
      }
      if (type === ToyType.BONE) {
          return (
             <div className="relative w-8 h-4 scale-90">
                 <div className="absolute left-0 top-0 w-2 h-2 rounded-full bg-slate-200 shadow-sm"></div>
                 <div className="absolute left-0 bottom-0 w-2 h-2 rounded-full bg-slate-200 shadow-sm"></div>
                 <div className="absolute right-0 top-0 w-2 h-2 rounded-full bg-slate-200 shadow-sm"></div>
                 <div className="absolute right-0 bottom-0 w-2 h-2 rounded-full bg-slate-200 shadow-sm"></div>
                 <div className="absolute left-1 top-1 w-6 h-2 bg-slate-200"></div>
             </div>
          );
      }
      if (type === ToyType.CARROT) {
         return (
             <div className="flex flex-col items-center scale-90">
                 <div className="w-2 h-2 bg-green-500"></div>
                 <div className="w-0 h-0 border-l-[6px] border-r-[6px] border-t-[18px] border-l-transparent border-r-transparent border-t-orange-500"></div>
             </div>
         );
      }
      if (type === ToyType.BELL) {
          return (
              <div className="relative w-6 h-6 flex flex-col items-center">
                  <div className="w-4 h-4 rounded-t-full bg-yellow-400 border-b-2 border-yellow-600"></div>
                  <div className="w-6 h-1 bg-yellow-500 rounded-full mt-[-1px]"></div>
                  <div className="w-1 h-1 bg-black rounded-full mt-[1px]"></div>
              </div>
          );
      }
      if (type === ToyType.BEE) {
          return (
              <div className="relative w-8 h-6 flex items-center justify-center">
                  <div className="absolute -top-1 w-2 h-2 bg-blue-100 rounded-full opacity-70 -translate-x-1"></div>
                  <div className="absolute -top-1 w-2 h-2 bg-blue-100 rounded-full opacity-70 translate-x-1"></div>
                  <div className="w-6 h-4 bg-yellow-400 rounded-full border border-black flex flex-row items-center justify-center overflow-hidden gap-1">
                      <div className="w-1 h-6 bg-black"></div>
                      <div className="w-1 h-6 bg-black"></div>
                  </div>
              </div>
          );
      }
      return null;
  };

  return (
    <div className="absolute bottom-0 left-0 w-full p-4 pointer-events-none flex flex-col justify-end h-full">
      
      {/* Controls Bar */}
      <div className="bg-white/90 backdrop-blur-md rounded-2xl shadow-xl p-3 md:p-4 flex flex-row items-stretch justify-between pointer-events-auto border-4 border-slate-800 gap-4 max-w-4xl mx-auto w-full">
        
        {/* TOY SELECTOR (Launcher) */}
        <div className="flex-1 grid grid-cols-6 gap-2">
            {[ToyType.BALL, ToyType.FRISBEE, ToyType.BONE, ToyType.CARROT, ToyType.BELL, ToyType.BEE].map((toy) => (
                <button
                    key={toy}
                    onClick={() => onSelectToy(toy)}
                    className="
                        aspect-square rounded-xl flex items-center justify-center transition-all 
                        bg-white border-2 border-slate-200 hover:border-slate-400 hover:bg-slate-50
                        active:scale-90 active:border-slate-500 active:bg-slate-100
                    "
                    title={`Throw ${toy}`}
                >
                    <PixelIcon type={toy} />
                </button>
            ))}
        </div>

        {/* RIGHT: Score Board */}
        <div className="relative flex flex-col items-center justify-center min-w-[100px] bg-yellow-50 rounded-xl border-2 border-yellow-200">
          <ScoreHeartEffect />
          <span className="text-[10px] text-yellow-600 uppercase tracking-widest font-bold z-10 mb-1">HAPPY</span>
          <span className="text-3xl font-black text-slate-800 z-10 leading-none">{gameState.score}</span>
        </div>
      </div>
    </div>
  );
};