
import React, { useRef, useEffect, useState } from 'react';
import { useAppStore } from '../store';
import { BrushType, Point, GestureType, SymmetryMode, Stroke } from '../types';
import { getMidPoint, distance } from '../utils/math';
import { recognizeShape } from '../utils/shape';
import { Trash2, Shield, ShieldAlert, AlertOctagon, X } from 'lucide-react';

// --- SAFE ZONE CONFIGURATION ---
// Defines the padding percentages to avoid UI overlap
const SAFE_INSET_TOP = 0.18;    // 18% from top (avoids HUD)
const SAFE_INSET_BOTTOM = 0.18; // 18% from bottom (avoids Toolbar)
const SAFE_INSET_X = 0.05;      // 5% from sides

// Helper to project normalized store points (0..1) into the safe render area (pixels)
const projectPointToSafeZone = (p: Point, w: number, h: number): Point => {
    const availableW = w * (1 - SAFE_INSET_X * 2);
    const availableH = h * (1 - (SAFE_INSET_TOP + SAFE_INSET_BOTTOM));
    
    return {
        x: (w * SAFE_INSET_X) + (p.x * availableW),
        y: (h * SAFE_INSET_TOP) + (p.y * availableH),
        speed: p.speed,
        pressure: p.pressure
    };
};

class Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
  size: number;
  type: 'SPARK' | 'WIND' | 'GALAXY';

  constructor(x: number, y: number, color: string, type: 'SPARK' | 'WIND' | 'GALAXY' = 'SPARK') {
    this.x = x;
    this.y = y;
    this.type = type;
    const angle = Math.random() * Math.PI * 2;
    const speed = Math.random() * 2 + 1;
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
    
    if (type === 'WIND') {
        this.life = 1.5;
        this.vx += 2; // Drift right
        this.size = Math.random() * 2;
    } else if (type === 'GALAXY') {
        this.life = 2.0;
        this.size = Math.random() * 2 + 1;
        this.vx *= 0.2; // Slow spread
        this.vy *= 0.2;
    } else {
        this.life = 1.0;
        this.size = Math.random() * 3 + 1;
    }
    
    this.color = color;
  }

  update() {
    this.x += this.vx;
    this.y += this.vy;
    this.vx *= 0.95;
    this.vy *= 0.95;
    this.life -= 0.03;
  }

  draw(ctx: CanvasRenderingContext2D) {
    ctx.globalAlpha = this.life;
    ctx.fillStyle = this.color;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1.0;
  }
}

interface CanvasViewProps {
  handX: number;
  handY: number;
  velocity?: { x: number, y: number }; // Optional velocity prop
}

const CanvasView: React.FC<CanvasViewProps> = ({ handX, handY }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const distortionOverlayRef = useRef<HTMLDivElement>(null);
  
  const cursorRef = useRef({ x: 0, y: 0 });
  const rawCursorRef = useRef({ x: 0, y: 0 }); // Track raw hand position
  const drawOffsetRef = useRef({ x: 0, y: 0 }); // Drift correction offset
  
  const isDrawingRef = useRef(false);
  const currentPathRef = useRef<Point[]>([]);
  const particlesRef = useRef<Particle[]>([]);
  
  // --- CHANNEL / LIVES MECHANIC ---
  const mistakesRef = useRef(0);
  const [mistakes, setMistakes] = useState(0); // For UI render
  const isOutOfBoundsRef = useRef(false); // Debounce flag
  const driftDistanceRef = useRef(0); // Accumulate distance traveled while out of bounds
  
  // Swipe Logic Refs
  const swipeCooldownRef = useRef(0);
  const [showSwipeFeedback, setShowSwipeFeedback] = useState(false);
  
  const { 
    currentBrush, currentColor, brushSize, symmetryMode,
    addStroke, eraseAt, currentGesture, strokes,
    setDetectedShape, activeLevel, completeLevel, levelStatus,
    isSnapToStart, isSwipeToClearEnabled, clearCanvas, setCurrentLevelScore,
    currentMaxMistakes // Dynamic limit from store
  } = useAppStore();

  const velocityRef = useRef({ x: 0, y: 0 });

  // Update cursor ref with Smart Assist Logic & Drift Correction
  useEffect(() => {
    if (containerRef.current) {
        const w = containerRef.current.clientWidth;
        const h = containerRef.current.clientHeight;

        let x = handX;
        let y = handY;

        if (activeLevel && activeLevel.type === 'MIRROR') {
            x = 1 - x; 
        }

        const rawX = x * w;
        const rawY = y * h;
        
        // Update Raw Ref
        rawCursorRef.current = { x: rawX, y: rawY };

        // Velocity Calc based on Raw Input
        const dx = (rawX - cursorRef.current.x) / w;
        const dy = (rawY - cursorRef.current.y) / h;
        velocityRef.current = { x: dx, y: dy };

        // --- DRIFT CORRECTION LOGIC ---
        let finalX = rawX;
        let finalY = rawY;

        if (isDrawingRef.current) {
            finalX += drawOffsetRef.current.x;
            finalY += drawOffsetRef.current.y;
            
            // Decay the offset
            drawOffsetRef.current.x *= 0.92;
            drawOffsetRef.current.y *= 0.92;
            
            if (Math.abs(drawOffsetRef.current.x) < 0.5) drawOffsetRef.current.x = 0;
            if (Math.abs(drawOffsetRef.current.y) < 0.5) drawOffsetRef.current.y = 0;
        } else {
            // --- SMART ASSIST (STRICT LOCK) ---
            if (activeLevel && isSnapToStart && activeLevel.points.length > 0) {
                // Project start point to safe zone
                const startPtRaw = activeLevel.points[0];
                const startPt = projectPointToSafeZone(startPtRaw, w, h);
                
                const targetX = startPt.x;
                const targetY = startPt.y;
                
                const d = Math.hypot(rawX - targetX, rawY - targetY);
                const SNAP_RADIUS = 50; 

                if (d < SNAP_RADIUS) {
                     finalX = targetX;
                     finalY = targetY;
                }
            }
            drawOffsetRef.current = { x: 0, y: 0 };
        }

        cursorRef.current = { x: finalX, y: finalY };
    }
  }, [handX, handY, activeLevel, isSnapToStart]);

  // SWIPE TO CLEAR LOGIC
  useEffect(() => {
      if (isSwipeToClearEnabled && currentGesture === GestureType.HOVER) {
          const vx = velocityRef.current.x;
          const vy = velocityRef.current.y;
          const isFastLeft = vx < -0.2; 
          const isHorizontal = Math.abs(vy) < Math.abs(vx) * 0.6; 

          if (isFastLeft && isHorizontal) {
              const now = Date.now();
              if (now - swipeCooldownRef.current > 1500) { 
                  clearCanvas();
                  swipeCooldownRef.current = now;
                  setShowSwipeFeedback(true);
                  setTimeout(() => setShowSwipeFeedback(false), 1500);
              }
          }
      }
  }, [handX, isSwipeToClearEnabled, currentGesture, clearCanvas]);

  const effectiveBrush = activeLevel ? (activeLevel.rewardBrush || BrushType.NEON) : currentBrush;

  // --- SCORING LOGIC (Updated for Safe Zone) ---
  const calculateScore = (allPoints: Point[], width: number, height: number): number => {
      if (!activeLevel || allPoints.length < 5) return 0;
      
      // User points are already in pixels (screen space)
      // We need to project the Target points to pixels (screen space with safe zone)
      
      let totalError = 0;
      let samples = 0;
      
      // Sample points from target to find closest user point (Coverage)
      for (const targetPtRaw of activeLevel.points) {
          const targetPt = projectPointToSafeZone(targetPtRaw, width, height);
          
          let minDist = Infinity;
          for (const userPt of allPoints) {
              // Both userPt and targetPt are in pixels now
              const d = Math.hypot(targetPt.x - userPt.x, targetPt.y - userPt.y);
              if (d < minDist) minDist = d;
          }
          totalError += minDist;
          samples++;
      }
      
      // Normalize error by screen diagonal to keep difficulty consistent across devices
      const screenDiag = Math.sqrt(width*width + height*height);
      const tolerance = (activeLevel.type === 'BOSS' ? 0.08 : 0.12) * screenDiag; 
      
      const avgError = totalError / samples; 
      const accuracy = Math.max(0, Math.min(100, (1 - (avgError / tolerance)) * 100));
      
      return Math.floor(accuracy);
  };

  useEffect(() => {
    const isNowDrawing = currentGesture === GestureType.DRAW;
    const isNowErasing = currentGesture === GestureType.ERASE;
    const canvas = canvasRef.current;
    
    // START DRAW
    if (isNowDrawing && !isDrawingRef.current) {
        // Calculate offset if snapping was active
        if (activeLevel && isSnapToStart && containerRef.current && activeLevel.points.length > 0) {
            const w = containerRef.current.clientWidth;
            const h = containerRef.current.clientHeight;
            
            const startPtRaw = activeLevel.points[0];
            const startPt = projectPointToSafeZone(startPtRaw, w, h);
            
            const targetX = startPt.x;
            const targetY = startPt.y;
            const rawX = rawCursorRef.current.x;
            const rawY = rawCursorRef.current.y;
            const d = Math.hypot(rawX - targetX, rawY - targetY);
            
            if (d < 50) { 
                drawOffsetRef.current = {
                    x: targetX - rawX,
                    y: targetY - rawY
                };
                cursorRef.current = { x: targetX, y: targetY };
            }
        }

        const startPoint = cursorRef.current;
        currentPathRef.current = [startPoint];
        setDetectedShape(null);
        
        // Reset Logic for new stroke
        mistakesRef.current = 0;
        setMistakes(0);
        isOutOfBoundsRef.current = false;
        driftDistanceRef.current = 0;
        if (distortionOverlayRef.current) distortionOverlayRef.current.style.opacity = '0';
    }
    
    // STOP DRAW
    if (!isNowDrawing && isDrawingRef.current) {
        const path = [...currentPathRef.current];
        if (path.length > 5) {
            const shape = recognizeShape(path);
            if (shape) setDetectedShape(shape);

            const newStroke: Stroke = {
                id: Date.now().toString(),
                points: path,
                color: currentColor,
                brush: effectiveBrush, 
                width: brushSize,
                timestamp: Date.now(),
                shapeLabel: shape || undefined
            };

            addStroke(newStroke);

            // --- LEVEL COMPLETION LOGIC ---
            if (activeLevel && containerRef.current) {
                const w = containerRef.current.clientWidth;
                const h = containerRef.current.clientHeight;

                const allStrokes = [...strokes, newStroke];
                const allPoints = allStrokes.flatMap(s => s.points);
                const strokeCount = allStrokes.length;
                const requiredStrokes = activeLevel.requiredStrokes || 1;

                const score = calculateScore(allPoints, w, h);
                setCurrentLevelScore(score);

                // Check BOTH conditions: Score AND Stroke Count (if needed)
                if (activeLevel.requiredStrokes && strokeCount !== requiredStrokes) {
                     // Still playing or Failed if too many strokes
                     if (strokeCount > requiredStrokes) {
                         completeLevel(score); // Trigger fail
                     } else {
                         // Wait for more strokes
                     }
                } else {
                    // Standard single stroke or no-limit mode
                    if (score >= activeLevel.requiredScore) {
                        completeLevel(score); 
                    } else {
                        completeLevel(score); 
                    }
                }
            }
        }
        currentPathRef.current = [];
        drawOffsetRef.current = { x: 0, y: 0 }; 
        if (distortionOverlayRef.current) distortionOverlayRef.current.style.opacity = '0';
    }

    // WHILE DRAWING (Live Score)
    if (isNowDrawing && activeLevel && containerRef.current && currentPathRef.current.length % 5 === 0) {
         const allPoints = [...strokes.flatMap(s => s.points), ...currentPathRef.current];
         const score = calculateScore(allPoints, containerRef.current.clientWidth, containerRef.current.clientHeight);
         setCurrentLevelScore(score);
    }

    // ERASE LOGIC LOOP
    if (isNowErasing && strokes.length > 0 && canvas) {
        const normX = cursorRef.current.x / canvas.width;
        const normY = cursorRef.current.y / canvas.height;
        eraseAt(normX, normY, 40); 
    }
    
    isDrawingRef.current = isNowDrawing;
  }, [currentGesture, handX, handY, addStroke, eraseAt, strokes, effectiveBrush, currentColor, brushSize, isSnapToStart, activeLevel, isSwipeToClearEnabled]); 

  // RENDER LOOP
  useEffect(() => {
    let animationFrameId: number;
    const render = () => {
      const canvas = canvasRef.current;
      const container = containerRef.current;
      if (!canvas || !container) return;

      if (canvas.width !== container.clientWidth || canvas.height !== container.clientHeight) {
        canvas.width = container.clientWidth;
        canvas.height = container.clientHeight;
      }
      
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const time = performance.now();

      // 1. Ghost Trace (Restored High Visibility & Safe Zone Projection)
      if (activeLevel) {
          const dashOffset = (time / 30) % 30; 
          const guideDuration = 3000; 
          const guideT = (time % guideDuration) / guideDuration;

          // We need to project points first before drawing
          const projectedPoints = activeLevel.points.map(p => projectPointToSafeZone(p, canvas.width, canvas.height));

          drawGhostTrace(
              ctx, 
              projectedPoints, 
              // We pass width/height as 1 because projectedPoints are already absolute pixels
              1, 1, 
              activeLevel.type === 'MIRROR', 
              activeLevel.type === 'DUAL', 
              dashOffset, guideT
          );
      }

      // 2. Strokes (Saved)
      strokes.forEach(stroke => {
         drawStrokeWithSymmetry(ctx, stroke.points, stroke.color, stroke.width, stroke.brush, stroke.symmetryMode || SymmetryMode.NONE);
      });

      // 3. Live Stroke & INVISIBLE CHANNEL LOGIC
      if (isDrawingRef.current) {
        const lastPoint = currentPathRef.current[currentPathRef.current.length - 1];
        
        let speed = 0;
        if (lastPoint) {
            const dist = Math.hypot(cursorRef.current.x - lastPoint.x, cursorRef.current.y - lastPoint.y);
            speed = dist;
            
            if (dist > 3) {
                const newPoint = { ...cursorRef.current, speed };
                currentPathRef.current.push(newPoint);
                
                // --- INVISIBLE CHANNEL CHECK ---
                if (activeLevel && activeLevel.points.length > 0) {
                     // Check current pixel point against PROJECTED level points
                     let minD = Infinity;
                     // Optimize: Check every 3rd point
                     for (let i = 0; i < activeLevel.points.length; i += 3) {
                         const pRaw = activeLevel.points[i];
                         const p = projectPointToSafeZone(pRaw, canvas.width, canvas.height);
                         const d = Math.hypot(newPoint.x - p.x, newPoint.y - p.y);
                         if (d < minD) minD = d;
                     }
                     
                     // INVISIBLE CHANNEL WIDTH (Tolerance)
                     // RESTORED: ~12% Width relative to screen min dimension
                     const screenMin = Math.min(canvas.width, canvas.height);
                     const CHANNEL_WIDTH = screenMin * 0.12;

                     if (minD > CHANNEL_WIDTH) {
                         // OUT OF BOUNDS
                         if (!isOutOfBoundsRef.current) {
                             // This is a NEW mistake (crossed from in to out)
                             mistakesRef.current += 1;
                             setMistakes(mistakesRef.current);
                             isOutOfBoundsRef.current = true;
                             driftDistanceRef.current = 0; 
                         } else {
                             // ALREADY OUT: Check cumulative drift
                             driftDistanceRef.current += dist;

                             // RESTORED: 15% Drift Penalty relative to screen
                             if (driftDistanceRef.current > screenMin * 0.15) {
                                 mistakesRef.current += 1;
                                 setMistakes(mistakesRef.current);
                                 driftDistanceRef.current = 0; 
                             }
                         }
                     } else {
                         // BACK IN BOUNDS (Safe)
                         isOutOfBoundsRef.current = false;
                         driftDistanceRef.current = 0;
                     }

                     // Update Visuals (Immediate Response)
                     if (distortionOverlayRef.current) {
                         const intensity = Math.min(0.9, mistakesRef.current * (1 / currentMaxMistakes));
                         distortionOverlayRef.current.style.opacity = intensity.toString();
                     }

                     // Fail Condition: Dynamic Limit from Store
                     if (mistakesRef.current > currentMaxMistakes) {
                         if (useAppStore.getState().levelStatus === 'PLAYING') {
                             completeLevel(0); 
                             isDrawingRef.current = false;
                             return; 
                         }
                     }
                }

                if (Math.random() > 0.3) {
                    let pType: 'SPARK'|'WIND'|'GALAXY' = 'SPARK';
                    if (effectiveBrush === BrushType.WIND) pType = 'WIND';
                    if (effectiveBrush === BrushType.GALAXY) pType = 'GALAXY';
                    particlesRef.current.push(new Particle(cursorRef.current.x, cursorRef.current.y, currentColor, pType));
                }
            }
        } else {
             currentPathRef.current.push({ ...cursorRef.current, speed: 0 });
        }
        
        drawStrokeWithSymmetry(ctx, currentPathRef.current, currentColor, brushSize, effectiveBrush, symmetryMode, true, activeLevel?.type === 'DUAL');
      }

      // 4. Particles
      for (let i = particlesRef.current.length - 1; i >= 0; i--) {
        const p = particlesRef.current[i];
        p.update();
        p.draw(ctx);
        if (p.life <= 0) particlesRef.current.splice(i, 1);
      }

      // 5. Cursor
      drawCursor(ctx, cursorRef.current.x, cursorRef.current.y, currentGesture, currentColor, activeLevel?.type === 'MIRROR');

      animationFrameId = requestAnimationFrame(render);
    };
    render();
    return () => cancelAnimationFrame(animationFrameId);
  }, [strokes, activeLevel, currentColor, brushSize, effectiveBrush, currentGesture, symmetryMode, currentMaxMistakes]);

  // --- DRAW HELPERS ---
  const drawStrokeWithSymmetry = (ctx: CanvasRenderingContext2D, points: Point[], color: string, width: number, brush: BrushType, mode: SymmetryMode, isLive: boolean = false, isDual: boolean = false) => {
      const w = ctx.canvas.width;
      const h = ctx.canvas.height;
      const cx = w / 2;
      const cy = h / 2;
      
      const rotatePoint = (p: Point, angle: number): Point => {
         const dx = p.x - cx;
         const dy = p.y - cy;
         return { x: cx + dx * Math.cos(angle) - dy * Math.sin(angle), y: cy + dx * Math.sin(angle) + dy * Math.cos(angle), pressure: p.pressure, speed: p.speed };
      };
      const mirrorPoint = (p: Point): Point => ({ x: w - p.x, y: p.y, speed: p.speed });
      const dualOffsetPoint = (p: Point): Point => ({ x: p.x + w * 0.15, y: p.y + h * 0.05, speed: p.speed });

      drawStrokeLine(ctx, points, color, width, brush, isLive);
      
      if (mode === SymmetryMode.MIRROR) {
          drawStrokeLine(ctx, points.map(mirrorPoint), color, width, brush, isLive);
      } else if (mode === SymmetryMode.RADIAL_6) {
          for (let i = 1; i < 6; i++) {
              const angle = (Math.PI * 2 * i) / 6;
              drawStrokeLine(ctx, points.map(p => rotatePoint(p, angle)), color, width, brush, isLive);
          }
      }
      
      if (isDual) {
          drawStrokeLine(ctx, points.map(dualOffsetPoint), color, width, brush, isLive);
      }
  };

  const getPointOnPath = (points: Point[], t: number): Point | null => {
      if (points.length < 2) return points[0] || null;
      const total = points.length - 1;
      const idx = t * total;
      const i = Math.floor(idx);
      const subT = idx - i;
      const p1 = points[i];
      const p2 = points[Math.min(i + 1, total)];
      if (!p1 || !p2) return null;
      return {
          x: p1.x + (p2.x - p1.x) * subT,
          y: p1.y + (p2.y - p1.y) * subT
      };
  };

  const drawGhostTrace = (
      ctx: CanvasRenderingContext2D, 
      points: Point[], 
      w: number, 
      h: number, 
      isMirror: boolean, 
      isDual: boolean = false, 
      dashOffset: number = 0, 
      guideT: number = 0
    ) => {
      if (points.length === 0) return;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      // 1. Center Guide
      ctx.strokeStyle = isMirror ? 'rgba(255, 100, 100, 0.4)' : 'rgba(255, 255, 255, 0.2)';
      ctx.lineWidth = 4; // Thicker for visibility
      ctx.setLineDash([15, 20]);
      ctx.lineDashOffset = -dashOffset; 
      
      const drawDashedPath = (pts: Point[], offset: {x: number, y: number} = {x:0, y:0}) => {
          ctx.beginPath();
          const getX = (val: number) => val * w + offset.x; 
          const getY = (val: number) => val * h + offset.y;
          ctx.moveTo(getX(pts[0].x), getY(pts[0].y));
          for(let i=1; i<pts.length; i++) ctx.lineTo(getX(pts[i].x), getY(pts[i].y));
          ctx.stroke();
      }

      drawDashedPath(points);
      if (isDual) drawDashedPath(points, { x: w * 0.15, y: h * 0.05 });

      // 2. Start Dot
      const start = points[0];
      const startX = start.x * w;
      const startY = start.y * h;
      ctx.fillStyle = isMirror ? '#f87171' : '#4ade80'; 
      ctx.shadowColor = isMirror ? '#f87171' : '#4ade80';
      ctx.shadowBlur = 15;
      ctx.beginPath();
      ctx.arc(startX, startY, 8, 0, Math.PI * 2);
      ctx.fill();

      // 3. Guide Orb
      const guidePt = getPointOnPath(points, guideT);
      if (guidePt) {
          const gx = guidePt.x * w;
          const gy = guidePt.y * h;
          ctx.shadowBlur = 20;
          ctx.shadowColor = 'rgba(6, 182, 212, 0.9)';
          ctx.fillStyle = 'rgba(6, 182, 212, 1)';
          ctx.beginPath();
          ctx.arc(gx, gy, 5, 0, Math.PI * 2);
          ctx.fill();
      }
      ctx.restore();
  };

  const drawStrokeLine = (ctx: CanvasRenderingContext2D, points: Point[], color: string, width: number, brush: BrushType, isLive: boolean = false) => {
    if (points.length < 2) return;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = width;
    
    if (brush === BrushType.NEON) {
      ctx.shadowBlur = isLive ? 25 : 15;
      ctx.shadowColor = color;
      ctx.strokeStyle = color;
    } else if (brush === BrushType.COSMIC) {
      ctx.shadowBlur = 10;
      ctx.shadowColor = '#ffffff';
      const gradient = ctx.createLinearGradient(points[0].x, points[0].y, points[points.length-1].x, points[points.length-1].y);
      gradient.addColorStop(0, color);
      gradient.addColorStop(1, '#ffffff');
      ctx.strokeStyle = gradient;
    } else if (brush === BrushType.RAINBOW) {
        ctx.shadowBlur = 15;
        ctx.shadowColor = 'rgba(255,255,255,0.5)';
        const gradient = ctx.createLinearGradient(points[0].x, points[0].y, points[points.length-1].x, points[points.length-1].y);
        gradient.addColorStop(0, 'red');
        gradient.addColorStop(0.2, 'orange');
        gradient.addColorStop(0.4, 'yellow');
        gradient.addColorStop(0.6, 'green');
        gradient.addColorStop(0.8, 'blue');
        gradient.addColorStop(1, 'violet');
        ctx.strokeStyle = gradient;
    } else if (brush === BrushType.WIND) {
        ctx.strokeStyle = 'rgba(255,255,255,0.8)';
        ctx.lineWidth = width * 0.5;
        ctx.setLineDash([10, 20]);
    } else if (brush === BrushType.GALAXY) {
        ctx.strokeStyle = 'transparent'; 
        points.forEach((p, i) => {
            if (i % 3 === 0) {
                 ctx.fillStyle = Math.random() > 0.5 ? '#fff' : color;
                 ctx.shadowBlur = 5;
                 ctx.shadowColor = color;
                 ctx.beginPath();
                 ctx.arc(p.x + (Math.random()-0.5)*10, p.y + (Math.random()-0.5)*10, Math.random() * 2, 0, Math.PI*2);
                 ctx.fill();
            }
        });
        ctx.strokeStyle = color;
        ctx.lineWidth = 1;
        ctx.globalAlpha = 0.5;
        ctx.beginPath();
        ctx.moveTo(points[0].x, points[0].y);
        for(let i=1; i<points.length; i++) ctx.lineTo(points[i].x, points[i].y);
        ctx.stroke();
    } else if (brush === BrushType.MOTION) {
        for(let i=0; i<points.length-1; i++) {
            const p1 = points[i];
            const p2 = points[i+1];
            const speed = p1.speed || 0;
            const r = Math.min(255, Math.floor(speed * 10));
            const b = Math.max(0, 255 - Math.floor(speed * 10));
            ctx.strokeStyle = `rgb(${r}, 50, ${b})`;
            ctx.shadowColor = `rgb(${r}, 50, ${b})`;
            ctx.shadowBlur = 10;
            ctx.beginPath();
            ctx.moveTo(p1.x, p1.y);
            ctx.lineTo(p2.x, p2.y);
            ctx.stroke();
        }
    } else if (brush === BrushType.CALLIGRAPHY) {
        ctx.fillStyle = color;
        for(let i=0; i<points.length-1; i++) {
            const p1 = points[i];
            const p2 = points[i+1];
            const angle = Math.atan2(p2.y - p1.y, p2.x - p1.x);
            const thickness = Math.abs(Math.cos(angle + Math.PI/4)) * width * 2 + 2;
            ctx.beginPath();
            ctx.arc(p1.x, p1.y, thickness/2, 0, Math.PI*2);
            ctx.fill();
        }
    } else {
      ctx.strokeStyle = color;
    }

    if (brush !== BrushType.GALAXY && brush !== BrushType.MOTION && brush !== BrushType.CALLIGRAPHY) {
        ctx.beginPath();
        let p1 = points[0];
        let p2 = points[1];
        ctx.moveTo(p1.x, p1.y);
        for (let i = 1; i < points.length; i++) {
            const midPoint = getMidPoint(p1, p2);
            ctx.quadraticCurveTo(p1.x, p1.y, midPoint.x, midPoint.y);
            p1 = points[i];
            p2 = points[i+1];
        }
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();
        
        if (brush === BrushType.NEON) {
            ctx.lineWidth = width * 0.4;
            ctx.strokeStyle = '#FFFFFF';
            ctx.globalAlpha = 0.8;
            ctx.stroke();
        }
    }
    ctx.restore();
  };

  const drawCursor = (ctx: CanvasRenderingContext2D, x: number, y: number, gesture: GestureType, color: string, isMirror: boolean | undefined) => {
      ctx.save();
      let radius = 10;
      let strokeStyle = color;
      let fillStyle = null;
      let lineWidth = 2;

      if (gesture === GestureType.DRAW) {
          radius = 8;
          fillStyle = color;
      } else if (gesture === GestureType.ERASE) {
          radius = 20;
          strokeStyle = '#ef4444';
          fillStyle = 'rgba(239, 68, 68, 0.2)';
      } else {
          radius = 12;
      }

      ctx.shadowBlur = 10;
      ctx.shadowColor = strokeStyle;
      ctx.strokeStyle = strokeStyle;
      ctx.lineWidth = lineWidth;

      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.stroke();

      if (fillStyle) {
          ctx.fillStyle = fillStyle;
          ctx.fill();
      }

      if (gesture === GestureType.ERASE) {
           ctx.beginPath();
           const r = radius * 0.4;
           ctx.moveTo(x - r, y - r);
           ctx.lineTo(x + r, y + r);
           ctx.moveTo(x + r, y - r);
           ctx.lineTo(x - r, y + r);
           ctx.stroke();
      } else if (gesture === GestureType.HOVER) {
           ctx.beginPath();
           ctx.arc(x, y, 2, 0, Math.PI * 2);
           ctx.fillStyle = color;
           ctx.fill();
      }

      if (isMirror) {
           const mx = ctx.canvas.width - x;
           ctx.shadowColor = 'rgba(255,255,255,0.5)';
           ctx.strokeStyle = 'rgba(255,255,255,0.5)';
           ctx.beginPath();
           ctx.arc(mx, y, radius, 0, Math.PI * 2);
           ctx.stroke();
           if (fillStyle) {
               ctx.fillStyle = 'rgba(255,255,255,0.3)';
               ctx.fill();
           }
      }
      ctx.restore();
  };

  return (
    <div ref={containerRef} className="absolute inset-0 z-10 pointer-events-none">
      <canvas ref={canvasRef} className="block w-full h-full" />
      
      {/* Lives / Integrity HUD - MOVED DOWN TO TOP-24 */}
      {activeLevel && isDrawingRef.current && (
          <div className="absolute top-24 left-1/2 -translate-x-1/2 flex items-center gap-1 z-50 animate-in fade-in slide-in-from-top-4">
              {/* Dynamically create array based on currentMaxMistakes */}
              {Array.from({ length: currentMaxMistakes }).map((_, i) => (
                  <div 
                    key={i} 
                    className={`transition-all duration-300 ${i < (currentMaxMistakes - mistakes) ? 'text-cyan-400 scale-100' : 'text-red-900/40 scale-75 blur-[1px]'}`}
                  >
                      <Shield size={20} fill={i < (currentMaxMistakes - mistakes) ? "currentColor" : "none"} />
                  </div>
              ))}
          </div>
      )}

      {/* Visual Feedback for Distortion (Red Vignette) */}
      <div 
        ref={distortionOverlayRef}
        className="absolute inset-0 pointer-events-none transition-opacity duration-300 ease-out"
        style={{
            background: 'radial-gradient(circle, transparent 50%, rgba(220, 38, 38, 0.9) 100%)',
            opacity: 0,
            mixBlendMode: 'overlay'
        }}
      />
      
      {/* Visual Feedback for Swipe Clear */}
      {showSwipeFeedback && (
        <div className="absolute inset-0 flex items-center justify-center z-50 pointer-events-none">
            <div className="glass-premium px-8 py-6 rounded-[2rem] flex flex-col items-center gap-4 animate-in zoom-in fade-in duration-300 border border-red-500/30 bg-red-900/20 backdrop-blur-xl">
                <div className="p-4 rounded-full bg-red-500/20 text-red-400 animate-bounce">
                    <Trash2 size={48} strokeWidth={1.5} />
                </div>
                <div className="text-center">
                    <h3 className="text-2xl font-bold text-white tracking-widest neon-text text-red-400">CLEARED</h3>
                    <p className="text-xs text-red-200/60 font-mono tracking-widest uppercase mt-1">Swipe Detected</p>
                </div>
            </div>
        </div>
      )}
    </div>
  );
};

export default CanvasView;
