
import React, { useState } from 'react';
import { useAppStore } from '../store';
import { Point, Chapter, BrushType, SymmetryMode } from '../types';
import { 
    Play, Image, Settings, Trophy, ChevronLeft, Hexagon, Type, Hash, Shapes, 
    Map, Compass, Crown, Camera, CameraOff, X, Lock, ChevronDown, ChevronRight, 
    Star, Palette, Sparkles, PenTool, Aperture, Video, Layers, Move, 
    Star as StarIcon, User, TrendingUp, Award, BarChart3, Zap, Flame, Trash2, 
    Home, Calendar, Clock, Ghost, Magnet, Grid, Circle, Hand, RotateCcw, BookOpen
} from 'lucide-react';

// --- SUB-COMPONENTS ---

const ModeCard = ({ title, subtitle, icon: Icon, onClick, colorClass, delay }: any) => (
    <button 
        onClick={onClick} 
        className={`group relative w-full overflow-hidden rounded-[2rem] glass-card p-6 transition-all duration-500 hover:scale-[1.02] active:scale-98 text-left border border-white/5 hover:border-white/20 animate-in slide-in-from-bottom-4 fade-in`}
        style={{ animationDelay: `${delay}ms` }}
    >
        <div className={`absolute top-0 right-0 w-32 h-32 rounded-full blur-[50px] opacity-20 transition-opacity duration-500 group-hover:opacity-40 ${colorClass}`}></div>
        <div className="relative z-10 flex items-start gap-5">
            <div className={`p-4 rounded-2xl bg-white/5 text-white shadow-inner group-hover:bg-white/10 transition-colors`}>
                <Icon size={32} strokeWidth={1.5} />
            </div>
            <div className="flex-1 pt-1">
                <h2 className="text-2xl font-light text-white italic tracking-tighter group-hover:text-cyan-400 transition-colors">{title}</h2>
                <p className="text-xs text-white/40 mt-1 font-light tracking-wide">{subtitle}</p>
            </div>
            <div className="self-center p-2 rounded-full border border-white/10 opacity-0 group-hover:opacity-100 -translate-x-4 group-hover:translate-x-0 transition-all duration-300">
                <ChevronRight size={20} className="text-white/60"/>
            </div>
        </div>
    </button>
);

const ToolGridItem = ({ icon: Icon, label, color, onClick, active }: any) => (
    <button 
        onClick={onClick}
        className={`flex flex-col items-center gap-3 p-4 rounded-2xl border transition-all duration-300 ${active ? 'bg-white/10 border-white/20 shadow-lg scale-105' : 'bg-white/5 border-transparent hover:bg-white/10 hover:border-white/10'}`}
    >
        <div className={`p-3 rounded-full transition-colors ${active ? `bg-${color}-500 text-white shadow-[0_0_15px_rgba(255,255,255,0.3)]` : `bg-white/5 text-${color}-400`}`}>
            <Icon size={20} />
        </div>
        <span className={`text-[10px] font-bold uppercase tracking-wider ${active ? 'text-white' : 'text-white/50'}`}>{label}</span>
    </button>
)

const ModeSelectionScreen = () => {
    const { setGameMode } = useAppStore();
    return (
        <div className="space-y-3">
             <ModeCard 
                 title="Story Mode" 
                 subtitle="Master the elements" 
                 icon={Compass} 
                 colorClass="bg-cyan-500" 
                 delay={100}
                 onClick={() => { setGameMode('CAMPAIGN'); }} 
             />
             <ModeCard 
                 title="Free Studio" 
                 subtitle="Create without limits" 
                 icon={Sparkles} 
                 colorClass="bg-purple-500" 
                 delay={200}
                 onClick={() => { setGameMode('FREE_STUDIO'); }} 
             />
        </div>
    );
};

const SideMenu: React.FC = () => {
  const { 
    isMenuOpen, toggleMenu, activeTab, setTab, 
    userProgress, savedArtworks, gameMode, setGameMode,
    isCameraVisible, toggleCamera, chapters, getAllAchievements,
    isSnapToStart, toggleSnapToStart, setBrush, setSymmetry, setARMode, clearCanvas,
    isSwipeToClearEnabled, toggleSwipeToClear,
    continueStory, startNewStory, startLevel, activeLevel,
    currentBrush, symmetryMode
  } = useAppStore();

  // Internal Navigation State for Story Mode within Side Menu
  const [storyView, setStoryView] = useState<'MENU' | 'CHAPTERS'>('MENU');
  const [expandedChapterId, setExpandedChapterId] = useState<string | null>(null);

  const achievements = getAllAchievements();
  const nextLevelXp = 20 * Math.pow(userProgress.level, 2); 
  const progressPercent = Math.min(100, (userProgress.xp / nextLevelXp) * 100);

  const story = userProgress.story;
  const currentChapter = chapters.find(c => c.id === story.currentChapterId);
  const nextMission = currentChapter?.levels.find(l => l.order === story.currentMissionOrder);
  const storyProgressPercent = Math.floor((story.currentMissionOrder - 1) / (currentChapter?.levels.length || 1) * 100);

  // --- NAVIGATION HANDLERS ---
  const handleBackToHome = () => {
      // If we are deep in chapter select, go back to Story Menu
      if (storyView === 'CHAPTERS') {
          setStoryView('MENU');
          return;
      }
      // Otherwise leave game mode
      setGameMode(null);
  };

  const handleTabChange = (tab: 'PLAY' | 'GALLERY' | 'BADGES') => {
      setTab(tab);
  };

  const handleNewStory = () => {
      if (story.hasStarted) {
          if (confirm("Starting a new story will reset your current progress. Are you sure?")) {
              startNewStory();
              toggleMenu(false);
          }
      } else {
          startNewStory();
          toggleMenu(false);
      }
  };

  const handleContinue = () => {
      continueStory();
      toggleMenu(false);
  };

  const handleStartLevel = (id: string) => {
      startLevel(id);
      toggleMenu(false);
  };

  return (
    <>
      {/* Backdrop */}
      <div 
        className={`fixed inset-0 z-40 bg-[#050505]/60 backdrop-blur-md transition-opacity duration-700 ${isMenuOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'}`} 
        onClick={() => toggleMenu(false)}
      />

      {/* Main Panel */}
      <div className={`fixed top-4 bottom-4 left-4 z-50 w-[90vw] sm:w-[420px] glass-premium rounded-[2.5rem] flex flex-col transition-transform duration-500 cubic-bezier(0.16, 1, 0.3, 1) shadow-[0_0_80px_rgba(0,0,0,0.6)] overflow-hidden border border-white/10 ${isMenuOpen ? 'translate-x-0' : '-translate-x-[120%]'}`}>
        
        {/* --- 1. DYNAMIC HEADER --- */}
        <div className="p-6 pb-2 shrink-0 z-20 bg-gradient-to-b from-[#050505]/80 to-transparent">
            <div className="flex items-center justify-between mb-4">
                
                {/* Left Side: Brand or Back Button */}
                {activeTab === 'PLAY' && gameMode ? (
                    <button 
                        onClick={handleBackToHome}
                        className="flex items-center gap-2 text-white/60 hover:text-white transition-colors group px-2 py-1 -ml-2 rounded-lg hover:bg-white/5"
                    >
                        <div className="p-1.5 rounded-full bg-white/10 group-hover:bg-white/20 transition-colors">
                            <ChevronLeft size={16} />
                        </div>
                        <span className="text-xs font-bold uppercase tracking-widest">
                            {storyView === 'CHAPTERS' ? 'Menu' : 'Home'}
                        </span>
                    </button>
                ) : (
                    <div className="flex items-center gap-3">
                         <div className="w-8 h-8 bg-cyan-500 rounded-lg flex items-center justify-center text-black font-black italic">A</div>
                         <span className="text-lg font-bold tracking-tighter text-white">AIR <span className="font-light text-white/50">DRAW</span></span>
                    </div>
                )}

                {/* Right Side: Close Button & Camera Toggle */}
                <div className="flex items-center gap-2">
                    <button 
                        onClick={toggleCamera}
                        className={`p-2.5 rounded-full transition-all active:scale-95 border border-white/5 group ${isCameraVisible ? 'bg-cyan-500/20 text-cyan-400' : 'bg-white/5 text-white/30'}`}
                        title="Toggle Camera"
                    >
                         {isCameraVisible ? <Camera size={18} /> : <CameraOff size={18} />}
                    </button>
                    <button onClick={() => toggleMenu(false)} className="p-2.5 bg-white/5 hover:bg-white/10 hover:text-red-400 rounded-full transition-all active:scale-95 border border-white/5 group">
                        <X className="text-white/40 group-hover:text-current transition-colors" size={18} />
                    </button>
                </div>
            </div>

            {/* Contextual Sub-Header */}
            {activeTab === 'PLAY' && !gameMode && (
                <div className="flex items-center justify-between px-1">
                    <div className="flex items-center gap-2">
                        <div className="px-2 py-0.5 rounded-full bg-white/5 border border-white/10 text-[10px] font-bold text-cyan-400 flex items-center gap-1">
                            <Zap size={10} fill="currentColor"/> LEVEL {userProgress.level}
                        </div>
                        <span className="text-[10px] text-white/30">{userProgress.xp} XP</span>
                    </div>
                </div>
            )}
            
            {activeTab === 'PLAY' && gameMode === 'CAMPAIGN' && (
                <div className="animate-in fade-in slide-in-from-left-4 duration-500">
                    <h1 className="text-2xl font-light text-white italic tracking-tight">
                        {storyView === 'CHAPTERS' ? 'Chapters' : 'Story Mode'}
                    </h1>
                    
                    {/* Assist Mode Toggle Inline (Only show on Menu view or if playing) */}
                    {storyView === 'MENU' && (
                        <div className="mt-4 flex items-center justify-between p-3 rounded-xl bg-white/5 border border-white/5">
                            <div className="flex items-center gap-3">
                                <div className={`p-2 rounded-full ${isSnapToStart ? 'bg-green-500/20 text-green-400' : 'bg-white/5 text-white/30'}`}>
                                    <Magnet size={16} />
                                </div>
                                <div>
                                    <div className="text-xs font-bold text-white">Smart Assist</div>
                                    <div className="text-[9px] text-white/40">Snap cursor to start</div>
                                </div>
                            </div>
                            <button 
                                onClick={toggleSnapToStart}
                                className={`w-10 h-5 rounded-full relative transition-colors duration-300 ${isSnapToStart ? 'bg-green-500' : 'bg-white/10'}`}
                            >
                                <div className={`absolute top-1 bottom-1 w-3 h-3 bg-white rounded-full shadow-md transition-all duration-300 ${isSnapToStart ? 'left-6' : 'left-1'}`} />
                            </button>
                        </div>
                    )}
                </div>
            )}

            {activeTab === 'PLAY' && gameMode === 'FREE_STUDIO' && (
                 <div className="animate-in fade-in slide-in-from-left-4 duration-500">
                    <h1 className="text-2xl font-light text-white italic tracking-tight">Free Studio</h1>
                    <p className="text-xs text-white/40">Select a tool to begin</p>
                </div>
            )}
            
            {activeTab === 'GALLERY' && <h1 className="text-2xl font-light text-white italic tracking-tight animate-in fade-in">My Gallery</h1>}
            {activeTab === 'BADGES' && <h1 className="text-2xl font-light text-white italic tracking-tight animate-in fade-in">Profile</h1>}

        </div>

        {/* --- 2. SCROLLABLE CONTENT --- */}
        <div className="flex-1 overflow-y-auto custom-scrollbar px-6 pb-6 space-y-6">
            
            {/* PLAY TAB CONTENT */}
            {activeTab === 'PLAY' && (
                <>
                    {/* Mode Selection (Home) */}
                    {!gameMode && (
                        <div className="space-y-4 pt-2">
                             <div className="p-5 rounded-3xl bg-gradient-to-br from-indigo-600/20 to-purple-800/20 border border-indigo-500/30 relative overflow-hidden">
                                <div className="relative z-10">
                                    <div className="flex items-center gap-2 mb-2 text-indigo-300 text-[10px] font-bold uppercase tracking-widest"><Calendar size={12}/> Weekly Challenge</div>
                                    <h3 className="text-xl font-bold text-white mb-1">Neon Drift</h3>
                                    <p className="text-xs text-white/60 mb-3">Draw high-speed curves with the new Motion Brush.</p>
                                    <button className="px-4 py-2 bg-white text-black rounded-lg text-xs font-bold hover:scale-105 transition-transform">Play Now</button>
                                </div>
                                <div className="absolute -right-4 -bottom-4 text-indigo-500/20 rotate-12"><Trophy size={100}/></div>
                             </div>

                             <ModeSelectionScreen />
                        </div>
                    )}

                    {/* Story Mode Logic */}
                    {gameMode === 'CAMPAIGN' && (
                        <>
                            {storyView === 'MENU' ? (
                                <div className="space-y-4 animate-in fade-in slide-in-from-right-4 duration-300">
                                    {/* 1. Continue Card */}
                                    <button
                                        disabled={!story.hasStarted}
                                        onClick={handleContinue}
                                        className={`group relative w-full h-32 rounded-[2rem] p-1 flex items-center transition-all duration-300 ${!story.hasStarted ? 'opacity-50 grayscale cursor-not-allowed' : 'hover:scale-[1.02] cursor-pointer'}`}
                                    >
                                        <div className="absolute inset-0 bg-gradient-to-r from-cyan-600 to-blue-600 rounded-[2rem] opacity-20 group-hover:opacity-30 transition-opacity"/>
                                        <div className="absolute inset-[1px] bg-[#080808] rounded-[calc(2rem-1px)]"/>
                                        
                                        <div className="relative z-10 flex items-center w-full h-full px-6 gap-4">
                                            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center shadow-[0_0_30px_rgba(6,182,212,0.3)] shrink-0">
                                                <Play size={24} fill="white" className="text-white ml-1"/>
                                            </div>
                                            <div className="flex-1 text-left">
                                                <div className="text-[10px] font-bold text-cyan-400 uppercase tracking-widest mb-1">
                                                    {story.hasStarted ? "Resume" : "Start Here"}
                                                </div>
                                                {story.hasStarted ? (
                                                    <>
                                                        <h2 className="text-lg font-bold text-white mb-1 truncate">{nextMission?.name || "Next Chapter"}</h2>
                                                        <div className="flex items-center gap-2 text-[10px] text-white/40">
                                                            <span className="truncate max-w-[100px]">{currentChapter?.title}</span>
                                                            <span className="w-1 h-1 rounded-full bg-white/20"/>
                                                            <span>{storyProgressPercent}%</span>
                                                        </div>
                                                    </>
                                                ) : (
                                                    <h2 className="text-base font-bold text-white/50">No progress yet</h2>
                                                )}
                                            </div>
                                        </div>
                                    </button>

                                    <div className="grid grid-cols-2 gap-3">
                                        {/* 2. New Story */}
                                        <button 
                                            onClick={handleNewStory}
                                            className="group h-24 rounded-3xl bg-[#0A0A0A] border border-white/5 hover:bg-white/5 transition-all flex flex-col items-center justify-center gap-2"
                                        >
                                            <RotateCcw size={20} className="text-white/40 group-hover:text-white transition-colors group-hover:rotate-180 duration-500"/>
                                            <span className="text-[10px] font-bold uppercase tracking-widest text-white/40 group-hover:text-white transition-colors">New Story</span>
                                        </button>

                                        {/* 3. Chapter Select */}
                                        <button 
                                            onClick={() => setStoryView('CHAPTERS')}
                                            className="group h-24 rounded-3xl bg-[#0A0A0A] border border-white/5 hover:bg-white/5 transition-all flex flex-col items-center justify-center gap-2"
                                        >
                                            <BookOpen size={20} className="text-white/40 group-hover:text-white transition-colors"/>
                                            <span className="text-[10px] font-bold uppercase tracking-widest text-white/40 group-hover:text-white transition-colors">Chapters</span>
                                        </button>
                                    </div>

                                    {/* Daily Quests Mini */}
                                    <div className="pt-4 border-t border-white/10">
                                        <h3 className="text-white/40 text-[10px] font-bold tracking-[0.2em] uppercase mb-3">Today's Goals</h3>
                                        <div className="space-y-2">
                                            {userProgress.dailyQuests.map((quest) => (
                                                <div key={quest.id} className="p-3 rounded-xl bg-white/5 border border-white/5 flex items-center gap-3">
                                                    <div className={`w-8 h-8 rounded-full flex items-center justify-center text-[10px] font-bold ${quest.isCompleted ? 'bg-green-500/20 text-green-400' : 'bg-white/5 text-white/30'}`}>
                                                        {quest.isCompleted ? <CheckIcon/> : (quest.type === 'DISTANCE' ? 'dst' : 'shp')}
                                                    </div>
                                                    <div className="flex-1">
                                                        <div className="flex justify-between mb-1">
                                                            <span className="text-xs font-bold text-white/80">{quest.title}</span>
                                                            <span className="text-[10px] text-amber-400">+{quest.rewardXp} XP</span>
                                                        </div>
                                                        <div className="h-1 w-full bg-white/5 rounded-full overflow-hidden">
                                                            <div className="h-full bg-cyan-500" style={{width: `${Math.min(100, (quest.current / quest.target) * 100)}%`}}></div>
                                                        </div>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            ) : (
                                // --- CHAPTERS VIEW ---
                                <div className="space-y-3 animate-in fade-in slide-in-from-right-4 duration-300">
                                    {chapters.map((chapter, index) => {
                                        const isUnlocked = story.completedChapters.includes(chapter.id) || story.maxChapterId === chapter.id || index === 0;
                                        const isCompleted = story.completedChapters.includes(chapter.id);
                                        const isExpanded = expandedChapterId === chapter.id;

                                        return (
                                            <div key={chapter.id} className={`rounded-2xl border transition-all duration-300 overflow-hidden ${isExpanded ? 'bg-white/5 border-white/10' : 'bg-transparent border-white/5'}`}>
                                                <button
                                                    disabled={!isUnlocked}
                                                    onClick={() => setExpandedChapterId(isExpanded ? null : chapter.id)}
                                                    className={`w-full p-4 flex items-center justify-between text-left ${!isUnlocked && 'opacity-40 cursor-not-allowed'}`}
                                                >
                                                    <div className="flex items-center gap-3">
                                                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-lg ${isUnlocked ? `bg-${chapter.color}-500/20 text-${chapter.color}-400` : 'bg-white/5 text-white/20'}`}>
                                                            {isUnlocked ? (isExpanded ? <ChevronDown size={18}/> : <ChevronRight size={18}/>) : <Lock size={16}/>}
                                                        </div>
                                                        <div>
                                                            <div className="text-[10px] font-bold text-white/40 uppercase tracking-wider">Chapter {index + 1}</div>
                                                            <div className="text-sm font-bold text-white">{chapter.title}</div>
                                                        </div>
                                                    </div>
                                                    {isCompleted && <div className="text-cyan-400"><Star size={14} fill="currentColor"/></div>}
                                                </button>

                                                {/* Levels Dropdown */}
                                                {isExpanded && (
                                                    <div className="px-2 pb-2 space-y-1">
                                                        {chapter.levels.map(level => {
                                                            const highScore = userProgress.completedLevels[level.id];
                                                            const isLevelUnlocked = true; // Simplified: in replay mode all levels in unlocked chapters are visible 
                                                            
                                                            return (
                                                                <button
                                                                    key={level.id}
                                                                    onClick={() => handleStartLevel(level.id)}
                                                                    className="w-full p-3 rounded-xl hover:bg-white/5 flex items-center justify-between group transition-colors"
                                                                >
                                                                    <div className="flex items-center gap-3">
                                                                        <span className="text-xs font-mono text-white/30 w-4">{level.order}</span>
                                                                        <div className="text-left">
                                                                            <div className="text-xs font-bold text-white group-hover:text-cyan-400 transition-colors">{level.name}</div>
                                                                        </div>
                                                                    </div>
                                                                    {highScore ? (
                                                                        <div className="text-[10px] font-mono text-amber-400 flex items-center gap-1">{highScore}%</div>
                                                                    ) : (
                                                                        <div className="w-2 h-2 rounded-full bg-white/10 group-hover:bg-cyan-400 transition-colors"></div>
                                                                    )}
                                                                </button>
                                                            )
                                                        })}
                                                    </div>
                                                )}
                                            </div>
                                        )
                                    })}
                                </div>
                            )}
                        </>
                    )}

                    {/* Free Studio Content */}
                    {gameMode === 'FREE_STUDIO' && (
                        <div className="space-y-6">
                            <div className="grid grid-cols-2 gap-3">
                                <ToolGridItem 
                                    icon={Sparkles} 
                                    label="Neon" 
                                    color="cyan" 
                                    onClick={() => {
                                        setBrush(BrushType.NEON); 
                                        setSymmetry(SymmetryMode.NONE); // Reset symmetry
                                        toggleMenu(false);
                                    }} 
                                    active={currentBrush === BrushType.NEON && symmetryMode === SymmetryMode.NONE} 
                                />
                                <ToolGridItem 
                                    icon={PenTool} 
                                    label="Ink" 
                                    color="purple" 
                                    onClick={() => {
                                        setBrush(BrushType.CALLIGRAPHY); 
                                        setSymmetry(SymmetryMode.NONE); // Reset symmetry
                                        toggleMenu(false);
                                    }} 
                                    active={currentBrush === BrushType.CALLIGRAPHY && symmetryMode === SymmetryMode.NONE} 
                                />
                                <ToolGridItem 
                                    icon={StarIcon} 
                                    label="Galaxy" 
                                    color="blue" 
                                    onClick={() => {
                                        setBrush(BrushType.GALAXY); 
                                        setSymmetry(SymmetryMode.NONE); // Reset symmetry
                                        toggleMenu(false);
                                    }} 
                                    active={currentBrush === BrushType.GALAXY && symmetryMode === SymmetryMode.NONE} 
                                />
                                <ToolGridItem 
                                    icon={Move} 
                                    label="Motion" 
                                    color="red" 
                                    onClick={() => {
                                        setBrush(BrushType.MOTION); 
                                        setSymmetry(SymmetryMode.NONE); // Reset symmetry
                                        toggleMenu(false);
                                    }} 
                                    active={currentBrush === BrushType.MOTION && symmetryMode === SymmetryMode.NONE} 
                                />
                                <ToolGridItem 
                                    icon={Palette} 
                                    label="Color" 
                                    color="yellow" 
                                    onClick={() => {
                                        setBrush(BrushType.RAINBOW); 
                                        setSymmetry(SymmetryMode.NONE); // Reset symmetry
                                        toggleMenu(false);
                                    }} 
                                    active={currentBrush === BrushType.RAINBOW && symmetryMode === SymmetryMode.NONE} 
                                />
                                <ToolGridItem 
                                    icon={Aperture} 
                                    label="Symmetry" 
                                    color="orange" 
                                    onClick={() => {
                                        setBrush(BrushType.NEON); 
                                        setSymmetry(SymmetryMode.RADIAL_6); 
                                        toggleMenu(false);
                                    }} 
                                    active={symmetryMode === SymmetryMode.RADIAL_6} 
                                />
                                <ToolGridItem 
                                    icon={Layers} 
                                    label="Mirror" 
                                    color="pink" 
                                    onClick={() => {
                                        setBrush(BrushType.NEON); 
                                        setSymmetry(SymmetryMode.MIRROR); 
                                        toggleMenu(false);
                                    }} 
                                    active={symmetryMode === SymmetryMode.MIRROR} 
                                />
                                <ToolGridItem 
                                    icon={Camera} 
                                    label="AR Mode" 
                                    color="green" 
                                    onClick={() => {
                                        setBrush(BrushType.NEON); 
                                        setSymmetry(SymmetryMode.NONE); // Reset for AR
                                        setARMode(true); 
                                        useAppStore.getState().setCameraReady(true); 
                                        toggleMenu(false);
                                    }} 
                                    active={false} 
                                />
                            </div>
                            
                            <button onClick={() => {clearCanvas(); toggleMenu(false);}} className="w-full py-4 rounded-2xl border border-red-500/30 bg-red-500/10 text-red-400 font-bold hover:bg-red-500/20 flex items-center justify-center gap-2 transition-all">
                                <Trash2 size={18} /> CLEAR CANVAS
                            </button>
                        </div>
                    )}
                </>
            )}

            {/* GALLERY TAB CONTENT */}
            {activeTab === 'GALLERY' && (
                <div className="grid grid-cols-2 gap-3">
                    {savedArtworks.length === 0 ? (
                        <div className="col-span-2 py-32 flex flex-col items-center justify-center gap-4 opacity-40">
                            <Image size={48} strokeWidth={1}/>
                            <p className="text-xs uppercase tracking-widest">No Artworks Yet</p>
                        </div>
                    ) : (
                        savedArtworks.map((art) => (
                            <div key={art.id} className="aspect-square bg-black border border-white/10 rounded-2xl overflow-hidden relative group">
                                <img src={art.dataUrl} alt={art.title} className="w-full h-full object-cover opacity-80 group-hover:opacity-100 transition-opacity duration-500" />
                                <div className="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent opacity-0 group-hover:opacity-100 transition-opacity p-3 flex flex-col justify-end">
                                    <span className="text-[10px] font-bold text-white uppercase">{art.title}</span>
                                    <span className="text-[9px] text-white/50">{new Date(art.date).toLocaleDateString()}</span>
                                </div>
                            </div>
                        ))
                    )}
                </div>
            )}

            {/* PROFILE TAB CONTENT */}
            {activeTab === 'BADGES' && (
                <div className="space-y-6">
                     {/* Big Stats Card */}
                     <div className="p-6 rounded-3xl bg-gradient-to-br from-gray-900 to-gray-800 border border-white/10 relative overflow-hidden">
                        <div className="relative z-10 flex flex-col items-center">
                             <div className="w-20 h-20 rounded-3xl bg-gradient-to-br from-cyan-400 to-blue-600 flex items-center justify-center text-3xl font-black text-white shadow-2xl mb-4">
                                 {userProgress.level}
                             </div>
                             <h2 className="text-xl font-bold text-white">Apprentice Artist</h2>
                             <div className="text-sm text-white/50 mb-4">Level {userProgress.level}</div>
                             
                             <div className="w-full h-3 bg-black/40 rounded-full overflow-hidden border border-white/5">
                                 <div className="h-full bg-gradient-to-r from-cyan-400 to-blue-500" style={{width: `${progressPercent}%`}}></div>
                             </div>
                             <div className="flex justify-between w-full mt-2 text-[10px] text-white/30 font-bold uppercase tracking-widest">
                                 <span>{userProgress.xp} XP</span>
                                 <span>{Math.floor(nextLevelXp)} XP</span>
                             </div>
                        </div>
                     </div>

                     <div className="grid grid-cols-2 gap-3">
                        <div className="p-4 bg-white/5 rounded-2xl border border-white/5">
                            <div className="text-white/40 text-[10px] font-bold uppercase mb-1 flex items-center gap-1"><Flame size={10}/> Streak</div>
                            <div className="text-2xl font-bold text-white">{userProgress.currentStreak} <span className="text-sm font-normal text-white/30">Days</span></div>
                        </div>
                        <div className="p-4 bg-white/5 rounded-2xl border border-white/5">
                            <div className="text-white/40 text-[10px] font-bold uppercase mb-1 flex items-center gap-1"><TrendingUp size={10}/> Distance</div>
                            <div className="text-2xl font-bold text-white">{Math.floor(userProgress.stats.totalDistance)} <span className="text-sm font-normal text-white/30">m</span></div>
                        </div>
                     </div>

                     <div>
                         <h3 className="text-white/40 text-[10px] font-bold tracking-[0.2em] uppercase mb-4 flex items-center gap-2">Achievements</h3>
                         <div className="space-y-2">
                             {achievements.map((ach) => {
                                 const isUnlocked = userProgress.unlockedAchievements.includes(ach.id);
                                 return (
                                     <div key={ach.id} className={`p-4 rounded-2xl border flex items-center gap-4 ${isUnlocked ? 'bg-amber-500/5 border-amber-500/20' : 'bg-transparent border-white/5 opacity-50'}`}>
                                         <div className={`w-10 h-10 rounded-full flex items-center justify-center text-lg ${isUnlocked ? 'bg-amber-500/20 text-amber-400' : 'bg-white/5 grayscale'}`}>
                                             {ach.icon}
                                         </div>
                                         <div>
                                             <h4 className={`font-bold text-sm ${isUnlocked ? 'text-amber-100' : 'text-white/40'}`}>{ach.name}</h4>
                                             <p className="text-[10px] text-white/40">{ach.description}</p>
                                         </div>
                                     </div>
                                 )
                             })}
                         </div>
                     </div>
                     
                     {/* SETTINGS GROUP */}
                     <div className="space-y-3">
                        <h3 className="text-white/40 text-[10px] font-bold tracking-[0.2em] uppercase mb-2">Settings</h3>
                        
                        {/* Swipe to Clear Toggle */}
                        <div className="p-4 rounded-2xl bg-white/5 border border-white/5 flex items-center justify-between">
                             <div className="flex items-center gap-3">
                                 <div className="p-2 bg-white/5 rounded-full text-white/50"><Hand size={18}/></div>
                                 <div>
                                    <span className="text-sm font-bold text-white/80 block">Swipe to Clear</span>
                                    <span className="text-[10px] text-white/40">Quickly clear canvas with left swipe</span>
                                 </div>
                             </div>
                             <button 
                                onClick={toggleSwipeToClear}
                                className={`w-12 h-6 rounded-full relative transition-colors duration-300 ${isSwipeToClearEnabled ? 'bg-cyan-500' : 'bg-white/10'}`}
                            >
                                <div className={`absolute top-1 bottom-1 w-4 h-4 bg-white rounded-full shadow-md transition-all duration-300 ${isSwipeToClearEnabled ? 'left-7' : 'left-1'}`} />
                            </button>
                         </div>
                     </div>
                </div>
            )}
        </div>

        {/* --- 3. BOTTOM TAB BAR --- */}
        <div className="shrink-0 p-4 pt-2 bg-gradient-to-t from-[#050505] via-[#050505] to-transparent z-20">
             <div className="glass-card rounded-2xl p-1 flex relative">
                 <TabItem 
                    icon={Grid} 
                    label="Explore" 
                    isActive={activeTab === 'PLAY'} 
                    onClick={() => handleTabChange('PLAY')} 
                 />
                 <TabItem 
                    icon={Image} 
                    label="Gallery" 
                    isActive={activeTab === 'GALLERY'} 
                    onClick={() => handleTabChange('GALLERY')} 
                 />
                 <TabItem 
                    icon={User} 
                    label="Profile" 
                    isActive={activeTab === 'BADGES'} 
                    onClick={() => handleTabChange('BADGES')} 
                 />
             </div>
        </div>

      </div>
    </>
  );
};

const TabItem = ({ icon: Icon, label, isActive, onClick }: any) => (
    <button 
        onClick={onClick} 
        className={`flex-1 flex flex-col items-center justify-center gap-1 py-3 rounded-xl transition-all duration-300 ${isActive ? 'bg-white/10 text-white shadow-inner' : 'text-white/40 hover:text-white hover:bg-white/5'}`}
    >
        <Icon size={20} strokeWidth={isActive ? 2.5 : 1.5} className={`transition-transform duration-300 ${isActive ? 'scale-110' : ''}`}/>
        <span className="text-[9px] font-bold tracking-wide">{label}</span>
    </button>
);

const CheckIcon = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" className="w-3 h-3"><polyline points="20 6 9 17 4 12"></polyline></svg>;

export default SideMenu;
