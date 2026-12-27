import {expect, test} from 'vitest';
import {DEFAULT_BAG} from '../bag/bag';
import {centroid, contains, distance, teePoint} from '../gps/geo';
import {HOLES} from './course';
import {playHole} from './play';

const play = (h: (typeof HOLES)[number]) => playHole(h, teePoint(h, 'gialli'), DEFAULT_BAG);
test('ogni buca finisce in par, con due putt e la palla in buca', () => {
  for (const h of HOLES) {
    const s = play(h);
    expect(s.length, `${h.nine} ${h.n}`).toBe(h.par);
    expect(s.filter(x => x.putt)).toHaveLength(2);
    expect(distance(s[s.length - 1].to, centroid(h.green))).toBeLessThan(0.1);
    s.slice(1).forEach((x, i) => expect(x.from).toEqual(s[i].to));
    expect(contains(h.green, s[s.length - 3].to)).toBe(true);
  }
});
test('nessun colpo si ferma in acqua, nei bunker o nelle rovine', () => {
  for (const h of HOLES) for (const x of play(h)) for (const s of [...h.water, ...h.bunkers, ...h.ruins]) expect(s.outer.some(r => contains(r, x.to)) && !s.inner.some(r => contains(r, x.to)), `${h.nine} ${h.n} ${x.club}`).toBe(false);
});
test('Blu 1: drive da 220 e Pitch', () => expect(play(HOLES.find(h => h.nine === 'blu' && h.n === 1)!).map(s => s.club)).toEqual(['Driver', 'Pitch', 'Putt', 'Putt']));
test('sacca vuota: nessun colpo', () => expect(playHole(HOLES[0], HOLES[0].line[0], [])).toEqual([]));
