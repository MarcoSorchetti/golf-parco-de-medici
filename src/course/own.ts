import {centroid, contains, distance, toXY} from '../gps/geo';
import {HOLES, type Hole, type LatLon, type Shape} from './course';

/** Distanza in metri di un punto dalla linea di gioco. */
function toLine(p: LatLon, line: LatLon[]): number {
  let best = Infinity;
  for (let i = 0; i < line.length - 1; i++) {
    const [ax, ay] = toXY(p, line[i]), [bx, by] = toXY(p, line[i + 1]);
    const [dx, dy] = [bx - ax, by - ay], l = dx * dx + dy * dy;
    const k = l ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / l)) : 0;
    best = Math.min(best, Math.hypot(ax + k * dx, ay + k * dy));
  }
  return best;
}
/** Un punto ogni 5 metri circa lungo la linea. */
function samples(line: LatLon[]): LatLon[] {
  return line.slice(1).flatMap((b, i) => {
    const a = line[i], n = Math.max(1, Math.ceil(distance(a, b) / 5));
    return Array.from({length: n + 1}, (_, k): LatLon => [a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]);
  });
}
const inside = (s: Shape, p: LatLon) => s.outer.some(r => contains(r, p)) && !s.inner.some(r => contains(r, p));

/** Toglie dal disegno fairway e bunker delle buche vicine. L'acqua resta tutta. */
export function ownShapes(hole: Hole): Pick<Hole, 'fairways' | 'bunkers' | 'water'> {
  const track = samples(hole.line);
  return {
    fairways: hole.fairways.filter(s => track.some(p => inside(s, p))),
    bunkers: hole.bunkers.filter(s => {
      const c = centroid(s.outer[0]), mine = toLine(c, hole.line);
      return HOLES.every(h => toLine(c, h.line) >= mine);
    }),
    water: hole.water,
  };
}
