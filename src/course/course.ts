import raw from './course.json';

export type LatLon = [number, number];
export type Shape = {outer: LatLon[][]; inner: LatLon[][]};
export type Nine = 'blu' | 'bianco';
export type Tee = 'bianchi' | 'gialli' | 'neri' | 'rossi';
export type Order = 'blu-bianco' | 'bianco-blu';
export type Hole = {
  nine: Nine;
  n: number;
  par: number;
  lengths: Record<Tee, number>;
  siFirst: number;
  siSecond: number;
  /** Metri del green sopra il fairway, stimati a occhio; 0 se non si sa. */
  rise: number;
  line: LatLon[];
  green: LatLon[];
  fairways: Shape[];
  bunkers: Shape[];
  water: Shape[];
  /** Resti archeologici romani dentro la buca. */
  ruins: Shape[];
  tees: LatLon[][];
  trees: LatLon[];
  paths: LatLon[][];
  ditches: LatLon[][];
};
const points = (list: number[][]): LatLon[] => list.map(([lat, lon]) => [lat, lon]);
const shapes = new Map(raw.shapes.map(s => [s.id, {kind: s.kind, outer: s.outer.map(points), inner: s.inner.map(points)}]));

export const HOLES: Hole[] = raw.holes.map(({green, near, nine, line, tees, trees, paths, ditches, ...info}) => {
  const all = near.map(id => shapes.get(id)!);
  const pick = (kind: string) => all.filter(s => s.kind === kind);
  return {
    ...info,
    nine: nine === 'blu' ? 'blu' : 'bianco',
    line: points(line),
    tees: tees.map(points), trees: points(trees), paths: paths.map(points), ditches: ditches.map(points),
    green: shapes.get(green)!.outer[0],
    fairways: pick('fairway'), bunkers: pick('bunker'), water: pick('water'), ruins: pick('ruins'),
  };
});

export const NINE_NAME: Record<Nine, string> = {blu: 'Blu', bianco: 'Bianco'};

export function holesInOrder(order: Order): Hole[] {
  const first = order === 'blu-bianco' ? 'blu' : 'bianco';
  return [...HOLES.filter(h => h.nine === first), ...HOLES.filter(h => h.nine !== first)];
}
export function strokeIndex(hole: Hole, order: Order): number {
  return order.startsWith(hole.nine) ? hole.siFirst : hole.siSecond;
}
