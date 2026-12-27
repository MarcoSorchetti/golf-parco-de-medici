import {useEffect, useRef, useState} from 'react';
import type {LatLon} from '../course/course';
import type {Gps} from '../gps/useGps';
import {average, goodFixes, heardEnough} from './game';

const GIVE_UP = 20_000;
export const PRECISE = 25; // oltre questi metri la lettura non si usa
export type Measured = {pos: LatLon; accuracy: number};

/** Da fermi sulla palla: ascolta il GPS da 5 a 12 secondi, secondo il segnale, e fa la media delle letture buone. */
export function useMeasure(gps: Gps, onDone: (m: Measured) => void) {
  const [since, setSince] = useState(0), [problem, setProblem] = useState<string | null>(null), [accuracy, setAccuracy] = useState<number | null>(null), list = useRef<Measured[]>([]), rough = useRef(0), done = useRef(onDone);
  done.current = onDone;
  const {fix, state} = gps;
  useEffect(() => {
    if (!since || !fix || fix.at < since - 1000) return; // prima si stava ancora camminando
    rough.current = fix.accuracy;
    if (fix.accuracy > PRECISE) return;
    list.current.push({pos: fix.pos, accuracy: fix.accuracy});
    setAccuracy(Math.min(...list.current.map(f => f.accuracy)));
  }, [since, fix]);
  useEffect(() => {
    if (!since) return;
    const t = setInterval(() => {
      const wait = Date.now() - since, m = heardEnough(list.current, wait) ? average(goodFixes(list.current)) : null;
      if (m) { setSince(0); done.current(m); }
      else if (wait >= GIVE_UP) { setSince(0); setProblem(rough.current > 500 ? 'Il telefono dà solo una posizione approssimativa: attiva “Posizione esatta” per il browser.' : 'Il GPS non è abbastanza preciso. Resta all’aperto e riprova.'); }
    }, 250);
    return () => clearInterval(t);
  }, [since]);
  useEffect(() => {
    if (!since) return;
    const text = state === 'denied' ? 'Il telefono non dà il permesso alla posizione.' : state === 'away' ? 'Non sei al campo.' : null;
    if (text) { setSince(0); setProblem(text); }
  }, [since, state]);
  return {measuring: since > 0, problem, accuracy, measure: () => { list.current = []; rough.current = 0; setAccuracy(null); setProblem(null); gps.start(); setSince(Date.now()); }, cancel: () => setSince(0)};
}
