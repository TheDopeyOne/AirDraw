
export enum GestureType {
  IDLE = 'IDLE',
  DRAW = 'DRAW', // PINCH
  HOVER = 'HOVER', // OPEN PALM
  ERASE = 'ERASE', // FIST
  GRAB = 'GRAB'
}

export enum BrushType {
  NEON = 'NEON',
  PASTEL = 'PASTEL',
  COSMIC = 'COSMIC',
  RIBBON = 'RIBBON',
  RAINBOW = 'RAINBOW', 
  WIND = 'WIND',       
  MUSIC = 'MUSIC',     
  INFINITE = 'INFINITE',
  CALLIGRAPHY = 'CALLIGRAPHY',
  GALAXY = 'GALAXY',
  MOTION = 'MOTION'
}

export enum SymmetryMode {
  NONE = 'NONE',
  MIRROR = 'MIRROR',
  RADIAL_6 = 'RADIAL_6'
}

export type GameCategory = 'SHAPES' | 'LETTERS' | 'NUMBERS' | 'ICONS' | 'EQUATIONS' | 'COLORS' | 'CREATURES' | 'SYMPHONY' | 'AIR_MASTER' | 'MOTION' | 'SYMMETRY' | 'DUAL' | 'GRAND_TRIAL' | 'NATURE' | 'ORBIT' | 'SHADOW';
export type GameMode = 'CAMPAIGN' | 'FREE_STUDIO';
export type LevelType = 'NORMAL' | 'BOSS' | 'MIRROR' | 'SPEED' | 'RHYTHM' | 'DUAL';

export interface Point {
  x: number;
  y: number;
  pressure?: number;
  speed?: number;
}

export interface InstructionCard {
    title: string;
    text: string;
    ghostDemo: string;
    startButton: string;
}

export interface ChapterIntro {
    title: string;
    description: string;
    demoAnimation: string;
    instructions: string;
    startButton: string;
}

export interface Chapter {
    id: string;
    title: string;
    description: string;
    color: string;
    rewardBrush?: BrushType;
    levels: Level[];
    instructionCard?: InstructionCard;
    chapterIntro?: ChapterIntro; // New comprehensive intro
}

export interface Level {
  id: string;
  chapterId: string;
  category: GameCategory;
  name: string;
  description?: string;
  difficulty: number; // 1-5
  points: Point[]; // The path to trace
  requiredScore: number; // 0-100
  requiredStrokes?: number; // Exact number of strokes required to pass
  type: LevelType;
  order?: number;
  timeLimitSeconds?: number;
  targetType?: string;
  targetData?: any;
  assistMode?: string[];
  specialMechanics?: string[];
  accuracyRequired?: number;
  instructions?: string; // New mandatory field for detailed task instructions
}

export interface SavedArtwork {
  id: string;
  dataUrl: string;
  date: number;
  title: string;
}

export interface Achievement {
    id: string;
    name: string;
    description: string;
    icon: string;
    xpReward: number;
    condition: (stats: UserStats, progress: UserProgress) => boolean;
}

export interface DailyQuest {
    id: string;
    title: string;
    target: number;
    current: number;
    rewardXp: number;
    isCompleted: boolean;
    type: 'DISTANCE' | 'SHAPES' | 'PERFECT' | 'TIME';
}

export interface UserStats {
    totalDistance: number;
    shapesDrawn: number;
    lettersDrawn: number;
    numbersDrawn: number;
    animalsDrawn: number;
    perfectScores: number;
    consecutivePerfects: number;
}

export interface StoryProgress {
  currentChapterId: string;
  currentMissionOrder: number;
  maxChapterId: string;
  completedChapters: string[];
  completedMissions: Record<string, number[]>;
  lastPlayedTimestamp: number;
  hasStarted: boolean;
}

export interface UserProgress {
  xp: number;
  level: number;
  currentStreak: number;
  lastPlayedDate: string | null;
  unlockedAchievements: string[];
  unlockedBrushes: BrushType[];
  unlockedColors: string[];
  completedLevels: Record<string, number>;
  campaignProgress: number;
  story: StoryProgress; 
  stats: UserStats;
  dailyQuests: DailyQuest[];
  lastQuestDate: string | null;
}

export interface Stroke {
  id: string;
  points: Point[];
  color: string;
  brush: BrushType;
  width: number;
  timestamp: number;
  shapeLabel?: string;
  symmetryMode?: SymmetryMode;
}

export interface HandData {
  x: number;
  y: number;
  gesture: GestureType;
  confidence: number;
  velocity: { x: number, y: number };
}
