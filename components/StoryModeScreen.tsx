
import React, { useState } from 'react';
import { useAppStore } from '../store';
import { Play, RotateCcw, BookOpen, Star, Lock, ChevronRight, Zap } from 'lucide-react';
import { Level } from '../types';

const StoryModeScreen: React.FC = () => {
    const { userProgress, continueStory, startNewStory, startLevel, chapters } = useAppStore();
    const [showChapters, setShowChapters] = useState(false);
    const [selectedChapterId, setSelectedChapterId] = useState<string | null>(null);

    const story = userProgress.story;
    
    // Find Next Mission Details for "Continue" button
    const currentChapter = chapters.find(c => c.id === story.currentChapterId);
    const nextMission = currentChapter?.levels.find(l => l.order === story.currentMissionOrder);
    const progressPercent = Math.floor((story.currentMissionOrder - 1) / (currentChapter?.levels.length || 1) * 100);

    const handleNewStory = () => {
        if (story.hasStarted) {
            if (confirm("Starting a new story will reset your current progress. Are you sure?")) {
                startNewStory();
            }
        } else {
            startNewStory();
        }
    };

    if (showChapters) {
        // --- CHAPTER SELECT GRID ---
        return (
            <div className="absolute inset-0 z-40 bg-[#050505] flex flex-col pt-24 px-6 overflow-y-auto">
                <div className="max-w-4xl mx-auto w-full pb-20">
                    <div className="flex items-center gap-4 mb-8">
                         <button 
                            onClick={() => {
                                if (selectedChapterId) setSelectedChapterId(null);
                                else setShowChapters(false);
                            }}
                            className="p-3 bg-white/5 rounded-full hover:bg-white/10 text-white/60 transition-colors"
                        >
                            <ChevronRight size={24} className="rotate-180"/>
                        </button>
                        <h1 className="text-3xl font-thin text-white tracking-tighter">
                            {selectedChapterId ? chapters.find(c => c.id === selectedChapterId)?.title : "CHAPTER SELECT"}
                        </h1>
                    </div>

                    {!selectedChapterId ? (
                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                            {chapters.map((chapter, index) => {
                                // Logic: Chapter is unlocked if it's in completedChapters OR if it is the current maxChapter
                                const isUnlocked = story.completedChapters.includes(chapter.id) || story.maxChapterId === chapter.id || index === 0;
                                const isCompleted = story.completedChapters.includes(chapter.id);
                                
                                return (
                                    <button
                                        key={chapter.id}
                                        disabled={!isUnlocked}
                                        onClick={() => setSelectedChapterId(chapter.id)}
                                        className={`relative group h-48 rounded-3xl border border-white/5 overflow-hidden text-left transition-all duration-300 ${isUnlocked ? 'bg-white/5 hover:scale-[1.02] hover:border-cyan-500/30' : 'bg-black opacity-40 cursor-not-allowed'}`}
                                    >
                                        <div className={`absolute inset-0 bg-gradient-to-br ${isUnlocked ? `from-${chapter.color}-900/20` : 'from-gray-900'} to-transparent opacity-50`}/>
                                        <div className="absolute inset-0 p-6 flex flex-col justify-between">
                                            <div className="flex justify-between items-start">
                                                <span className="text-xs font-bold uppercase tracking-widest text-white/30">Chapter {index + 1}</span>
                                                {isCompleted && <div className="bg-cyan-500/20 text-cyan-400 p-1 rounded-full"><Star size={12} fill="currentColor"/></div>}
                                                {!isUnlocked && <Lock size={16} className="text-white/20"/>}
                                            </div>
                                            <div>
                                                <h3 className={`text-xl font-bold mb-1 ${isUnlocked ? 'text-white' : 'text-white/30'}`}>{chapter.title}</h3>
                                                <p className="text-xs text-white/40 line-clamp-2">{chapter.description}</p>
                                            </div>
                                        </div>
                                    </button>
                                )
                            })}
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 gap-2">
                             {chapters.find(c => c.id === selectedChapterId)?.levels.map((level) => {
                                 const highScore = userProgress.completedLevels[level.id];
                                 return (
                                     <button
                                        key={level.id}
                                        onClick={() => startLevel(level.id)} // Replay mode
                                        className="w-full p-4 rounded-xl bg-white/5 border border-white/5 hover:bg-white/10 flex items-center justify-between group transition-colors"
                                     >
                                         <div className="flex items-center gap-4">
                                             <div className="w-8 h-8 rounded-lg bg-black/20 flex items-center justify-center text-xs font-bold text-white/30">{level.order}</div>
                                             <div className="text-left">
                                                 <div className="text-sm font-bold text-white group-hover:text-cyan-400 transition-colors">{level.name}</div>
                                                 <div className="text-[10px] text-white/40">{level.description}</div>
                                             </div>
                                         </div>
                                         {highScore ? (
                                             <div className="text-amber-400 font-mono text-xs font-bold flex items-center gap-1">
                                                 {highScore}% <Star size={10} fill="currentColor"/>
                                             </div>
                                         ) : (
                                             <div className="px-3 py-1 rounded-full bg-white/5 text-[10px] text-white/30">PLAY</div>
                                         )}
                                     </button>
                                 )
                             })}
                        </div>
                    )}
                </div>
            </div>
        );
    }

    // --- MAIN STORY MENU ---
    return (
        <div className="absolute inset-0 z-40 bg-[#050505] flex items-center justify-center p-6">
            
            {/* Background Ambience */}
            <div className="absolute inset-0 overflow-hidden pointer-events-none">
                 <div className="absolute top-[20%] right-[10%] w-[500px] h-[500px] bg-cyan-900/10 rounded-full blur-[100px] animate-pulse"/>
            </div>

            <div className="max-w-md w-full relative z-10 flex flex-col gap-6">
                
                <div className="text-center mb-8">
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/5 border border-white/10 text-[10px] uppercase tracking-widest text-cyan-400 font-bold mb-4">
                        Campaign Mode
                    </div>
                    <h1 className="text-5xl md:text-6xl font-thin text-white tracking-tighter">STORY</h1>
                </div>

                {/* 1. CONTINUE CARD */}
                <button
                    disabled={!story.hasStarted}
                    onClick={continueStory}
                    className={`group relative w-full h-40 rounded-[2rem] p-1 flex items-center transition-all duration-300 ${!story.hasStarted ? 'opacity-50 grayscale cursor-not-allowed' : 'hover:scale-[1.02] cursor-pointer'}`}
                >
                    <div className="absolute inset-0 bg-gradient-to-r from-cyan-600 to-blue-600 rounded-[2rem] opacity-20 group-hover:opacity-30 transition-opacity"/>
                    <div className="absolute inset-[1px] bg-[#080808] rounded-[calc(2rem-1px)]"/>
                    
                    <div className="relative z-10 flex items-center w-full h-full px-8 gap-6">
                         <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center shadow-[0_0_30px_rgba(6,182,212,0.3)]">
                             <Play size={32} fill="white" className="text-white ml-1"/>
                         </div>
                         <div className="flex-1 text-left">
                             <div className="text-xs font-bold text-cyan-400 uppercase tracking-widest mb-1">
                                 {story.hasStarted ? "Resume Journey" : "No Progress"}
                             </div>
                             {story.hasStarted ? (
                                 <>
                                     <h2 className="text-xl font-bold text-white mb-1">{nextMission?.name || "Next Chapter"}</h2>
                                     <div className="flex items-center gap-2 text-xs text-white/40">
                                         <span>{currentChapter?.title}</span>
                                         <span className="w-1 h-1 rounded-full bg-white/20"/>
                                         <span>{progressPercent}% Complete</span>
                                     </div>
                                 </>
                             ) : (
                                 <h2 className="text-xl font-bold text-white/30">Start a new story</h2>
                             )}
                         </div>
                    </div>
                </button>

                <div className="grid grid-cols-2 gap-4">
                    {/* 2. NEW STORY */}
                    <button 
                        onClick={handleNewStory}
                        className="group relative h-32 rounded-[2rem] bg-[#0A0A0A] border border-white/5 hover:bg-white/5 transition-all overflow-hidden flex flex-col items-center justify-center gap-3"
                    >
                         <RotateCcw size={24} className="text-white/40 group-hover:text-white transition-colors group-hover:rotate-180 duration-500"/>
                         <span className="text-xs font-bold uppercase tracking-widest text-white/40 group-hover:text-white transition-colors">New Story</span>
                    </button>

                    {/* 3. CHAPTER SELECT */}
                    <button 
                        onClick={() => setShowChapters(true)}
                        className="group relative h-32 rounded-[2rem] bg-[#0A0A0A] border border-white/5 hover:bg-white/5 transition-all overflow-hidden flex flex-col items-center justify-center gap-3"
                    >
                         <BookOpen size={24} className="text-white/40 group-hover:text-white transition-colors"/>
                         <span className="text-xs font-bold uppercase tracking-widest text-white/40 group-hover:text-white transition-colors">Chapters</span>
                    </button>
                </div>

            </div>
        </div>
    );
};

export default StoryModeScreen;
