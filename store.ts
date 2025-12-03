
import { create } from 'zustand';
import { BrushType, GestureType, Stroke, Level, UserProgress, SavedArtwork, Point, GameMode, Achievement, Chapter, SymmetryMode } from './types';
import { distance } from './utils/math';

// --- CONSTANTS & ASSETS ---

const DEFAULT_COLORS = ['#00F0FF', '#7000FF', '#FF0055', '#FFE600', '#00FF99', '#FFFFFF'];

// --- ACHIEVEMENTS (BADGES) ---
const ACHIEVEMENTS: Achievement[] = [
    // Core Gameplay Badges
    { id: 'shape_master', name: 'Shape Master', icon: '📐', description: 'Draw 50 shapes.', xpReward: 500, condition: (s) => s.shapesDrawn >= 50 },
    { id: 'combo_king', name: 'Combo King', icon: '🔥', description: 'Reach a x3 Combo (3 perfect levels in a row).', xpReward: 300, condition: (s) => s.consecutivePerfects >= 3 },
    { id: 'streak_week', name: 'Dedicated', icon: '📅', description: 'Reach a 7-day streak.', xpReward: 2000, condition: (_, p) => p.currentStreak >= 7 },

    // Chapter Completion Badges
    { id: 'badge_ch1', name: 'Illuminator', icon: '✨', description: 'Complete Chapter 1: Shapes of Light', xpReward: 1000, condition: (_, p) => p.story.completedChapters.includes('ch1') },
    { id: 'badge_ch2', name: 'Chromancer', icon: '🎨', description: 'Complete Chapter 2: Color World', xpReward: 1000, condition: (_, p) => p.story.completedChapters.includes('ch2') },
    { id: 'badge_ch3', name: 'Scribe', icon: '✍️', description: 'Complete Chapter 3: Letters of Air', xpReward: 1000, condition: (_, p) => p.story.completedChapters.includes('ch3') },
    { id: 'badge_ch4', name: 'Logician', icon: '🧠', description: 'Complete Chapter 4: Logic Flow', xpReward: 1000, condition: (_, p) => p.story.completedChapters.includes('ch4') },
    { id: 'badge_ch5', name: 'Lifebringer', icon: '🐉', description: 'Complete Chapter 5: Life in Motion', xpReward: 1000, condition: (_, p) => p.story.completedChapters.includes('ch5') },
    { id: 'badge_ch6', name: 'Maestro', icon: '🎵', description: 'Complete Chapter 6: Symphony', xpReward: 1000, condition: (_, p) => p.story.completedChapters.includes('ch6') },
    { id: 'badge_ch7', name: 'Grandmaster', icon: '👑', description: 'Complete Chapter 7: Air Master', xpReward: 1500, condition: (_, p) => p.story.completedChapters.includes('ch7') },
    { id: 'badge_ch8', name: 'Navigator', icon: '🧭', description: 'Complete Chapter 8: Motion Path', xpReward: 1500, condition: (_, p) => p.story.completedChapters.includes('ch8') },
    { id: 'badge_ch9', name: 'Reflector', icon: '🪞', description: 'Complete Chapter 9: Mirror Dimension', xpReward: 1500, condition: (_, p) => p.story.completedChapters.includes('ch9') },
    { id: 'badge_ch10', name: 'Dualist', icon: '⚔️', description: 'Complete Chapter 10: Dual Path', xpReward: 2000, condition: (_, p) => p.story.completedChapters.includes('ch10') },
];

const normalizeShape = (points: number[][]): Point[] => points.map(p => ({ x: p[0], y: p[1] }));

// --- GEOMETRY GENERATORS (SCALED UP FOR MOBILE) ---

const combine = (...shapes: Point[][]) => shapes.flat();

// Primitives - Increased Radius defaults from 0.35 to 0.42/0.45
const genLine = (x1: number, y1: number, x2: number, y2: number) => normalizeShape([[x1, y1], [x2, y2]]);
const genPoly = (sides: number, radius: number = 0.42, rot: number = -Math.PI/2, cx: number = 0.5, cy: number = 0.5) => {
    const pts = [];
    for(let i=0; i<=sides; i++) {
        const t = (i/sides) * Math.PI * 2 + rot;
        pts.push([cx + radius * Math.cos(t), cy + radius * Math.sin(t)]);
    }
    return normalizeShape(pts);
};
const genArc = (startAng: number, endAng: number, r: number = 0.42, cx: number = 0.5, cy: number = 0.5) => {
    const pts = [];
    const steps = 40;
    for(let i=0; i<=steps; i++) {
        const t = startAng + (i/steps) * (endAng - startAng);
        pts.push([cx + r * Math.cos(t), cy + r * Math.sin(t)]);
    }
    return normalizeShape(pts);
};

// Organic / Curves
const genSine = (freq: number, amp: number = 0.25) => { // Increased Amplitude
    const pts = [];
    for(let i=0; i<=60; i++) {
        const x = 0.05 + (i/60)*0.9; // Wider X range
        const y = 0.5 + amp * Math.sin((i/60) * Math.PI * 2 * freq);
        pts.push([x, y]);
    }
    return normalizeShape(pts);
};
const genSpiral = (turns: number) => {
    const pts = [];
    for(let i=0; i<=100; i++) {
        const t = (i/100) * Math.PI * 2 * turns;
        const r = 0.05 + (0.42 * (i/100)); // Larger max radius
        const x = 0.5 + r * Math.cos(t);
        const y = 0.5 + r * Math.sin(t);
        pts.push([x,y]);
    }
    return normalizeShape(pts);
};
const genInfinity = () => {
    const pts = [];
    for(let i=0; i<=80; i++) {
        const t = (i/80) * Math.PI * 2;
        const scale = 0.42; // Larger scale
        const x = 0.5 + (scale * Math.cos(t)) / (1 + Math.sin(t)*Math.sin(t));
        const y = 0.5 + (scale * Math.sin(t) * Math.cos(t)) / (1 + Math.sin(t)*Math.sin(t));
        pts.push([x, y]);
    }
    return normalizeShape(pts);
};

// Latin Letters (Professional Stroke - Scaled)
const genLetterA = () => combine(genLine(0.15, 0.85, 0.5, 0.15), genLine(0.5, 0.15, 0.85, 0.85), genLine(0.35, 0.55, 0.65, 0.55));
const genLetterB = () => combine(genLine(0.2, 0.1, 0.2, 0.9), genArc(-Math.PI/2, Math.PI/2, 0.2, 0.4, 0.3), genArc(-Math.PI/2, Math.PI/2, 0.2, 0.4, 0.7));
const genLetterC = () => normalizeShape([...Array(40)].map((_,i) => { const t = Math.PI/4 + (i/40)*1.5*Math.PI; return [0.6+0.35*Math.cos(t), 0.5+0.35*Math.sin(t)] }).reverse());
const genLetterD = () => combine(genLine(0.25, 0.15, 0.25, 0.85), genArc(-Math.PI/2, Math.PI/2, 0.35, 0.25, 0.5));
const genLetterE = () => combine(genLine(0.25,0.15,0.25,0.85), genLine(0.25,0.15,0.75,0.15), genLine(0.25,0.5,0.65,0.5), genLine(0.25,0.85,0.75,0.85));
const genLetterG = () => combine(genLetterC(), genLine(0.5, 0.5, 0.75, 0.5), genLine(0.75, 0.5, 0.75, 0.7));
const genLetterO = () => genPoly(30, 0.4, 0);
const genLetterR = () => combine(genLine(0.25, 0.15, 0.25, 0.85), genArc(-Math.PI/2, Math.PI/2, 0.2, 0.45, 0.35), genLine(0.45, 0.5, 0.75, 0.85));
const genLetterS = () => {
    const pts = []; 
    for(let i=0; i<=60; i++) { const t=i/60*Math.PI*2; pts.push([0.5+0.25*Math.sin(t), 0.2+0.6*(i/60)]); } // Parametric S scaled
    return normalizeShape(pts);
};
const genLetterZ = () => normalizeShape([[0.25,0.2], [0.75,0.2], [0.25,0.8], [0.75,0.8]]);

// Logic & Math (Scaled)
const genNum8 = () => {
    const pts = []; for(let i=0; i<=360; i+=5) { const t=i*Math.PI/180; pts.push([0.5+0.3*Math.sin(t), 0.5+0.3*Math.sin(2*t)]); } return normalizeShape(pts);
}

// Creatures (Scaled)
const genFish = () => {
    const pts = []; for(let i=0; i<=360; i+=10) { const t=i*Math.PI/180; if(i>160 && i<200) continue; pts.push([0.5+0.4*Math.cos(t), 0.5+0.2*Math.sin(t)]); }
    pts.push([0.15,0.5],[0.05,0.35],[0.05,0.65],[0.15,0.5]); return normalizeShape(pts);
}
const genButterfly = () => {
    const pts = []; for(let t=0; t<=Math.PI*2; t+=0.1) { const r = Math.exp(Math.cos(t)) - 2*Math.cos(4*t) + Math.pow(Math.sin(t/12), 5); pts.push([0.5+0.1*r*Math.cos(t), 0.5+0.1*r*Math.sin(t)]); } return normalizeShape(pts);
}

// Complex
const genMandala = () => {
    const pts = []; const petals=8; for(let i=0; i<=160; i++) { const t=i/160*Math.PI*2; const r=0.25+0.18*Math.sin(petals*t); pts.push([0.5+r*Math.cos(t), 0.5+r*Math.sin(t)]); } return normalizeShape(pts);
}
const genTrebleClef = () => genSpiral(2.8);

// --- CHAPTER DATA STRUCTURE ---

// 1. SHAPES OF LIGHT
const CH1: Level[] = [
    { id: 'c1_1', chapterId: 'ch1', order: 1, category: 'SHAPES', name: 'The Origin', difficulty: 1, requiredScore: 70, type: 'NORMAL', points: genPoly(30, 0.35), instructions: "Trace the center circle." }, // UPDATED: 0.35 radius
    { id: 'c1_2', chapterId: 'ch1', order: 2, category: 'SHAPES', name: 'Vertical Beam', difficulty: 1, requiredScore: 75, type: 'NORMAL', points: genLine(0.5,0.9,0.5,0.1), instructions: "Draw straight up." },
    { id: 'c1_3', chapterId: 'ch1', order: 3, category: 'SHAPES', name: 'Horizon', difficulty: 1, requiredScore: 75, type: 'NORMAL', points: genLine(0.1,0.5,0.9,0.5), instructions: "Draw straight across." },
    { id: 'c1_4', chapterId: 'ch1', order: 4, category: 'SHAPES', name: 'Trinity', difficulty: 1, requiredScore: 80, type: 'NORMAL', points: genPoly(3, 0.4), instructions: "Connect the triangle." },
    { id: 'c1_5', chapterId: 'ch1', order: 5, category: 'SHAPES', name: 'Box of Light', difficulty: 1, requiredScore: 80, type: 'NORMAL', points: genPoly(4, 0.4, -Math.PI/4), instructions: "Frame the square." },
    { id: 'c1_6', chapterId: 'ch1', order: 6, category: 'SHAPES', name: 'Eclipse', difficulty: 2, requiredScore: 80, type: 'NORMAL', points: genPoly(30, 0.42), instructions: "Perfect circle." },
    { id: 'c1_7', chapterId: 'ch1', order: 7, category: 'SHAPES', name: 'Crescent', difficulty: 2, requiredScore: 85, type: 'NORMAL', points: genArc(Math.PI*0.7, Math.PI*2.3, 0.4), instructions: "Trace the moon arc." },
    { id: 'c1_8', chapterId: 'ch1', order: 8, category: 'SHAPES', name: 'Diamond', difficulty: 2, requiredScore: 85, type: 'NORMAL', points: genPoly(4, 0.42, 0), instructions: "Balance the diamond." },
    { id: 'c1_9', chapterId: 'ch1', order: 9, category: 'SHAPES', name: 'Star', difficulty: 3, requiredScore: 85, type: 'NORMAL', points: genPoly(5, 0.45, -Math.PI/2), instructions: "Five points of light." },
    { id: 'c1_10', chapterId: 'ch1', order: 10, category: 'SHAPES', name: 'Hexagon Core', difficulty: 3, requiredScore: 90, type: 'BOSS', points: genPoly(6, 0.45), instructions: "BOSS: Perfect hexagon." },
];

// 2. COLOR WORLD
const CH2: Level[] = [
    { id: 'c2_1', chapterId: 'ch2', order: 1, category: 'COLORS', name: 'Red Drop', difficulty: 1, requiredScore: 75, type: 'NORMAL', points: genPoly(30, 0.35), instructions: "Fill the red core." }, // UPDATED: 0.35 radius
    { id: 'c2_2', chapterId: 'ch2', order: 2, category: 'COLORS', name: 'Blue Wave', difficulty: 1, requiredScore: 75, type: 'NORMAL', points: genSine(1, 0.25), instructions: "Ride the blue wave." },
    { id: 'c2_3', chapterId: 'ch2', order: 3, category: 'COLORS', name: 'Green Leaf', difficulty: 2, requiredScore: 80, type: 'NORMAL', points: combine(genArc(0, Math.PI, 0.25), genArc(Math.PI, 0, 0.25)), instructions: "Trace the leaf shape." },
    { id: 'c2_4', chapterId: 'ch2', order: 4, category: 'COLORS', name: 'Yellow Sun', difficulty: 2, requiredScore: 80, type: 'NORMAL', points: genPoly(12, 0.35), instructions: "Circle the sun." },
    { id: 'c2_5', chapterId: 'ch2', order: 5, category: 'COLORS', name: 'Purple Rain', difficulty: 2, requiredScore: 80, type: 'NORMAL', points: combine(genLine(0.3,0.1,0.3,0.6), genLine(0.5,0.2,0.5,0.7), genLine(0.7,0.1,0.7,0.6)), instructions: "Draw falling rain." },
    { id: 'c2_6', chapterId: 'ch2', order: 6, category: 'COLORS', name: 'Orange Slice', difficulty: 3, requiredScore: 85, type: 'NORMAL', points: genArc(0, Math.PI, 0.42), instructions: "Half circle slice." },
    { id: 'c2_7', chapterId: 'ch2', order: 7, category: 'COLORS', name: 'Cyan Prism', difficulty: 3, requiredScore: 85, type: 'NORMAL', points: genPoly(3, 0.4), instructions: "Refract the light." },
    { id: 'c2_8', chapterId: 'ch2', order: 8, category: 'COLORS', name: 'Pink Ribbon', difficulty: 3, requiredScore: 85, type: 'NORMAL', points: genInfinity(), instructions: "Loop the loop." },
    { id: 'c2_9', chapterId: 'ch2', order: 9, category: 'COLORS', name: 'White Flash', difficulty: 3, requiredScore: 90, type: 'NORMAL', points: genPoly(4, 0.25), instructions: "Small precise square." }, // UPDATED: 0.25
    { id: 'c2_10', chapterId: 'ch2', order: 10, category: 'COLORS', name: 'Rainbow Arch', difficulty: 4, requiredScore: 90, type: 'BOSS', points: combine(genArc(Math.PI, 0, 0.45), genArc(Math.PI, 0, 0.38)), instructions: "BOSS: Double rainbow." },
];

// 3. LATIN LETTERS (THE REQUESTED CHAPTER)
const CH3: Level[] = [
    { id: 'c3_1', chapterId: 'ch3', order: 1, category: 'LETTERS', name: 'Letter A', difficulty: 1, requiredScore: 80, type: 'NORMAL', points: genLetterA(), instructions: "Up, Down, Across. The Foundation." },
    { id: 'c3_2', chapterId: 'ch3', order: 2, category: 'LETTERS', name: 'Letter C', difficulty: 1, requiredScore: 80, type: 'NORMAL', points: genLetterC(), instructions: "Open curve. Keep it round." },
    { id: 'c3_3', chapterId: 'ch3', order: 3, category: 'LETTERS', name: 'Letter O', difficulty: 1, requiredScore: 80, type: 'NORMAL', points: genLetterO(), instructions: "Closed loop. Connect the ends." },
    { id: 'c3_4', chapterId: 'ch3', order: 4, category: 'LETTERS', name: 'Letter S', difficulty: 2, requiredScore: 85, type: 'NORMAL', points: genLetterS(), instructions: "Serpentine flow. Smooth S-curve." },
    { id: 'c3_5', chapterId: 'ch3', order: 5, category: 'LETTERS', name: 'Letter Z', difficulty: 2, requiredScore: 85, type: 'NORMAL', points: genLetterZ(), instructions: "Sharp turns. Zig-Zag." },
    { id: 'c3_6', chapterId: 'ch3', order: 6, category: 'LETTERS', name: 'Letter D', difficulty: 2, requiredScore: 85, type: 'NORMAL', points: genLetterD(), instructions: "Vertical back, round belly." },
    { id: 'c3_7', chapterId: 'ch3', order: 7, category: 'LETTERS', name: 'Letter B', difficulty: 3, requiredScore: 85, type: 'NORMAL', points: genLetterB(), instructions: "Double bump. Spine first." },
    { id: 'c3_8', chapterId: 'ch3', order: 8, category: 'LETTERS', name: 'Letter R', difficulty: 3, requiredScore: 85, type: 'NORMAL', points: genLetterR(), instructions: "Loop and kick." },
    { id: 'c3_9', chapterId: 'ch3', order: 9, category: 'LETTERS', name: 'Letter E', difficulty: 3, requiredScore: 85, type: 'NORMAL', points: genLetterE(), instructions: "Four strokes. Align horizontals." },
    { id: 'c3_10', chapterId: 'ch3', order: 10, category: 'LETTERS', name: 'Word: AIR', difficulty: 4, requiredScore: 90, type: 'BOSS', points: combine(genLetterA(), genLine(0.5,0.2,0.5,0.8), genLetterR()), instructions: "BOSS: Write A - I - R." },
];

// 4. LOGIC FLOW (Numbers/Math)
const CH4: Level[] = [
    { id: 'c4_1', chapterId: 'ch4', order: 1, category: 'NUMBERS', name: 'One', difficulty: 1, requiredScore: 80, type: 'NORMAL', points: genLine(0.5,0.15,0.5,0.85), instructions: "Simple vertical." },
    { id: 'c4_2', chapterId: 'ch4', order: 2, category: 'NUMBERS', name: 'Zero', difficulty: 1, requiredScore: 80, type: 'NORMAL', points: genPoly(20, 0.4, 0), instructions: "The void." }, // UPDATED: 0.4
    { id: 'c4_3', chapterId: 'ch4', order: 3, category: 'NUMBERS', name: 'Seven', difficulty: 2, requiredScore: 80, type: 'NORMAL', points: normalizeShape([[0.2,0.15],[0.8,0.15],[0.4,0.85]]), instructions: "Across and down." },
    { id: 'c4_4', chapterId: 'ch4', order: 4, category: 'EQUATIONS', name: 'Plus', difficulty: 2, requiredScore: 85, type: 'NORMAL', points: combine(genLine(0.5,0.2,0.5,0.8), genLine(0.2,0.5,0.8,0.5)), instructions: "Intersection." },
    { id: 'c4_5', chapterId: 'ch4', order: 5, category: 'EQUATIONS', name: 'Minus', difficulty: 2, requiredScore: 85, type: 'NORMAL', points: genLine(0.2,0.5,0.8,0.5), instructions: "Subtraction." },
    { id: 'c4_6', chapterId: 'ch4', order: 6, category: 'EQUATIONS', name: 'Equals', difficulty: 2, requiredScore: 85, type: 'NORMAL', points: combine(genLine(0.2,0.4,0.8,0.4), genLine(0.2,0.6,0.8,0.6)), instructions: "Parallel truth." },
    { id: 'c4_7', chapterId: 'ch4', order: 7, category: 'NUMBERS', name: 'Eight', difficulty: 3, requiredScore: 85, type: 'NORMAL', points: genNum8(), instructions: "Infinite loop." },
    { id: 'c4_8', chapterId: 'ch4', order: 8, category: 'EQUATIONS', name: 'Multiply', difficulty: 3, requiredScore: 85, type: 'NORMAL', points: combine(genLine(0.2,0.2,0.8,0.8), genLine(0.8,0.2,0.2,0.8)), instructions: "X factor." },
    { id: 'c4_9', chapterId: 'ch4', order: 9, category: 'EQUATIONS', name: 'Divide', difficulty: 3, requiredScore: 85, type: 'NORMAL', points: combine(genLine(0.2,0.8,0.8,0.2), genPoly(4,0.06,0,0.2,0.2), genPoly(4,0.06,0,0.8,0.8)), instructions: "Slash." }, // UPDATED: 0.06
    { id: 'c4_10', chapterId: 'ch4', order: 10, category: 'EQUATIONS', name: 'Equation', difficulty: 4, requiredScore: 90, type: 'BOSS', points: combine(genLine(0.1,0.2,0.1,0.8), genLine(0.25,0.5,0.35,0.5), genLine(0.5,0.2,0.5,0.8)), instructions: "BOSS: 1 + 1." },
];

// 5. LIFE IN MOTION (Creatures)
const CH5: Level[] = [
    { id: 'c5_1', chapterId: 'ch5', order: 1, category: 'CREATURES', name: 'Egg', difficulty: 1, requiredScore: 75, type: 'NORMAL', points: genPoly(20, 0.35), instructions: "Beginnings." }, // UPDATED: 0.35
    { id: 'c5_2', chapterId: 'ch5', order: 2, category: 'CREATURES', name: 'Snake', difficulty: 2, requiredScore: 80, type: 'NORMAL', points: genSine(2), instructions: "Slither." },
    { id: 'c5_3', chapterId: 'ch5', order: 3, category: 'CREATURES', name: 'Fish', difficulty: 2, requiredScore: 80, type: 'NORMAL', points: genFish(), instructions: "Swim path." },
    { id: 'c5_4', chapterId: 'ch5', order: 4, category: 'CREATURES', name: 'Bat Wing', difficulty: 2, requiredScore: 80, type: 'NORMAL', points: combine(genLine(0.6,0.5,0.2,0.3), genLine(0.2,0.3,0.2,0.7), genLine(0.2,0.7,0.6,0.5)), instructions: "Wing flap." },
    { id: 'c5_5', chapterId: 'ch5', order: 5, category: 'CREATURES', name: 'Cat Ear', difficulty: 2, requiredScore: 85, type: 'NORMAL', points: combine(genLine(0.2,0.6,0.4,0.3), genLine(0.4,0.3,0.6,0.6)), instructions: "Perked up." },
    { id: 'c5_6', chapterId: 'ch5', order: 6, category: 'CREATURES', name: 'Snail Shell', difficulty: 3, requiredScore: 85, type: 'NORMAL', points: genSpiral(2), instructions: "Slow spiral." },
    { id: 'c5_7', chapterId: 'ch5', order: 7, category: 'CREATURES', name: 'Spider Web', difficulty: 3, requiredScore: 85, type: 'NORMAL', points: combine(genPoly(6, 0.4), genPoly(6, 0.2)), instructions: "Weave." },
    { id: 'c5_8', chapterId: 'ch5', order: 8, category: 'CREATURES', name: 'Turtle Shell', difficulty: 3, requiredScore: 85, type: 'NORMAL', points: genPoly(6, 0.35), instructions: "Hard back." },
    { id: 'c5_9', chapterId: 'ch5', order: 9, category: 'CREATURES', name: 'Beak', difficulty: 3, requiredScore: 85, type: 'NORMAL', points: normalizeShape([[0.2,0.5],[0.8,0.3],[0.8,0.7],[0.2,0.5]]), instructions: "Sharp peck." },
    { id: 'c5_10', chapterId: 'ch5', order: 10, category: 'CREATURES', name: 'Butterfly', difficulty: 4, requiredScore: 90, type: 'BOSS', points: genButterfly(), instructions: "BOSS: Full wingspan." },
];

// 6. SYMPHONY (Music)
const CH6: Level[] = [
    { id: 'c6_1', chapterId: 'ch6', order: 1, category: 'SYMPHONY', name: 'Silence', difficulty: 1, requiredScore: 80, type: 'NORMAL', points: genLine(0.05,0.5,0.95,0.5), instructions: "Flatline." },
    { id: 'c6_2', chapterId: 'ch6', order: 2, category: 'SYMPHONY', name: 'Pulse', difficulty: 1, requiredScore: 80, type: 'NORMAL', points: normalizeShape([[0.05,0.5],[0.3,0.5],[0.5,0.1],[0.7,0.5],[0.95,0.5]]), instructions: "Heartbeat." },
    { id: 'c6_3', chapterId: 'ch6', order: 3, category: 'SYMPHONY', name: 'Low Freq', difficulty: 2, requiredScore: 80, type: 'NORMAL', points: genSine(1, 0.3), instructions: "Bass wave." },
    { id: 'c6_4', chapterId: 'ch6', order: 4, category: 'SYMPHONY', name: 'High Freq', difficulty: 2, requiredScore: 80, type: 'NORMAL', points: genSine(4, 0.2), instructions: "Treble wave." },
    { id: 'c6_5', chapterId: 'ch6', order: 5, category: 'SYMPHONY', name: 'Crescendo', difficulty: 2, requiredScore: 85, type: 'NORMAL', points: normalizeShape([[0.1,0.5],[0.9,0.1],[0.9,0.9],[0.1,0.5]]), instructions: "Getting louder." },
    { id: 'c6_6', chapterId: 'ch6', order: 6, category: 'SYMPHONY', name: 'Decrescendo', difficulty: 2, requiredScore: 85, type: 'NORMAL', points: normalizeShape([[0.9,0.5],[0.1,0.1],[0.1,0.9],[0.9,0.5]]), instructions: "Fading out." },
    { id: 'c6_7', chapterId: 'ch6', order: 7, category: 'SYMPHONY', name: 'Sawtooth', difficulty: 3, requiredScore: 85, type: 'NORMAL', points: normalizeShape([[0.05,0.5],[0.25,0.1],[0.25,0.9],[0.5,0.1],[0.5,0.9],[0.75,0.1],[0.75,0.9],[0.95,0.5]]), instructions: "Synth wave." },
    { id: 'c6_8', chapterId: 'ch6', order: 8, category: 'SYMPHONY', name: 'Square Wave', difficulty: 3, requiredScore: 85, type: 'NORMAL', points: normalizeShape([[0.05,0.5],[0.05,0.1],[0.25,0.1],[0.25,0.9],[0.5,0.9],[0.5,0.1],[0.75,0.1],[0.75,0.9],[0.95,0.9],[0.95,0.5]]), instructions: "Digital sound." },
    { id: 'c6_9', chapterId: 'ch6', order: 9, category: 'SYMPHONY', name: 'Drum Fill', difficulty: 3, requiredScore: 90, type: 'NORMAL', points: combine(genPoly(4,0.15), genPoly(4,0.15,0,0.5,0.5), genPoly(4,0.15,0,0.8,0.5)), instructions: "Rapid beats." },
    { id: 'c6_10', chapterId: 'ch6', order: 10, category: 'SYMPHONY', name: 'Treble Clef', difficulty: 4, requiredScore: 90, type: 'BOSS', points: genTrebleClef(), instructions: "BOSS: The melody." },
];

// 7. AIR MASTER (Complex)
const CH7: Level[] = [
    { id: 'c7_1', chapterId: 'ch7', order: 1, category: 'AIR_MASTER', name: 'Triangle Stack', difficulty: 2, requiredScore: 80, type: 'NORMAL', points: combine(genPoly(3,0.25, -Math.PI/2, 0.5, 0.35), genPoly(3,0.4, -Math.PI/2, 0.5, 0.6)), instructions: "Double delta." },
    { id: 'c7_2', chapterId: 'ch7', order: 2, category: 'AIR_MASTER', name: 'Circle Stack', difficulty: 2, requiredScore: 80, type: 'NORMAL', points: combine(genPoly(30,0.25), genPoly(30,0.45)), instructions: "Target." },
    { id: 'c7_3', chapterId: 'ch7', order: 3, category: 'AIR_MASTER', name: 'Hourglass', difficulty: 2, requiredScore: 85, type: 'NORMAL', points: normalizeShape([[0.2,0.15],[0.8,0.15],[0.2,0.85],[0.8,0.85],[0.2,0.15]]), instructions: "Time flow." },
    { id: 'c7_4', chapterId: 'ch7', order: 4, category: 'AIR_MASTER', name: 'Star of David', difficulty: 3, requiredScore: 85, type: 'NORMAL', points: combine(genPoly(3,0.4,-Math.PI/2), genPoly(3,0.4,Math.PI/2)), instructions: "Interlock." },
    { id: 'c7_5', chapterId: 'ch7', order: 5, category: 'AIR_MASTER', name: 'Atom', difficulty: 3, requiredScore: 85, type: 'NORMAL', points: combine(genPoly(30,0.45), genLine(0.1,0.5,0.9,0.5), genLine(0.5,0.1,0.5,0.9)), instructions: "Nucleus." },
    { id: 'c7_6', chapterId: 'ch7', order: 6, category: 'AIR_MASTER', name: 'Grid', difficulty: 3, requiredScore: 85, type: 'NORMAL', points: combine(genLine(0.35,0.1,0.35,0.9), genLine(0.65,0.1,0.65,0.9), genLine(0.1,0.35,0.9,0.35), genLine(0.1,0.65,0.9,0.65)), instructions: "Structure." },
    { id: 'c7_7', chapterId: 'ch7', order: 7, category: 'AIR_MASTER', name: 'Compass', difficulty: 3, requiredScore: 90, type: 'NORMAL', points: combine(genPoly(4,0.45,0), genPoly(30,0.2)), instructions: "North South." },
    { id: 'c7_8', chapterId: 'ch7', order: 8, category: 'AIR_MASTER', name: 'Pentagram', difficulty: 4, requiredScore: 90, type: 'NORMAL', points: normalizeShape([[0.5,0.05],[0.65,0.95],[0.1,0.4],[0.9,0.4],[0.35,0.95],[0.5,0.05]]), instructions: "One stroke star." },
    { id: 'c7_9', chapterId: 'ch7', order: 9, category: 'AIR_MASTER', name: 'Cube', difficulty: 4, requiredScore: 90, type: 'NORMAL', points: combine(genPoly(4,0.35,-Math.PI/4), genPoly(4,0.18,-Math.PI/4)), instructions: "3D box." },
    { id: 'c7_10', chapterId: 'ch7', order: 10, category: 'AIR_MASTER', name: 'Mandala', difficulty: 5, requiredScore: 92, type: 'BOSS', points: genMandala(), instructions: "BOSS: Sacred geometry." },
];

// 8. MOTION PATH
const CH8: Level[] = [
    { id: 'c8_1', chapterId: 'ch8', order: 1, category: 'MOTION', name: 'Arrow Right', difficulty: 2, requiredScore: 80, type: 'NORMAL', points: normalizeShape([[0.1,0.5],[0.9,0.5],[0.7,0.3],[0.9,0.5],[0.7,0.7]]), instructions: "Point forward." },
    { id: 'c8_2', chapterId: 'ch8', order: 2, category: 'MOTION', name: 'Arrow Up', difficulty: 2, requiredScore: 80, type: 'NORMAL', points: normalizeShape([[0.5,0.9],[0.5,0.1],[0.3,0.3],[0.5,0.1],[0.7,0.3]]), instructions: "Ascend." },
    { id: 'c8_3', chapterId: 'ch8', order: 3, category: 'MOTION', name: 'U-Turn', difficulty: 2, requiredScore: 85, type: 'NORMAL', points: normalizeShape([[0.2,0.2],[0.2,0.8],[0.8,0.8],[0.8,0.2]]), instructions: "Turn around." },
    { id: 'c8_4', chapterId: 'ch8', order: 4, category: 'MOTION', name: 'Zig Zag Path', difficulty: 2, requiredScore: 85, type: 'NORMAL', points: normalizeShape([[0.1,0.9],[0.3,0.1],[0.5,0.9],[0.7,0.1],[0.9,0.9]]), instructions: "Avoid obstacles." },
    { id: 'c8_5', chapterId: 'ch8', order: 5, category: 'MOTION', name: 'Loop de Loop', difficulty: 3, requiredScore: 85, type: 'NORMAL', points: genInfinity(), instructions: "Rollercoaster." },
    { id: 'c8_6', chapterId: 'ch8', order: 6, category: 'MOTION', name: 'Targeting', difficulty: 3, requiredScore: 85, type: 'NORMAL', points: combine(genLine(0.05,0.5,0.95,0.5), genLine(0.5,0.05,0.5,0.95), genPoly(30,0.35)), instructions: "Lock on." },
    { id: 'c8_7', chapterId: 'ch8', order: 7, category: 'MOTION', name: 'Orbit', difficulty: 3, requiredScore: 90, type: 'NORMAL', points: genPoly(30,0.45), instructions: "Satellite path." },
    { id: 'c8_8', chapterId: 'ch8', order: 8, category: 'MOTION', name: 'Ricochet', difficulty: 3, requiredScore: 90, type: 'NORMAL', points: normalizeShape([[0.05,0.5],[0.95,0.1],[0.05,0.9],[0.95,0.5]]), instructions: "Bounce." },
    { id: 'c8_9', chapterId: 'ch8', order: 9, category: 'MOTION', name: 'Maze', difficulty: 4, requiredScore: 90, type: 'NORMAL', points: normalizeShape([[0.1,0.1],[0.9,0.1],[0.9,0.9],[0.5,0.9],[0.5,0.5]]), instructions: "Find the exit." },
    { id: 'c8_10', chapterId: 'ch8', order: 10, category: 'MOTION', name: 'Vector Storm', difficulty: 4, requiredScore: 92, type: 'BOSS', points: combine(genSpiral(3), genLine(0.1,0.9,0.9,0.1)), instructions: "BOSS: Chaotic wind." },
];

// 9. MIRROR DIMENSION
const CH9: Level[] = [
    { id: 'c9_1', chapterId: 'ch9', order: 1, category: 'SYMMETRY', name: 'Half Tree', difficulty: 2, requiredScore: 80, type: 'MIRROR', points: normalizeShape([[0.5,0.1],[0.5,0.9],[0.9,0.5],[0.5,0.4]]), instructions: "Draw right, see left." },
    { id: 'c9_2', chapterId: 'ch9', order: 2, category: 'SYMMETRY', name: 'Half Heart', difficulty: 2, requiredScore: 80, type: 'MIRROR', points: normalizeShape([[0.5,0.3],[0.9,0.2],[0.95,0.5],[0.5,0.9]]), instructions: "Complete the love." },
    { id: 'c9_3', chapterId: 'ch9', order: 3, category: 'SYMMETRY', name: 'V Wings', difficulty: 2, requiredScore: 85, type: 'MIRROR', points: normalizeShape([[0.5,0.5],[0.8,0.1],[0.9,0.3],[0.6,0.6]]), instructions: "Fly." },
    { id: 'c9_4', chapterId: 'ch9', order: 4, category: 'SYMMETRY', name: 'Bug Shell', difficulty: 3, requiredScore: 85, type: 'MIRROR', points: normalizeShape([[0.5,0.1],[0.9,0.2],[0.9,0.8],[0.5,0.9]]), instructions: "Beetle back." },
    { id: 'c9_5', chapterId: 'ch9', order: 5, category: 'SYMMETRY', name: 'Mask Eye', difficulty: 3, requiredScore: 85, type: 'MIRROR', points: normalizeShape([[0.6,0.3],[0.9,0.3],[0.9,0.5],[0.6,0.5],[0.6,0.3]]), instructions: "The gaze." },
    { id: 'c9_6', chapterId: 'ch9', order: 6, category: 'SYMMETRY', name: 'Sword Hilt', difficulty: 3, requiredScore: 85, type: 'MIRROR', points: normalizeShape([[0.5,0.1],[0.5,0.9],[0.5,0.6],[0.9,0.6]]), instructions: "Warrior's blade." },
    { id: 'c9_7', chapterId: 'ch9', order: 7, category: 'SYMMETRY', name: 'Chalice', difficulty: 3, requiredScore: 90, type: 'MIRROR', points: normalizeShape([[0.5,0.9],[0.7,0.9],[0.7,0.5],[0.9,0.1],[0.5,0.1]]), instructions: "Holy cup." },
    { id: 'c9_8', chapterId: 'ch9', order: 8, category: 'SYMMETRY', name: 'Crown', difficulty: 3, requiredScore: 90, type: 'MIRROR', points: normalizeShape([[0.5,0.8],[0.9,0.8],[0.9,0.3],[0.7,0.6],[0.5,0.1]]), instructions: "Royal crest." },
    { id: 'c9_9', chapterId: 'ch9', order: 9, category: 'SYMMETRY', name: 'Shield', difficulty: 4, requiredScore: 90, type: 'MIRROR', points: normalizeShape([[0.5,0.1],[0.9,0.1],[0.9,0.6],[0.5,0.9]]), instructions: "Defense." },
    { id: 'c9_10', chapterId: 'ch9', order: 10, category: 'SYMMETRY', name: 'Rorschach', difficulty: 5, requiredScore: 92, type: 'BOSS', points: combine(genPoly(5,0.3,0.5), genLine(0.5,0.1,0.9,0.9)), instructions: "BOSS: Psychological ink." },
];

// 10. DUAL PATH (Complex/Coordination)
const CH10: Level[] = [
    { id: 'c10_1', chapterId: 'ch10', order: 1, category: 'DUAL', name: 'Railroad', difficulty: 2, requiredScore: 80, type: 'NORMAL', points: genLine(0.1,0.5,0.9,0.5), instructions: "Parallel tracks." },
    { id: 'c10_2', chapterId: 'ch10', order: 2, category: 'DUAL', name: 'Ladder', difficulty: 2, requiredScore: 80, type: 'NORMAL', points: genLine(0.5,0.1,0.5,0.9), instructions: "Climb up." },
    { id: 'c10_3', chapterId: 'ch10', order: 3, category: 'DUAL', name: 'DNA', difficulty: 3, requiredScore: 85, type: 'NORMAL', points: genSine(2), instructions: "Double helix." },
    { id: 'c10_4', chapterId: 'ch10', order: 4, category: 'DUAL', name: 'Echo', difficulty: 3, requiredScore: 85, type: 'NORMAL', points: genPoly(30, 0.35), instructions: "Sonic boom." },
    { id: 'c10_5', chapterId: 'ch10', order: 5, category: 'DUAL', name: 'Square Tunnel', difficulty: 3, requiredScore: 85, type: 'NORMAL', points: genPoly(4, 0.35), instructions: "Deep box." },
    { id: 'c10_6', chapterId: 'ch10', order: 6, category: 'DUAL', name: 'X-Wing', difficulty: 3, requiredScore: 85, type: 'NORMAL', points: combine(genLine(0.1,0.1,0.9,0.9), genLine(0.1,0.9,0.9,0.1)), instructions: "Crossfire." },
    { id: 'c10_7', chapterId: 'ch10', order: 7, category: 'DUAL', name: 'Orbitals', difficulty: 4, requiredScore: 90, type: 'NORMAL', points: genPoly(5, 0.35), instructions: "Electron paths." },
    { id: 'c10_8', chapterId: 'ch10', order: 8, category: 'DUAL', name: 'Interference', difficulty: 4, requiredScore: 90, type: 'NORMAL', points: combine(genSine(3), genLine(0.1,0.5,0.9,0.5)), instructions: "Noise." },
    { id: 'c10_9', chapterId: 'ch10', order: 9, category: 'DUAL', name: 'Binary', difficulty: 4, requiredScore: 90, type: 'NORMAL', points: combine(genLine(0.3,0.1,0.3,0.9), genPoly(20,0.15,0,0.7,0.5)), instructions: "0 and 1." },
    { id: 'c10_10', chapterId: 'ch10', order: 10, category: 'DUAL', name: 'Quantum Entanglement', difficulty: 5, requiredScore: 95, type: 'BOSS', points: combine(genSpiral(2), genPoly(6,0.4)), instructions: "BOSS: Spooky action." },
];

const CHAPTERS: Chapter[] = [
    { id: 'ch1', title: 'Shapes of Light', description: 'Master the basics of air drawing.', color: 'cyan', rewardBrush: BrushType.NEON, levels: CH1 },
    { id: 'ch2', title: 'Color World', description: 'Trace and fill the vibrant forms.', color: 'pink', rewardBrush: BrushType.RAINBOW, levels: CH2 },
    { id: 'ch3', title: 'Letters of Air', description: 'Elegant strokes of the alphabet.', color: 'purple', rewardBrush: BrushType.CALLIGRAPHY, levels: CH3 },
    { id: 'ch4', title: 'Logic Flow', description: 'Solve geometry with precision.', color: 'blue', rewardBrush: BrushType.COSMIC, levels: CH4 },
    { id: 'ch5', title: 'Life in Motion', description: 'Organic shapes from nature.', color: 'green', rewardBrush: BrushType.WIND, levels: CH5 },
    { id: 'ch6', title: 'Symphony', description: 'Visualize the sound waves.', color: 'yellow', rewardBrush: BrushType.MUSIC, levels: CH6 },
    { id: 'ch7', title: 'Air Master', description: 'Complex structural integrity.', color: 'red', rewardBrush: BrushType.RIBBON, levels: CH7 },
    { id: 'ch8', title: 'Motion Path', description: 'Dynamic directional flow.', color: 'orange', rewardBrush: BrushType.MOTION, levels: CH8 },
    { id: 'ch9', title: 'Mirror Dimension', description: 'Symmetrical perfection.', color: 'indigo', rewardBrush: BrushType.GALAXY, levels: CH9 },
    { id: 'ch10', title: 'Dual Path', description: 'Coordination and harmony.', color: 'teal', rewardBrush: BrushType.INFINITE, levels: CH10 },
];

// ... (rest of store is same, ensuring only relevant parts updated)
// Re-exporting useAppStore with updated content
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
    showChapterIntro: boolean; 
    
    // Shield Logic
    pendingShieldBonus: boolean;
    currentMaxMistakes: number;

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
    dismissChapterIntro: () => void;
    getAllAchievements: () => Achievement[];
}

export const useAppStore = create<AppState>((set, get) => ({
    isMenuOpen: true, 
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
    showChapterIntro: false,
    
    // Initial Shield State
    pendingShieldBonus: false,
    currentMaxMistakes: 3,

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
        }

        return {
            strokes: newStrokes,
            undoStack: newStack.slice(-20), 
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
        const radiusNorm = radius / 1000;
        const newStrokes = state.strokes.filter(stroke => {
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
        
        // --- SHIELD BONUS LOGIC START ---
        // Check pending bonus, set mistakes cap, reset bonus flag
        const bonusActive = get().pendingShieldBonus;
        const maxMistakes = bonusActive ? 4 : 3;
        // --- SHIELD BONUS LOGIC END ---

        set({ 
            activeLevel: level, 
            levelStatus: 'PLAYING', 
            currentLevelScore: 0, 
            strokes: [], 
            undoStack: [],
            isMenuOpen: false,
            currentMaxMistakes: maxMistakes,
            pendingShieldBonus: false, // Consumed immediately upon start
            showChapterIntro: true // FORCE INTRO ON START
        });
    },

    exitLevel: () => set({ activeLevel: null, strokes: [], showChapterIntro: false }),

    completeLevel: (score) => set((state) => {
        if (!state.activeLevel) return {};
        
        const scoreMet = score >= state.activeLevel.requiredScore;
        const strokeCountMet = state.activeLevel.requiredStrokes ? state.strokes.length === state.activeLevel.requiredStrokes : true;
        
        const isSuccess = scoreMet && strokeCountMet;
        const status = isSuccess ? 'SUCCESS' : 'FAILED';
        
        if (!isSuccess) return { levelStatus: status, lastScore: score };

        let newProgress = { ...state.userProgress };
        
        const baseXp = state.activeLevel.difficulty * 100;
        const scoreBonus = Math.floor(score * 2);
        newProgress.xp += baseXp + scoreBonus;

        const nextLevelXp = 20 * Math.pow(newProgress.level, 2);
        if (newProgress.xp >= nextLevelXp) {
            newProgress.level++;
        }

        if (score >= 95) {
            newProgress.stats.perfectScores++;
            newProgress.stats.consecutivePerfects++;
        } else {
            newProgress.stats.consecutivePerfects = 0;
        }

        const oldScore = newProgress.completedLevels[state.activeLevel.id] || 0;
        if (score > oldScore) {
            newProgress.completedLevels[state.activeLevel.id] = score;
        }

        const currentCh = state.chapters.find(c => c.id === newProgress.story.currentChapterId);
        if (currentCh && state.gameMode === 'CAMPAIGN') {
             if (state.activeLevel.order === newProgress.story.currentMissionOrder && 
                 state.activeLevel.chapterId === newProgress.story.currentChapterId) {
                 
                 if (!newProgress.story.completedMissions[currentCh.id]) {
                     newProgress.story.completedMissions[currentCh.id] = [];
                 }
                 if (!newProgress.story.completedMissions[currentCh.id].includes(state.activeLevel.order)) {
                     newProgress.story.completedMissions[currentCh.id].push(state.activeLevel.order);
                 }

                 if (state.activeLevel.order < currentCh.levels.length) {
                     newProgress.story.currentMissionOrder++;
                 } else {
                     if (!newProgress.story.completedChapters.includes(currentCh.id)) {
                         newProgress.story.completedChapters.push(currentCh.id);
                     }
                     const chIndex = state.chapters.findIndex(c => c.id === currentCh.id);
                     if (chIndex < state.chapters.length - 1) {
                         const nextCh = state.chapters[chIndex + 1];
                         newProgress.story.currentChapterId = nextCh.id;
                         newProgress.story.maxChapterId = nextCh.id;
                         newProgress.story.currentMissionOrder = 1;
                         if (currentCh.rewardBrush && !newProgress.unlockedBrushes.includes(currentCh.rewardBrush)) {
                             newProgress.unlockedBrushes.push(currentCh.rewardBrush);
                         }
                     }
                 }
             }
        }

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

        // --- RANDOM SHIELD REWARD LOGIC ---
        // 30% Chance to earn a shield for the next level
        const earnedShieldBonus = Math.random() < 0.3;

        return {
            levelStatus: status,
            lastScore: score,
            userProgress: newProgress,
            newBadge: newlyUnlockedBadge || state.newBadge,
            pendingShieldBonus: earnedShieldBonus 
        };
    }),

    retryLevel: () => set((state) => ({ 
        levelStatus: 'PLAYING', 
        currentLevelScore: 0, 
        strokes: [], 
        undoStack: [],
        currentMaxMistakes: 3, // Retry resets to standard difficulty (bonus lost if failed/retried)
        pendingShieldBonus: false
    })),

    startNextLevel: () => {
        const state = get();
        if (!state.activeLevel) return;
        
        const currentCh = state.chapters.find(c => c.id === state.activeLevel!.chapterId);
        if (!currentCh) return;

        const nextOrder = state.activeLevel.order + 1;
        const nextLevel = currentCh.levels.find(l => l.order === nextOrder);

        if (nextLevel) {
            get().startLevel(nextLevel.id);
            // Note: startLevel handles the bonus application
        } else {
             const chIndex = state.chapters.findIndex(c => c.id === currentCh.id);
             if (chIndex < state.chapters.length - 1) {
                 const nextCh = state.chapters[chIndex + 1];
                 if (nextCh.levels.length > 0) {
                     get().startLevel(nextCh.levels[0].id);
                     set({ showChapterIntro: true });
                 } else {
                     set({ activeLevel: null }); 
                 }
             } else {
                 set({ activeLevel: null }); 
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

    startNewStory: () => {
        const state = get();
        const ch1 = state.chapters[0];
        const lvl1 = ch1?.levels[0];

        set((state) => ({
            userProgress: {
                ...initialUserProgress,
                story: { ...initialUserProgress.story, hasStarted: true }
            },
            gameMode: 'CAMPAIGN',
            activeLevel: lvl1 || null,
            showChapterIntro: true,
            isMenuOpen: false,
            currentMaxMistakes: 3
        }));
    },

    dismissBadge: () => set({ newBadge: null }),
    dismissChapterIntro: () => set({ showChapterIntro: false }),
    getAllAchievements: () => ACHIEVEMENTS
}));
