import {expect, test} from 'vitest';
import {DEFAULT_BAG} from '../bag/bag';
import {centroid, contains, distance, teePoint} from '../gps/geo';
import {HOLES} from './course';
import {playHole} from './play';

const play = (h: (typeof HOLES)[number]) => playHole(h, teePoint(h, 'gialli'), DEFAULT_BAG);
test('ogni buca finisce in par con due putt o in birdie con uno, e la palla in buca', () => {
  for (const h of HOLES) {
    const s = play(h);
    const putts = s.filter(x => x.putt).length;
    expect([1, 2]).toContain(putts);
    expect(s.length, `${h.nine} ${h.n}`).toBe(h.par - 2 + putts);
    expect(distance(s[s.length - 1].to, centroid(h.green))).toBeLessThan(0.1);
    s.slice(1).forEach((x, i) => expect(x.from).toEqual(s[i].to));
    expect(contains(h.green, s.find(x => x.putt)!.from)).toBe(true);
  }
});
test('i putt cambiano da buca a buca', () => {
  const first = HOLES.map(h => play(h).find(x => x.putt)!), look = first.map(p => { const d = distance(p.from, p.to); return `${d.toFixed(1)} ${Math.round(Math.atan2(p.to[0] - p.from[0], p.to[1] - p.from[1]) * 5)}`; });
  expect(new Set(look).size).toBe(HOLES.length);
  expect(HOLES.filter(h => play(h).length === h.par - 1)).toHaveLength(6);
});
test('nessun colpo si ferma in acqua, nei bunker o nelle rovine', () => {
  for (const h of HOLES) for (const x of play(h)) for (const s of [...h.water, ...h.bunkers, ...h.ruins]) expect(s.outer.some(r => contains(r, x.to)) && !s.inner.some(r => contains(r, x.to)), `${h.nine} ${h.n} ${x.club}`).toBe(false);
});
test('Blu 1: drive da 220 e Pitch', () => expect(play(HOLES.find(h => h.nine === 'blu' && h.n === 1)!).map(s => s.club)).toEqual(['Driver', 'Pitch', 'Putt', 'Putt']));
test('sacca vuota: nessun colpo', () => expect(playHole(HOLES[0], HOLES[0].line[0], [])).toEqual([]));
