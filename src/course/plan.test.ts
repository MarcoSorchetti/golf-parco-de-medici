import {expect, test} from 'vitest';
import {DEFAULT_BAG} from '../bag/bag';
import {centroid, distance, teePoint} from '../gps/geo';
import {HOLES} from './course';
import {holePlan, pointAt} from './plan';

const plan = (nine: string, n: number, bag = DEFAULT_BAG) => { const h = HOLES.find(x => x.nine === nine && x.n === n)!; const from = teePoint(h, 'gialli'); return {h, from, p: holePlan(h, from, bag)}; };
test('Blu 1: il drive cade a 220 m, sul fairway, e resta un ferro', () => {
  const {h, from, p} = plan('blu', 1);
  expect(distance(from, p.land)).toBeGreaterThan(217); expect(distance(from, p.land)).toBeLessThan(226);
  expect(p.width).toBeGreaterThan(10);
  expect(p.left).toBe(Math.round(distance(p.land, centroid(h.green))));
  expect(p.next).not.toBeNull();
});
test('par 3: si tira al green', () => { const {h, p} = plan('blu', 6); expect(p.land).toEqual(centroid(h.green)); expect(p.left).toBe(0); expect(p.next).toBeNull(); });
test('sacca vuota: nessun errore', () => { const {p} = plan('blu', 1, DEFAULT_BAG.map(c => ({...c, metres: null}))); expect(p.club).toBeNull(); expect(p.next).toBeNull(); });
test('misure dei green credibili e riferimenti alla distanza giusta', () => {
  for (const h of HOLES) {
    const {p} = plan(h.nine, h.n);
    for (const v of [p.green.depth, p.green.width]) { expect(v).toBeGreaterThan(8); expect(v).toBeLessThan(60); }
    const at = pointAt(h, 100)!; expect(Math.abs(distance(at, centroid(h.green)) - 100)).toBeLessThan(8);
  }
});
