import {expect, test} from 'vitest';
import {advise} from './advice';
import {DEFAULT_BAG, loadBag, parseMetres, saveBag, setMetres} from './bag';

const store = (init?: string) => {
  let v = init ?? null;
  return {getItem: () => v, setItem: (_: string, x: string) => { v = x; }};
};
const say = (m: number, tee = false, bag = DEFAULT_BAG) => {
  const a = advise(m, bag, tee);
  return a.kind === 'empty' ? 'empty' : `${a.kind} ${a.main.id}` + (a.kind === 'full' ? ` ${a.alt?.id}` : a.kind === 'long' ? ` ${a.left}` : '');
};
test.each([
  [142, false, 'full ferro7 ferro6'], [145, false, 'full ferro6 ferro7'], [195, false, 'full legno5 rescue'],
  [205, false, 'long legno5 20'], [205, true, 'full driver legno5'], [480, true, 'long driver 260'],
  [60, false, 'full sand56 sand50'], [59, false, 'partial sand56'],
])('%i m, tee %s: %s', (m, tee, out) => expect(say(m, tee)).toBe(out));
test('sacca vuota o solo driver fuori dal tee', () => {
  const none = DEFAULT_BAG.map(c => ({...c, metres: null}));
  expect(say(140, true, none)).toBe('empty');
  expect(say(140, false, setMetres(none, 'driver', 210))).toBe('empty');
});
test('le modifiche si salvano e si rileggono', () => {
  const s = store(), bag = setMetres(setMetres(DEFAULT_BAG, 'ferro7', 143), 'rescue', null);
  expect(saveBag(s, bag)).toBe(true);
  expect(loadBag(s)).toEqual(bag);
});
test.each(['{rotto', '[]', '5', '{"ferro7":9}', '{"ferro7":"140"}', '{"ferro7":[9,140]}', '{"ferro7":[null,null]}', '{"putter":[100,100]}'])('dati salvati non validi: %s', v => expect(loadBag(store(v))).toEqual(DEFAULT_BAG));
test('un bastone tolto e rimesso conserva la distanza, anche dopo il riavvio', () => {
  const s = store(); saveBag(s, setMetres(setMetres(DEFAULT_BAG, 'ferro7', 146), 'ferro7', null));
  expect(loadBag(s).find(c => c.id === 'ferro7')).toMatchObject({metres: null, last: 146});
});
test('memoria piena o vietata', () => {
  const bad = {getItem(): string { throw new Error(); }, setItem(): void { throw new Error(); }};
  expect(saveBag(bad, DEFAULT_BAG)).toBe(false);
  expect(loadBag(bad)).toEqual(DEFAULT_BAG);
});
test('limiti e numeri dettati', () => {
  expect(setMetres(DEFAULT_BAG, 'driver', 999)[0].metres).toBe(350);
  expect(setMetres(DEFAULT_BAG, 'driver', 1)[0].metres).toBe(10);
  expect(['145', '145 metri', 'boh', '5', '400', '14 5'].map(parseMetres)).toEqual([145, 145, null, null, null, null]);
});
