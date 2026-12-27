import {advise} from '../bag/advice';
import type {Club} from '../bag/bag';
import {centroid, contains, distance, greenDistances, toXY} from '../gps/geo';
import type {Hole, LatLon} from './course';
import {firstClub, hazards, type Hazard} from './hazards';
import {ownShapes} from './own';

const M = 111194.93;
/** Punto spostato di metri verso est e verso nord. */
export function move(p: LatLon, east: number, north: number): LatLon {
  return [p[0] + north / M, p[1] + east / (M * Math.cos((p[0] * Math.PI) / 180))];
}
/** Punto della linea di gioco a una distanza dal centro del green, partendo dal green. */
export function pointAt(hole: Hole, metres: number): LatLon | null {
  const centre = centroid(hole.green), way = hole.line;
  for (let i = way.length - 2; i >= 0; i--) for (let k = 0; k <= 60; k++) {
    const p: LatLon = [way[i + 1][0] + (way[i][0] - way[i + 1][0]) * k / 60, way[i + 1][1] + (way[i][1] - way[i + 1][1]) * k / 60];
    if (distance(p, centre) >= metres) return p;
  }
  return null;
}
export type Plan = {
  club: Club | null;
  /** Dove cade il primo colpo, seguendo la linea di gioco. Nei par 3 è il green. */
  land: LatLon;
  /** Larghezza del fairway nel punto di caduta; null se lì non c'è fairway. */
  width: number | null;
  left: number;
  next: Club | null;
  /** Il secondo colpo più lungo non basta per il green. */
  nextShort: boolean;
  green: {depth: number; width: number; front: number; centre: number; back: number};
  hazards: Hazard[];
};
/** Punto della linea a una distanza in linea d'aria dalla partenza, e direzione di gioco. */
export function landing(hole: Hole, from: LatLon, metres: number): {p: LatLon; dir: [number, number]} {
  const way = hole.line;
  for (let i = 0; i < way.length - 1; i++) for (let k = 0; k <= 80; k++) {
    const p: LatLon = [way[i][0] + (way[i + 1][0] - way[i][0]) * k / 80, way[i][1] + (way[i + 1][1] - way[i][1]) * k / 80];
    if (distance(from, p) >= metres && distance(p, way[0]) >= distance(from, way[0])) { const [x, y] = toXY(way[i], way[i + 1]), l = Math.hypot(x, y); return {p, dir: [x / l, y / l]}; }
  }
  return {p: centroid(hole.green), dir: [0, 1]};
}
export function holePlan(hole: Hole, from: LatLon, bag: Club[]): Plan {
  const club = firstClub(hole, from, bag), centre = centroid(hole.green), whole = distance(from, centre), metres = club?.metres ?? 0;
  const direct = hole.par === 3 || metres >= whole;
  const {p: land, dir} = direct || !club ? {p: centre, dir: [0, 1] as [number, number]} : landing(hole, from, metres);
  let width: number | null = null;
  if (!direct && club) {
    const grass = ownShapes(hole).fairways, on = (m: number) => { const p = move(land, dir[1] * m, -dir[0] * m); return grass.some(s => s.outer.some(r => contains(r, p)) && !s.inner.some(r => contains(r, p))); };
    const near = [0, 2, -2, 4, -4, 6, -6, 8, -8, 10, -10, 12, -12].find(on);
    if (near !== undefined) { let a = near, b = near; while (a > -60 && on(a - 1)) a--; while (b < 60 && on(b + 1)) b++; width = b - a + 1; }
  }
  const left = direct ? 0 : distance(land, centre), second = left ? advise(left, bag, false) : null;
  // Il green si misura da dove arriva il colpo: dalla caduta se il tiro successivo ci arriva, altrimenti dall'ultimo tratto.
  const g = greenDistances(from, hole.green), last = hole.par === 3 ? from : hole.line[hole.line.length - 2], [ax, ay] = toXY(last, centre), l = Math.hypot(ax, ay);
  const pts = hole.green.map(p => toXY(centre, p)), deep = pts.map(([x, y]) => (x * ax + y * ay) / l), wide = pts.map(([x, y]) => (x * ay - y * ax) / l), span = (v: number[]) => Math.round(Math.max(...v) - Math.min(...v));
  return {
    club, land, width, left: Math.round(left),
    next: second && second.kind !== 'empty' ? second.main : null, nextShort: second?.kind === 'long',
    green: {depth: span(deep), width: span(wide), front: Math.round(g.front), centre: Math.round(g.centre), back: Math.round(g.back)},
    hazards: hazards(hole, from, club),
  };
}
