import {advise} from '../bag/advice';
import type {Club} from '../bag/bag';
import {centroid, contains, distance, toXY} from '../gps/geo';
import type {Hole, LatLon, Shape} from './course';
import {ownShapes} from './own';
import {landing, move} from './plan';

export type Stroke = {putt: boolean; club: string; metres: number; from: LatLon; to: LatLon};
const holds = (list: Shape[], p: LatLon) => list.some(s => s.outer.some(r => contains(r, p)) && !s.inner.some(r => contains(r, p)));

/** Sposta il punto di caduta al centro del fairway, se li' c'e' fairway. */
function middle(fairways: Shape[], {p, dir}: ReturnType<typeof landing>): LatLon {
  const at = (m: number) => move(p, dir[1] * m, -dir[0] * m), on = (m: number) => holds(fairways, at(m)), near = [0, 2, -2, 4, -4, 6, -6, 8, -8, 10, -10, 12, -12].find(on);
  if (near === undefined) return p;
  let a = near, b = near; while (a > -40 && on(a - 1)) a--; while (b < 40 && on(b + 1)) b++;
  return at((a + b) / 2);
}
/** Come giocare la buca con questi bastoni: colpi lunghi sul fairway lontano dagli ostacoli, poi il green e due putt. */
export function playHole(hole: Hole, tee: LatLon, bag: Club[]): Stroke[] {
  const own = ownShapes(hole), centre = centroid(hole.green), out: Stroke[] = [];
  const trouble = [...hole.water, ...own.bunkers, ...hole.ruins];
  const safe = (p: LatLon) => Array.from({length: 9}, (_, i) => (i ? move(p, 7 * Math.cos(i * Math.PI / 4), 7 * Math.sin(i * Math.PI / 4)) : p)).every(q => !holds(trouble, q));
  let from = tee;
  for (let n = 0; n < 6; n++) {
    const left = distance(from, centre), onTee = n === 0, advice = advise(left, bag, onTee);
    if (advice.kind === 'empty') return [];
    if (advice.kind !== 'long' || (hole.par === 3 && onTee)) {
      // La palla si ferma corta della bandiera, sul lato da cui arriva.
      const [e, m] = toXY(centre, from), l = Math.hypot(e, m), spot = [5.5, 4, 3, 2].map(d => move(centre, (e * d + m * d * 0.4) / l, (m * d - e * d * 0.4) / l)).find(p => contains(hole.green, p)) ?? centre;
      out.push({putt: false, club: advice.main.name, metres: Math.round(left), from, to: spot});
      const [pe, pm] = toXY(centre, spot), short = move(centre, -pm * 0.13, pe * 0.13);
      out.push({putt: true, club: 'Putt', metres: Math.round(distance(spot, centre)), from: spot, to: short}, {putt: true, club: 'Putt', metres: 1, from: short, to: centre});
      return out;
    }
    const clubs = bag.filter((c): c is Club & {metres: number} => c.metres !== null && (onTee || c.id !== 'driver')).sort((a, b) => b.metres - a.metres).filter((c, _, all) => c.metres >= all[0].metres * 0.6);
    const options = clubs.map(c => ({c, p: middle(own.fairways, landing(hole, from, c.metres))}));
    const {c, p} = options.find(o => holds(own.fairways, o.p) && safe(o.p)) ?? options.find(o => safe(o.p)) ?? options[0];
    out.push({putt: false, club: c.name, metres: c.metres, from, to: p}); from = p;
  }
  return out;
}
