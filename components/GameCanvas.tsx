import React, { useRef, useEffect } from 'react';
import { PHYSICS, DIMENSIONS } from '../constants';
import { DogState, ToyType } from '../types';

interface GameCanvasProps {
  score: number;
  setScore: React.Dispatch<React.SetStateAction<number>>;
  dogState: DogState;
  setDogState: React.Dispatch<React.SetStateAction<DogState>>;
  isGestureMode: boolean;
  triggerLaunch: number; 
  currentToy: ToyType;
}

// Interaction Zones
type InteractionType = 'NONE' | 'HEAD' | 'EAR_L' | 'EAR_R' | 'BACK';

interface Heart {
  x: number;
  y: number;
  life: number; // 0 to 1
  id: number;
}

// Updated Palette
const PALETTE = {
  // Dog Colors
  DOG_WHITE_CORE: '#FFFFFF',
  DOG_HIGHLIGHT: '#F0F0F0',
  EAR_INNER_1: '#EEEEEE',
  EAR_INNER_2: '#F0F0F0',
  EAR_INNER_3: '#F5F5F5',
  SHADOW_DEEP: '#EEEEEE',
  SHADOW_MID: '#F5F5F5',
  SHADOW_LIGHT: '#F8F8F8',
  NOSE_CORE: '#000000',
  NOSE_EDGE: '#333333',
  NAIL_COLOR: '#000000',
  BLACK_INK: '#222222',     
  BLACK_FADE: 'rgba(34, 34, 34, 0.3)',    
  
  // Environment
  SKY_TOP: '#C8E6FF',       
  SKY_BOT: '#EAF6FF',       
  
  // Grass
  GRASS_BASE: '#9CCC65',    
  GRASS_TUFT: '#8BC34A',    
  
  // Hills
  HILL_DARK: '#82B366',     
  HILL_MID: '#9CCC65',      
  HILL_TOP: '#C5E1A5',

  // Ball (Mosaic Colors)
  BALL_RED: '#FF4444',
  BALL_BLUE: '#4444FF',
  BALL_YELLOW: '#FFFF44',
  BALL_GREEN: '#44FF44',
  
  // Frisbee
  FRISBEE_MAIN: '#E91E63', // Pink
  FRISBEE_DARK: '#880E4F',
  FRISBEE_LIGHT: '#F48FB1',

  // Bone
  BONE_MAIN: '#F5F5F5',
  BONE_SHADOW: '#E0E0E0',
  BONE_OUTLINE: '#9E9E9E',

  // Carrot
  CARROT_BODY: '#FF9800',
  CARROT_SHADOW: '#E65100',
  CARROT_GREEN: '#4CAF50',

  // Bell
  BELL_MAIN: '#FFD700', // Gold
  BELL_SHADOW: '#FFC107',
  BELL_DARK: '#FF6F00',
  BELL_HOLE: '#3E2723',

  // Bee
  BEE_YELLOW: '#FFEB3B',
  BEE_BLACK: '#212121',
  BEE_WING: '#E3F2FD',

  // FX
  HEART: '#FF69B4'
};

// 3x3 Pixel Ball
const BALL_SPRITE_3x3 = [
  "RYG",
  "B R", 
  "YGB"
];

// Bone Sprite
const BONE_SPRITE = [
  " OO OO ",
  "OXXXXXO",
  " OO OO "
];

// Pixel Heart Sprite (5x5)
const HEART_SPRITE = [
  " O O ",
  "OOOOO",
  "OOOOO",
  " OOO ",
  "  O  "
];

// Carrot Sprite (5x5)
const CARROT_SPRITE = [
  "  G  ",
  " OOO ",
  " OOO ",
  "  O  ",
  "  O  "
];

// Bell Sprite (5x4)
const BELL_SPRITE = [
  "  X  ",
  " OOO ",
  "OOOOO",
  "O O O" 
];

// Bee Sprite (5x4)
const BEE_SPRITE = [
  " W W ",
  " BYB ",
  " YBY ",
  "  B  "
];


export const GameCanvas: React.FC<GameCanvasProps> = ({
  score,
  setScore,
  dogState,
  setDogState,
  isGestureMode,
  triggerLaunch,
  currentToy
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  
  const dogRef = useRef({
    x: 0,
    y: 0,
    targetX: 0,
    targetY: 0,
    scaleX: 1,
    scaleY: 1,
    facingRight: true,
    legFrame: 0,
    yVelocity: 0,
    barkTimer: 0,
    dropTimer: 0, 
  });

  const interactionRef = useRef({
    current: 'NONE' as InteractionType,
    lastHeartTime: 0,
    transition: 0, // 0 to 1 for smooth pose transition
  });

  const heartsRef = useRef<Heart[]>([]);

  const ballRef = useRef({
    x: 0,
    y: 0,
    startX: 0,
    startY: 0,
    targetX: 0,
    targetY: 0,
    height: 0,
    rotation: 0,
    isAirborne: false,
    t: 0, 
    trail: [] as {x: number, y: number}[]
  });

  const gestureRef = useRef({
    isDragging: false,
    currentX: 0,
    currentY: 0,
    history: [] as {x: number, y: number, time: number}[]
  });

  // --- AUDIO HELPERS ---
  const playBark = () => {
    try {
      const AudioContext = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioContext) return;
      
      const ctx = new AudioContext();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      // Use a triangle wave for a "chiptune" style bark
      osc.type = 'triangle';
      
      // Pitch envelope: Start high, drop fast (typical bark characteristic)
      const now = ctx.currentTime;
      osc.frequency.setValueAtTime(400 + Math.random() * 100, now); // Randomize pitch slightly
      osc.frequency.exponentialRampToValueAtTime(100, now + 0.15);

      // Volume envelope: Sharp attack, quick decay
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.3, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.15);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start();
      osc.stop(now + 0.2);
    } catch (e) {
      console.warn("Audio play failed", e);
    }
  };

  const playSuccessSound = () => {
    try {
      const AudioContext = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioContext) return;
      
      const ctx = new AudioContext();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      // Sine wave for a pleasant "ding"
      osc.type = 'sine';
      
      const now = ctx.currentTime;
      // Rising pitch for success feeling
      osc.frequency.setValueAtTime(600, now);
      osc.frequency.exponentialRampToValueAtTime(1200, now + 0.15);

      // Envelope: gentle attack, nice fade
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.2, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start();
      osc.stop(now + 0.4);
    } catch (e) {
      console.warn("Audio play failed", e);
    }
  };

  // --- DRAWING HELPERS ---

  const drawMosaicBall = (ctx: CanvasRenderingContext2D, startX: number, startY: number, pixelSize: number) => {
     BALL_SPRITE_3x3.forEach((row, rowIndex) => {
      for (let colIndex = 0; colIndex < row.length; colIndex++) {
        const char = row[colIndex];
        if (char === ' ') ctx.fillStyle = PALETTE.BALL_RED;
        else if (char === 'R') ctx.fillStyle = PALETTE.BALL_RED;
        else if (char === 'G') ctx.fillStyle = PALETTE.BALL_GREEN;
        else if (char === 'B') ctx.fillStyle = PALETTE.BALL_BLUE;
        else if (char === 'Y') ctx.fillStyle = PALETTE.BALL_YELLOW;
        
        ctx.fillRect(startX + colIndex * pixelSize, startY + rowIndex * pixelSize, pixelSize, pixelSize);
        ctx.strokeStyle = "rgba(0,0,0,0.1)";
        ctx.lineWidth = 1;
        ctx.strokeRect(startX + colIndex * pixelSize, startY + rowIndex * pixelSize, pixelSize, pixelSize);
      }
    });
    ctx.strokeStyle = "rgba(0,0,0,0.3)";
    ctx.lineWidth = 2;
    ctx.strokeRect(startX, startY, pixelSize * 3, pixelSize * 3);
  };

  const drawFrisbee = (ctx: CanvasRenderingContext2D, startX: number, startY: number, pixelSize: number) => {
      // Flattened look
      const width = pixelSize * 6;
      const height = pixelSize * 2;
      const x = startX - width/2 + pixelSize * 1.5; // centering adj
      const y = startY;

      // Top Dome
      ctx.fillStyle = PALETTE.FRISBEE_LIGHT;
      ctx.fillRect(x + pixelSize, y, pixelSize * 4, pixelSize);
      
      // Rim
      ctx.fillStyle = PALETTE.FRISBEE_MAIN;
      ctx.fillRect(x, y + pixelSize, width, pixelSize);

      // Shadow/Bottom
      ctx.fillStyle = PALETTE.FRISBEE_DARK;
      ctx.fillRect(x + pixelSize, y + pixelSize * 1.5, pixelSize * 4, pixelSize * 0.5);
  };

  const drawBone = (ctx: CanvasRenderingContext2D, startX: number, startY: number, pixelSize: number) => {
      const x = startX - pixelSize; 
      const y = startY;

      BONE_SPRITE.forEach((row, rowIndex) => {
          for(let col=0; col<row.length; col++) {
              const char = row[col];
              if (char === ' ') continue;
              
              if (char === 'O') ctx.fillStyle = PALETTE.BONE_SHADOW; // Ends
              else ctx.fillStyle = PALETTE.BONE_MAIN; // Center

              ctx.fillRect(x + col * pixelSize, y + rowIndex * pixelSize, pixelSize, pixelSize);
          }
      });
  };

  const drawSpriteFromGrid = (ctx: CanvasRenderingContext2D, grid: string[], startX: number, startY: number, pixelSize: number, colorMap: Record<string, string>) => {
      const offsetX = (grid[0].length * pixelSize) / 2;
      const offsetY = (grid.length * pixelSize) / 2;
      const x = startX - offsetX;
      const y = startY - offsetY;

      grid.forEach((row, rowIndex) => {
          for(let col=0; col<row.length; col++) {
              const char = row[col];
              if (char === ' ' || !colorMap[char]) continue;
              ctx.fillStyle = colorMap[char];
              ctx.fillRect(x + col * pixelSize, y + rowIndex * pixelSize, pixelSize, pixelSize);
          }
      });
  };

  const drawCarrot = (ctx: CanvasRenderingContext2D, centerX: number, centerY: number, scale: number) => {
      drawSpriteFromGrid(ctx, CARROT_SPRITE, centerX, centerY, scale, {
          'O': PALETTE.CARROT_BODY,
          'G': PALETTE.CARROT_GREEN
      });
  };

  const drawBell = (ctx: CanvasRenderingContext2D, centerX: number, centerY: number, scale: number) => {
      drawSpriteFromGrid(ctx, BELL_SPRITE, centerX, centerY, scale, {
          'O': PALETTE.BELL_MAIN,
          'X': PALETTE.BELL_DARK,
      });
  };

  const drawBee = (ctx: CanvasRenderingContext2D, centerX: number, centerY: number, scale: number) => {
       drawSpriteFromGrid(ctx, BEE_SPRITE, centerX, centerY, scale, {
          'Y': PALETTE.BEE_YELLOW,
          'B': PALETTE.BEE_BLACK,
          'W': PALETTE.BEE_WING
      });
  };

  const drawToy = (ctx: CanvasRenderingContext2D, centerX: number, centerY: number, scale: number) => {
    const pixelSize = scale * 1.5; 
    
    // Center logic varies slightly by shape
    if (currentToy === ToyType.BALL) {
        const totalSize = pixelSize * 3;
        drawMosaicBall(ctx, centerX - totalSize/2, centerY - totalSize/2, pixelSize);
    } else if (currentToy === ToyType.FRISBEE) {
        drawFrisbee(ctx, centerX - pixelSize * 1.5, centerY - pixelSize, pixelSize);
    } else if (currentToy === ToyType.BONE) {
        drawBone(ctx, centerX - pixelSize * 2.5, centerY - pixelSize * 1.5, pixelSize);
    } else if (currentToy === ToyType.CARROT) {
        drawCarrot(ctx, centerX, centerY, pixelSize);
    } else if (currentToy === ToyType.BELL) {
        drawBell(ctx, centerX, centerY, pixelSize);
    } else if (currentToy === ToyType.BEE) {
        drawBee(ctx, centerX, centerY, pixelSize);
    }
  };

  const drawGhostHand = (ctx: CanvasRenderingContext2D, x: number, y: number, scale: number) => {
      // 1. Draw the Toy
      drawToy(ctx, x, y, scale);

      // 2. Draw Dashed "Fist" Outline
      const handSize = scale * 9;
      ctx.save();
      ctx.beginPath();
      ctx.setLineDash([scale * 1.5, scale * 1.5]); 
      ctx.lineWidth = 3;
      ctx.strokeStyle = "rgba(255, 255, 255, 0.9)";
      ctx.arc(x, y, handSize / 2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
  };

  const drawHearts = (ctx: CanvasRenderingContext2D, scale: number) => {
      heartsRef.current.forEach(h => {
          ctx.save();
          ctx.globalAlpha = h.life;
          // Use pixel drawing for hearts
          const pixelSize = scale * 0.8; 
          drawSpriteFromGrid(ctx, HEART_SPRITE, h.x, h.y, pixelSize, { 'O': PALETTE.HEART });
          ctx.restore();
      });
  };

  const drawDog = (ctx: CanvasRenderingContext2D, centerX: number, centerY: number, scale: number) => {
    const d = dogRef.current;
    const ia = interactionRef.current.current;
    
    ctx.save();
    ctx.translate(centerX, centerY);
    
    const dir = d.facingRight ? 1 : -1;
    ctx.scale(dir * d.scaleX, d.scaleY);

    const microScale = scale / 6; 

    const mp = (dx: number, dy: number, w: number, h: number, colorOrFn: string | ((x:number, y:number)=>string)) => {
        const drawX = dx * microScale;
        const drawY = dy * microScale;
        const cFn = typeof colorOrFn === 'string' ? () => colorOrFn : colorOrFn;
        
        let lastColor = '';
        for(let iy=0; iy<h; iy++) {
            for(let ix=0; ix<w; ix++) {
                const color = cFn(ix, iy);
                if (color !== lastColor) {
                    ctx.fillStyle = color;
                    lastColor = color;
                }
                const isEdge = ix===0 || ix===w-1 || iy===0 || iy===h-1;
                if (isEdge) ctx.globalAlpha = 0.5 + Math.random() * 0.3;
                else ctx.globalAlpha = 0.92 + Math.random() * 0.08; 
                ctx.fillRect(drawX + ix * microScale, drawY + iy * microScale, microScale * 1.1, microScale * 1.1);
            }
        }
        ctx.globalAlpha = 1.0;
    };

    // Shadow
    ctx.fillStyle = 'rgba(100, 130, 80, 0.3)'; 
    ctx.beginPath();
    ctx.ellipse(0, 0, scale * 6, scale * 1.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // -- ANATOMY --
    let headOffsetY = 0;
    let headTilt = 0;
    
    // Interactive Mutations
    if (ia === 'HEAD') {
        headOffsetY = Math.sin(Date.now() / 200) * 5 - 5; // Tilt back
        headTilt = -0.1;
    }
    if (ia === 'EAR_L') headTilt = -0.15;
    if (ia === 'EAR_R') headTilt = 0.15;
    if (ia === 'BACK') {
        headOffsetY = 5; // Arch back down/head up
    }

    if (dogState === DogState.IDLE || dogState === DogState.CELEBRATING || dogState === DogState.DROPPING) {
        // STANDARD SITTING POSE
        const bounce = dogState === DogState.CELEBRATING ? Math.sin(Date.now() / 60) * 2 : 0;
        const by = -80 + bounce * 8; 

        // Tail
        let tailSpeed = (dogState === DogState.CELEBRATING || dogState === DogState.RETRIEVING) ? 40 : 300;
        if (ia === 'BACK') tailSpeed = 30; // Fast wag on back scratch
        const tailWag = Math.sin(Date.now() / tailSpeed) * 10;
        mp(-60 + tailWag, by + 50, 16, 28, PALETTE.DOG_WHITE_CORE);

        // Legs/Body
        let bodyYOffset = 0;
        if (ia === 'BACK') bodyYOffset = Math.sin(Date.now() / 50) * 2; // Undulate

        mp(-56, by + 60 + bodyYOffset, 40, 36, (x, y) => (x < 8 ? PALETTE.SHADOW_DEEP : (y > 28 ? PALETTE.SHADOW_MID : PALETTE.DOG_WHITE_CORE)));
        mp(-64, by + 92, 24, 12, (x, y) => (x < 4 && y > 6) ? PALETTE.NAIL_COLOR : PALETTE.DOG_WHITE_CORE);
        mp(-32, by + 20 + bodyYOffset, 48, 76, (x, y) => {
            if (x < 12) return PALETTE.SHADOW_DEEP; 
            if (x < 20) return PALETTE.SHADOW_MID;
            if (y > 60) return PALETTE.SHADOW_LIGHT;
            return PALETTE.DOG_WHITE_CORE;
        });
        mp(-12, by + 56, 16, 40, PALETTE.DOG_WHITE_CORE);
        mp(-16, by + 96, 20, 8, (x,y) => (x<4 && y>4) ? PALETTE.NAIL_COLOR : PALETTE.DOG_WHITE_CORE);
        mp(16, by + 56, 16, 40, PALETTE.DOG_WHITE_CORE);
        mp(12, by + 96, 20, 8, (x,y) => (x<4 && y>4) ? PALETTE.NAIL_COLOR : PALETTE.DOG_WHITE_CORE);
        mp(-28, by + 16, 48, 12, (x, y) => (y < 2 || y > 10) ? PALETTE.BLACK_FADE : PALETTE.BLACK_INK);

        // Head Group
        ctx.save();
        ctx.translate(0, headOffsetY * microScale);
        ctx.rotate(headTilt);

        const hy = by - 32;
        const hx = -20;
        mp(hx, hy, 56, 52, (x,y) => (y > 44 && x < 10) ? PALETTE.SHADOW_LIGHT : PALETTE.DOG_WHITE_CORE);

        const drawEar = (ex: number, ey: number, isRight: boolean) => {
             // Ear interaction
             let earH = 20;
             let earYOffset = 0;
             if ((ia === 'EAR_L' && !isRight) || (ia === 'EAR_R' && isRight)) {
                 earH = 12; // Pin back
                 earYOffset = 8;
             }

             mp(ex, ey + earYOffset, 16, earH, (x, y) => {
                if (x > 4 && x < 12 && y > 4) {
                    if (y > 12) return PALETTE.EAR_INNER_3;
                    if (y > 8) return PALETTE.EAR_INNER_2;
                    return PALETTE.EAR_INNER_1;
                }
                return PALETTE.DOG_WHITE_CORE;
            });
        };
        drawEar(hx + 4, hy - 20, false);
        drawEar(hx + 36, hy - 20, true);
        
        mp(hx + 40, hy + 24, 24, 20, PALETTE.DOG_WHITE_CORE);
        mp(hx + 56, hy + 22, 12, 10, (x, y) => {
            const dist = Math.abs(x - 6) + Math.abs(y - 5);
            return dist < 4 ? PALETTE.NOSE_CORE : PALETTE.NOSE_EDGE;
        });

        // Eyes
        if (ia === 'HEAD') {
             // Closed Eyes - -
             ctx.lineWidth = 3;
             ctx.strokeStyle = PALETTE.BLACK_INK;
             ctx.beginPath();
             ctx.moveTo((hx + 36)*microScale, (hy + 20)*microScale);
             ctx.lineTo((hx + 44)*microScale, (hy + 20)*microScale);
             ctx.stroke();
        } else {
             mp(hx + 36, hy + 16, 8, 8, (x, y) => (x>=4 && x<=6 && y>=0 && y<=2) ? PALETTE.DOG_HIGHLIGHT : PALETTE.BLACK_INK);
        }

        // BALL IN MOUTH (DROPPING)
        if (dogState === DogState.DROPPING && d.dropTimer < 0.5) {
             ctx.save();
             const holdX = (hx + 66)*microScale;
             const holdY = (hy + 30)*microScale;
             drawToy(ctx, holdX, holdY, scale);
             ctx.restore();
        }

        if (dogState === DogState.CELEBRATING && d.barkTimer > 0) {
           ctx.scale(dir, 1);
           ctx.fillStyle = PALETTE.BLACK_INK;
           ctx.font = `bold ${scale * 2.5}px "Press Start 2P"`;
           ctx.fillText("WOOF!", 20 * scale * dir, -45 * scale);
           d.barkTimer--;
        }
        
        ctx.restore(); // Restore head transform

    } else {
        // RUNNING / CATCHING POSE (Unchanged)
        const isJumping = (ballRef.current.isAirborne && d.y < DIMENSIONS.GROUND_HORIZON_Y_RATIO * window.innerHeight * 1.1) || dogState === DogState.CATCHING;
        const cycle = Math.floor(d.legFrame) % 8; 
        const by = -40 + (isJumping ? -30 : Math.sin(cycle) * 6);

        mp(-80, by - 10, 24, 12, PALETTE.DOG_WHITE_CORE);
        mp(-48, by, 80, 40, (x,y) => (y > 30 ? PALETTE.SHADOW_DEEP : (y > 24 ? PALETTE.SHADOW_MID : PALETTE.DOG_WHITE_CORE)));

        const drawLeg = (lx: number, ly: number, rotation: number) => {
             const offsetY = Math.sin(rotation) * 8;
             mp(lx, ly + offsetY, 20, 28, (x,y) => (y>24 && x<4)? PALETTE.NAIL_COLOR : PALETTE.DOG_WHITE_CORE);
        };
        
        if (isJumping) {
            drawLeg(-60, by + 32, 0.5);
            drawLeg(20, by + 20, -0.8);
        } else {
            drawLeg(-60, by + 32, cycle < 4 ? -0.5 : 0.5);
            drawLeg(20, by + 32, cycle >= 4 ? -0.5 : 0.5);
        }

        mp(24, by + 4, 16, 36, (x,y) => (x>4 && x<12) ? PALETTE.BLACK_INK : 'transparent');
        const hx = 32; 
        const hy = by - 24;
        mp(hx, hy, 48, 44, PALETTE.DOG_WHITE_CORE);
        mp(hx + 8, hy - 16, 16, 16, (x,y) => {
             if (x>4 && x<12 && y>4) return PALETTE.EAR_INNER_1;
             return PALETTE.DOG_WHITE_CORE;
        });
        mp(hx + 44, hy + 16, 20, 16, PALETTE.DOG_WHITE_CORE);
        mp(hx + 58, hy + 16, 10, 8, (x,y) => {
             const dist = Math.abs(x - 5) + Math.abs(y - 4);
             return dist < 4 ? PALETTE.NOSE_CORE : PALETTE.NOSE_EDGE;
        });
        mp(hx + 32, hy + 12, 8, 8, (x,y) => (x>=4 && x<=6 && y<=2)? PALETTE.DOG_HIGHLIGHT : PALETTE.BLACK_INK);

        if (dogState === DogState.RETRIEVING) {
             const holdX = (hx + 60)*microScale;
             const holdY = (hy + 22)*microScale;
             drawToy(ctx, holdX, holdY, scale);
        }
    }

    ctx.restore();
  };

  const drawPhysicsToy = (ctx: CanvasRenderingContext2D, x: number, y: number, scale: number) => {
    if (dogState === DogState.RETRIEVING) return;
    if (dogState === DogState.DROPPING && dogRef.current.dropTimer < 0.5) return;
    if (isGestureMode && gestureRef.current.isDragging) return;

    if (dogState === DogState.IDLE && !ballRef.current.isAirborne && score === 0) return; 

    const b = ballRef.current;
    
    // Trail (Color matches toy roughly)
    if (b.isAirborne && b.trail.length > 0) {
        ctx.save();
        let trailColor = 'rgba(255,255,255,';
        if (currentToy === ToyType.FRISBEE) trailColor = 'rgba(233,30,99,';
        if (currentToy === ToyType.BALL) trailColor = 'rgba(68,68,255,';
        if (currentToy === ToyType.CARROT) trailColor = 'rgba(255,152,0,';
        if (currentToy === ToyType.BELL) trailColor = 'rgba(255,215,0,';
        if (currentToy === ToyType.BEE) trailColor = 'rgba(255,235,59,';

        b.trail.forEach((pos, i) => {
            const ratio = i / b.trail.length;
            const size = (ratio * 0.5 + 0.2) * scale * 1.5; 
            ctx.fillStyle = `${trailColor}${ratio * 0.4})`; 
            ctx.fillRect(pos.x - size/2, pos.y - size/2, size, size);
        });
        ctx.restore();
    }

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(b.rotation);
    drawToy(ctx, 0, 0, scale);
    ctx.restore();
  };

  const drawBackground = (ctx: CanvasRenderingContext2D, w: number, h: number) => {
    const horizon = h * DIMENSIONS.GROUND_HORIZON_Y_RATIO;
    
    // SKY
    const skyGrad = ctx.createLinearGradient(0, 0, 0, horizon);
    skyGrad.addColorStop(0, PALETTE.SKY_TOP);
    skyGrad.addColorStop(1, PALETTE.SKY_BOT);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, w, horizon);

    for(let i=0; i<horizon; i+=10) {
        if (Math.random() > 0.5) {
            ctx.fillStyle = "rgba(255, 255, 255, 0.05)";
            const width = Math.random() * 200 + 50;
            const x = Math.random() * w;
            ctx.fillRect(x, i, width, 8);
        }
    }
    
    // HILLS
    const hillStep = 4;
    for(let x=0; x<w; x+=hillStep) {
        const n1 = Math.sin(x * 0.002 + 0.5) * 50;
        const n2 = Math.cos(x * 0.005) * 20;
        const rawH = Math.abs(n1 + n2) + 30;
        const hillH = Math.floor(rawH / 4) * 4; 
        const hillY = horizon - hillH * 0.6; 
        
        ctx.fillStyle = PALETTE.HILL_DARK;
        ctx.fillRect(x, hillY, hillStep, horizon - hillY + 20);

        const topLayerH = Math.floor((Math.sin(x * 0.01) * 10 + 10)/4)*4;
        if (topLayerH > 0) {
            ctx.fillStyle = PALETTE.HILL_MID;
            ctx.fillRect(x, hillY, hillStep, topLayerH);
        }

        if (Math.sin(x * 0.002 + 0.5) > 0.5) {
             ctx.fillStyle = PALETTE.HILL_TOP;
             ctx.globalAlpha = 0.8;
             ctx.fillRect(x, hillY, hillStep, 4);
             ctx.globalAlpha = 1.0;
        }
    }

    // GRASS BASE
    ctx.fillStyle = PALETTE.GRASS_BASE;
    ctx.fillRect(0, horizon, w, h - horizon);

    // GRASS TEXTURE
    const grid = 5; 
    for(let y = Math.floor(horizon); y < h; y += grid) {
        const rowOffset = (y % (grid * 3)) * 2;
        for(let x = -20; x < w; x += grid) {
             const rx = x + rowOffset;
             const seed = rx * 12.9898 + y * 78.233;
             const rand = Math.sin(seed) * 43758.5453;
             const val = rand - Math.floor(rand); 
             
             if (val > 0.4) {
                 const tuftH = 4 + (val * 3.5); 
                 ctx.fillStyle = PALETTE.GRASS_TUFT;
                 ctx.globalAlpha = 0.2 + (val * 0.3); 
                 ctx.fillRect(rx, y - tuftH/2, 2, tuftH);
                 ctx.globalAlpha = 1.0;
             }
        }
    }
  };

  // -- Physics Engine --
  const launchToy = (targetX: number, targetY: number, startX?: number, startY?: number) => {
    const d = dogRef.current;
    const b = ballRef.current;
    
    b.startX = startX !== undefined ? startX : window.innerWidth / 2;
    b.startY = startY !== undefined ? startY : window.innerHeight - 125; 
    
    b.targetX = targetX;
    b.targetY = targetY;
    b.height = 300; 
    b.t = 0;
    b.isAirborne = true;
    b.trail = []; 
    d.targetX = targetX; 
    setDogState(DogState.CHASING);
  };

  const updatePhysics = (width: number, height: number) => {
    const d = dogRef.current;
    const b = ballRef.current;
    const horizon = height * DIMENSIONS.GROUND_HORIZON_Y_RATIO;

    // Hearts Physics
    heartsRef.current.forEach(h => {
        h.y -= 1; // Float up
        h.life -= 0.015; // Fade out
    });
    heartsRef.current = heartsRef.current.filter(h => h.life > 0);

    // Spawn hearts if petting head
    if (interactionRef.current.current === 'HEAD') {
        const now = Date.now();
        if (now - interactionRef.current.lastHeartTime > 500) {
            heartsRef.current.push({
                x: d.x + (Math.random() * 40 - 20),
                y: d.y - 120,
                life: 1.0,
                id: now
            });
            interactionRef.current.lastHeartTime = now;
        }
    }

    // Toy Physics
    if (b.isAirborne) {
      b.t += PHYSICS.BALL_SPEED;
      b.rotation += 0.2; 
      b.trail.push({x: b.x, y: b.y});
      if (b.trail.length > 20) b.trail.shift();

      if (b.t >= 1) {
        b.t = 1;
        b.isAirborne = false;
        b.x = b.targetX;
        b.y = b.targetY;
      } else {
        const linearX = b.startX + (b.targetX - b.startX) * b.t;
        const linearY = b.startY + (b.targetY - b.startY) * b.t;
        const arcY = Math.sin(b.t * Math.PI) * b.height;
        b.x = linearX;
        b.y = linearY - arcY;
      }
    } else {
        if (b.trail.length > 0) b.trail.shift();
    }

    // Move dog
    const moveDogTo = (tx: number, ty: number, speedMult: number = 1, tolerance: number = 10) => {
        const dx = tx - d.x;
        const dy = ty - d.y;
        const dist = Math.sqrt(dx*dx + dy*dy);
        
        if (Math.abs(dx) > 1) d.facingRight = dx > 0;

        if (dist > tolerance) {
            const speed = PHYSICS.DOG_SPEED * speedMult;
            d.x += (dx / dist) * speed;
            d.y += (dy / dist) * speed * 0.7; 
            d.legFrame += 0.3 * speedMult;
            d.scaleY = 1 + Math.sin(d.legFrame * 1.5) * 0.1; 
            return false;
        } else {
            d.x = tx;
            d.y = ty;
            d.scaleY = 1;
            return true;
        }
    };

    const mouthOffsetX = (d.facingRight ? 35 : -35); 
    const mouthOffsetY = -30;
    const mouthX = d.x + mouthOffsetX;
    const mouthY = d.y + mouthOffsetY;

    switch (dogState) {
        case DogState.IDLE:
            d.y = horizon + 80;
            // Always breathe (previously conditional on BELLY rub)
            d.scaleY = 1 + Math.sin(Date.now() / 400) * 0.03;
            break;

        case DogState.CHASING:
            const chaseX = b.isAirborne ? b.x : b.targetX;
            const chaseY = Math.max(horizon + 10, b.isAirborne ? b.y : b.targetY);
            const arrived = moveDogTo(chaseX, chaseY, 1.2, 20);
            
            const distToMouth = Math.sqrt(Math.pow(mouthX - b.x, 2) + Math.pow(mouthY - b.y, 2));
            
            if ((b.isAirborne && b.t > 0.5 && distToMouth < 60 && b.y > horizon) || (arrived && !b.isAirborne)) {
                b.isAirborne = false; 
                setDogState(DogState.RETRIEVING);
            }
            break;

        case DogState.RETRIEVING:
            const homeX = width / 2;
            const homeY = horizon + 120;
            
            b.x = mouthX;
            b.y = mouthY;
            b.rotation = 0; 

            if (moveDogTo(homeX, homeY, 1.1, 15)) {
                setDogState(DogState.DROPPING);
                d.dropTimer = 0;
            }
            break;

        case DogState.DROPPING:
            d.dropTimer += 0.03; 
            d.scaleY = 1; 

            // Trigger when timer crosses 0.5 (approximate single frame trigger)
            if (d.dropTimer >= 0.5 && d.dropTimer < 0.53) {
                b.x = d.x + (d.facingRight ? 45 : -45); 
                b.y = d.y + 10; 
                b.rotation = 0; 
                b.isAirborne = false; 
                b.trail = [];
                setScore(s => s + 1);
                playSuccessSound();
            }

            if (d.dropTimer >= 1.0) {
                setDogState(DogState.CELEBRATING);
                d.barkTimer = 60; 
                // TRIGGER SOUND HERE
                playBark();
            }
            break;

        case DogState.CELEBRATING:
            if (d.barkTimer <= 0) {
                setDogState(DogState.IDLE);
            }
            break;
    }
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;

    let animId: number;

    const render = () => {
      const w = canvas.width;
      const h = canvas.height;
      updatePhysics(w, h);
      ctx.clearRect(0, 0, w, h);
      drawBackground(ctx, w, h);
      
      const objects = [
        { y: dogRef.current.y, draw: () => drawDog(ctx, dogRef.current.x, dogRef.current.y, DIMENSIONS.DOG_SIZE) },
        { y: ballRef.current.y, draw: () => drawPhysicsToy(ctx, ballRef.current.x, ballRef.current.y, DIMENSIONS.DOG_SIZE) }
      ];
      
      objects.sort((a, b) => a.y - b.y);
      objects.forEach(o => o.draw());

      // Draw Hearts AFTER everything else so they float on top
      drawHearts(ctx, DIMENSIONS.DOG_SIZE);

      // GESTURE MODE VISUALIZATION
      if (isGestureMode && gestureRef.current.isDragging) {
         drawGhostHand(ctx, gestureRef.current.currentX, gestureRef.current.currentY, DIMENSIONS.DOG_SIZE);
      }

      animId = requestAnimationFrame(render);
    };

    render();
    return () => cancelAnimationFrame(animId);
  }, [dogState, setDogState, setScore, isGestureMode, currentToy]); 

  // -- Input Handlers --
  useEffect(() => {
    const handleResize = () => {
        if(canvasRef.current) {
            canvasRef.current.width = window.innerWidth;
            canvasRef.current.height = window.innerHeight;
            if (dogState === DogState.IDLE) {
                dogRef.current.x = window.innerWidth / 2;
            }
        }
    };
    window.addEventListener('resize', handleResize);
    handleResize();
    return () => window.removeEventListener('resize', handleResize);
  }, [dogState]);

  // RANDOM LAUNCH TRIGGER
  useEffect(() => {
     if (triggerLaunch > 0) {
         const w = window.innerWidth;
         const h = window.innerHeight;
         const horizon = h * DIMENSIONS.GROUND_HORIZON_Y_RATIO;
         
         // RANDOM DIRECTION LOGIC
         const maxOffset = w * 0.45;
         const randomDir = (Math.random() * 2) - 1; // -1 to 1
         
         const tx = (w / 2) + (randomDir * maxOffset);
         const ty = horizon + Math.random() * (h - horizon - 100) + 50;
         launchToy(tx, ty);
     }
  }, [triggerLaunch]); 

  const onPointerDown = (e: React.PointerEvent) => {
      if (!isGestureMode || dogState !== DogState.IDLE) return;
      gestureRef.current.isDragging = true;
      gestureRef.current.history = [{x: e.clientX, y: e.clientY, time: performance.now()}];
      gestureRef.current.currentX = e.clientX;
      gestureRef.current.currentY = e.clientY;
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!isGestureMode) return;
    const g = gestureRef.current;
    
    // 1. Gesture Drag Logic
    if (g.isDragging) {
        g.currentX = e.clientX;
        g.currentY = e.clientY;
        g.history.push({x: e.clientX, y: e.clientY, time: performance.now()});
        if (g.history.length > 8) g.history.shift();
    }

    // 2. Petting Detection Logic (Only when IDLE)
    if (dogState === DogState.IDLE && !g.isDragging) {
        const d = dogRef.current;
        const scale = DIMENSIONS.DOG_SIZE;
        const microScale = scale / 6; 

        // Convert mouse to local dog coordinates
        // Dog facing right: +x is right. Facing left: +x is left (due to canvas scale(-1, 1))
        // So we need to account for direction
        const dx = e.clientX - d.x;
        const dy = e.clientY - d.y;
        
        const facing = d.facingRight ? 1 : -1;
        // Divide by microScale to match the 'mp' coordinate system used in drawDog
        // Also account for the translation and flip
        const lx = (dx / facing) / microScale;
        const ly = dy / microScale;

        let detected: InteractionType = 'NONE';

        // Hit Boxes (approximate based on sitting pose coordinates)
        // Sitting Pose Reference:
        // Head: hx=-20, hy=-112(ish). Box roughly x: -20 to 36, y: -120 to -60
        
        if (lx >= -20 && lx <= 36 && ly >= -120 && ly <= -60) {
             // Sub-check for ears
             if (ly < -100) {
                 if (lx < 0) detected = 'EAR_L';
                 else if (lx > 16) detected = 'EAR_R';
                 else detected = 'HEAD';
             } else {
                 detected = 'HEAD';
             }
        } 
        else if (lx >= -60 && lx <= -20 && ly >= -40 && ly <= 50) {
            detected = 'BACK';
        }
        
        // REMOVED BELLY DETECTION

        interactionRef.current.current = detected;
        
        // If mouse leaves dog entirely, reset
        const dist = Math.sqrt(dx*dx + dy*dy);
        if (dist > 150) {
            interactionRef.current.current = 'NONE';
        }
    } else {
        interactionRef.current.current = 'NONE';
    }
  };

  const onPointerUp = (e: React.PointerEvent) => {
      if (!isGestureMode || !gestureRef.current.isDragging) return;
      gestureRef.current.isDragging = false;
      const g = gestureRef.current;
      if (g.history.length < 2) return;

      const first = g.history[0];
      const last = g.history[g.history.length - 1];
      const dt = last.time - first.time;
      const dx = last.x - first.x;
      const dy = last.y - first.y; 

      const velocity = Math.sqrt(dx*dx + dy*dy) / (dt || 1); 
      
      if (velocity > PHYSICS.GESTURE_THRESHOLD && dy < 0) {
          const w = window.innerWidth;
          const h = window.innerHeight;
          const horizon = h * DIMENSIONS.GROUND_HORIZON_Y_RATIO;
          
          let tx = last.x + (dx * 5); 
          tx = Math.max(50, Math.min(w - 50, tx));
          const ty = horizon + Math.random() * (h - horizon - 100) + 50;
          
          launchToy(tx, ty, last.x, last.y);
      }
  };

  return (
    <div 
        ref={containerRef} 
        className={`w-full h-full relative ${isGestureMode ? 'cursor-grab active:cursor-grabbing' : ''}`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerLeave={onPointerUp}
    >
      <canvas
        ref={canvasRef}
        className="block w-full h-full touch-none"
      />
    </div>
  );
};