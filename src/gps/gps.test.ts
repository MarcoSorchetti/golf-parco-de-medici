import {expect, test} from 'vitest';
import {HOLES, type LatLon} from '../course/course';
import {centroid, distance, greenDistances, isOnTee, teePoint} from './geo';
import {gpsState} from './status';

const M = 111194.93, O: LatLon = [41.815, 12.409];
const at = (e: number, n: number, o = O): LatLon => [o[0] + n / M, o[1] + e / (M * Math.cos((o[0] * Math.PI) / 180))];
const square = [at(-10, -10), at(10, -10), at(10, 10), at(-10, 10), at(-10, -10)];
const round = (g: ReturnType<typeof greenDistances>) => [g.front, g.centre, g.back].map(Math.round);
const hole = (nine: string, n: number) => HOLES.find(h => h.nine === nine && h.n === n)!;
const beyond = (h: (typeof HOLES)[number], m: number): LatLon => {
  const [a, b] = [h.line[0], centroid(h.green)], k = m / distance(a, b);
  return [a[0] - (b[0] - a[0]) * k, a[1] - (b[1] - a[1]) * k];
};

test('distanza nota: un grado di latitudine', () => expect(distance([41, 12], [42, 12])).toBeCloseTo(M, 0));
test('green quadrato visto da 100 m, da ogni lato', () => {
  for (const p of [at(0, -100), at(0, 100), at(100, 0), at(-100, 0)]) expect(round(greenDistances(p, square))).toEqual([90, 100, 110]);
});
test('dentro il green', () => expect(greenDistances(at(3, 3), square).onGreen).toBe(true));
test('sui 18 green veri: inizio < centro < fondo', () => {
  for (const h of HOLES) {
    const g = greenDistances(h.line[0], h.green);
    expect(g.onGreen).toBe(false);
    expect(g.front).toBeLessThan(g.centre);
    expect(g.centre).toBeLessThan(g.back);
    expect(g.back - g.front).toBeLessThan(60);
  }
});
test('zona tee', () => {
  const h = hole('bianco', 8);
  expect(isOnTee(h.line[0], h)).toBe(true);
  expect(isOnTee(beyond(h, 100), h)).toBe(true);
  expect(isOnTee(beyond(h, 135), h)).toBe(false);
  expect(isOnTee(beyond(h, -45), h)).toBe(false);
});
test('stati del GPS', () => {
  const fix = (o = {}) => ({pos: HOLES[0].line[0], accuracy: 5, at: 0, ...o});
  expect(gpsState(null, 0, null)).toBe('waiting');
  expect(gpsState(null, 0, 'error')).toBe('error');
  expect(gpsState(fix(), 0, 'denied')).toBe('denied');
  expect(gpsState(fix({accuracy: 15}), 30_000, null)).toBe('ok');
  expect(gpsState(fix(), 0, 'error')).toBe('ok');
  expect(gpsState(fix({accuracy: 16}), 0, null)).toBe('weak');
  expect(gpsState(fix(), 30_001, null)).toBe('stale');
  expect(gpsState(fix({pos: [41.9, 12.5]}), 0, null)).toBe('away');
});

test('ogni tee, anche il più avanti, vale come partenza', () => {
  for (const h of HOLES) for (const tee of ['bianchi', 'gialli', 'neri', 'rossi'] as const) {
    const p = teePoint(h, tee);
    expect(isOnTee(p, h, p)).toBe(true);
    expect(distance(h.line[0], p)).toBeLessThan(100);
  }
  const blu2 = HOLES.find(h => h.nine === 'blu' && h.n === 2)!;
  expect(distance(blu2.line[0], teePoint(blu2, 'rossi'))).toBeGreaterThan(50);
});
