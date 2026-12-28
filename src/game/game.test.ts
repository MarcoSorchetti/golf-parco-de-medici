import {expect, test} from 'vitest';
import {HOLES} from '../course/course';
import {centroid, distance, teePoint} from '../gps/geo';
import {move} from '../course/plan';
import {tip} from './caddie';
import {DEFAULT_BAG as BAG} from '../bag/bag';
import {parseHcp} from '../settings';
import {against, arrive, average, ballAt, EMPTY, goodFixes, heardEnough, holeOut, loadGame, measure, phase, pretend, put, points, received, relocate, rename, result, saveGame, shoot, strokes, total, undo, type Game} from './game';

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
test('«Sono qui»: sul tee segna la partenza, poi ogni volta chiude un colpo', () => {
  let p = arrive(EMPTY, h, tee, tee, 'Driver', move(tee, 3, 2));
  expect(p.shots).toHaveLength(0); expect(p.tee).toBeDefined();
  p = arrive(p, h, tee, p.tee!, 'Driver', move(tee, 0, 200)); expect(p.shots).toHaveLength(1); expect(p.shots[0].club).toBe('Driver'); expect(phase(p, h)).toBe('choose');
  const ball = ballAt(p)!;
  p = arrive(p, h, tee, ball, 'Ferro 7', move(ball, 2, 2)); expect(p.shots).toHaveLength(1);
  p = relocate(p, move(ball, 0, 1)); expect(p.shots[0].to).toEqual(move(ball, 0, 1));
  p = rename(p, 'Legno 5'); expect(p.shots[0].club).toBe('Legno 5');
  p = arrive(p, h, tee, ballAt(p)!, 'Ferro 7', centre); expect(p.shots).toHaveLength(2); expect(phase(p, h)).toBe('green');
});
test('hcp: colpi ricevuti e punti', () => {
  expect([received(18, 1), received(18, 18), received(20, 2), received(20, 3), received(9, 10), received(0, 1), received(36, 18), received(54, 5)]).toEqual([1, 1, 2, 1, 0, 0, 2, 3]);
  expect([points(4, 4, 0), points(5, 4, 1), points(3, 4, 0), points(8, 4, 1)]).toEqual([2, 2, 3, 0]);
  expect([parseHcp('18,4'), parseHcp('0'), parseHcp(''), parseHcp('60'), parseHcp('abc')]).toEqual([18.4, 0, null, null, null]);
});
test('caddie: su ogni buca dà bastone, difficoltà e motivo', () => {
  const seen = new Set<string>();
  for (const hole of HOLES) {
    const start = teePoint(hole, 'gialli'), first = tip(hole, start, BAG, true), g = centroid(hole.green), a = hole.line.at(-2)!, k = 110 / distance(g, a);
    const second = tip(hole, [g[0] + (a[0] - g[0]) * k, g[1] + (a[1] - g[1]) * k], BAG, false);
    for (const t of [first, second]) { expect(t.club).not.toBeNull(); expect(t.why).toBeTruthy(); seen.add(t.level); }
    expect(second.d.front).toBeLessThan(second.d.centre); expect(second.d.centre).toBeLessThan(second.d.back);
    if (import.meta.env.VITE_ELENCO) console.log(`${hole.nine} ${hole.n} par ${hole.par} | ${first.club!.name} ${first.level}: ${first.why} | da 110: ${second.club!.name} ${second.level}: ${second.why}`);
  }
  expect(seen.size).toBe(3);
});
