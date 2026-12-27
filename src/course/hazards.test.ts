import {expect, test} from 'vitest';
import {DEFAULT_BAG, setMetres} from '../bag/bag';
import {teePoint} from '../gps/geo';
import {HOLES} from './course';
import {firstClub, hazards, mainHazards} from './hazards';

const at = (nine: string, n: number, bag = DEFAULT_BAG) => {
  const h = HOLES.find(x => x.nine === nine && x.n === n)!, from = teePoint(h, 'gialli');
  return hazards(h, from, firstClub(h, from, bag));
};
test('Blu 1: acqua a destra superata dal drive, bunker a sinistra in gioco', () => {
  const list = at('blu', 1);
  expect(list.filter(h => h.kind === 'Acqua').every(h => h.side === 'destra' && h.reach === 'past')).toBe(true);
  expect(list.find(h => h.kind === 'Bunker')).toMatchObject({side: 'sinistra', reach: 'in'});
});
test('con un drive più corto il bunker non si raggiunge', () => {
  const bunker = at('blu', 1, setMetres(DEFAULT_BAG, 'driver', 187)).find(h => h.kind === 'Bunker')!;
  expect(bunker.near).toBeGreaterThan(197);
  expect(bunker.reach).toBe('short');
});
test('Blu 9: le rovine romane si vedono anche se il drive da 210 non ci arriva', () => {
  const ruins = at('blu', 9).find(h => h.kind === 'Rovine')!;
  expect(ruins).toMatchObject({near: 264, far: 286, side: 'centro', reach: 'short'});
  expect(HOLES.filter(h => at(h.nine, h.n).some(x => x.kind === 'Rovine'))).toHaveLength(1);
});
test('sacca vuota: distanze senza giudizio', () => {
  const list = at('blu', 1, DEFAULT_BAG.map(c => ({...c, metres: null})));
  expect(list.length).toBeGreaterThan(0);
  expect(list.every(h => h.reach === null)).toBe(true);
});
test('al massimo tre voci, con quelle in gioco sempre presenti', () => {
  for (const h of HOLES) {
    const list = at(h.nine, h.n), shown = mainHazards(list, 210);
    expect(shown.length).toBeLessThanOrEqual(3);
    for (const x of list.filter(y => y.reach === 'in').slice(0, 3)) expect(shown).toContain(x);
    for (const x of list) expect(x.near).toBeLessThanOrEqual(x.far);
  }
});
