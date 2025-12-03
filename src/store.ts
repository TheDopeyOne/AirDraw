
import { create } from 'zustand';
import { BrushType, GestureType, Stroke, Level, UserProgress, GameCategory, SavedArtwork, Point, GameMode, Achievement, Chapter, SymmetryMode, UserStats, DailyQuest, StoryProgress } from './types';
import { distance } from './utils/math';

// --- CONSTANTS & ASSETS ---

const DEFAULT_COLORS = ['#00F0FF', '#7000FF', '#FF0055', '#FFE600', '#00FF99', '#FFFFFF'];
const PASTEL_COLORS = ['#FFB3BA', '#FFDFBA', '#FFFFBA', '#BAFFC9', '#BAE1FF', '#E6E6FA']; // Unlock Day 3

const ACHIEVEMENTS: Achievement[] = [
    { id: 'shape_master', name: 'Shape Master', icon: '📐', description: 'Draw 50 shapes.', xpReward: 500, condition: (s) => s.shapesDrawn >= 50 },
    { id: 'letter_artist', name: 'Letter Artist', icon: '✍️', description: 'Draw 50 letters.', xpReward: 500, condition: (s) => s.lettersDrawn >= 50 },
    { id: 'number_ninja', name: 'Number Ninja', icon: '🔢', description: 'Draw 50 numbers.', xpReward: 500, condition: (s) => s.numbersDrawn >= 50 },
    { id: 'marathon', name: 'Marathon', icon: '🏃', description: 'Draw 1000m of lines.', xpReward: 1000, condition: (s) => s.totalDistance >= 1000 },
    { id: 'perfectionist', name: 'Perfectionist', icon: '🎯', description: 'Get 10 Perfect Scores (95%+).', xpReward: 1000, condition: (s) => s.perfectScores >= 10 },
    { id: 'combo_king', name: 'Combo King', icon: '🔥', description: 'Reach a x3 Combo (3 perfect levels in a row).', xpReward: 300, condition: (s) => s.consecutivePerfects >= 3 },
    { id: 'creature_tamer', name: 'Creature Tamer', icon: '🐉', description: 'Draw 20 animals/icons.', xpReward: 600, condition: (s) => s.animalsDrawn >= 20 },
    { id: 'streak_week', name: 'Dedicated', icon: '📅', description: 'Reach a 7-day streak.', xpReward: 2000, condition: (_, p) => p.currentStreak >= 7 },
];

const normalizeShape = (points: number[][]): Point[] => points.map(p => ({ x: p[0], y: p[1] }));

// --- MATH HELPERS FOR SHAPES ---

const generateCircle = (res: number = 60) => {
    return normalizeShape([...Array(res)].map((_, i) => [0.5 + 0.3 * Math.cos(i/res * Math.PI*2), 0.5 + 0.3 * Math.sin(i/res * Math.PI*2)]));
};

const generateRoundedTriangle = () => {
    const pts = [];
    for(let i=0; i<=60; i++) {
        const t = (i/60) * Math.PI * 2;
        // Superellipse-like triangle
        const r = 0.3 + 0.05 * Math.sin(3 * t + Math.PI/2); 
        pts.push([0.5 + r * Math.cos(t - Math.PI/2), 0.55 + r * Math.sin(t - Math.PI/2)]);
    }
    return normalizeShape(pts);
};

const generateSineWave = (cycles: number) => {
    const pts = [];
    for(let i=0; i<=50; i++) {
        const x = 0.15 + (i/50) * 0.7;
        const y = 0.5 + 0.15 * Math.sin((i/50) * Math.PI * 2 * cycles);
        pts.push([x, y]);
    }
    return normalizeShape(pts);
};

const generateSpiral = (turns: number) => {
    const pts = [];
    for(let i=0; i<=100; i++) {
        const t = (i/100) * Math.PI * 2 * turns;
        const r = 0.05 + (0.35 * (i/100)); // Outward
        pts.push([0.5 + r * Math.cos(t), 0.5 + r * Math.sin(t)]);
    }
    return normalizeShape(pts);
};

const generateInfinity = () => {
    const pts = [];
    for(let i=0; i<=80; i++) {
        const t = (i/80) * Math.PI * 2;
        const scale = 0.3;
        const x = 0.5 + (scale * Math.cos(t)) / (1 + Math.sin(t)*Math.sin(t));
        const y = 0.5 + (scale * Math.sin(t) * Math.cos(t)) / (1 + Math.sin(t)*Math.sin(t));
        pts.push([x, y]);
    }
    return normalizeShape(pts);
};

const generateFlower = (petals: number) => {
    const pts = [];
    for(let i=0; i<=100; i++) {
        const t = (i/100) * Math.PI * 2;
        const r = 0.3 * Math.cos(petals/2 * t);
        // Offset to center
        pts.push([0.5 + r * Math.cos(t), 0.5 + r * Math.sin(t)]);
    }
    return normalizeShape(pts);
};

const generateRibbon = () => {
    const pts = [];
    for(let i=0; i<=80; i++) {
       const t = (i/80) * Math.PI * 2;
       // Parametric loop
       const x = 0.5 + 0.3 * Math.sin(t);
       const y = 0.5 + 0.2 * Math.sin(2 * t);
       pts.push([x, y]);
    }
    return normalizeShape(pts);
};

const generatePulseCombo = () => {
    // 3 small shapes in a row (e.g., 3 circles) but as one path for simplicity in tracing
    const pts = [];
    const centers = [0.25, 0.5, 0.75];
    centers.forEach(cx => {
        for(let i=0; i<=20; i++) {
             const t = (i/20) * Math.PI * 2;
             pts.push([cx + 0.08 * Math.cos(t), 0.5 + 0.08 * Math.sin(t)]);
        }
        // Bridge to next
    });
    return normalizeShape(pts); 
};

const generateLightCoreBoss = () => {
    // A complex Lissajous knot
    const pts = [];
    for(let i=0; i<=150; i++) {
        const t = (i/150) * Math.PI * 2;
        const x = 0.5 + 0.35 * Math.sin(3 * t);
        const y = 0.5 + 0.35 * Math.sin(2 * t);
        pts.push([x, y]);
    }
    return normalizeShape(pts);
};

// --- SYMPHONY GENERATORS (CHAPTER 6) ---

const genBasicPulse = () => {
    const pts = [];
    // Flat line with a bump in middle
    for(let i=0; i<=60; i++) {
        const x = 0.1 + (i/60)*0.8;
        let y = 0.5;
        // Bump at 0.5
        const d = Math.abs(x - 0.5);
        if(d < 0.1) {
            y = 0.5 - 0.3 * Math.cos(d * Math.PI * 5); // Spike up
        }
        pts.push([x, y]);
    }
    return normalizeShape(pts);
};

const genDoublePeak = () => {
    const pts = [];
    for(let i=0; i<=80; i++) {
        const x = 0.1 + (i/80)*0.8;
        let y = 0.5;
        // Peaks at 0.3 and 0.7
        if (Math.abs(x - 0.35) < 0.1) y = 0.5 - 0.25 * Math.cos((x-0.35) * Math.PI * 5);
        if (Math.abs(x - 0.65) < 0.1) y = 0.5 - 0.25 * Math.cos((x-0.65) * Math.PI * 5);
        pts.push([x, y]);
    }
    return normalizeShape(pts);
};

const genFreqSweep = () => {
    const pts = [];
    for(let i=0; i<=100; i++) {
        const t = i/100;
        const x = 0.1 + t*0.8;
        // Freq increases with t
        const freq = 2 + t * 8;
        const y = 0.5 + 0.2 * Math.sin(t * Math.PI * freq);
        pts.push([x, y]);
    }
    return normalizeShape(pts);
};

const genBeatDrop = () => {
    const pts = [];
    for(let i=0; i<=60; i++) {
        const x = 0.1 + (i/60)*0.8;
        // Logistic drop
        const y = 0.2 + 0.6 / (1 + Math.exp(-15 * (x - 0.5)));
        pts.push([x, y]);
    }
    return normalizeShape(pts);
};

const genZigZag = () => {
    const pts = [];
    for(let i=0; i<=8; i++) {
        const x = 0.1 + (i/8)*0.8;
        const y = i % 2 === 0 ? 0.3 : 0.7;
        pts.push([x, y]);
    }
    return normalizeShape(pts);
};

const genSymphonyBoss = () => {
    const pts = [];
    // Circle then wave
    for(let i=0; i<=30; i++) {
        const t = (i/30)*Math.PI*2;
        pts.push([0.3 + 0.15*Math.cos(t), 0.5 + 0.15*Math.sin(t)]);
    }
    // Wave out
    for(let i=0; i<=40; i++) {
        const x = 0.45 + (i/40)*0.45;
        const y = 0.5 + 0.2 * Math.sin(i/40 * Math.PI * 4);
        pts.push([x, y]);
    }
    return normalizeShape(pts);
};

// --- AIR MASTER GENERATORS (CHAPTER 7) ---

const genHelixV2 = () => {
    const pts = [];
    for(let i=0; i<=120; i++) {
        const t = (i/120) * Math.PI * 6; // 3 turns
        const r = 0.05 + 0.4 * (i/120);
        // Tilt it slightly
        const x_raw = r * Math.cos(t);
        const y_raw = r * Math.sin(t);
        pts.push([0.5 + x_raw, 0.5 + y_raw]);
    }
    return normalizeShape(pts);
};

const genDiamondSoft = () => {
    const pts = [];
    for(let i=0; i<=80; i++) {
        const t = (i/80) * Math.PI * 2;
        // Parametric eq for rounded diamond (superellipse rotated)
        const x = Math.pow(Math.abs(Math.cos(t)), 0.8) * 0.35 * Math.sign(Math.cos(t));
        const y = Math.pow(Math.abs(Math.sin(t)), 0.8) * 0.35 * Math.sign(Math.sin(t));
        pts.push([0.5 + x, 0.5 + y]);
    }
    return normalizeShape(pts);
};

const genDualWave = () => {
    // Upper and lower wave
    const pts = [];
    // Upper
    for(let i=0; i<=40; i++) pts.push([0.2 + (i/40)*0.6, 0.35 + 0.1*Math.sin(i/5)]);
    // Lower
    for(let i=0; i<=40; i++) pts.push([0.8 - (i/40)*0.6, 0.65 + 0.1*Math.sin(i/5)]);
    return normalizeShape(pts);
};

const genDragonFragment = () => {
    const pts = [];
    for(let i=0; i<=60; i++) {
        const x = 0.3 + (i/60)*0.5;
        const y = 0.5 + 0.2*Math.sin(i/10) + 0.05*Math.sin(i/2); // Jagged sine
        pts.push([x,y]);
    }
    return normalizeShape(pts);
};

const genMandalaQuarter = () => {
    const pts = [];
    // Outer arc
    for(let i=0; i<=40; i++) {
        const t = Math.PI + (i/40)*Math.PI/2;
        pts.push([0.8 + 0.4*Math.cos(t), 0.8 + 0.4*Math.sin(t)]);
    }
    // Inner decorations
    pts.push([0.8, 0.8]); // Center corner
    return normalizeShape(pts);
};

// --- MOTION PATH GENERATORS (CHAPTER 8) ---

const genDriftLine = () => normalizeShape([[0.15, 0.5], [0.85, 0.5]]);
const genSoftS = () => {
    const pts = [];
    for(let i=0; i<=60; i++) {
        const t = i/60;
        const x = 0.2 + t * 0.6;
        const y = 0.5 + 0.15 * Math.sin(t * Math.PI * 2);
        pts.push([x, y]);
    }
    return normalizeShape(pts);
};
const genSharpTurn = () => normalizeShape([[0.2, 0.75], [0.5, 0.25], [0.8, 0.75]]);
const genZDepth = () => normalizeShape([[0.2, 0.85], [0.4, 0.4], [0.6, 0.4], [0.8, 0.85]]); // Perspective trapezoid
const genTwinStreams = () => {
    // Two parallel sine waves combined
    const pts1 = [];
    const pts2 = [];
    for(let i=0; i<=40; i++) {
        const t = i/40;
        const x = 0.1 + t * 0.8;
        const yBase = 0.1 * Math.sin(t * Math.PI * 3);
        pts1.push([x, 0.4 + yBase]);
        pts2.push([x, 0.6 + yBase]);
    }
    return combineShapes([normalizeShape(pts1), normalizeShape(pts2)]);
};
const genMotionBoss = () => combineShapes([genSoftS(), genZigZag(), generateSpiral(2)]);

// --- MIRROR & SYMMETRY GENERATORS (CHAPTER 9) ---

const genVerticalArc = () => {
    // Simple arc on the left side
    const pts = [];
    for(let i=0; i<=60; i++) {
        const t = i/60;
        const x = 0.3 + 0.1 * Math.sin(t * Math.PI);
        const y = 0.2 + t * 0.6;
        pts.push([x, y]);
    }
    return normalizeShape(pts);
};

const genHorizontalWave = () => {
    // Wave on top half
    const pts = [];
    for(let i=0; i<=60; i++) {
        const x = 0.2 + (i/60)*0.6;
        const y = 0.3 + 0.1 * Math.sin(i/60 * Math.PI * 2);
        pts.push([x, y]);
    }
    return normalizeShape(pts);
};

const genDiagonalHalfDiamond = () => {
    return normalizeShape([[0.2, 0.5], [0.5, 0.2], [0.8, 0.5]]);
};

const genCloverLeaf = () => {
    // Top right leaf
    const pts = [];
    for(let i=0; i<=60; i++) {
        const t = (i/60) * Math.PI * 1.5; // 3/4 circle
        const x = 0.5 + 0.15 * Math.cos(t - Math.PI/4);
        const y = 0.5 + 0.15 * Math.sin(t - Math.PI/4);
        pts.push([x, y]);
    }
    return normalizeShape(pts);
};

const genRadialLoop = () => {
    // A petal loop pointing up
    const pts = [];
    for(let i=0; i<=60; i++) {
        const t = (i/60) * Math.PI * 2;
        const x = 0.5 + 0.1 * Math.sin(t);
        const y = 0.5 - 0.2 * Math.sin(t/2); // Teardrop
        pts.push([x, y]);
    }
    return normalizeShape(pts);
};

const genMandalaSlice = () => {
    // 1/8th slice logic approx
    const pts = [];
    pts.push([0.5, 0.5]);
    for(let i=0; i<=20; i++) {
        const t = (i/20) * (Math.PI/4); // 45 degrees
        pts.push([0.5 + 0.3*Math.cos(t), 0.5 + 0.3*Math.sin(t)]);
    }
    pts.push([0.5, 0.5]);
    return normalizeShape(pts);
};

const genHelixVertical = () => {
     const pts = [];
    for(let i=0; i<=100; i++) {
        const t = (i/100) * Math.PI * 4;
        const x = 0.4 + 0.2 * Math.cos(t);
        const y = 0.1 + (i/100) * 0.8;
        pts.push([x, y]);
    }
    return normalizeShape(pts);
};

const genMirrorBossComplex = () => {
    return combineShapes([genVerticalArc(), genCloverLeaf(), genHorizontalWave()]);
};

// --- DUAL PATH GENERATORS (CHAPTER 10) ---

const genParallelStraight = () => normalizeShape([[0.1, 0.4], [0.9, 0.4]]);

const genParallelSCurve = () => {
    const pts = [];
    for(let i=0; i<=60; i++) {
        const t = i/60;
        const x = 0.1 + t * 0.8;
        const y = 0.4 + 0.1 * Math.sin(t * Math.PI * 2);
        pts.push([x, y]);
    }
    return normalizeShape(pts);
};

const genOffsetParallelAngular = () => normalizeShape([[0.1, 0.6], [0.4, 0.3], [0.6, 0.3], [0.9, 0.6]]);

const genDualWaveOffset = () => {
    const pts = [];
    for(let i=0; i<=60; i++) {
        const x = 0.1 + (i/60) * 0.8;
        const y = 0.4 + 0.15 * Math.sin((i/60) * Math.PI * 3);
        pts.push([x, y]);
    }
    return normalizeShape(pts);
};

const genCrossParallelSwap = () => {
    const pts = [];
    for(let i=0; i<=60; i++) {
        const x = 0.1 + (i/60) * 0.8;
        const y = 0.3 + (i/60) * 0.4; // Linear diagonal
        pts.push([x, y]);
    }
    return normalizeShape(pts);
};

const genSpeedDriftParallel = () => normalizeShape([[0.1, 0.4], [0.9, 0.4]]);

const genSplitDirectionVertical = () => normalizeShape([[0.5, 0.2], [0.5, 0.8]]);

const genDualHelixSpiral = () => {
     const pts = [];
    for(let i=0; i<=100; i++) {
        const t = (i/100) * Math.PI * 6;
        const x = 0.1 + (i/100) * 0.8;
        const y = 0.4 + 0.1 * Math.sin(t);
        pts.push([x, y]);
    }
    return normalizeShape(pts);
};

const genComboParallelDiverge = () => {
    // Parallel then diverge
    return combineShapes([genParallelStraight(), genCrossParallelSwap()]);
};

const genBossMultiPhaseParallel = () => {
    return combineShapes([genParallelSCurve(), genDualWaveOffset(), genDualHelixSpiral()]);
};


// --- LETTER GENERATORS ---

const genLetterA = () => normalizeShape([[0.2, 0.8], [0.5, 0.2], [0.8, 0.8], [0.7, 0.8], [0.75, 0.55], [0.25, 0.55]]);
const genLetterC = () => {
    const pts = [];
    for(let i=45; i<=315; i+=10) {
        const r = (i * Math.PI) / 180;
        pts.push([0.5 + 0.3 * Math.cos(r), 0.5 - 0.3 * Math.sin(r)]);
    }
    return normalizeShape(pts.reverse());
};
const genLetterS = () => {
    const pts = [];
    for(let i=0; i<=60; i++) {
        const t = i/60 * Math.PI * 2;
        const x = 0.5 + 0.2 * Math.sin(t); 
        const y = 0.2 + (i/60) * 0.6;
        pts.push([x, y]);
    }
    return normalizeShape(pts);
};
const genLetterM = () => normalizeShape([[0.2,0.8], [0.2,0.3], [0.5,0.6], [0.8,0.3], [0.8,0.8]]);
const genLetterR = () => {
    const pts = [[0.3, 0.8], [0.3, 0.2]]; // Spine
    // Loop
    for(let i=0; i<=180; i+=20) {
        const r = (i * Math.PI) / 180;
        pts.push([0.3 + 0.25 * Math.sin(r), 0.35 - 0.15 * Math.cos(r)]);
    }
    pts.push([0.7, 0.8]); // Leg
    return normalizeShape(pts);
};
const genLetterG = () => {
    const pts = [];
    for(let i=30; i<=330; i+=10) {
        const r = (i * Math.PI) / 180;
        pts.push([0.5 + 0.3 * Math.cos(r), 0.5 - 0.3 * Math.sin(r)]);
    }
    pts.push([0.5, 0.5]);
    return normalizeShape(pts.reverse());
};

const genLetterMSerif = () => {
     // Fancier M for Air Master
     return normalizeShape([
         [0.2, 0.8], [0.25, 0.3], // Left leg
         [0.5, 0.6], // Middle dip
         [0.75, 0.3], // Right peak
         [0.8, 0.8] // Right leg
     ]);
};

// --- NUMBER & SYMBOL GENERATORS ---

const genNum1 = () => normalizeShape([[0.5, 0.2], [0.5, 0.8]]);
const genNum2 = () => {
    const pts = [];
    // Curve
    for(let i=0; i<=180; i+=10) {
        const r = (i * Math.PI) / 180;
        pts.push([0.5 + 0.25 * Math.cos(Math.PI - r), 0.35 - 0.15 * Math.sin(Math.PI - r)]);
    }
    pts.push([0.25, 0.8], [0.75, 0.8]); // Diagonal down then base
    return normalizeShape(pts);
};
const genNum3 = () => {
     const pts = [];
     for(let i=0; i<=180; i+=10) {
        const r = (i*Math.PI)/180;
        pts.push([0.5 + 0.2*Math.cos(r-Math.PI/2), 0.35 + 0.15*Math.sin(r-Math.PI/2)]);
     }
     for(let i=0; i<=180; i+=10) {
        const r = (i*Math.PI)/180;
        pts.push([0.5 + 0.25*Math.cos(r-Math.PI/2), 0.65 + 0.15*Math.sin(r-Math.PI/2)]);
     }
     return normalizeShape(pts);
};
const genNum4 = () => normalizeShape([[0.7,0.8],[0.7,0.2],[0.3,0.5],[0.7,0.5]]);
const genNum5 = () => normalizeShape([[0.7,0.2],[0.3,0.2],[0.3,0.5],[0.7,0.5],[0.7,0.8],[0.3,0.8]]);
const genNum7 = () => normalizeShape([[0.3,0.2],[0.7,0.2],[0.4,0.8]]);
const genNum8 = () => {
    const pts = [];
    for(let i=0; i<=360; i+=5) {
        const t = (i*Math.PI)/180;
        const x = 0.5 + 0.25 * Math.sin(t);
        const y = 0.5 + 0.25 * Math.sin(2*t);
        pts.push([x,y]);
    }
    return normalizeShape(pts);
};

const genSymPlus = () => normalizeShape([[0.5,0.2],[0.5,0.8],[0.5,0.5],[0.2,0.5],[0.8,0.5]]); // Vertical then horizontal
const genSymMult = () => normalizeShape([[0.2,0.2],[0.8,0.8],[0.5,0.5],[0.8,0.2],[0.2,0.8]]); // X
const genSymDiv = () => normalizeShape([[0.3,0.2],[0.7,0.8],[0.5,0.5],[0.2,0.2],[0.8,0.8]]); // Abstract slash with dots implied by endpoints
const genSymEq = () => normalizeShape([[0.2,0.35],[0.8,0.35],[0.8,0.5],[0.2,0.65],[0.8,0.65]]); // Z-like connection for flow

// --- COLOR WORLD GENERATORS ---

const genPetal = () => {
    const pts = [];
    for(let i=0; i<=60; i++) {
        const t = (i/60) * Math.PI * 2;
        const x = 0.5 + 0.2 * Math.cos(t);
        const y = 0.35 + 0.3 * Math.sin(t) * Math.pow(Math.sin(t/2), 2);
        pts.push([x, y + 0.1]); 
    }
    return normalizeShape(pts);
};

const genRainbowArc = () => {
    const pts = [];
    for(let i=0; i<=40; i++) {
        const t = Math.PI + (i/40) * Math.PI; 
        const r = 0.35;
        pts.push([0.5 + r * Math.cos(t), 0.8 + r * Math.sin(t)]);
    }
    return normalizeShape(pts);
};

const genGradientWave = () => {
    const pts = [];
    for(let i=0; i<=50; i++) {
        const x = 0.2 + (i/50) * 0.6;
        const y = 0.5 + 0.2 * Math.sin(i/50 * Math.PI * 4) * (i/50);
        pts.push([x, y]);
    }
    return normalizeShape(pts);
};

const genMandala = () => {
    const pts = [];
    const petals = 8;
    for(let i=0; i<=160; i++) {
        const t = (i/160) * Math.PI * 2;
        const r = 0.2 + 0.15 * Math.sin(petals * t);
        pts.push([0.5 + r * Math.cos(t), 0.5 + r * Math.sin(t)]);
    }
    return normalizeShape(pts);
};

// --- CREATURE GENERATORS (CHAPTER 5) ---

const genBird = () => {
    const pts = [];
    // Body + Head
    for(let i=0; i<=360; i+=10) {
        const t = (i * Math.PI) / 180;
        const r = 0.2 + 0.05 * Math.sin(3*t); // Slightly irregular circle
        pts.push([0.5 + r * Math.cos(t), 0.5 + r * Math.sin(t)]);
    }
    // Beak
    pts.push([0.7, 0.45], [0.75, 0.48], [0.7, 0.5]);
    return normalizeShape(pts);
};

const genCat = () => {
    // Simplified head outline
    const pts = [];
    // Chin to Right Ear
    for(let i=90; i>=-30; i-=10) {
        const t = (i*Math.PI)/180;
        pts.push([0.5 + 0.25*Math.cos(t), 0.5 + 0.25*Math.sin(t)]);
    }
    // Right Ear tip
    pts.push([0.75, 0.3]);
    // Top head
    pts.push([0.6, 0.35], [0.4, 0.35]);
    // Left Ear tip
    pts.push([0.25, 0.3]);
    // Left side down to chin
    for(let i=210; i<=270; i+=10) {
         const t = (i*Math.PI)/180;
         pts.push([0.5 + 0.25*Math.cos(t), 0.5 + 0.25*Math.sin(t)]);
    }
    return normalizeShape(pts);
};

const genFish = () => {
    const pts = [];
    // Body Ellipse
    for(let i=0; i<=360; i+=10) {
        const t = (i*Math.PI)/180;
        if(i > 160 && i < 200) continue; // Gap for tail
        pts.push([0.5 + 0.3*Math.cos(t), 0.5 + 0.15*Math.sin(t)]);
    }
    // Tail
    pts.push([0.2, 0.5], [0.1, 0.35], [0.1, 0.65], [0.2, 0.5]);
    return normalizeShape(pts);
};

const genButterfly = () => {
    const pts = [];
    // Parametric butterfly wing approx
    for(let t=0; t<=Math.PI*2; t+=0.1) {
        const r = Math.exp(Math.cos(t)) - 2*Math.cos(4*t) + Math.pow(Math.sin(t/12), 5);
        // Scale down and center
        pts.push([0.5 + 0.08*r*Math.cos(t), 0.5 + 0.08*r*Math.sin(t)]);
    }
    return normalizeShape(pts);
};

const genFoxTail = () => {
    const pts = [];
    // S-Curve with volume
    for(let i=0; i<=100; i++) {
        const x = 0.3 + (i/100) * 0.4;
        const y = 0.3 + 0.4 * Math.sin((i/100) * Math.PI) + 0.1 * Math.sin((i/100) * Math.PI * 3);
        pts.push([x, y]);
    }
    // Return loop for volume
    for(let i=100; i>=0; i--) {
        const x = 0.3 + (i/100) * 0.4;
        const y = 0.35 + 0.4 * Math.sin((i/100) * Math.PI) + 0.1 * Math.sin((i/100) * Math.PI * 3);
        pts.push([x, y]);
    }
    return normalizeShape(pts);
};

const genHummingbird = () => {
    // Infinity loop for wings + small body
    const pts = generateInfinity(); 
    // Add beak
    pts.push({ x: 0.8, y: 0.5 }, { x: 0.9, y: 0.48 });
    return pts;
};

const genDog = () => {
    // Running line: Head -> Back -> Leg
    return normalizeShape([
        [0.2, 0.4], [0.3, 0.3], [0.4, 0.4], // Head
        [0.6, 0.4], [0.8, 0.5], // Back
        [0.8, 0.7], [0.7, 0.8], // Hind Leg
        [0.5, 0.7], [0.4, 0.8]  // Front Leg
    ]);
};

const genOwlMask = () => {
    const pts = [];
    // Left Eye
    for(let i=0; i<=360; i+=20) pts.push([0.35 + 0.1*Math.cos(i*Math.PI/180), 0.5 + 0.1*Math.sin(i*Math.PI/180)]);
    // Bridge
    pts.push([0.5, 0.5]);
    // Right Eye
    for(let i=0; i<=360; i+=20) pts.push([0.65 + 0.1*Math.cos(i*Math.PI/180), 0.5 + 0.1*Math.sin(i*Math.PI/180)]);
    return normalizeShape(pts);
};

const genDragon = () => {
    const pts = [];
    // Long serpentine body
    for(let i=0; i<=100; i++) {
        const x = 0.2 + (i/100) * 0.6;
        const y = 0.5 + 0.3 * Math.sin(i/10 * Math.PI);
        pts.push([x, y]);
    }
    // Wing spikes
    pts.push([0.4, 0.3], [0.5, 0.2], [0.6, 0.3]);
    return normalizeShape(pts);
};

const combineShapes = (shapes: Point[][], gap: number = 0.05) => {
    const combined: Point[] = [];
    const width = 1 / shapes.length;
    shapes.forEach((shape, index) => {
        const offset = index * width;
        shape.forEach(p => {
            combined.push({ x: (p.x * 0.8 * width) + offset + 0.1, y: p.y });
        });
        // Jump point (gap) implicitly handled by logic
    });
    return combined;
};

// Words
const genWordAIR = () => combineShapes([genLetterA(), normalizeShape([[0.5,0.2],[0.5,0.8]]), genLetterR()]);
const genWordFLOW = () => combineShapes([
    normalizeShape([[0.3,0.2],[0.3,0.8],[0.3,0.2],[0.7,0.2],[0.3,0.5],[0.6,0.5]]), // F
    normalizeShape([[0.3,0.2],[0.3,0.8],[0.7,0.8]]), // L
    generateCircle(20), // O
    normalizeShape([[0.2,0.2],[0.35,0.8],[0.5,0.4],[0.65,0.8],[0.8,0.2]]) // W
]);
const genWordLIGHT = () => combineShapes([
    normalizeShape([[0.3,0.2],[0.3,0.8],[0.7,0.8]]), // L
    normalizeShape([[0.5,0.2],[0.5,0.8]]), // I
    genLetterG(), // G
    normalizeShape([[0.3,0.2],[0.3,0.8],[0.3,0.5],[0.7,0.5],[0.7,0.2],[0.7,0.8]]), // H
    normalizeShape([[0.2,0.2],[0.8,0.2],[0.5,0.2],[0.5,0.8]]) // T
]);

const genMasterBoss = () => {
    // Composite: Spiral -> A -> Wave -> Diamond
    return combineShapes([genHelixV2(), genWordAIR(), genDragonFragment()]);
};

// --- DATA ---

const SHAPES_OF_LIGHT_LEVELS: Level[] = [
    { 
        id: 'shapes_1', chapterId: 'ch1', order: 1, category: 'SHAPES', 
        name: 'Perfect Circle', description: 'Find your center. Trace the loop.', 
        difficulty: 1, requiredScore: 75, type: 'NORMAL', 
        points: generateCircle(), 
        assistMode: ['ghost_preview', 'auto_align']
    },
    { 
        id: 'shapes_2', chapterId: 'ch1', order: 2, category: 'SHAPES', 
        name: 'Soft Triangle', description: 'Three points, gentle curves.', 
        difficulty: 1, requiredScore: 75, type: 'NORMAL', 
        points: generateRoundedTriangle(), 
        assistMode: ['ghost_preview', 'highlight_edges']
    },
    { 
        id: 'shapes_3', chapterId: 'ch1', order: 3, category: 'SHAPES', 
        name: 'Gentle Wave', description: 'Flow like water across the screen.', 
        difficulty: 1, requiredScore: 80, type: 'NORMAL', 
        points: generateSineWave(1), 
        assistMode: ['ghost_preview', 'soft_correction']
    },
    { 
        id: 'shapes_4', chapterId: 'ch1', order: 4, category: 'SHAPES', 
        name: 'Double Wave', description: 'Maintain the rhythm.', 
        difficulty: 2, requiredScore: 80, type: 'NORMAL', 
        points: generateSineWave(2), 
        assistMode: ['ghost_preview', 'soft_correction']
    },
    { 
        id: 'shapes_5', chapterId: 'ch1', order: 5, category: 'SHAPES', 
        name: 'Spiral Loop', description: 'Focus inward, steady hand.', 
        difficulty: 2, requiredScore: 80, type: 'NORMAL', 
        points: generateSpiral(2.5), 
        assistMode: ['slow_motion', 'ghost_preview']
    },
    { 
        id: 'shapes_6', chapterId: 'ch1', order: 6, category: 'SHAPES', 
        name: 'Infinity Symbol', description: 'A loop that never ends.', 
        difficulty: 2, requiredScore: 85, type: 'NORMAL', 
        points: generateInfinity(), 
        assistMode: ['ghost_preview', 'highlight_edges']
    },
    { 
        id: 'shapes_7', chapterId: 'ch1', order: 7, category: 'SHAPES', 
        name: 'Flower Curve', description: 'Bloom with light.', 
        difficulty: 3, requiredScore: 85, type: 'NORMAL', 
        points: generateFlower(4), 
        assistMode: ['ghost_preview', 'soft_correction']
    },
    { 
        id: 'shapes_8', chapterId: 'ch1', order: 8, category: 'SHAPES', 
        name: 'Ribbon Twist', description: 'Elegant twisting motion.', 
        difficulty: 3, requiredScore: 85, type: 'NORMAL', 
        points: generateRibbon(), 
        assistMode: ['ghost_preview', 'slow_motion']
    },
    { 
        id: 'shapes_9', chapterId: 'ch1', order: 9, category: 'SHAPES', 
        name: 'Pulse Flow', description: 'Connect the energy points.', 
        difficulty: 3, requiredScore: 90, type: 'NORMAL', 
        points: generatePulseCombo(), 
        specialMechanics: ['combo_sequence', 'precision_nodes']
    },
    { 
        id: 'shapes_10', chapterId: 'ch1', order: 10, category: 'SHAPES', 
        name: 'Light Core', description: 'BOSS: Master the chaotic flow.', 
        difficulty: 3, requiredScore: 90, type: 'BOSS', 
        points: generateLightCoreBoss(), 
        assistMode: ['ghost_preview', 'slow_motion'],
        specialMechanics: ['multi_phase', 'combo_sequence']
    },
];

const LETTERS_OF_AIR_LEVELS: Level[] = [
    {
        id: 'letters_1', chapterId: 'letters_of_air', order: 1, category: 'LETTERS',
        name: 'Letter A', description: 'Soft Peak Curve. Draw the foundation.',
        difficulty: 1, requiredScore: 75, type: 'NORMAL',
        points: genLetterA(),
        assistMode: ['ghost_preview', 'auto_align']
    },
    {
        id: 'letters_2', chapterId: 'letters_of_air', order: 2, category: 'LETTERS',
        name: 'Letter C', description: 'Smooth Open Arc. Feel the roundness.',
        difficulty: 1, requiredScore: 75, type: 'NORMAL',
        points: genLetterC(),
        assistMode: ['ghost_preview', 'soft_correction']
    },
    {
        id: 'letters_3', chapterId: 'letters_of_air', order: 3, category: 'LETTERS',
        name: 'Letter S', description: 'Serpentine Flow. Gentle S-curve.',
        difficulty: 1, requiredScore: 80, type: 'NORMAL',
        points: genLetterS(),
        assistMode: ['ghost_preview', 'soft_correction']
    },
    {
        id: 'letters_4', chapterId: 'letters_of_air', order: 4, category: 'LETTERS',
        name: 'Letter M', description: 'Dual Arch Movement. Connect the peaks.',
        difficulty: 2, requiredScore: 80, type: 'NORMAL',
        points: genLetterM(),
        assistMode: ['ghost_preview', 'highlight_edges']
    },
    {
        id: 'letters_5', chapterId: 'letters_of_air', order: 5, category: 'LETTERS',
        name: 'Letter R', description: 'Loop + Downstroke. Elegant descent.',
        difficulty: 2, requiredScore: 80, type: 'NORMAL',
        points: genLetterR(),
        assistMode: ['ghost_preview', 'auto_align']
    },
    {
        id: 'letters_6', chapterId: 'letters_of_air', order: 6, category: 'LETTERS',
        name: 'Letter G', description: 'Spiral Entry Hook. Control the curve.',
        difficulty: 2, requiredScore: 85, type: 'NORMAL',
        points: genLetterG(),
        assistMode: ['ghost_preview', 'slow_motion']
    },
    {
        id: 'letters_7', chapterId: 'letters_of_air', order: 7, category: 'LETTERS',
        name: 'Word AIR', description: 'Combine the elements. A-I-R.',
        difficulty: 3, requiredScore: 85, type: 'NORMAL',
        points: genWordAIR(),
        timeLimitSeconds: 30,
        assistMode: ['ghost_preview', 'soft_correction'],
        specialMechanics: ['combo_sequence']
    },
    {
        id: 'letters_8', chapterId: 'letters_of_air', order: 8, category: 'LETTERS',
        name: 'Word FLOW', description: 'Rhythmic curve mapping. Keep it smooth.',
        difficulty: 3, requiredScore: 85, type: 'NORMAL',
        points: genWordFLOW(),
        timeLimitSeconds: 35,
        assistMode: ['ghost_preview', 'highlight_edges'],
        specialMechanics: ['combo_sequence', 'calligraphy_flow']
    },
    {
        id: 'letters_9', chapterId: 'letters_of_air', order: 9, category: 'LETTERS',
        name: 'Calligraphy Stream', description: 'Timed letter wave practice.',
        difficulty: 3, requiredScore: 90, type: 'NORMAL',
        points: generateSineWave(3), // Conceptual calligraphy stream
        timeLimitSeconds: 25,
        assistMode: ['ghost_preview', 'slow_motion'],
        specialMechanics: ['speed_bonus', 'calligraphy_flow']
    },
    {
        id: 'letters_10', chapterId: 'letters_of_air', order: 10, category: 'LETTERS',
        name: 'BOSS: LIGHT', description: 'Multi-phase neon composition.',
        difficulty: 4, requiredScore: 92, type: 'BOSS',
        points: genWordLIGHT(),
        timeLimitSeconds: 40,
        assistMode: ['ghost_preview', 'highlight_edges'],
        specialMechanics: ['multi_phase', 'combo_sequence', 'calligraphy_flow']
    }
];

const EQUATIONS_LEVELS: Level[] = [
    {
        id: 'equations_1', chapterId: 'equations', order: 1, category: 'NUMBERS',
        name: 'Number 1', description: 'Vertical Precision Stroke. Find alignment.',
        difficulty: 1, requiredScore: 75, type: 'NORMAL',
        points: genNum1(),
        assistMode: ['ghost_preview', 'auto_align']
    },
    {
        id: 'equations_2', chapterId: 'equations', order: 2, category: 'NUMBERS',
        name: 'Number 3', description: 'Double Arc Curve. Rhythm in two beats.',
        difficulty: 1, requiredScore: 75, type: 'NORMAL',
        points: genNum3(),
        assistMode: ['ghost_preview', 'soft_correction']
    },
    {
        id: 'equations_3', chapterId: 'equations', order: 3, category: 'NUMBERS',
        name: 'Number 8', description: 'Continuous Loop Flow. Infinite motion.',
        difficulty: 2, requiredScore: 80, type: 'NORMAL',
        points: genNum8(),
        assistMode: ['ghost_preview', 'soft_correction']
    },
    {
        id: 'equations_4', chapterId: 'equations', order: 4, category: 'EQUATIONS',
        name: 'Symbol +', description: 'Orthogonal Soft Cross. Balance points.',
        difficulty: 2, requiredScore: 80, type: 'NORMAL',
        points: genSymPlus(),
        assistMode: ['ghost_preview', 'auto_align']
    },
    {
        id: 'equations_5', chapterId: 'equations', order: 5, category: 'EQUATIONS',
        name: 'Symbol ×', description: 'Diagonal Twin Stroke. Precision cuts.',
        difficulty: 2, requiredScore: 80, type: 'NORMAL',
        points: genSymMult(),
        assistMode: ['ghost_preview', 'highlight_edges']
    },
    {
        id: 'equations_6', chapterId: 'equations', order: 6, category: 'EQUATIONS',
        name: '2 + 3', description: 'Basic Air Math. Connect the logic.',
        difficulty: 3, requiredScore: 85, type: 'NORMAL',
        points: combineShapes([genNum2(), genSymPlus(), genNum3()]),
        timeLimitSeconds: 25,
        assistMode: ['ghost_preview', 'slow_motion'],
        specialMechanics: ['combo_sequence']
    },
    {
        id: 'equations_7', chapterId: 'equations', order: 7, category: 'EQUATIONS',
        name: '4 × 5', description: 'Strong Arc Movement. Multi-stroke flow.',
        difficulty: 3, requiredScore: 85, type: 'NORMAL',
        points: combineShapes([genNum4(), genSymMult(), genNum5()]),
        timeLimitSeconds: 25,
        assistMode: ['ghost_preview', 'highlight_edges'],
        specialMechanics: ['operator_flow']
    },
    {
        id: 'equations_8', chapterId: 'equations', order: 8, category: 'NUMBERS',
        name: 'Number Trail', description: 'Follow the spiral of logic.',
        difficulty: 3, requiredScore: 85, type: 'NORMAL',
        points: generateSpiral(3), // Abstract representation of numeric trail
        assistMode: ['ghost_preview', 'slow_motion'],
        specialMechanics: ['speed_bonus']
    },
    {
        id: 'equations_9', chapterId: 'equations', order: 9, category: 'EQUATIONS',
        name: '7 + 2', description: 'Combo Sequence. Fast calculation.',
        difficulty: 4, requiredScore: 90, type: 'NORMAL',
        points: combineShapes([genNum7(), genSymPlus(), genNum2()]),
        timeLimitSeconds: 30,
        assistMode: ['ghost_preview', 'soft_correction'],
        specialMechanics: ['combo_sequence', 'precision_nodes']
    },
    {
        id: 'equations_10', chapterId: 'equations', order: 10, category: 'EQUATIONS',
        name: 'BOSS: 12 ÷ 3 = 4', description: 'Multi-Phase Composition. Master the equation.',
        difficulty: 5, requiredScore: 92, type: 'BOSS',
        points: combineShapes([
            genNum1(), genNum2(), // 12
            genSymDiv(), // /
            genNum3(), // 3
            genSymEq(), // =
            genNum4() // 4
        ]),
        timeLimitSeconds: 45,
        assistMode: ['ghost_preview', 'slow_motion', 'highlight_edges'],
        specialMechanics: ['multi_phase', 'combo_sequence', 'operator_flow']
    }
];

const COLOR_WORLD_LEVELS: Level[] = [
    {
        id: 'color_1', chapterId: 'color_world', order: 1, category: 'COLORS',
        name: 'Soft Fill: Circle', description: 'Gently fill the circle with light.',
        difficulty: 1, requiredScore: 72, type: 'NORMAL',
        points: generateCircle(),
        targetType: 'color_fill',
        assistMode: ['ghost_preview', 'auto_align']
    },
    {
        id: 'color_2', chapterId: 'color_world', order: 2, category: 'COLORS',
        name: 'Pastel Triangle', description: 'Smooth airbrush strokes in 3 corners.',
        difficulty: 1, requiredScore: 72, type: 'NORMAL',
        points: generateRoundedTriangle(),
        targetType: 'color_fill',
        assistMode: ['ghost_preview', 'highlight_edges']
    },
    {
        id: 'color_3', chapterId: 'color_world', order: 3, category: 'COLORS',
        name: 'Square Bloom', description: 'Uniform color spread. Stay within bounds.',
        difficulty: 2, requiredScore: 75, type: 'NORMAL',
        points: normalizeShape([[0.2, 0.2], [0.8, 0.2], [0.8, 0.8], [0.2, 0.8], [0.2, 0.2]]),
        targetType: 'color_fill',
        assistMode: ['ghost_preview', 'soft_correction']
    },
    {
        id: 'color_4', chapterId: 'color_world', order: 4, category: 'COLORS',
        name: 'Dual-Color Petal', description: 'Top to bottom split fill.',
        difficulty: 2, requiredScore: 75, type: 'NORMAL',
        points: genPetal(),
        targetType: 'color_fill',
        assistMode: ['ghost_preview', 'highlight_edges']
    },
    {
        id: 'color_5', chapterId: 'color_world', order: 5, category: 'COLORS',
        name: 'Rainbow Arc Fill', description: 'Sweep through the 3-tone curve.',
        difficulty: 2, requiredScore: 80, type: 'NORMAL',
        points: genRainbowArc(),
        targetType: 'gradient_trace',
        assistMode: ['ghost_preview', 'auto_align']
    },
    {
        id: 'color_6', chapterId: 'color_world', order: 6, category: 'COLORS',
        name: 'Gradient: Pink-Blue', description: 'Flow like water, change like sky.',
        difficulty: 3, requiredScore: 80, type: 'NORMAL',
        points: generateSineWave(2),
        timeLimitSeconds: 20,
        targetType: 'gradient_trace',
        assistMode: ['ghost_preview', 'slow_motion'],
        specialMechanics: ['gradient_shift']
    },
    {
        id: 'color_7', chapterId: 'color_world', order: 7, category: 'COLORS',
        name: 'Gradient: Orange-Purple', description: 'Ride the wave of changing hue.',
        difficulty: 3, requiredScore: 85, type: 'NORMAL',
        points: genGradientWave(),
        timeLimitSeconds: 25,
        targetType: 'gradient_trace',
        assistMode: ['ghost_preview', 'highlight_edges'],
        specialMechanics: ['gradient_shift']
    },
    {
        id: 'color_8', chapterId: 'color_world', order: 8, category: 'COLORS',
        name: 'Moving Color Path', description: 'Follow the shifting light.',
        difficulty: 3, requiredScore: 85, type: 'NORMAL',
        points: generateSpiral(2),
        timeLimitSeconds: 30,
        targetType: 'follow_path',
        assistMode: ['ghost_preview', 'slow_motion'],
        specialMechanics: ['color_wave']
    },
    {
        id: 'color_9', chapterId: 'color_world', order: 9, category: 'COLORS',
        name: 'Combo Color Burst', description: 'Three shapes, three bursts of color.',
        difficulty: 4, requiredScore: 88, type: 'NORMAL',
        points: generatePulseCombo(),
        timeLimitSeconds: 35,
        targetType: 'color_fill',
        assistMode: ['ghost_preview', 'auto_align'],
        specialMechanics: ['combo_sequence', 'color_wave']
    },
    {
        id: 'color_10', chapterId: 'color_world', order: 10, category: 'COLORS',
        name: 'BOSS: Mandala', description: 'Multi-layer mandala. Paint the soul.',
        difficulty: 5, requiredScore: 90, type: 'BOSS',
        points: genMandala(),
        timeLimitSeconds: 45,
        targetType: 'color_fill',
        assistMode: ['ghost_preview', 'slow_motion', 'highlight_edges'],
        specialMechanics: ['multi_phase', 'layer_fill', 'gradient_shift']
    }
];

const CREATURES_LEVELS: Level[] = [
    {
        id: 'creatures_1', chapterId: 'creatures', order: 1, category: 'CREATURES',
        name: 'Tiny Bird', description: 'Simple round body with a beak curve.',
        difficulty: 1, requiredScore: 75, type: 'NORMAL',
        points: genBird(),
        targetType: 'creature_silhouette',
        assistMode: ['ghost_preview', 'auto_align']
    },
    {
        id: 'creatures_2', chapterId: 'creatures', order: 2, category: 'CREATURES',
        name: 'Soft Cat', description: 'Gentle ears and back arch.',
        difficulty: 1, requiredScore: 75, type: 'NORMAL',
        points: genCat(),
        targetType: 'creature_silhouette',
        assistMode: ['ghost_preview', 'soft_correction']
    },
    {
        id: 'creatures_3', chapterId: 'creatures', order: 3, category: 'CREATURES',
        name: 'Jumping Fish', description: 'Smooth tail loop motion.',
        difficulty: 2, requiredScore: 75, type: 'NORMAL',
        points: genFish(),
        targetType: 'creature_silhouette',
        assistMode: ['ghost_preview', 'highlight_edges']
    },
    {
        id: 'creatures_4', chapterId: 'creatures', order: 4, category: 'CREATURES',
        name: 'Butterfly Arc', description: 'Symmetric soft wings.',
        difficulty: 2, requiredScore: 80, type: 'NORMAL',
        points: genButterfly(),
        targetType: 'creature_silhouette',
        assistMode: ['ghost_preview', 'auto_align']
    },
    {
        id: 'creatures_5', chapterId: 'creatures', order: 5, category: 'CREATURES',
        name: 'Fox Tail Flow', description: 'Trace the long S-curve tail.',
        difficulty: 2, requiredScore: 80, type: 'NORMAL',
        points: genFoxTail(),
        targetType: 'creature_detail',
        assistMode: ['ghost_preview', 'soft_correction'],
        specialMechanics: ['tail_flow']
    },
    {
        id: 'creatures_6', chapterId: 'creatures', order: 6, category: 'CREATURES',
        name: 'Hummingbird', description: 'Follow the wing pulse path.',
        difficulty: 3, requiredScore: 85, type: 'NORMAL',
        points: genHummingbird(),
        targetType: 'follow_path',
        assistMode: ['ghost_preview', 'highlight_edges'],
        specialMechanics: ['wing_arc']
    },
    {
        id: 'creatures_7', chapterId: 'creatures', order: 7, category: 'CREATURES',
        name: 'Running Dog', description: 'Multi-joint body curve.',
        difficulty: 3, requiredScore: 85, type: 'NORMAL',
        points: genDog(),
        timeLimitSeconds: 20,
        targetType: 'creature_silhouette',
        assistMode: ['ghost_preview', 'slow_motion', 'auto_align'],
        specialMechanics: ['body_curve']
    },
    {
        id: 'creatures_8', chapterId: 'creatures', order: 8, category: 'CREATURES',
        name: 'Owl Mask', description: 'Circular eyes and feather arc.',
        difficulty: 3, requiredScore: 85, type: 'NORMAL',
        points: genOwlMask(),
        timeLimitSeconds: 25,
        targetType: 'creature_detail',
        assistMode: ['ghost_preview', 'soft_correction', 'slow_motion'],
        specialMechanics: ['precision_nodes']
    },
    {
        id: 'creatures_9', chapterId: 'creatures', order: 9, category: 'CREATURES',
        name: 'Combo Creature', description: 'Bird, Fish, and Fox sequence.',
        difficulty: 4, requiredScore: 88, type: 'NORMAL',
        points: combineShapes([genBird(), genFish(), genFoxTail()]),
        timeLimitSeconds: 40,
        targetType: 'creature_combo',
        assistMode: ['ghost_preview', 'auto_align'],
        specialMechanics: ['combo_sequence']
    },
    {
        id: 'creatures_10', chapterId: 'creatures', order: 10, category: 'CREATURES',
        name: 'BOSS: Dragon', description: 'Master the mythical beast.',
        difficulty: 5, requiredScore: 90, type: 'BOSS',
        points: genDragon(),
        timeLimitSeconds: 50,
        targetType: 'creature_detail',
        assistMode: ['ghost_preview', 'slow_motion', 'highlight_edges'],
        specialMechanics: ['multi_phase', 'boss_battle']
    }
];

const CHAPTERS: Chapter[] = [
    { id: 'ch1', title: 'Shapes of Light', description: 'Master the basics of air drawing.', color: 'cyan', rewardBrush: BrushType.NEON, levels: SHAPES_OF_LIGHT_LEVELS },
    { id: 'color_world', title: 'Color World', description: 'Learn to control hues and gradients.', color: 'pink', rewardBrush: BrushType.RAINBOW, levels: COLOR_WORLD_LEVELS },
    { id: 'letters_of_air', title: 'Letters of Air', description: 'Precision writing in mid-air.', color: 'purple', rewardBrush: BrushType.CALLIGRAPHY, levels: LETTERS_OF_AIR_LEVELS },
    { id: 'equations', title: 'Logic Flow', description: 'Solve with strokes.', color: 'blue', rewardBrush: BrushType.COSMIC, levels: EQUATIONS_LEVELS },
    { id: 'creatures', title: 'Life in Motion', description: 'Bring creatures to life.', color: 'green', rewardBrush: BrushType.WIND, levels: CREATURES_LEVELS },
];

const initialUserProgress: UserProgress = {
    xp: 0,
    level: 1,
    currentStreak: 1,
    lastPlayedDate: new Date().toISOString().split('T')[0],
    unlockedAchievements: [],
    unlockedBrushes: [BrushType.NEON],
    unlockedColors: DEFAULT_COLORS,
    completedLevels: {},
    campaignProgress: 0,
    story: {
        currentChapterId: 'ch1',
        currentMissionOrder: 1,
        maxChapterId: 'ch1',
        completedChapters: [],
        completedMissions: {},
        lastPlayedTimestamp: Date.now(),
        hasStarted: false,
    },
    stats: {
        totalDistance: 0,
        shapesDrawn: 0,
        lettersDrawn: 0,
        numbersDrawn: 0,
        animalsDrawn: 0,
        perfectScores: 0,
        consecutivePerfects: 0
    },
    dailyQuests: [
        { id: 'q1', title: 'Draw 50m of Lines', target: 50, current: 0, rewardXp: 100, isCompleted: false, type: 'DISTANCE' },
        { id: 'q2', title: 'Complete 3 Perfect Levels', target: 3, current: 0, rewardXp: 200, isCompleted: false, type: 'PERFECT' }
    ],
    lastQuestDate: new Date().toISOString().split('T')[0]
};

interface AppState {
    isMenuOpen: boolean;
    activeTab: 'PLAY' | 'GALLERY' | 'BADGES';
    isCameraReady: boolean;
    isCameraVisible: boolean;
    isARMode: boolean;
    currentBrush: BrushType;
    brushSize: number;
    currentColor: string;
    symmetryMode: SymmetryMode;
    currentGesture: GestureType;
    strokes: Stroke[];
    undoStack: Stroke[][];
    gameMode: GameMode | null;
    activeLevel: Level | null;
    levelStatus: 'PLAYING' | 'SUCCESS' | 'FAILED';
    currentLevelScore: number;
    lastScore: number | null;
    isSnapToStart: boolean;
    isSwipeToClearEnabled: boolean;
    detectedShape: string | null;
    userProgress: UserProgress;
    savedArtworks: SavedArtwork[];
    chapters: Chapter[];
    newBadge: Achievement | null;

    toggleMenu: (isOpen?: boolean) => void;
    setTab: (tab: 'PLAY' | 'GALLERY' | 'BADGES') => void;
    setCameraReady: (ready: boolean) => void;
    toggleCamera: () => void;
    setARMode: (enabled: boolean) => void;
    setBrush: (brush: BrushType) => void;
    setColor: (color: string) => void;
    setSymmetry: (mode: SymmetryMode) => void;
    setGesture: (gesture: GestureType) => void;
    addStroke: (stroke: Stroke) => void;
    undo: () => void;
    clearCanvas: () => void;
    eraseAt: (x: number, y: number, radius: number) => void;
    saveArtwork: (dataUrl: string) => void;
    setGameMode: (mode: GameMode | null) => void;
    startLevel: (levelId: string) => void;
    exitLevel: () => void;
    completeLevel: (score: number) => void;
    retryLevel: () => void;
    startNextLevel: () => void;
    setCurrentLevelScore: (score: number) => void;
    toggleSnapToStart: () => void;
    toggleSwipeToClear: () => void;
    setDetectedShape: (shape: string | null) => void;
    continueStory: () => void;
    startNewStory: () => void;
    dismissBadge: () => void;
    getAllAchievements: () => Achievement[];
}

export const useAppStore = create<AppState>((set, get) => ({
    isMenuOpen: false,
    activeTab: 'PLAY',
    isCameraReady: false,
    isCameraVisible: true,
    isARMode: false,
    currentBrush: BrushType.NEON,
    brushSize: 5,
    currentColor: '#00F0FF',
    symmetryMode: SymmetryMode.NONE,
    currentGesture: GestureType.IDLE,
    strokes: [],
    undoStack: [],
    gameMode: null,
    activeLevel: null,
    levelStatus: 'PLAYING',
    currentLevelScore: 0,
    lastScore: null,
    isSnapToStart: true,
    isSwipeToClearEnabled: true,
    detectedShape: null,
    userProgress: initialUserProgress,
    savedArtworks: [],
    chapters: CHAPTERS,
    newBadge: null,

    toggleMenu: (isOpen) => set((state) => ({ isMenuOpen: isOpen !== undefined ? isOpen : !state.isMenuOpen })),
    setTab: (tab) => set({ activeTab: tab }),
    setCameraReady: (ready) => set({ isCameraReady: ready }),
    toggleCamera: () => set((state) => ({ isCameraVisible: !state.isCameraVisible })),
    setARMode: (enabled) => set({ isARMode: enabled }),
    setBrush: (brush) => set({ currentBrush: brush }),
    setColor: (color) => set({ currentColor: color }),
    setSymmetry: (mode) => set({ symmetryMode: mode }),
    setGesture: (gesture) => set({ currentGesture: gesture }),
    
    addStroke: (stroke) => set((state) => {
        const newStrokes = [...state.strokes, stroke];
        const newStack = [...state.undoStack, state.strokes];
        
        let newStats = { ...state.userProgress.stats };
        if (stroke.points.length > 0) {
            let dist = 0;
            for(let i=0; i<stroke.points.length-1; i++) dist += distance(stroke.points[i], stroke.points[i+1]);
            newStats.totalDistance += dist;
        }
        if (stroke.shapeLabel) {
            if (['Circle','Triangle','Square','Polygon'].includes(stroke.shapeLabel)) newStats.shapesDrawn++;
            // Basic detection simulation for letters/numbers would go here in a real app
        }

        return {
            strokes: newStrokes,
            undoStack: newStack.slice(-20), // Limit history
            userProgress: { ...state.userProgress, stats: newStats }
        };
    }),

    undo: () => set((state) => {
        if (state.undoStack.length === 0) return {};
        const previousStrokes = state.undoStack[state.undoStack.length - 1];
        return {
            strokes: previousStrokes,
            undoStack: state.undoStack.slice(0, -1)
        };
    }),

    clearCanvas: () => set({ strokes: [], undoStack: [] }),

    eraseAt: (x, y, radius) => set((state) => {
        const radiusNorm = radius / 1000; // Approx normalized
        const newStrokes = state.strokes.filter(stroke => {
            // Check if any point in stroke is within radius
            // Optimization: checking bounding box first would be better but simple iteration for now
            return !stroke.points.some(p => Math.hypot(p.x - x, p.y - y) < radiusNorm);
        });
        if (newStrokes.length !== state.strokes.length) {
            return { strokes: newStrokes };
        }
        return {};
    }),

    saveArtwork: (dataUrl) => set((state) => {
        const newArt: SavedArtwork = {
            id: Date.now().toString(),
            dataUrl,
            date: Date.now(),
            title: `Artwork ${state.savedArtworks.length + 1}`
        };
        return { savedArtworks: [newArt, ...state.savedArtworks] };
    }),

    setGameMode: (mode) => set({ gameMode: mode }),

    startLevel: (levelId) => {
        const chapter = CHAPTERS.find(c => c.levels.some(l => l.id === levelId));
        const level = chapter?.levels.find(l => l.id === levelId) || null;
        set({ 
            activeLevel: level, 
            levelStatus: 'PLAYING', 
            currentLevelScore: 0, 
            strokes: [], 
            undoStack: [],
            isMenuOpen: false
        });
    },

    exitLevel: () => set({ activeLevel: null, strokes: [] }),

    completeLevel: (score) => set((state) => {
        if (!state.activeLevel) return {};
        const isSuccess = score >= state.activeLevel.requiredScore;
        const status = isSuccess ? 'SUCCESS' : 'FAILED';
        
        if (!isSuccess) return { levelStatus: status, lastScore: score };

        // Handle Success
        let newProgress = { ...state.userProgress };
        
        // XP Reward
        const baseXp = state.activeLevel.difficulty * 100;
        const scoreBonus = Math.floor(score * 2);
        newProgress.xp += baseXp + scoreBonus;

        // Level Up Logic (Simple quadratic curve)
        const nextLevelXp = 20 * Math.pow(newProgress.level, 2);
        if (newProgress.xp >= nextLevelXp) {
            newProgress.level++;
        }

        // Stats Update
        if (score >= 95) {
            newProgress.stats.perfectScores++;
            newProgress.stats.consecutivePerfects++;
        } else {
            newProgress.stats.consecutivePerfects = 0;
        }

        // Save High Score
        const oldScore = newProgress.completedLevels[state.activeLevel.id] || 0;
        if (score > oldScore) {
            newProgress.completedLevels[state.activeLevel.id] = score;
        }

        // Story Progression
        const currentCh = state.chapters.find(c => c.id === newProgress.story.currentChapterId);
        if (currentCh && state.gameMode === 'CAMPAIGN') {
             // If this was the current mission
             if (state.activeLevel.order === newProgress.story.currentMissionOrder && 
                 state.activeLevel.chapterId === newProgress.story.currentChapterId) {
                 
                 // Mark mission as complete
                 if (!newProgress.story.completedMissions[currentCh.id]) {
                     newProgress.story.completedMissions[currentCh.id] = [];
                 }
                 if (!newProgress.story.completedMissions[currentCh.id].includes(state.activeLevel.order)) {
                     newProgress.story.completedMissions[currentCh.id].push(state.activeLevel.order);
                 }

                 // Advance
                 if (state.activeLevel.order < currentCh.levels.length) {
                     newProgress.story.currentMissionOrder++;
                 } else {
                     // Chapter Complete
                     if (!newProgress.story.completedChapters.includes(currentCh.id)) {
                         newProgress.story.completedChapters.push(currentCh.id);
                     }
                     // Unlock next chapter
                     const chIndex = state.chapters.findIndex(c => c.id === currentCh.id);
                     if (chIndex < state.chapters.length - 1) {
                         const nextCh = state.chapters[chIndex + 1];
                         newProgress.story.currentChapterId = nextCh.id;
                         newProgress.story.maxChapterId = nextCh.id;
                         newProgress.story.currentMissionOrder = 1;
                         // Unlock reward brush
                         if (currentCh.rewardBrush && !newProgress.unlockedBrushes.includes(currentCh.rewardBrush)) {
                             newProgress.unlockedBrushes.push(currentCh.rewardBrush);
                         }
                     }
                 }
             }
        }

        // Check Achievements
        let newlyUnlockedBadge: Achievement | null = null;
        ACHIEVEMENTS.forEach(ach => {
            if (!newProgress.unlockedAchievements.includes(ach.id)) {
                if (ach.condition(newProgress.stats, newProgress)) {
                    newProgress.unlockedAchievements.push(ach.id);
                    newProgress.xp += ach.xpReward;
                    newlyUnlockedBadge = ach;
                }
            }
        });

        return {
            levelStatus: status,
            lastScore: score,
            userProgress: newProgress,
            newBadge: newlyUnlockedBadge || state.newBadge
        };
    }),

    retryLevel: () => set((state) => ({ 
        levelStatus: 'PLAYING', 
        currentLevelScore: 0, 
        strokes: [], 
        undoStack: [] 
    })),

    startNextLevel: () => {
        const state = get();
        if (!state.activeLevel) return;
        
        // Find next level in current chapter or next chapter
        const currentCh = state.chapters.find(c => c.id === state.activeLevel!.chapterId);
        if (!currentCh) return;

        const nextOrder = state.activeLevel.order + 1;
        const nextLevel = currentCh.levels.find(l => l.order === nextOrder);

        if (nextLevel) {
            get().startLevel(nextLevel.id);
        } else {
             // Try next chapter
             const chIndex = state.chapters.findIndex(c => c.id === currentCh.id);
             if (chIndex < state.chapters.length - 1) {
                 const nextCh = state.chapters[chIndex + 1];
                 if (nextCh.levels.length > 0) {
                     get().startLevel(nextCh.levels[0].id);
                 } else {
                     set({ activeLevel: null }); // No more levels
                 }
             } else {
                 set({ activeLevel: null }); // Game Complete
             }
        }
    },

    setCurrentLevelScore: (score) => set({ currentLevelScore: score }),
    toggleSnapToStart: () => set((state) => ({ isSnapToStart: !state.isSnapToStart })),
    toggleSwipeToClear: () => set((state) => ({ isSwipeToClearEnabled: !state.isSwipeToClearEnabled })),
    setDetectedShape: (shape) => set({ detectedShape: shape }),

    continueStory: () => {
        const state = get();
        const story = state.userProgress.story;
        if (!story.hasStarted) return;
        
        const ch = state.chapters.find(c => c.id === story.currentChapterId);
        if (ch) {
            const lvl = ch.levels.find(l => l.order === story.currentMissionOrder);
            if (lvl) {
                set({ gameMode: 'CAMPAIGN' });
                get().startLevel(lvl.id);
            }
        }
    },

    startNewStory: () => set((state) => ({
        userProgress: {
            ...initialUserProgress,
            story: { ...initialUserProgress.story, hasStarted: true }
        },
        gameMode: 'CAMPAIGN',
        activeLevel: null
    })),

    dismissBadge: () => set({ newBadge: null }),
    getAllAchievements: () => ACHIEVEMENTS
}));
