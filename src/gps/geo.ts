import type {Hole, LatLon, Tee} from '../course/course';

const M = 111194.93; // metri per grado di latitudine
/** Coordinate piane in metri, est e nord, rispetto a un'origine vicina. */
export function toXY(o: LatLon, p: LatLon): [number, number] {
  return [(p[1] - o[1]) * M * Math.cos((o[0] * Math.PI) / 180), (p[0] - o[0]) * M];
}
export function distance(a: LatLon, b: LatLon): number {
  return Math.hypot(...toXY(a, b));
}
export function centroid(p: LatLon[]): LatLon {
  const o = p[0];
  let area = 0, x = 0, y = 0;
  for (let i = 0; i < p.length - 1; i++) {
    const [ax, ay] = toXY(o, p[i]), [bx, by] = toXY(o, p[i + 1]);
    const c = ax * by - bx * ay;
    area += c; x += (ax + bx) * c; y += (ay + by) * c;
  }
  return [o[0] + y / (3 * area) / M, o[1] + x / (3 * area) / (M * Math.cos((o[0] * Math.PI) / 180))];
}
export function contains(ring: LatLon[], p: LatLon): boolean {
  let r = false;
  for (let i = 0; i < ring.length - 1; i++) {
    const [ax, ay] = toXY(p, ring[i]), [bx, by] = toXY(p, ring[i + 1]);
    if (ay > 0 !== by > 0 && 0 < ((bx - ax) * -ay) / (by - ay) + ax) r = !r;
  }
  return r;
}
export type GreenDistances = {front: number; centre: number; back: number; onGreen: boolean};
export function greenDistances(me: LatLon, green: LatLon[]): GreenDistances {
  const [cx, cy] = toXY(me, centroid(green));
  const centre = Math.hypot(cx, cy);
  if (contains(green, me)) return {front: 0, centre, back: 0, onGreen: true};
  const [ux, uy] = [cx / centre, cy / centre];
  const hits: number[] = [];
  for (let i = 0; i < green.length - 1; i++) {
    const [ax, ay] = toXY(me, green[i]), [bx, by] = toXY(me, green[i + 1]);
    // distanza laterale dei due estremi dalla retta giocatore-centro
    const sa = ux * ay - uy * ax, sb = ux * by - uy * bx;
    if (sa > 0 === sb > 0) continue;
    const t = sa / (sa - sb);
    const along = ux * (ax + t * (bx - ax)) + uy * (ay + t * (by - ay));
    if (along > 0) hits.push(along);
  }
  if (!hits.length) hits.push(centre);
  return {front: Math.min(...hits), centre, back: Math.max(...hits), onGreen: false};
}
/** Partenza stimata del tee scelto: la linea parte dal tee più lontano, gli altri sono più avanti. */
export function teePoint(hole: Hole, tee: Tee): LatLon {
  const {line} = hole;
  const total = line.slice(1).reduce((sum, p, i) => sum + distance(line[i], p), 0);
  let left = Math.max(0, total - hole.lengths[tee]);
  for (let i = 0; i < line.length - 1; i++) {
    const [a, b] = [line[i], line[i + 1]], d = distance(a, b);
    if (left <= d) return d ? [a[0] + (b[0] - a[0]) * left / d, a[1] + (b[1] - a[1]) * left / d] : a;
    left -= d;
  }
  return line[0];
}
export function isOnTee(me: LatLon, hole: Hole, start: LatLon = hole.line[0]): boolean {
  const centre = centroid(hole.green);
  const d = distance(me, start);
  return d <= 40 || (d <= 130 && distance(me, centre) > distance(start, centre));
}
