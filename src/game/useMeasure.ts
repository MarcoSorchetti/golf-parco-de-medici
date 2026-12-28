import {useEffect, useRef, useState} from 'react';
import type {LatLon} from '../course/course';
import {distance} from '../gps/geo';
import type {Gps} from '../gps/useGps';
import {average, goodFixes, heardEnough} from './game';

const GIVE_UP = 20_000, REFINE = 5000, STEADY = 8; // chi si allontana di più sta già camminando
export const PRECISE = 25; // oltre questi metri la lettura non si usa
const QUICK = 12; // con questa precisione si risponde subito e si migliora dopo
export type Measured = {pos: LatLon; accuracy: number};

/** «Sono qui»: se il GPS è già buono risponde all'istante, poi per qualche secondo affina con la media delle letture buone. */
export function useMeasure(gps: Gps, onFirst: (m: Measured) => void, onBetter: (m: Measured) => void) {
  const [since, setSince] = useState(0), [problem, setProblem] = useState<string | null>(null), [accuracy, setAccuracy] = useState<number | null>(null), [refining, setRefining] = useState(false);
  const list = useRef<Measured[]>([]), rough = useRef(0), first = useRef<{pos: LatLon; at: number} | null>(null), act = useRef({onFirst, onBetter});
  act.current = {onFirst, onBetter};
  const {fix, state} = gps;
  const stop = () => { setSince(0); setRefining(false); };
  const answer = (m: Measured) => { first.current = {pos: m.pos, at: Date.now()}; setRefining(true); setAccuracy(m.accuracy); act.current.onFirst(m); };
  useEffect(() => {
    if (!since || !fix || fix.at < since - 1000) return; // prima si stava ancora camminando
    rough.current = fix.accuracy;
    if (fix.accuracy > PRECISE) return;
    if (first.current && distance(first.current.pos, fix.pos) > STEADY) { stop(); return; }
    list.current.push({pos: fix.pos, accuracy: fix.accuracy});
    setAccuracy(Math.min(...list.current.map(f => f.accuracy)));
    if (!first.current && fix.accuracy <= QUICK) answer({pos: fix.pos, accuracy: fix.accuracy});
  }, [since, fix]);
  useEffect(() => {
    if (!since) return;
    const t = setInterval(() => {
      const wait = Date.now() - since, best = () => average(goodFixes(list.current));
      if (first.current) {
        if (Date.now() - first.current.at < REFINE) return;
        const m = best(); stop();
        if (m) act.current.onBetter(m);
      } else if (heardEnough(list.current, wait)) { const m = best(); stop(); if (m) { setAccuracy(m.accuracy); act.current.onFirst(m); } }
      else if (wait >= GIVE_UP) { stop(); setProblem(rough.current > 500 ? 'Il telefono dà solo una posizione approssimativa: attiva “Posizione esatta” per il browser.' : 'GPS poco preciso. Riprova all’aperto, o tocca la mappa dov’è la palla.'); }
    }, 250);
    return () => clearInterval(t);
  }, [since]);
  useEffect(() => {
    if (!since || first.current) return;
    const text = state === 'denied' ? 'Il telefono non dà il permesso alla posizione. Puoi toccare la mappa dov’è la palla.' : state === 'away' ? 'Non sei al campo. Puoi toccare la mappa per provare.' : null;
    if (text) { stop(); setProblem(text); }
  }, [since, state]);
  const measure = () => {
    list.current = []; rough.current = 0; first.current = null; setAccuracy(null); setProblem(null); setRefining(false);
    const now = Date.now(), ready = fix && state === 'ok' && now - fix.at < 3000 && fix.accuracy <= QUICK ? fix : null;
    if (gps.state !== 'ok' && gps.state !== 'weak') gps.start();
    setSince(now);
    if (ready) { list.current.push({pos: ready.pos, accuracy: ready.accuracy}); answer({pos: ready.pos, accuracy: ready.accuracy}); }
  };
  return {measuring: since > 0 && !refining, refining, problem, accuracy, measure, cancel: stop, forget: () => { setProblem(null); setAccuracy(null); }};
}
