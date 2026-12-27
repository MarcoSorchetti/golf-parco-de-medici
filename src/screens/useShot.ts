import {useRef} from 'react';
import {advise, type Advice} from '../bag/advice';
import {centroid, distance, greenDistances, isOnTee, teePoint, type GreenDistances} from '../gps/geo';
import type {LatLon} from '../course/course';
import {firstClub, hazards, mainHazards, type Hazard} from '../course/hazards';
import type {GpsState} from '../gps/status';
import {useApp} from '../state';

export const GPS_TEXT: Record<GpsState, string> = {
  off: 'GPS spento', waiting: 'Cerco il GPS…', ok: '', weak: 'GPS debole', stale: 'GPS fermo',
  away: 'Non sei al campo', denied: 'Permesso GPS negato', error: 'GPS non disponibile',
};
export type Shot = {
  me: LatLon | null;
  /** Da dove si misura il primo colpo: il giocatore se è sul tee, altrimenti il tee scelto. */
  from: LatLon;
  distances: GreenDistances | null;
  advice: Advice | null;
  /** Ostacoli del primo colpo, solo prima di iniziare la buca. */
  dangers: Hazard[];
  playing: boolean;
  /** Vicino al green: si mostra il green ingrandito. */
  close: boolean;
  status: string;
  trusted: boolean;
};
export function useShot(): Shot {
  const {gps: {state, fix}, hole, bag, settings} = useApp();
  const start = teePoint(hole, settings.tee);
  const near = fix && ['ok', 'weak', 'stale'].includes(state) ? fix.pos : null;
  const distances = near && greenDistances(near, hole.green);
  const playing = !!distances && distances.centre < distance(start, centroid(hole.green)) - 40;
  // Si entra sotto i 100 m e si esce sopra i 110, così il GPS non fa saltare la schermata.
  const wasClose = useRef(false);
  const close = playing && distances.centre < (wasClose.current ? 110 : 100);
  wasClose.current = close;
  const trusted = state === 'ok';
  const from = trusted && near && isOnTee(near, hole, start) ? near : start;
  const club = firstClub(hole, from, bag);
  const dangers = playing ? [] : mainHazards(hazards(hole, from, club), club?.metres ?? 210);
  return {
    me: near,
    from,
    distances,
    trusted,
    advice: trusted && near && distances && !distances.onGreen ? advise(distances.centre, bag, isOnTee(near, hole, start)) : null,
    dangers,
    playing,
    close,
    status: state === 'ok' && fix ? `GPS ±${Math.round(fix.accuracy)} m` : state === 'weak' && fix ? `GPS debole ±${Math.round(fix.accuracy)} m` : GPS_TEXT[state],
  };
}
