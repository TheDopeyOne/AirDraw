import { Point } from '../types';

export const lerp = (start: number, end: number, factor: number) => {
  return start + (end - start) * factor;
};

export const distance = (p1: Point, p2: Point) => {
  return Math.sqrt(Math.pow(p2.x - p1.x, 2) + Math.pow(p2.y - p1.y, 2));
};

export const getMidPoint = (p1: Point, p2: Point): Point => {
  return {
    x: p1.x + (p2.x - p1.x) / 2,
    y: p1.y + (p2.y - p1.y) / 2,
    pressure: ((p1.pressure || 0.5) + (p2.pressure || 0.5)) / 2
  };
};

// Exponential Moving Average for smoothing hand input
export class Smoother {
  private x: number | null = null;
  private y: number | null = null;
  private alpha: number;

  constructor(alpha: number = 0.2) {
    this.alpha = alpha;
  }

  process(targetX: number, targetY: number): { x: number, y: number } {
    if (this.x === null || this.y === null) {
      this.x = targetX;
      this.y = targetY;
      return { x: this.x, y: this.y };
    }

    this.x = lerp(this.x, targetX, this.alpha);
    this.y = lerp(this.y, targetY, this.alpha);
    return { x: this.x, y: this.y };
  }
  
  reset() {
    this.x = null;
    this.y = null;
  }
}
