
import React, { useState, useEffect, useRef } from 'react';
import { useAppStore } from '../store';
import { BrushType } from '../types';
import { Undo, Trash2, Save, Sparkles, Flame, Menu, Check, ChevronUp, ChevronDown } from 'lucide-react';

const Toolbar: React.FC = () => {
  const { 
    currentBrush, setBrush, 
    currentColor, setColor,
    undo, clearCanvas,
    toggleMenu, saveArtwork,
    userProgress
  } = useAppStore();

  const [savedSuccess, setSavedSuccess] = useState(false);
  const [showColorPicker, setShowColorPicker] = useState(false);
  
  // Visibility States
  const [isExpanded, setIsExpanded] = useState(true);
  const [isHovered, setIsHovered] = useState(false);
  const autoHideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Auto-hide logic: "bırakılınca birkaç s sonra aşağı gizlensin"
  useEffect(() => {
    if (isExpanded && !isHovered && !showColorPicker) {
        if (autoHideTimer.current) clearTimeout(autoHideTimer.current);
        
        autoHideTimer.current = setTimeout(() => {
            setIsExpanded(false);
        }, 3000); // 3 seconds delay
    } else {
        if (autoHideTimer.current) clearTimeout(autoHideTimer.current);
    }
    return () => { if (autoHideTimer.current) clearTimeout(autoHideTimer.current); }
  }, [isExpanded, isHovered, showColorPicker]);

  const handleInternalSave = () => {
    const canvas = document.querySelector('canvas');
    if (canvas) {
        saveArtwork(canvas.toDataURL());
        setSavedSuccess(true);
        setTimeout(() => setSavedSuccess(false), 2000);
    }
  };

  return (
    <div 
        className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex flex-col items-center justify-end pointer-events-none w-auto max-w-[95vw]"
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        onTouchStart={() => setIsHovered(true)} // Keep open on touch interaction
    >
        
        {/* Toggle Handle Wrapper */}
        <div 
            className={`transition-all duration-500 ease-out absolute bottom-0 left-1/2 -translate-x-1/2 z-50 ${isExpanded ? 'opacity-0 translate-y-8 pointer-events-none' : 'opacity-100 translate-y-0'}`}
        >
            <button
                onClick={() => setIsExpanded(true)}
                className="pointer-events-auto p-2 px-6 rounded-t-xl glass-premium hover:bg-cyan-500/20 active:scale-95 border-t border-x border-white/10 group animate-pulse"
                title="Open Toolbar"
            >
                <div className="w-8 h-1 bg-cyan-400/50 rounded-full mx-auto group-hover:bg-cyan-400 transition-colors" />
            </button>
        </div>

        {/* Sliding Container */}
        <div className={`flex flex-col items-center transition-all duration-500 cubic-bezier(0.34, 1.56, 0.64, 1) ${isExpanded ? 'translate-y-0 opacity-100' : 'translate-y-[120%] opacity-0 pointer-events-none scale-95'}`}>
            
            {/* COLOR PICKER POPUP */}
            {showColorPicker && (
                <div className="absolute bottom-20 left-1/2 -translate-x-1/2 glass-premium p-3 rounded-[1.5rem] flex gap-3 animate-in slide-in-from-bottom-5 fade-in duration-300 z-50 pointer-events-auto overflow-x-auto max-w-[85vw] shadow-[0_20px_60px_rgba(0,0,0,0.5)] no-scrollbar">
                    {userProgress.unlockedColors.map((c) => (
                        <button
                            key={c}
                            onClick={() => { setColor(c); setShowColorPicker(false); }}
                            className={`w-8 h-8 shrink-0 rounded-full transition-all duration-300 ${currentColor === c ? 'scale-110 ring-2 ring-white shadow-[0_0_15px_rgba(255,255,255,0.3)]' : 'opacity-60 hover:opacity-100 hover:scale-105'}`}
                            style={{ backgroundColor: c }}
                        />
                    ))}
                </div>
            )}

            {/* MAIN DOCK - Floating Pill */}
            <div className="pointer-events-auto glass-premium px-2 py-2 rounded-full flex items-center gap-1 transition-all duration-300 hover:scale-[1.02] relative shadow-2xl border border-white/10">
                
                {/* Drag Handle Indicator (Visual only) */}
                <div 
                    className="absolute -top-4 left-1/2 -translate-x-1/2 w-20 h-6 cursor-pointer flex items-end justify-center pb-2 opacity-0 hover:opacity-100 transition-opacity"
                    onClick={() => setIsExpanded(false)}
                >
                     <div className="w-8 h-1 bg-white/20 rounded-full"></div>
                </div>

                {/* 1. LEFT: MENU */}
                <div className="flex items-center pr-2 border-r border-white/5">
                    <button onClick={() => toggleMenu(true)} className="w-10 h-10 flex items-center justify-center bg-white/5 rounded-full hover:bg-white/10 text-white active:scale-95 transition-all">
                        <Menu size={20} strokeWidth={1.5} />
                    </button>
                </div>

                {/* 2. CENTER: TOOLS */}
                <div className="flex items-center gap-2 px-2">
                    <button onClick={() => setBrush(BrushType.NEON)} className={`w-10 h-10 flex items-center justify-center rounded-full transition-all active:scale-95 ${currentBrush === BrushType.NEON ? 'bg-cyan-500 text-white shadow-[0_0_15px_rgba(6,182,212,0.4)]' : 'text-white/30 hover:text-white hover:bg-white/5'}`}>
                        <Sparkles size={18} strokeWidth={2}/>
                    </button>
                    <button onClick={() => setBrush(BrushType.COSMIC)} className={`w-10 h-10 flex items-center justify-center rounded-full transition-all active:scale-95 ${currentBrush === BrushType.COSMIC ? 'bg-purple-500 text-white shadow-[0_0_15px_rgba(168,85,247,0.4)]' : 'text-white/30 hover:text-white hover:bg-white/5'}`}>
                        <Flame size={18} strokeWidth={2}/>
                    </button>
                    
                    {/* Color Trigger */}
                    <button 
                        onClick={() => setShowColorPicker(!showColorPicker)}
                        className="w-10 h-10 rounded-full relative active:scale-95 transition-all hover:bg-white/5 flex items-center justify-center group"
                    >
                        <div className="absolute inset-1.5 rounded-full opacity-60 group-hover:opacity-100 transition-opacity duration-500" style={{backgroundColor: currentColor, filter: 'blur(4px)'}}></div>
                        <div className="absolute inset-2.5 rounded-full border border-white/80" style={{backgroundColor: currentColor}}></div>
                    </button>
                </div>

                {/* 3. RIGHT: ACTIONS */}
                <div className="flex items-center gap-1 pl-2 border-l border-white/5">
                    <button onClick={undo} className="w-10 h-10 flex items-center justify-center text-white/40 hover:text-white hover:bg-white/5 rounded-full active:scale-95 transition-all"><Undo size={18} strokeWidth={1.5} /></button>
                    <button onClick={clearCanvas} className="w-10 h-10 flex items-center justify-center text-white/40 hover:text-red-400 hover:bg-red-500/10 rounded-full active:scale-95 transition-all"><Trash2 size={18} strokeWidth={1.5} /></button>
                    
                    <button 
                        onClick={handleInternalSave} 
                        className={`w-12 h-10 rounded-full flex items-center justify-center transition-all duration-500 active:scale-95 ml-1 ${savedSuccess ? 'bg-green-500 text-white shadow-[0_0_15px_rgba(34,197,94,0.4)]' : 'bg-white/10 text-white hover:bg-white/20'}`}
                    >
                        {savedSuccess ? <Check size={18} strokeWidth={3}/> : <Save size={18} strokeWidth={1.5}/>}
                    </button>
                </div>
            </div>
        </div>
    </div>
  );
};

export default Toolbar;
