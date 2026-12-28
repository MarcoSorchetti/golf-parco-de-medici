import type {LatLon} from '../course/course';
import {move} from '../course/plan';
import {toXY} from '../gps/geo';

type Frame = {from: LatLon; to: LatLon; show: LatLon[]; margin: number; aspect: number};
export type View = ReturnType<typeof layout>;

/** Riquadro in metri, con `from` in basso e `to` in alto. */
export function layout({from, to, show, margin, aspect}: Frame) {
  const [gx, gy] = toXY(from, to);
  const d = Math.hypot(gx, gy);
  const place = (p: LatLon): [number, number] => {
    const [x, y] = toXY(from, p);
    return [(x * gy - y * gx) / d, -(x * gx + y * gy) / d];
  };
  /** Il contrario di `place`: dal disegno al campo. */
  const locate = (x: number, y: number): LatLon => move(from, (x * gy - y * gx) / d, (-x * gx - y * gy) / d);
  const all = show.map(place);
  const xs = all.map(p => p[0]), ys = all.map(p => p[1]);
  let left = Math.min(...xs) - margin, right = Math.max(...xs) + margin;
  let top = Math.min(...ys) - margin * 1.6, bottom = Math.max(...ys) + margin;
  top -= (bottom - top) * 0.03; // posto per la bandierina
  const wide = (bottom - top) * aspect - (right - left);
  if (wide > 0) { left -= wide / 2; right += wide / 2; }
  const tall = (right - left) / aspect - (bottom - top);
  if (tall > 0) { top -= tall / 2; bottom += tall / 2; }
  return {place, locate, left, top, width: right - left, height: bottom - top};
}
