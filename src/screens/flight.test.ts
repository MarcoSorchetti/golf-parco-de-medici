import {expect, test} from 'vitest';
import raw from '../../public/voli/blu-1-perfetta.json';
import {HOLES} from '../course/course';
import {centroid} from '../gps/geo';
import {cameraAt, project, type Track} from './flight';

const blu = HOLES.find(h => h.nine === 'blu' && h.n === 1)!;
const track: Track = raw;
test('al secondo putt la buca è al centro dello schermo in orizzontale', () => {
  const putt = track.strokes![track.strokes!.length - 1], s = project(cameraAt(track, putt.t0 - 0.2), blu.line[0], centroid(blu.green), 1)!;
  expect(Math.abs(s.x - 500)).toBeLessThan(80); expect(s.far).toBeLessThan(5);
});
test('la giocata del video è quella calcolata: due colpi e due putt, poi il finale', () => {
  expect(track.strokes!.map(s => s.putt)).toEqual([false, false, true, true]); expect(track.finale!).toBeGreaterThan(track.strokes![3].t1); expect(track.dur!).toBeGreaterThan(track.finale!);
});
test('in partenza il tee è in basso e il green lontano in alto', () => {
  const cam = cameraAt(track, 3.4), tee = project(cam, blu.line[0], blu.line[0])!, green = project(cam, blu.line[0], centroid(blu.green))!;
  expect(tee.y).toBeGreaterThan(green.y); expect(green.far).toBeGreaterThan(tee.far + 250);
});
test('un punto alle spalle non si disegna', () => expect(project(cameraAt(track, track.dur!), blu.line[0], blu.line[0])).toBeNull());
