import {advise} from '../bag/advice';
import type {Club} from '../bag/bag';
import type {Hole, LatLon} from '../course/course';
import {firstClub} from '../course/hazards';
import {ownShapes} from '../course/own';
import {landing} from '../course/plan';
import {centroid, contains, distance, greenDistances, toXY, type GreenDistances} from '../gps/geo';

export type Level = 'facile' | 'media' | 'difficile';
export type Tip = {
  d: GreenDistances;
  club: Club | null;
  /** Seconda scelta, oppure quanto resta se il green è fuori portata. */
  note: string | null;
  /** Dove si mira: il centro del green, o la caduta del colpo se non ci si arriva. */
  aim: LatLon;
  level: Level;
  why: string;
};
const between = (a: LatLon, b: LatLon, k: number): LatLon => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
/** Distanza minima di un contorno da un punto, e il punto del contorno. */
function closest(rings: LatLon[][], p: LatLon): {m: number; at: LatLon} | null {
  let best: {m: number; at: LatLon} | null = null;
  for (const r of rings) for (let i = 0; i < r.length - 1; i++) for (let k = 0; k < 4; k++) { const q = between(r[i], r[i + 1], k / 4), m = distance(p, q); if (!best || m < best.m) best = {m, at: q}; }
  return best;
}
/** Da che parte del bersaglio sta un ostacolo, per chi tira. */
function where(from: LatLon, aim: LatLon, at: LatLon): string {
  const [dx, dy] = toXY(from, aim), [x, y] = toXY(aim, at), l = Math.hypot(dx, dy) || 1, ahead = (x * dx + y * dy) / l, right = (x * dy - y * dx) / l;
  return Math.abs(right) >= Math.abs(ahead) ? (right > 0 ? 'a destra' : 'a sinistra') : ahead > 0 ? 'dietro' : 'davanti';
}
/** Il consiglio per un colpo da un punto qualsiasi: distanze, bastone, difficoltà stimata e perché. */
export function tip(hole: Hole, from: LatLon, bag: Club[], onTee: boolean): Tip {
  const d = greenDistances(from, hole.green), centre = centroid(hole.green), a = advise(d.centre, bag, onTee);
  const club = onTee ? firstClub(hole, from, bag) : a.kind === 'empty' ? null : a.main;
  const reach = !club?.metres || d.centre <= club.metres + 10, aim = reach ? centre : landing(hole, from, club.metres!).p;
  const note = !club ? null : !reach ? `poi restano ${Math.round(distance(aim, centre))} m` : a.kind === 'partial' ? 'colpo corto, non pieno' : a.kind === 'full' && a.alt ? `oppure ${a.alt.name}` : null;
  const own = ownShapes(hole), water = own.water.flatMap(s => s.outer), sand = own.bunkers.flatMap(s => s.outer), long = distance(from, aim);
  const found: [number, string][] = [];
  // Acqua da superare in volo, sulla retta del colpo.
  let carry = 0;
  for (let m = 5; m < long; m += 3) if (water.some(r => contains(r, between(from, aim, m / long)))) carry = m + 3;
  if (carry) found.push([carry > long - 35 ? 3 : 2, `Acqua da superare: ${Math.round(carry)} m`]);
  if (reach && hole.rise >= 2) found.push([1, `Green rialzato di ${hole.rise} m`]);
  const wet = closest(water, aim), dry = closest(sand, aim), spot = reach ? 'del green' : 'dove cade';
  if (wet && wet.m < 32) { const side = where(from, aim, wet.at); if (!carry || side !== 'davanti') found.push([wet.m < 20 ? 2 : 1, reach ? `Acqua ${side}${side.startsWith('a') ? ` ${spot}` : ' al green'}` : `Acqua ${side} ${spot}`]); }
  if (dry && dry.m < 22) { const side = where(from, aim, dry.at); found.push([1, reach ? `Bunker ${side}${side.startsWith('a') ? ` ${spot}` : ' al green'}` : `Bunker ${side} ${spot}`]); }
  if (long > 185 && !onTee) found.push([2, 'Colpo molto lungo']); else if (long > 140 && reach) found.push([1, 'Colpo lungo']);
  if (reach && !d.onGreen && d.back - d.front < 20 && long > 90) found.push([1, `Green poco profondo: ${Math.round(d.back - d.front)} m`]);
  const sum = found.reduce((s, f) => s + f[0], 0);
  const why = [...found].sort((x, y) => y[0] - x[0])[0]?.[1] ?? 'Nessun ostacolo vicino al bersaglio';
  return {d, club, note, aim, level: sum >= 4 ? 'difficile' : sum >= 2 ? 'media' : 'facile', why};
}
