import {useCallback, useEffect, useRef, useState} from 'react';
import {gpsState, type Fix, type GpsError, type GpsState} from './status';

const NO_ANSWER = 20_000; // una richiesta senza alcuna risposta: si riavvia la lettura
const SILENCE = 10_000; // da fermi gli aggiornamenti si interrompono: dopo 10 s si chiede la posizione

export type Gps = {state: GpsState; fix: Fix | null; start(): void};

export function useGps(autoStart = false): Gps {
  const [on, setOn] = useState(autoStart);
  const [visible, setVisible] = useState(() => !document.hidden);
  const [attempt, setAttempt] = useState(0);
  const [fix, setFix] = useState<Fix | null>(null);
  const [error, setError] = useState<GpsError>(null);
  const [now, setNow] = useState(() => Date.now());
  const last = useRef(0);

  useEffect(() => {
    const change = () => { setNow(Date.now()); setVisible(!document.hidden); };
    document.addEventListener('visibilitychange', change);
    return () => document.removeEventListener('visibilitychange', change);
  }, []);

  useEffect(() => {
    if (!on || !visible) return;
    const geo = navigator.geolocation;
    if (!geo) { setError('error'); return; }
    let alive = true, asked = 0;
    last.current = Date.now();
    const received = (p: GeolocationPosition) => {
      if (!alive) return;
      const t = Date.now();
      // Vale l'ora della misura: dopo una pausa può arrivare una posizione vecchia.
      const at = Number.isFinite(p.timestamp) ? Math.min(t, p.timestamp) : t;
      last.current = t;
      setError(null);
      setNow(t);
      const fresh: Fix = {pos: [p.coords.latitude, p.coords.longitude], accuracy: p.coords.accuracy, at};
      setFix(old => (old && old.at > at ? old : fresh));
    };
    const failed = (e: GeolocationPositionError) => {
      if (!alive) return;
      setError(e.code === 1 ? 'denied' : 'error');
      if (e.code === 1) setOn(false);
    };
    const watch = geo.watchPosition(received, failed, {enableHighAccuracy: true});
    const tick = setInterval(() => {
      const t = Date.now();
      setNow(t);
      if (asked) {
        if (t - asked >= NO_ANSWER) setAttempt(a => a + 1);
        return;
      }
      if (t - last.current < SILENCE) return;
      asked = t;
      const done = () => { asked = 0; last.current = Math.max(last.current, Date.now()); };
      geo.getCurrentPosition(p => { done(); received(p); }, e => { done(); failed(e); }, {enableHighAccuracy: true, timeout: 15_000});
    }, 1000);
    return () => { alive = false; geo.clearWatch(watch); clearInterval(tick); };
  }, [on, visible, attempt]);

  const start = useCallback(() => {
    setError(null);
    setNow(Date.now());
    setOn(true);
    setAttempt(a => a + 1);
  }, []);
  const state = !on && error !== 'denied' ? 'off' : gpsState(fix, now, error);
  return {state, fix, start};
}
