
import React, { useState, useCallback, useEffect } from 'react';
import CameraFeed from './components/CameraFeed';
import CanvasView from './components/CanvasView';
import Toolbar from './components/Toolbar';
import SideMenu from './components/SideMenu';
import { useAppStore } from './store';
import { HandData, GestureType, Point } from './types';
import { Hand, Zap, Play, Sparkles, Fingerprint, X, Trophy, RefreshCcw, ArrowRight, Radio, Target, Info, Layers, Pencil, Shield } from 'lucide-react';

const App: React.FC = () => {
  const [handPos, setHandPos] = useState({ x: 0.5, y: 0.5 });
  const [hasStarted, setHasStarted] = useState(false);
  const [streakMessage, setStreakMessage] = useState<string | null>(null);

  const { 
    currentGesture, setGesture, detectedShape, setDetectedShape,
    isCameraReady, isCameraVisible, activeLevel, exitLevel, 
    lastScore, currentLevelScore, newBadge, dismissBadge, levelStatus, retryLevel, startNextLevel, isARMode,
    showChapterIntro, dismissChapterIntro, chapters, strokes,
    pendingShieldBonus // To check if bonus was won
  } = useAppStore();

  const handleHandUpdate = useCallback((data: HandData) => {
    setHandPos({ x: data.x, y: data.y });
    setGesture(data.gesture);
  }, [setGesture]);

  // Watch lastScore to trigger streak animations
  useEffect(() => {
    if (lastScore && levelStatus === 'PLAYING') {
        if (lastScore >= 100) setStreakMessage("PERFECT! 💯");
        else if (lastScore >= 70) setStreakMessage("AMAZING! 🔥");
        else if (lastScore >= 50) setStreakMessage("GOOD JOB! 👍");
        else if (lastScore >= 30) setStreakMessage("KEEP GOING...");
        
        const t = setTimeout(() => setStreakMessage(null), 2000);
        return () => clearTimeout(t);
    }
  }, [lastScore, levelStatus]);

  useEffect(() => {
    if (detectedShape) {
        const timer = setTimeout(() => {
            setDetectedShape(null);
        }, 2000);
        return () => clearTimeout(timer);
    }
  }, [detectedShape, setDetectedShape]);

  const getGestureIcon = () => {
    switch (currentGesture) {
      case GestureType.DRAW: return <Zap className="text-cyan-400 animate-[pulse_0.1s_ease-in-out_infinite]" />;
      case GestureType.ERASE: return <Hand className="text-red-500 scale-110" />;
      case GestureType.HOVER: return <Fingerprint className="text-purple-400" />;
      default: return <Hand className="text-white/30" />;
    }
  };

  const currentChapter = activeLevel ? chapters.find(c => c.id === activeLevel.chapterId) : null;
  // Use new detailed intro if available, fallback to old card
  const introData = currentChapter?.chapterIntro || currentChapter?.instructionCard;

  // Helper to generate SVG Path from Points
  const generateSvgPath = (points: Point[], scale: number = 200) => {
      if (!points || points.length === 0) return "";
      const d = points.map((p, i) => {
          const x = p.x * scale;
          const y = p.y * scale;
          return `${i === 0 ? 'M' : 'L'} ${x} ${y}`;
      }).join(' ');
      // If closed shape roughly, close it
      return d;
  };

  // Helper for Circular Progress
  const CircleProgress = ({ percentage, target, size = 50, strokeWidth = 4 }: { percentage: number, target: number, size?: number, strokeWidth?: number }) => {
      const radius = (size - strokeWidth) / 2;
      const circumference = radius * 2 * Math.PI;
      const offset = circumference - (percentage / 100) * circumference;
      const isMet = percentage >= target;

      return (
          <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
              {/* Target Marker (Small tick on the ring) */}
              <div 
                className="absolute w-full h-full rounded-full"
                style={{ transform: `rotate(${(target/100)*360 - 90}deg)` }}
              >
                  <div className="absolute top-0 left-1/2 -translate-x-1/2 w-0.5 h-1.5 bg-white/50 z-10"></div>
              </div>

              <svg width={size} height={size} className="transform -rotate-90">
                  {/* Track */}
                  <circle
                      cx={size / 2} cy={size / 2} r={radius}
                      stroke="rgba(255,255,255,0.1)" strokeWidth={strokeWidth} fill="transparent"
                  />
                  {/* Progress */}
                  <circle
                      cx={size / 2} cy={size / 2} r={radius}
                      stroke={isMet ? "#4ade80" : "#06b6d4"} 
                      strokeWidth={strokeWidth} fill="transparent"
                      strokeDasharray={circumference}
                      strokeDashoffset={offset}
                      strokeLinecap="round"
                      className="transition-all duration-1000 ease-out" // 1s smoothing delay
                  />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className={`text-[10px] font-bold ${isMet ? 'text-green-400' : 'text-white'}`}>
                      {Math.floor(percentage)}%
                  </span>
              </div>
          </div>
      );
  };

  return (
    <div className={`relative w-screen h-screen overflow-hidden text-white touch-none select-none font-outfit ${isARMode ? 'bg-transparent' : 'bg-[#050505]'}`}>
      
      {/* Background Ambience (Refined) */}
      {!isARMode && (
          <div className="absolute inset-0 pointer-events-none">
            <div className="absolute top-[-20%] left-[-10%] w-[70%] h-[70%] bg-indigo-900/10 rounded-full blur-[120px] animate-float" />
            <div className="absolute bottom-[-20%] right-[-10%] w-[60%] h-[60%] bg-cyan-900/10 rounded-full blur-[120px] animate-float-delayed" />
            <div className="absolute inset-0 bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-[0.04] mix-blend-overlay"></div>
          </div>
      )}

      <CanvasView handX={handPos.x} handY={handPos.y} />
      <SideMenu />
      
      {/* --- CHAPTER INTRO OVERLAY (Unified) --- */}
      {showChapterIntro && (
          <div className="absolute inset-0 z-[60] flex items-center justify-center bg-black/90 backdrop-blur-xl animate-in fade-in duration-700">
              <div className="max-w-3xl w-full p-8 relative overflow-hidden flex flex-col items-center text-center">
                  <div className="absolute inset-0 bg-gradient-to-b from-cyan-900/20 to-transparent pointer-events-none" />
                  
                  {/* Decorative Elements */}
                  <div className="w-full h-px bg-gradient-to-r from-transparent via-cyan-500/50 to-transparent mb-8" />
                  
                  <div className="animate-[pulse_2s_infinite] mb-4 text-cyan-400">
                      <Radio size={40} strokeWidth={1} />
                  </div>

                  <h3 className="text-cyan-400 text-xs font-bold tracking-[0.5em] uppercase mb-4 animate-in slide-in-from-bottom-2 fade-in duration-500 delay-100">
                      Incoming Transmission
                  </h3>
                  
                  <h1 className="text-5xl md:text-6xl font-thin text-white tracking-tighter mb-4 neon-text animate-in zoom-in-95 fade-in duration-700 delay-200">
                      {currentChapter ? currentChapter.title : activeLevel?.name}
                  </h1>
                  
                  <p className="text-white/60 text-lg leading-relaxed max-w-lg font-light mb-8 animate-in slide-in-from-bottom-4 fade-in duration-700 delay-300">
                      {currentChapter ? currentChapter.description : "Get ready to draw."}
                  </p>

                  {/* Animated Demo SVG */}
                  <div className="relative w-48 h-48 mb-8 animate-in zoom-in fade-in duration-1000 delay-500 bg-white/5 rounded-full border border-white/10 p-4">
                        {activeLevel && (
                            <svg viewBox="0 0 200 200" className="w-full h-full drop-shadow-[0_0_15px_rgba(6,182,212,0.6)]">
                                {/* Ghost Track */}
                                <path 
                                    d={generateSvgPath(activeLevel.points, 200)} 
                                    fill="none" 
                                    stroke="rgba(255,255,255,0.1)" 
                                    strokeWidth="12" 
                                    strokeLinecap="round" 
                                    strokeLinejoin="round"
                                />
                                {/* Animated Line */}
                                <path 
                                    d={generateSvgPath(activeLevel.points, 200)} 
                                    fill="none" 
                                    stroke="#06b6d4" 
                                    strokeWidth="4" 
                                    strokeLinecap="round" 
                                    strokeLinejoin="round"
                                    className="animate-[drawStroke_3s_ease-in-out_infinite]"
                                    strokeDasharray="1000"
                                    strokeDashoffset="1000"
                                />
                            </svg>
                        )}
                        <div className="absolute -bottom-4 w-full text-center text-[10px] text-cyan-400 uppercase tracking-widest animate-pulse">
                            Preview
                        </div>
                  </div>

                  {activeLevel?.instructions && (
                      <div className="mb-8 px-6 py-3 rounded-xl bg-white/5 border border-white/10 text-xs text-white/50 max-w-md animate-in slide-in-from-bottom-6 fade-in duration-700 delay-400">
                          <span className="text-cyan-400 font-bold uppercase tracking-wider mr-2">Mission:</span>
                          {activeLevel.instructions}
                      </div>
                  )}

                  <button 
                    onClick={dismissChapterIntro}
                    className="group relative px-12 py-4 glass-premium rounded-full overflow-hidden transition-all duration-500 hover:scale-105 active:scale-95 animate-in slide-in-from-bottom-8 fade-in duration-700 delay-500 hover:shadow-[0_0_40px_rgba(6,182,212,0.4)] border border-cyan-500/30"
                  >
                      <div className="absolute inset-0 bg-cyan-500/10 group-hover:bg-cyan-500/20 transition-colors duration-500" />
                      <span className="relative text-white font-bold tracking-[0.2em] text-sm flex items-center gap-3">
                          START MISSION <ArrowRight size={16}/>
                      </span>
                  </button>
                  
                  <div className="w-full h-px bg-gradient-to-r from-transparent via-cyan-500/20 to-transparent mt-12" />
              </div>
          </div>
      )}

      {/* --- LEVEL COMPLETE MODAL --- */}
      {activeLevel && (levelStatus === 'SUCCESS' || levelStatus === 'FAILED') && (
          <div className="absolute inset-0 z-[60] flex items-center justify-center bg-black/80 backdrop-blur-md animate-in fade-in duration-300">
              <div className="glass-premium p-8 rounded-[2.5rem] flex flex-col items-center gap-6 shadow-[0_0_60px_rgba(0,0,0,0.5)] max-w-sm w-full text-center">
                  
                  {levelStatus === 'SUCCESS' ? (
                      <>
                          <div className="w-20 h-20 rounded-full bg-green-500/20 text-green-400 flex items-center justify-center mb-2 animate-bounce">
                              <Trophy size={40} />
                          </div>
                          <h2 className="text-3xl font-thin italic">MISSION <span className="font-bold text-green-400">COMPLETE</span></h2>
                          <div className="text-5xl font-black text-white my-2">{lastScore}%</div>
                          <p className="text-white/50 text-sm">Amazing air control!</p>
                          
                          {/* --- BONUS SHIELD NOTIFICATION --- */}
                          {pendingShieldBonus && (
                              <div className="w-full bg-cyan-500/10 border border-cyan-500/30 rounded-xl p-3 flex items-center justify-center gap-3 animate-in slide-in-from-bottom-2 fade-in duration-500">
                                  <div className="relative">
                                      <div className="absolute inset-0 bg-cyan-400 blur-lg opacity-50 animate-pulse"></div>
                                      <Shield size={24} className="text-cyan-400 relative z-10" fill="currentColor"/>
                                  </div>
                                  <div className="text-left">
                                      <div className="text-[10px] font-bold uppercase tracking-widest text-cyan-300">Bonus Loot</div>
                                      <div className="text-xs text-white">+1 Shield for Next Level</div>
                                  </div>
                              </div>
                          )}

                          <div className="flex gap-4 w-full mt-4">
                               <button onClick={retryLevel} className="flex-1 py-4 rounded-xl bg-white/5 hover:bg-white/10 text-white/60 font-bold transition-colors">
                                   REPLAY
                               </button>
                               <button onClick={startNextLevel} className="flex-1 py-4 rounded-xl bg-green-500 hover:bg-green-400 text-black font-bold transition-transform hover:scale-105 active:scale-95 flex items-center justify-center gap-2">
                                   NEXT LEVEL <ArrowRight size={18}/>
                               </button>
                          </div>
                      </>
                  ) : (
                      <>
                          <div className="w-20 h-20 rounded-full bg-red-500/20 text-red-400 flex items-center justify-center mb-2">
                              <X size={40} />
                          </div>
                          <h2 className="text-3xl font-thin italic">TRY <span className="font-bold text-red-400">AGAIN</span></h2>
                          <div className="text-5xl font-black text-white/50 my-2">{lastScore}%</div>
                          
                          {/* Failure Reason */}
                          <div className="text-red-200/60 text-sm flex flex-col gap-1">
                              {lastScore !== null && lastScore < activeLevel.requiredScore && (
                                  <span>Score must be &ge; {activeLevel.requiredScore}%</span>
                              )}
                              {activeLevel.requiredStrokes && strokes.length !== activeLevel.requiredStrokes && (
                                  <span>Exact Strokes Required: {activeLevel.requiredStrokes}</span>
                              )}
                          </div>

                           <div className="flex gap-4 w-full mt-4">
                               <button onClick={exitLevel} className="flex-1 py-4 rounded-xl bg-white/5 hover:bg-white/10 text-white/60 font-bold transition-colors">
                                   EXIT
                               </button>
                               <button onClick={retryLevel} className="flex-1 py-4 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold transition-transform hover:scale-105 active:scale-95 flex items-center justify-center gap-2">
                                   <RefreshCcw size={18}/> RETRY
                               </button>
                          </div>
                      </>
                  )}
                  
              </div>
          </div>
      )}

      {/* --- BADGE POPUP OVERLAY --- */}
      {newBadge && (
          <div className="absolute inset-0 z-[60] flex items-center justify-center bg-black/60 backdrop-blur-xl animate-in fade-in zoom-in duration-500">
              <div className="glass-premium border-amber-500/30 p-10 rounded-[2.5rem] flex flex-col items-center gap-6 shadow-[0_0_100px_rgba(245,158,11,0.2)] relative overflow-hidden max-w-sm text-center">
                  <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-amber-500 to-transparent"></div>
                  
                  <div className="text-7xl animate-bounce drop-shadow-[0_10px_10px_rgba(0,0,0,0.5)]">{newBadge.icon}</div>
                  
                  <div>
                      <h2 className="text-amber-400/80 font-bold tracking-[0.3em] uppercase text-xs mb-2">Badge Unlocked</h2>
                      <h1 className="text-4xl font-thin text-white italic tracking-tighter">{newBadge.name}</h1>
                  </div>
                  
                  <p className="text-white/50 text-sm font-light leading-relaxed">{newBadge.description}</p>
                  
                  <button 
                    onClick={dismissBadge}
                    className="mt-4 px-10 py-3 bg-amber-500 hover:bg-amber-400 text-black font-bold rounded-full hover:scale-105 active:scale-95 transition-all shadow-[0_0_30px_rgba(245,158,11,0.4)]"
                  >
                      AWESOME
                  </button>
              </div>
          </div>
      )}

      {/* --- PREMIUM HUD LAYER (Updated) --- */}
      <div className="absolute inset-0 z-40 pointer-events-none">
          
          {/* 1. TOP BAR - Adjusted Position to avoid overlap & ensure fit */}
          <div className="absolute top-4 left-0 w-full px-4 flex justify-center z-50">
              {activeLevel && (
                 <div className="flex flex-col items-center gap-2 animate-in slide-in-from-top-4 duration-500 w-full max-w-3xl">
                     <div className="pointer-events-auto glass-premium px-4 sm:px-5 py-2.5 rounded-[2rem] flex items-center justify-between gap-4 shadow-xl border-t border-white/20 w-auto max-w-full">
                        
                        {/* LEFT: Level Info & INSTRUCTION */}
                        <div className="flex flex-col min-w-0 shrink mr-2">
                            <span className="text-[8px] text-white/30 tracking-[0.25em] font-bold uppercase whitespace-nowrap mb-0.5">MISSION</span>
                            <span className="text-white font-bold text-sm tracking-wider neon-text-subtle whitespace-nowrap overflow-hidden text-ellipsis max-w-[120px] sm:max-w-[200px]">
                                {activeLevel.name.toUpperCase()}
                            </span>
                            {/* Explicit Instruction Line */}
                            <span className="text-[10px] text-cyan-400/80 font-bold truncate max-w-[150px] mt-0.5 flex items-center gap-1">
                                <Info size={10} strokeWidth={3}/> {activeLevel.instructions || "Trace exactly."}
                            </span>
                        </div>
                        
                        <div className="h-8 w-px bg-white/10 shrink-0"></div>
                        
                        {/* CENTER: Progress & Strokes */}
                        <div className="flex items-center gap-4">
                            
                            {/* Circular Progress (Accuracy) */}
                            <div className="flex items-center gap-2">
                                <CircleProgress percentage={currentLevelScore} target={activeLevel.requiredScore} />
                                <div className="flex flex-col">
                                    <span className="text-[8px] text-white/30 uppercase font-bold tracking-wider">Accuracy</span>
                                    <span className="text-xs font-mono font-bold text-white">{activeLevel.requiredScore}%</span>
                                </div>
                            </div>

                            <div className="h-6 w-px bg-white/10 shrink-0"></div>

                            {/* Stroke Counter (Count) */}
                            {/* Always show this even if not strictly required, to guide user */}
                            <div className="flex flex-col items-center shrink-0 min-w-[50px]">
                                <span className="text-[8px] text-white/30 tracking-[0.2em] font-bold uppercase mb-0.5">
                                    STROKES
                                </span>
                                <div className="flex items-center gap-1.5">
                                    <Pencil size={12} className="text-white/40"/>
                                    <span className={`text-lg font-bold tabular-nums leading-none ${activeLevel.requiredStrokes && strokes.length > activeLevel.requiredStrokes ? 'text-red-400' : (activeLevel.requiredStrokes && strokes.length === activeLevel.requiredStrokes ? 'text-green-400' : 'text-white')}`}>
                                        {strokes.length}
                                    </span>
                                    {activeLevel.requiredStrokes && (
                                        <span className="text-[10px] text-white/40 font-mono">
                                            / {activeLevel.requiredStrokes}
                                        </span>
                                    )}
                                </div>
                            </div>
                        </div>

                        <div className="h-8 w-px bg-white/10 shrink-0"></div>
                        
                        {/* RIGHT: Exit */}
                        <button onClick={exitLevel} className="p-2 bg-white/5 hover:bg-red-500/20 text-white/40 hover:text-red-400 rounded-full transition-all active:scale-95 pointer-events-auto shrink-0">
                            <X size={18}/>
                        </button>
                     </div>
                 </div>
              )}

              {/* Show Status only if level is not active (and not in a menu that hides it) */}
              {!activeLevel && (
                 <div className={`mt-2 transition-all duration-700 ease-out ${!isCameraReady ? 'opacity-0 -translate-y-10' : 'opacity-100 translate-y-0'}`}>
                    <div className="glass-premium px-6 py-2 rounded-full flex items-center gap-4">
                        <div className="flex items-center gap-3 text-xs font-mono tracking-wider">
                            {getGestureIcon()}
                            <span className={`${currentGesture === GestureType.DRAW ? 'text-cyan-400 font-bold' : 'text-white/40'}`}>
                                {currentGesture === GestureType.DRAW ? "DRAWING" : currentGesture === GestureType.ERASE ? "ERASING" : "HOVER"}
                            </span>
                        </div>
                    </div>
                 </div>
              )}
          </div>

          {/* 2. OVERLAY NOTIFICATIONS */}
          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              {detectedShape && (
                <div className="mb-4 animate-[zoomIn_0.4s_cubic-bezier(0.175,0.885,0.32,1.275)]">
                    <div className="glass-premium px-10 py-4 rounded-full border-yellow-500/20 shadow-[0_0_60px_rgba(234,179,8,0.15)]">
                        <span className="text-yellow-400 font-black text-3xl tracking-[0.2em] flex items-center gap-4 italic">
                            <Sparkles size={28} className="animate-spin" /> {detectedShape.toUpperCase()}
                        </span>
                    </div>
                </div>
              )}
              {streakMessage && (
                  <div className="animate-[bounce_0.6s_infinite]">
                      <div className="glass-premium px-8 py-3 rounded-2xl border-green-400/20">
                          <span className="text-green-400 font-bold text-2xl italic tracking-tighter shadow-green-500/50">{streakMessage}</span>
                      </div>
                  </div>
              )}
          </div>
      </div>

      {/* START SCREEN */}
      {!hasStarted && (
         <div className="absolute inset-0 z-[60] flex flex-col items-center justify-center bg-[#050505] transition-all duration-1000 px-4">
            <div className="relative mb-20 text-center group">
                <div className="absolute -inset-20 bg-gradient-to-r from-cyan-500/10 to-purple-600/10 rounded-full blur-[100px] animate-pulse"></div>
                <h1 className="relative text-7xl sm:text-9xl font-thin tracking-tighter text-white mb-4 neon-text">
                    AIR <span className="font-bold">DRAW</span>
                </h1>
                <p className="text-xs sm:text-sm text-cyan-400/60 font-mono tracking-[0.6em] uppercase border-y border-white/5 py-3 inline-block">
                    Professional Studio Engine
                </p>
            </div>
            <button onClick={() => setHasStarted(true)} className="group relative px-20 py-6 glass-premium rounded-full overflow-hidden transition-all duration-500 hover:scale-105 active:scale-95 shadow-[0_0_60px_rgba(0,0,0,0.5)] hover:shadow-[0_0_30px_rgba(6,182,212,0.2)]">
                <div className="absolute inset-0 bg-gradient-to-r from-cyan-500/0 via-cyan-500/10 to-purple-500/0 opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
                <div className="relative flex items-center gap-4 font-bold tracking-[0.2em] text-white text-lg">
                    <Play size={20} className="fill-white" /> ENTER STUDIO
                </div>
            </button>
            <div className="mt-20 flex gap-16 text-white/20">
                <div className="flex flex-col items-center gap-4 group">
                    <div className="p-5 rounded-[1.5rem] bg-white/5 border border-white/5 group-hover:border-cyan-500/30 transition-colors"><Zap size={24} className="text-cyan-500"/></div>
                    <span className="text-[9px] uppercase tracking-widest font-bold">Pinch to Draw</span>
                </div>
                <div className="flex flex-col items-center gap-4 group">
                    <div className="p-5 rounded-[1.5rem] bg-white/5 border border-white/5 group-hover:border-red-500/30 transition-colors"><Hand size={24} className="text-red-500"/></div>
                    <span className="text-[9px] uppercase tracking-widest font-bold">Fist to Erase</span>
                </div>
            </div>
         </div>
      )}

      {/* CAMERA FEED - Floating Window (Hidden in AR Mode) */}
      {!isARMode && (
         <div className={`absolute bottom-32 left-6 w-36 h-28 sm:w-52 sm:h-36 z-20 transition-all duration-700 cubic-bezier(0.34, 1.56, 0.64, 1) pointer-events-auto ${hasStarted && isCameraVisible ? 'translate-y-0 opacity-100 scale-100' : 'translate-y-20 opacity-0 scale-90 pointer-events-none'}`}>
             <CameraFeed onHandUpdate={handleHandUpdate} isActive={hasStarted} />
         </div>
      )}
      
      {/* Invisible Camera feed for tracking only in AR Mode */}
      {isARMode && (
          <div className="hidden">
              <CameraFeed onHandUpdate={handleHandUpdate} isActive={hasStarted} />
          </div>
      )}

      {/* TOOLBAR */}
      <Toolbar />
      
      <style>{`
        @keyframes drawStroke {
          0% { stroke-dashoffset: 1000; }
          100% { stroke-dashoffset: 0; }
        }
      `}</style>

    </div>
  );
};

export default App;
