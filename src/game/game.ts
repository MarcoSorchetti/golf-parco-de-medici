import type {Hole, LatLon} from '../course/course';
import {centroid, contains, distance, isOnTee, toXY} from '../gps/geo';
import {landing, move} from '../course/plan';

export type Shot = {club: string; from: LatLon; to?: LatLon; metres?: number};
export type Played = {shots: Shot[]; putts: number; penalties: number; /** Si putta, anche se la palla è appena fuori dal green. */ putting: boolean; done: boolean; /** Partenza misurata sul posto. */ tee?: LatLon};
/** `sim`: prova da casa, con la palla spostata per finta. */
export type Game = {sim: boolean; holes: Record<string, Played>};
export type Phase = 'choose' | 'walk' | 'green' | 'done';

const KEY = 'golf-medici.gioco.v1';
export const EMPTY: Played = {shots: [], putts: 0, penalties: 0, putting: false, done: false};
export const holeKey = (h: Hole) => `${h.nine}-${h.n}`;
export const playedOn = (g: Game, h: Hole): Played => g.holes[holeKey(h)] ?? EMPTY;
export const put = (g: Game, h: Hole, p: Played): Game => ({...g, holes: {...g.holes, [holeKey(h)]: p}});

export function ballAt(p: Played): LatLon | null {
  return p.shots[p.shots.length - 1]?.to ?? null;
}
export function phase(p: Played, h: Hole): Phase {
  if (p.done) return 'done';
  const last = p.shots[p.shots.length - 1];
  if (last && !last.to) return 'walk';
  return p.putting || (last?.to && contains(h.green, last.to)) ? 'green' : 'choose';
}
export const shoot = (p: Played, club: string, from: LatLon): Played => ({...p, shots: [...p.shots, {club, from}]});
/** La palla è qui: si chiude l'ultimo tiro e se ne misura la lunghezza. */
export function measure(p: Played, to: LatLon): Played {
  const last = p.shots[p.shots.length - 1];
  if (!last || last.to) return p;
  return {...p, shots: [...p.shots.slice(0, -1), {...last, to, metres: Math.round(distance(last.from, to))}]};
}
/** Corregge la posizione appena segnata: la palla, o la partenza se non si è ancora tirato. */
export function relocate(p: Played, to: LatLon): Played {
  const last = p.shots[p.shots.length - 1];
  if (!last) return {...p, tee: to};
  return {...p, shots: [...p.shots.slice(0, -1), {...last, to, metres: Math.round(distance(last.from, to))}]};
}
/** «Sono qui»: sul tee segna la partenza, altrimenti chiude il colpo tirato da `from`. A meno di 5 m è la stessa palla. */
export function arrive(p: Played, h: Hole, tee: LatLon, from: LatLon, club: string, to: LatLon): Played {
  const last = p.shots[p.shots.length - 1];
  if (last && !last.to) return measure(p, to);
  if (!last ? isOnTee(to, h, tee) && distance(to, centroid(h.green)) > 40 : distance(from, to) < 5) return relocate(p, to);
  return measure(shoot(p, club, from), to);
}
/** Cambia il bastone dell'ultimo colpo segnato. */
export const rename = (p: Played, club: string): Played => (p.shots.length ? {...p, shots: [...p.shots.slice(0, -1), {...p.shots[p.shots.length - 1], club}]} : p);
/** Colpi che si ricevono su una buca con il proprio hcp. */
export function received(hcp: number, index: number): number {
  const n = Math.max(0, Math.round(hcp));
  return Math.floor(n / 18) + (index <= n % 18 ? 1 : 0);
}
/** Punti Stableford: 2 per il proprio par. */
export const points = (n: number, par: number, extra: number) => Math.max(0, 2 + par + extra - n);
export function holeOut(p: Played, h: Hole): Played {
  return {...measure(p, centroid(h.green)), done: true};
}
/** Torna indietro di un passo: buca chiusa, putt, misura, tiro. */
export function undo(p: Played, h: Hole): Played {
  if (p.done) return {...p, done: false};
  if (p.putts) return {...p, putts: p.putts - 1};
  if (p.putting && !contains(h.green, ballAt(p) ?? [0, 0])) return {...p, putting: false};
  const last = p.shots[p.shots.length - 1];
  if (!last) return p;
  return last.to ? {...p, putting: false, shots: [...p.shots.slice(0, -1), {club: last.club, from: last.from}]} : {...p, shots: p.shots.slice(0, -1)};
}
export const strokes = (p: Played) => p.shots.length + p.putts + p.penalties;
export function total(g: Game, holes: Hole[]): {holes: number; strokes: number; par: number} {
  const done = holes.filter(h => playedOn(g, h).done);
  return {holes: done.length, strokes: done.reduce((a, h) => a + strokes(playedOn(g, h)), 0), par: done.reduce((a, h) => a + h.par, 0)};
}
const NAMES: Record<number, string> = {[-3]: 'albatross', [-2]: 'eagle', [-1]: 'birdie', 0: 'par', 1: 'bogey', 2: 'doppio bogey', 3: 'triplo bogey'};
export const result = (n: number, par: number) => (n === 1 ? 'buca in uno' : NAMES[n - par] ?? `+${n - par}`);
export const against = (n: number, par: number) => (n === par ? 'pari' : n > par ? `+${n - par}` : `−${par - n}`);

/** Toglie le letture molto meno precise della migliore e quelle lontane dal gruppo. */
export function goodFixes<T extends {pos: LatLon; accuracy: number}>(list: T[]): T[] {
  if (!list.length) return [];
  const best = Math.min(...list.map(f => f.accuracy)), near = list.filter(f => f.accuracy <= best * 1.5 + 1);
  if (near.length < 4) return near;
  const mid = (v: number[]) => { const s = [...v].sort((a, b) => a - b), k = s.length >> 1; return s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2; };
  const o = near[0].pos, xy = near.map(f => toXY(o, f.pos)), cx = mid(xy.map(p => p[0])), cy = mid(xy.map(p => p[1])), far = xy.map(p => Math.hypot(p[0] - cx, p[1] - cy)), limit = Math.max(3, 2.5 * mid(far));
  return near.filter((_, i) => far[i] <= limit);
}
/** Basta ascoltare? Col segnale buono pochi secondi, altrimenti si aspetta che migliori. */
export function heardEnough(list: {accuracy: number}[], wait: number): boolean {
  if (!list.length) return false;
  const best = Math.min(...list.map(f => f.accuracy));
  return wait >= 12_000 || (best <= 6 && (wait >= 8000 || (wait >= 5000 && list.length >= 4)));
}
/** Media delle posizioni lette da fermi: quelle più precise contano di più. */
export function average(list: {pos: LatLon; accuracy: number}[]): {pos: LatLon; accuracy: number} | null {
  if (!list.length) return null;
  const w = list.map(f => 1 / Math.max(3, f.accuracy) ** 2), sum = w.reduce((a, b) => a + b, 0), o = list[0].pos;
  const [e, n] = list.reduce(([x, y], f, i) => { const [a, b] = toXY(o, f.pos); return [x + (a * w[i]) / sum, y + (b * w[i]) / sum]; }, [0, 0]);
  return {pos: move(o, e, n), accuracy: Math.min(...list.map(f => f.accuracy))};
}
/** Prova da casa: dove finisce la palla con questo bastone. */
export function pretend(h: Hole, from: LatLon, metres: number, rnd: () => number = Math.random): LatLon {
  const centre = centroid(h.green), left = distance(from, centre);
  if (left <= metres + 12) { // al green: qualche metro attorno al centro, e ogni tanto fuori
    const a = rnd() * 2 * Math.PI, d = 2 + rnd() * 9;
    return move(centre, d * Math.cos(a), d * Math.sin(a));
  }
  const {p, dir} = landing(h, from, metres * (0.92 + rnd() * 0.12)), side = (rnd() - 0.5) * 18;
  return move(p, dir[1] * side, -dir[0] * side);
}
export function loadGame(s: Pick<Storage, 'getItem'>): Game | null {
  try {
    const g = JSON.parse(s.getItem(KEY) ?? 'null') as Game | null;
    return g && typeof g.sim === 'boolean' && g.holes && Object.values(g.holes).every(p => Array.isArray(p.shots) && Number.isInteger(p.putts) && Number.isInteger(p.penalties)) ? g : null;
  } catch {
    return null;
  }
}
export function saveGame(s: Pick<Storage, 'setItem' | 'removeItem'>, g: Game | null): boolean {
  try { if (g) s.setItem(KEY, JSON.stringify(g)); else s.removeItem(KEY); return true; } catch { return false; }
}
