import {HOLES, type LatLon} from '../course/course';
import {distance} from './geo';

export type Fix = {pos: LatLon; accuracy: number; at: number};
export type GpsError = 'denied' | 'error' | null;
export type GpsState = 'off' | 'waiting' | 'ok' | 'weak' | 'stale' | 'away' | 'denied' | 'error';

export function gpsState(fix: Fix | null, now: number, error: GpsError): GpsState {
  if (error === 'denied') return 'denied';
  if (!fix) return error ? 'error' : 'waiting';
  if (now - fix.at > 30_000) return 'stale';
  if (HOLES.every(h => h.line.every(p => distance(p, fix.pos) > 2000))) return 'away';
  return fix.accuracy > 15 ? 'weak' : 'ok';
}
