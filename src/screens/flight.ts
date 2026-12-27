import type {LatLon} from '../course/course';
import {toXY} from '../gps/geo';

/** Ripresa del volo: per ogni istante posizione (x, y, z) e orientamento (quaternione) della camera. */
export type Track = {
  fps: number; step: number; cam: number[][];
  /** La giocata mostrata nel video, in secondi. Manca nelle riprese vecchie. */
  dur?: number; finale?: number; /** Fine del primo piano della palla sul tee. */ start?: number; /** Alla fine si vede il rastrello al lavoro nel bunker. */ rake?: boolean; strokes?: {putt: boolean; club: string; metres: number; t0: number; t1: number}[];
};
export type Spot = {x: number; y: number; far: number};
const TAN = Math.tan((24 * Math.PI) / 180); // metà dell'angolo di ripresa: 48°

export function cameraAt(track: Track, seconds: number): number[] {
  const f = Math.max(0, Math.min(track.cam.length - 1, (seconds * track.fps) / track.step)), i = Math.min(track.cam.length - 2, Math.floor(f)), k = f - i;
  const a = track.cam[i], b = track.cam[i + 1], sign = a[3] * b[3] + a[4] * b[4] + a[5] * b[5] + a[6] * b[6] < 0 ? -1 : 1;
  const c = a.map((v, j) => v + ((j > 2 ? sign : 1) * b[j] - v) * k), l = Math.hypot(c[3], c[4], c[5], c[6]);
  return c.map((v, j) => (j > 2 ? v / l : v));
}
/** Punto del terreno sullo schermo, in millesimi del lato; null se è dietro la camera. */
export function project(cam: number[], origin: LatLon, p: LatLon, height = 0): Spot | null {
  const [e, n] = toXY(origin, p), [px, py, pz, qx, qy, qz, qw] = cam, x = e - px, y = height - py, z = -n - pz;
  // rotazione inversa del quaternione
  const [ux, uy, uz] = [-qx, -qy, -qz], tx = 2 * (uy * z - uz * y), ty = 2 * (uz * x - ux * z), tz = 2 * (ux * y - uy * x);
  const vx = x + qw * tx + uy * tz - uz * ty, vy = y + qw * ty + uz * tx - ux * tz, vz = z + qw * tz + ux * ty - uy * tx;
  if (vz > -1) return null;
  return {x: 500 + (500 * vx) / (-vz * TAN), y: 500 - (500 * vy) / (-vz * TAN), far: -vz};
}
