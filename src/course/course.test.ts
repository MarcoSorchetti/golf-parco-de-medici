import {expect, test} from 'vitest';
import raw from './course.json';
import {HOLES, holesInOrder, strokeIndex} from './course';
import {contains} from '../gps/geo';

const nine = (n: string) => HOLES.filter(h => h.nine === n);
const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);

test('18 buche con par e lunghezze dello score', () => {
  expect(HOLES).toHaveLength(18);
  expect(sum(nine('blu').map(h => h.par))).toBe(37);
  expect(sum(nine('bianco').map(h => h.par))).toBe(35);
  expect(sum(nine('blu').map(h => h.lengths.bianchi))).toBe(3361);
  expect(sum(nine('bianco').map(h => h.lengths.bianchi))).toBe(3056);
});
test.each(['blu-bianco', 'bianco-blu'] as const)('ordine %s: 18 indici diversi', order => {
  const holes = holesInOrder(order);
  expect(holes[0].nine).toBe(order.split('-')[0]);
  expect(holes.map(h => strokeIndex(h, order)).sort((a, b) => a - b)).toEqual(Array.from({length: 18}, (_, i) => i + 1));
});
test('ogni linea finisce nel proprio green e nessun green è ripetuto', () => {
  for (const h of HOLES) expect(contains(h.green, h.line.at(-1)!), `${h.nine} ${h.n}`).toBe(true);
  expect(new Set(raw.holes.map(h => h.green)).size).toBe(18);
  expect(raw.holes.find(h => h.nine === 'bianco' && h.n === 9)!.green).toBe(1498232038);
});
test("l'ostacolo d'acqua principale è presente e chiuso", () => {
  const water = raw.shapes.find(s => s.id === 20572535)!;
  expect(water.outer).toHaveLength(1);
  expect(water.outer[0][0]).toEqual(water.outer[0].at(-1));
});
test('il file resta leggero', () => expect(JSON.stringify(raw).length).toBeLessThan(120_000));
