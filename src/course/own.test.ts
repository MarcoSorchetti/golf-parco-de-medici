import {expect, test} from 'vitest';
import {HOLES} from './course';
import {ownShapes} from './own';

test('ogni buca tiene solo i suoi fairway e bunker, e tutta l\'acqua', () => {
  for (const h of HOLES) {
    const own = ownShapes(h);
    if (h.par > 3) expect(own.fairways.length, `${h.nine} ${h.n}`).toBeGreaterThan(0);
    expect(own.water).toEqual(h.water);
  }
  const bunkers = HOLES.flatMap(h => ownShapes(h).bunkers);
  expect(new Set(bunkers).size).toBe(bunkers.length);
  expect(HOLES.reduce((n, h) => n + ownShapes(h).fairways.length, 0)).toBeLessThan(HOLES.reduce((n, h) => n + h.fairways.length, 0));
});
