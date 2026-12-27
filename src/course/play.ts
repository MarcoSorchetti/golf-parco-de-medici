import {advise} from '../bag/advice';
import type {Club} from '../bag/bag';
import {centroid, contains, distance, toXY} from '../gps/geo';
import type {Hole, LatLon, Shape} from './course';
import {ownShapes} from './own';
import {landing, move} from './plan';

/** Putt di ogni buca, inventati per non vederli tutti uguali: metri, lato da cui si putta (gradi rispetto a chi arriva), metri che restano (0 = dentro al primo) e lato del secondo. */
const PUTTS: Record<Hole['nine'], [number, number, number, number][]> = {
  blu: [[6, -25, 1.1, 30], [8.5, 60, 0.7, -40], [3.5, -80, 0, 0], [7, 150, 1.3, 60], [4.5, 110, 0.6, 140], [2.6, 35, 0, 0], [9, -50, 1.5, 20], [5, -130, 0.8, -70], [3.2, 75, 0, 0]],
  bianco: [[7.5, -100, 1.2, 145], [4, 50, 0, 0], [6.5, 170, 0.6, -30], [5.2, -45, 1, 90], [3, 125, 0, 0], [8, -150, 1.4, -20], [9, 30, 0.9, 140], [4.2, -70, 0, 0], [6, 95, 1.1, 45]],
};
/** Punto a una certa distanza dal centro, girando di alcuni gradi rispetto alla direzione data. */
function around(centre: LatLon, toward: LatLon, metres: number, degrees: number): LatLon {
  const [e, m] = toXY(centre, toward), a = Math.atan2(m, e) + (degrees * Math.PI) / 180;
  return move(centre, metres * Math.cos(a), metres * Math.sin(a));
}
export type Stroke = {putt: boolean; club: string; metres: number; from: LatLon; to: LatLon};
const holds = (list: Shape[], p: LatLon) => list.some(s => s.outer.some(r => contains(r, p)) && !s.inner.some(r => contains(r, p)));

/** Sposta il punto di caduta al centro del fairway, se li' c'e' fairway. */
function middle(fairways: Shape[], {p, dir}: ReturnType<typeof landing>): LatLon {
  const at = (m: number) => move(p, dir[1] * m, -dir[0] * m), on = (m: number) => holds(fairways, at(m)), near = [0, 2, -2, 4, -4, 6, -6, 8, -8, 10, -10, 12, -12].find(on);
  if (near === undefined) return p;
  let a = near, b = near; while (a > -40 && on(a - 1)) a--; while (b < 40 && on(b + 1)) b++;
  return at((a + b) / 2);
}
/** Come giocare la buca con questi bastoni: colpi lunghi sul fairway lontano dagli ostacoli, poi il green e uno o due putt. */
export function playHole(hole: Hole, tee: LatLon, bag: Club[]): Stroke[] {
  const own = ownShapes(hole), centre = centroid(hole.green), out: Stroke[] = [];
  const trouble = [...hole.water, ...own.bunkers, ...hole.ruins];
  const safe = (p: LatLon) => Array.from({length: 9}, (_, i) => (i ? move(p, 7 * Math.cos(i * Math.PI / 4), 7 * Math.sin(i * Math.PI / 4)) : p)).every(q => !holds(trouble, q));
  let from = tee;
  for (let n = 0; n < 6; n++) {
    const left = distance(from, centre), onTee = n === 0, advice = advise(left, bag, onTee);
    if (advice.kind === 'empty') return [];
    if (advice.kind !== 'long' || (hole.par === 3 && onTee)) {
      const [length, turn, rest, side] = PUTTS[hole.nine][hole.n - 1];
      const inside = (d: number) => [0, 1.2].every(edge => contains(hole.green, around(centre, from, d + edge, turn)));
      const d = [1, 0.85, 0.7, 0.55, 0.4].map(k => length * k).find(inside) ?? 1.5, spot = around(centre, from, d, turn);
      out.push({putt: false, club: advice.main.name, metres: Math.round(left), from, to: spot});
      const putt = (a: LatLon, b: LatLon) => out.push({putt: true, club: 'Putt', metres: Math.max(1, Math.round(distance(a, b))), from: a, to: b});
      if (!rest) { putt(spot, centre); return out; }
      const short = around(centre, spot, Math.min(rest, d * 0.4), side);
      putt(spot, short); putt(short, centre);
      return out;
    }
    const clubs = bag.filter((c): c is Club & {metres: number} => c.metres !== null && (onTee || c.id !== 'driver')).sort((a, b) => b.metres - a.metres).filter((c, _, all) => c.metres >= all[0].metres * 0.6);
    const options = clubs.map(c => ({c, p: middle(own.fairways, landing(hole, from, c.metres))}));
    const {c, p} = options.find(o => holds(own.fairways, o.p) && safe(o.p)) ?? options.find(o => safe(o.p)) ?? options[0];
    out.push({putt: false, club: c.name, metres: c.metres, from, to: p}); from = p;
  }
  return out;
}
