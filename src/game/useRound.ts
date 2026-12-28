import {useEffect, useRef, useState} from 'react';
import {holesInOrder, strokeIndex, type LatLon} from '../course/course';
import {centroid, distance, isOnTee, teePoint} from '../gps/geo';
import {useApp} from '../state';
import {tip} from './caddie';
import {arrive, ballAt, EMPTY, holeOut, loadGame, phase, playedOn, points, pretend, put, received, relocate, rename, saveGame, strokes, total, undo, type Game, type Played} from './game';
import {PRECISE, useMeasure} from './useMeasure';

const NEW: Game = {sim: false, holes: {}};
const WALKED = 12; // metri dalla palla oltre i quali si mostrano le distanze da dove si è

/** La partita, uguale su telefono e occhiali: un tasto dice dov'è la palla, tutto il resto si calcola. */
export function useRound() {
  const {hole, bag, settings, gps} = useApp();
  const [game, setGame] = useState<Game>(() => loadGame(localStorage) ?? NEW), [picked, setPicked] = useState<string | null>(null), [pin, setPin] = useState<LatLon | null>(null), [lost, setLost] = useState(false);
  const latest = useRef(game), cancelRef = useRef(() => {});
  const keep = (g: Game) => { latest.current = g; setGame(g); setLost(!saveGame(localStorage, g)); };
  const p = playedOn(game, hole), order = holesInOrder(settings.order), start = teePoint(hole, settings.tee), first = p.shots.length === 0, last = p.shots[p.shots.length - 1];
  const set = (v: Played) => keep(put(latest.current, hole, v));
  const step = phase(p, hole);
  const live = !game.sim && gps.fix && (gps.state === 'ok' || gps.state === 'weak') && gps.fix.accuracy <= PRECISE ? gps.fix.pos : null;
  const ball: LatLon = ballAt(p) ?? last?.from ?? p.tee ?? (live && isOnTee(live, hole, start) ? live : start);
  const inside = (q: LatLon) => distance(q, centroid(hole.green)) < distance(hole.line[0], centroid(hole.green)) + 80; // chi è più lontano sta su un'altra buca
  const walking = !!live && inside(live) && (step === 'choose' || step === 'walk') && distance(live, ball) > WALKED;
  const at = pin ?? (walking ? live! : ball), onTee = first && !pin && !walking;
  const advice = tip(hole, at, bag, onTee), fromBall = tip(hole, ball, bag, first), club = picked ?? fromBall.club?.name ?? 'Driver';
  const clubs = bag.filter(c => c.metres !== null).map(c => ({name: c.name, metres: c.metres!}));
  const [astray, setAstray] = useState(false);
  const landed = (to: LatLon) => { if (!inside(to)) { cancelRef.current(); setAstray(true); return; } setAstray(false); set(arrive(playedOn(latest.current, hole), hole, start, ball, club, to)); setPicked(null); setPin(null); };
  const gauge = useMeasure(gps, m => landed(m.pos), m => set(relocate(playedOn(latest.current, hole), m.pos)));
  const {cancel, forget} = gauge;
  cancelRef.current = cancel;
  useEffect(() => { setPicked(null); setPin(null); setAstray(false); return () => { cancel(); forget(); }; }, [hole]); // eslint-disable-line react-hooks/exhaustive-deps
  const extra = settings.hcp === null ? null : received(settings.hcp, strokeIndex(hole, settings.order)), n = strokes(p);
  const done = order.filter(h => playedOn(game, h).done);
  return {
    /** Avviso da mostrare accanto a «Sono qui». */
    problem: astray ? 'Sei lontano da questa buca: controlla di aver scelto quella giusta.' : gauge.problem,
    game, keep, p, set, step, first, last, ball, live, walking, pin, setPin, at, advice, club, clubs, picked, setPicked, gauge, lost, order, n, extra, start,
    /** «Sono qui»: il GPS dice dov'è la palla. Nella prova da casa si finge il tiro. */
    here: () => { if (game.sim) landed(pretend(hole, ball, bag.find(c => c.name === club)?.metres ?? 100)); else gauge.measure(); },
    confirmPin: () => { if (pin) { cancel(); forget(); landed(pin); } },
    fixClub: (name: string) => set(rename(p, name)),
    back: () => { cancel(); forget(); setPin(null); if (p.shots.length || p.putts || p.done) set(undo(p, hole)); else set(EMPTY); },
    out: () => { cancel(); set(holeOut(p, hole)); },
    sum: total(game, order),
    score: settings.hcp === null ? null : done.reduce((s, h) => s + points(strokes(playedOn(game, h)), h.par, received(settings.hcp!, strokeIndex(h, settings.order))), 0),
    earned: extra === null ? null : points(n, hole.par, extra),
  };
}
