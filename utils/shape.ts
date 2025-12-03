import { Point } from '../types';
import { distance } from './math';

// Perpendicular distance of point p from line defined by p1 and p2
const perpendicularDistance = (p: Point, p1: Point, p2: Point) => {
  let dx = p2.x - p1.x;
  let dy = p2.y - p1.y;
  if (dx === 0 && dy === 0) return distance(p, p1);
  
  const u = ((p.x - p1.x) * dx + (p.y - p1.y) * dy) / (dx * dx + dy * dy);
  
  let closestX, closestY;
  if (u < 0) {
    closestX = p1.x;
    closestY = p1.y;
  } else if (u > 1) {
    closestX = p2.x;
    closestY = p2.y;
  } else {
    closestX = p1.x + u * dx;
    closestY = p1.y + u * dy;
  }
  
  return distance(p, { x: closestX, y: closestY });
};

// Douglas-Peucker Simplification
export const simplifyPoints = (points: Point[], epsilon: number): Point[] => {
  if (points.length < 3) return points;
  
  let dmax = 0;
  let index = 0;
  const end = points.length - 1;
  
  for (let i = 1; i < end; i++) {
    const d = perpendicularDistance(points[i], points[0], points[end]);
    if (d > dmax) {
      index = i;
      dmax = d;
    }
  }
  
  if (dmax > epsilon) {
    const recResults1 = simplifyPoints(points.slice(0, index + 1), epsilon);
    const recResults2 = simplifyPoints(points.slice(index), epsilon);
    return [...recResults1.slice(0, -1), ...recResults2];
  } else {
    return [points[0], points[end]];
  }
};

export const recognizeShape = (points: Point[]): string | null => {
  if (points.length < 10) return null;

  // Normalize epsilon based on bounding box
  const minX = Math.min(...points.map(p => p.x));
  const maxX = Math.max(...points.map(p => p.x));
  const minY = Math.min(...points.map(p => p.y));
  const maxY = Math.max(...points.map(p => p.y));
  
  const width = maxX - minX;
  const height = maxY - minY;
  const diagonal = Math.sqrt(width * width + height * height);
  
  // Simplify
  const simplified = simplifyPoints(points, diagonal * 0.05); // 5% tolerance
  const corners = simplified.length;
  
  // Closed loop check (distance between start and end)
  const distStartEnd = distance(points[0], points[points.length - 1]);
  const isClosed = distStartEnd < diagonal * 0.2; // 20% gap allowed

  if (!isClosed) {
    // Open shapes
    if (corners < 3) return "Line";
    // REMOVED: if (corners > 5) return "Wave"; -> Too confusing for users
    return null;
  }

  // Closed shapes
  if (corners <= 3) return null; // Too simplified
  if (corners === 4) return "Triangle"; 
  if (corners === 5) return "Square"; // Approx + 1 closing point
  if (corners > 6 && corners < 12) {
    // Check if it's roughly circular
    const centerX = minX + width / 2;
    const centerY = minY + height / 2;
    let maxRadius = 0;
    let minRadius = Infinity;
    
    for(const p of points) {
        const d = distance(p, {x: centerX, y: centerY});
        if(d > maxRadius) maxRadius = d;
        if(d < minRadius) minRadius = d;
    }
    
    const radiusVariance = (maxRadius - minRadius) / maxRadius;
    if (radiusVariance < 0.3) return "Circle";
    return "Polygon";
  }
  if (corners >= 12) return "Circle"; // Smooth curve often has many points

  return null;
};
