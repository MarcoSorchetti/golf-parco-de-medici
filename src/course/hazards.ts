import type {Club} from '../bag/bag';
import {advise} from '../bag/advice';
import {centroid, distance, toXY} from '../gps/geo';
import type {Hole, LatLon} from './course';
import {ownShapes} from './own';

const WIDE = 35; // metri ai lati della linea di gioco entro cui un ostacolo conta
const DOUBT = 10; // margine su GPS, mappa e colpo
export type Side = 'sinistra' | 'centro' | 'destra';
/** `in`: il colpo può finirci dentro. `short`: non ci si arriva. `past`: lo si supera. */
export type Reach = 'in' | 'short' | 'past' | null;
export type Hazard = {kind: 'Acqua' | 'Bunker' | 'Fosso' | 'Rovine'; side: Side; near: number; far: number; at: LatLon; reach: Reach};

/** Posizione di un punto rispetto alla linea: metri percorsi e scarto laterale, positivo a destra. */
function along(p: LatLon, line: LatLon[]): {s: number; side: number} {
  let best = Infinity, done = 0, found = {s: 0, side: 0};
  for (let i = 0; i < line.length - 1; i++) {
    const [dx, dy] = toXY(line[i], line[i + 1]), [x, y] = toXY(line[i], p), l = Math.hypot(dx, dy);
    if (!l) continue;
    const k = Math.max(0, Math.min(1, (x * dx + y * dy) / (l * l)));
    const d = Math.hypot(x - k * dx, y - k * dy);
    if (d < best) { best = d; found = {s: done + k * l, side: x * dy - y * dx > 0 ? d : -d}; }
    done += l;
  }
  return found;
}
function dense(line: LatLon[]): LatLon[] {
  return line.slice(1).flatMap((b, i) => {
    const a = line[i], n = Math.max(1, Math.ceil(distance(a, b) / 3));
    return Array.from({length: n + 1}, (_, k): LatLon => [a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]);
  });
}
/** Il bastone del primo colpo: il più lungo, oppure quello giusto per il green nei par 3. */
export function firstClub(hole: Hole, from: LatLon, bag: Club[]): Club | null {
  const a = advise(hole.par === 3 ? distance(from, centroid(hole.green)) : Infinity, bag, true);
  return a.kind === 'empty' ? null : a.main;
}
/** Ostacoli del primo colpo, dal più vicino. Le distanze sono in linea d'aria dalla partenza. */
export function hazards(hole: Hole, from: LatLon, club: Club | null): Hazard[] {
  const own = ownShapes(hole), start = along(from, hole.line).s, metres = club?.metres ?? null;
  const all = [
    ...own.water.flatMap(s => s.outer.map(r => ['Acqua', r] as const)),
    ...own.bunkers.flatMap(s => s.outer.map(r => ['Bunker', r] as const)),
    ...hole.ruins.flatMap(s => s.outer.map(r => ['Rovine', r] as const)),
    ...hole.ditches.map(r => ['Fosso', r] as const),
  ];
  const list: (Hazard & {left: number; right: number})[] = [];
  for (const [kind, ring] of all) {
    const points = dense(ring).map(p => ({p, d: distance(from, p), ...along(p, hole.line)})).filter(q => Math.abs(q.side) <= WIDE && q.s > start + 5);
    if (!points.length) continue;
    const first = points.reduce((a, b) => (b.d < a.d ? b : a));
    const left = Math.min(...points.map(q => q.side)), right = Math.max(...points.map(q => q.side));
    const side: Side = left < -5 && right > 5 ? 'centro' : left + right > 0 ? 'destra' : 'sinistra';
    list.push({kind, side, left, right, near: first.d, far: Math.max(...points.map(q => q.d)), at: first.p, reach: null});
  }
  const merged: typeof list = [];
  for (const h of list.sort((a, b) => a.near - b.near)) {
    // Ostacoli uguali e attaccati dalla stessa parte diventano una voce sola.
    const twin = merged.find(m => m.kind === h.kind && m.side === h.side && h.near <= m.far + 10);
    if (twin) twin.far = Math.max(twin.far, h.far); else merged.push(h);
  }
  return merged
    .filter(h => h.near <= (metres ?? 210) + (h.kind === 'Rovine' ? 80 : 40)) // le rovine sono un riferimento: si vedono anche se il colpo non ci arriva
    .map(({kind, side, near, far, at}) => ({
      kind, side, at, near: Math.round(near), far: Math.round(far),
      reach: metres === null ? null : metres < near - DOUBT ? 'short' : metres > far + DOUBT ? 'past' : 'in',
    }));
}
/** Le voci per il display: prima quelle in gioco, poi le più vicine al punto di caduta. */
export function mainHazards(list: Hazard[], metres: number, max = 3): Hazard[] {
  const miss = (h: Hazard) => (h.reach === 'in' ? 0 : Math.min(Math.abs(h.near - metres), Math.abs(h.far - metres)));
  return [...list].sort((a, b) => miss(a) - miss(b)).slice(0, max).sort((a, b) => a.near - b.near);
}
