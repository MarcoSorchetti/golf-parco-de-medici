// @vitest-environment jsdom
import {act, cleanup, renderHook} from '@testing-library/react';
import {afterEach, beforeEach, expect, test, vi} from 'vitest';
import {HOLES} from '../course/course';
import {useGps} from './useGps';

const [latitude, longitude] = HOLES[0].line[0];
const pos = {coords: {latitude, longitude, accuracy: 8}} as GeolocationPosition;
let onWatch: PositionCallback, onWatchError: PositionErrorCallback, answer: boolean, hidden: boolean;
const geo = {
  watchPosition: vi.fn((ok: PositionCallback, ko: PositionErrorCallback) => { onWatch = ok; onWatchError = ko; return 7; }),
  clearWatch: vi.fn(),
  getCurrentPosition: vi.fn((ok: PositionCallback) => { if (answer) setTimeout(() => ok(pos), 200); }),
};
const pass = (ms: number) => act(() => { vi.advanceTimersByTime(ms); });
const hide = (v: boolean) => act(() => { hidden = v; document.dispatchEvent(new Event('visibilitychange')); });

beforeEach(() => {
  vi.useFakeTimers(); vi.clearAllMocks(); answer = true; hidden = false;
  Object.defineProperty(navigator, 'geolocation', {value: geo, configurable: true});
  Object.defineProperty(document, 'hidden', {get: () => hidden, configurable: true});
});
afterEach(() => { cleanup(); vi.useRealTimers(); });
const run = () => { const h = renderHook(() => useGps()); act(() => h.result.current.start()); return h; };

test('spento finché non si avvia, poi in attesa, poi attivo', () => {
  const h = renderHook(() => useGps());
  expect(h.result.current.state).toBe('off');
  expect(geo.watchPosition).not.toHaveBeenCalled();
  act(() => h.result.current.start());
  expect(h.result.current.state).toBe('waiting');
  act(() => onWatch(pos));
  expect(h.result.current.state).toBe('ok');
});
test('da fermo chiede la posizione e resta attivo per minuti', () => {
  const h = run(); act(() => onWatch(pos));
  pass(9000); expect(geo.getCurrentPosition).not.toHaveBeenCalled();
  for (let i = 0; i < 180; i++) { pass(1000); expect(h.result.current.state).toBe('ok'); }
  expect(geo.getCurrentPosition.mock.calls.length).toBeGreaterThan(10);
});
test('senza risposte la posizione diventa vecchia', () => {
  answer = false; const h = run(); act(() => onWatch(pos));
  pass(30_000); expect(h.result.current.state).toBe('ok');
  pass(1000); expect(h.result.current.state).toBe('stale');
  expect(geo.getCurrentPosition).toHaveBeenCalledTimes(1);
});
test('una posizione vecchia non passa per nuova e non sostituisce la recente', () => {
  const h = run(); act(() => onWatch({...pos, timestamp: Date.now() - 600_000} as GeolocationPosition));
  expect(h.result.current.state).toBe('stale');
  act(() => onWatch({...pos, timestamp: Date.now()} as GeolocationPosition)); expect(h.result.current.state).toBe('ok');
  act(() => onWatch({...pos, timestamp: Date.now() - 600_000} as GeolocationPosition)); expect(h.result.current.state).toBe('ok');
});
test('se il sistema non risponde mai, la lettura riparte da sola', () => {
  answer = false; run(); act(() => onWatch(pos));
  pass(31_000); expect(geo.watchPosition).toHaveBeenCalledTimes(2);
  pass(12_000); expect(geo.getCurrentPosition).toHaveBeenCalledTimes(2);
  expect(geo.getCurrentPosition).toHaveBeenLastCalledWith(expect.anything(), expect.anything(), {enableHighAccuracy: true, timeout: 15_000});
});
test('app nascosta e riaperta', () => {
  answer = false; const h = run(); act(() => onWatch(pos));
  hide(true); expect(geo.clearWatch).toHaveBeenCalledWith(7);
  pass(60_000); hide(false);
  expect(h.result.current.state).toBe('stale');
  expect(geo.watchPosition).toHaveBeenCalledTimes(2);
  act(() => onWatch(pos)); expect(h.result.current.state).toBe('ok');
});
test('permesso negato e nuovo tentativo', () => {
  const h = run(); act(() => onWatchError({code: 1} as GeolocationPositionError));
  expect(h.result.current.state).toBe('denied');
  act(() => h.result.current.start()); expect(h.result.current.state).toBe('waiting');
  act(() => onWatch(pos)); expect(h.result.current.state).toBe('ok');
});
test('allo smontaggio si ferma tutto', () => {
  const h = run(); h.unmount(); pass(60_000);
  expect(geo.clearWatch).toHaveBeenCalled(); expect(geo.getCurrentPosition).not.toHaveBeenCalled();
});
