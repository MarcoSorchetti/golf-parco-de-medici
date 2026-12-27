import {expect, test} from 'vitest';
import {HOLES} from '../course/course';
import {centroid, distance, teePoint} from '../gps/geo';
import {move} from '../course/plan';
import {against, average, ballAt, EMPTY, goodFixes, heardEnough, holeOut, loadGame, measure, phase, pretend, put, result, saveGame, shoot, strokes, total, undo, type Game} from './game';

const h = HOLES.find(x => x.nine === 'blu' && x.n === 1)!, tee = teePoint(h, 'gialli'), centre = centroid(h.green);
test('una buca giocata: tiro, cammino, misura, green, putt, buca', () => {
  let p = EMPTY;
  expect(phase(p, h)).toBe('choose');
  p = shoot(p, 'Driver', tee); expect(phase(p, h)).toBe('walk');
  p = measure(p, move(tee, 0, 200)); expect(p.shots[0].metres).toBe(200); expect(phase(p, h)).toBe('choose');
  p = shoot(p, 'Ferro 7', ballAt(p)!); p = measure(p, centre); expect(phase(p, h)).toBe('green');
  p = {...p, putts: 2}; p = {...p, done: true};
  expect(phase(p, h)).toBe('done'); expect(strokes(p)).toBe(4); expect(result(strokes(p), h.par)).toBe('par');
});
test('annulla torna indietro un passo alla volta fino all’inizio', () => {
  let p = holeOut({...measure(shoot(EMPTY, 'Driver', tee), centre), putts: 1}, h);
  const seen = [phase(p, h)];
  for (let i = 0; i < 4; i++) { p = undo(p, h); seen.push(phase(p, h)); }
  expect(seen).toEqual(['done', 'green', 'green', 'walk', 'choose']); expect(p.shots).toHaveLength(0); expect(undo(p, h)).toEqual(p);
});
test('misurare due volte non cambia il tiro; imbucare da fuori vale il colpo', () => {
  const p = measure(shoot(EMPTY, 'Driver', tee), move(tee, 0, 150));
  expect(measure(p, centre)).toBe(p);
  const q = holeOut(shoot(p, 'Pitch', ballAt(p)!), h); expect(strokes(q)).toBe(2); expect(q.shots[1].to).toEqual(centre);
});
test('totale e differenza dal par', () => {
  const g: Game = put({sim: false, holes: {}}, h, {...EMPTY, shots: [{club: 'a', from: tee, to: centre}], putts: 3, penalties: 1, done: true});
  expect(total(g, HOLES)).toEqual({holes: 1, strokes: 5, par: 4}); expect(against(5, 4)).toBe('+1'); expect(against(4, 4)).toBe('pari'); expect(against(3, 4)).toBe('−1');
});
test('media del GPS: pesa di più la lettura precisa', () => {
  expect(average([])).toBeNull();
  const m = average([{pos: tee, accuracy: 4}, {pos: move(tee, 12, 0), accuracy: 12}])!;
  expect(distance(m.pos, tee)).toBeCloseTo(1.2, 1); expect(m.accuracy).toBe(4);
});
test('prova da casa: su ogni buca si arriva al green', () => {
  for (const hole of HOLES) {
    let at = teePoint(hole, 'gialli'), n = 0;
    while (distance(at, centroid(hole.green)) > 12 && n < 8) { at = pretend(hole, at, n ? 170 : 220, () => 0.5); n++; }
    expect(n, `${hole.nine} ${hole.n}`).toBeLessThan(5);
  }
});
test('salvataggio: si riprende, e dati rovinati si ignorano', () => {
  let kept: string | null = null; const s = {getItem: () => kept, setItem: (_: string, v: string) => { kept = v; }, removeItem: () => { kept = null; }};
  const g = put({sim: true, holes: {}}, h, shoot(EMPTY, 'Driver', tee));
  saveGame(s, g); expect(loadGame(s)).toEqual(g); kept = '{"sim":true,"holes":{"blu-1":{}}}'; expect(loadGame(s)).toBeNull(); kept = '{'; expect(loadGame(s)).toBeNull();
  saveGame(s, null); expect(loadGame(s)).toBeNull();
});
test('misura: via le letture scarse e quelle saltate lontano', () => {
  const f = (e: number, accuracy: number) => ({pos: move(tee, e, 0), accuracy});
  expect(goodFixes([])).toEqual([]);
  expect(goodFixes([f(0, 4), f(15, 20)])).toHaveLength(1);
  const kept = goodFixes([f(0, 4), f(1, 4), f(-1, 5), f(0.5, 4), f(14, 5)]);
  expect(kept).toHaveLength(4); expect(distance(average(kept)!.pos, tee)).toBeLessThan(1);
});
test('misura: col segnale buono finisce prima, con quello scarso aspetta', () => {
  const l = (n: number, accuracy: number) => Array.from({length: n}, () => ({accuracy}));
  expect(heardEnough([], 15_000)).toBe(false);
  expect(heardEnough(l(5, 4), 4000)).toBe(false); expect(heardEnough(l(5, 4), 5000)).toBe(true);
  expect(heardEnough(l(1, 4), 5000)).toBe(false); expect(heardEnough(l(1, 4), 8000)).toBe(true);
  expect(heardEnough(l(9, 12), 11_000)).toBe(false); expect(heardEnough(l(9, 12), 12_000)).toBe(true);
});
