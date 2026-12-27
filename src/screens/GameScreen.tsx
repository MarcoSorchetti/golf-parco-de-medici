import {Page} from '@wearables-ui-toolkit/mrbd';
import {useEffect, useRef, useState} from 'react';
import {useNavigate} from 'react-router-dom';
import {advise} from '../bag/advice';
import {holesInOrder, strokeIndex, type LatLon} from '../course/course';
import {firstClub} from '../course/hazards';
import {against, ballAt, holeKey, holeOut, loadGame, measure, phase, playedOn, pretend, put, result, saveGame, shoot, strokes, total, undo, type Game, type Played} from '../game/game';
import {PRECISE, useMeasure} from '../game/useMeasure';
import {centroid, distance, greenDistances, isOnTee, teePoint} from '../gps/geo';
import {TEE_NAME} from '../settings';
import {useApp} from '../state';
import {GreenMap, HoleMap} from './HoleMap';
import {holeName} from './HoleScreen';
import {BackLink} from './PhoneScreens';
import {GPS_TEXT} from './useShot';

const NEW: Game = {sim: false, holes: {}};

/** Si gioca davvero: scegli il bastone, tiri, cammini fino alla palla, misuri. */
export function GameScreen() {
  const {hole, next, goTo, bag, settings, gps} = useApp(), navigate = useNavigate();
  const [game, setGame] = useState<Game>(() => loadGame(localStorage) ?? NEW), [picked, setPicked] = useState<string | null>(null), [lost, setLost] = useState(false);
  const top = useRef<HTMLDivElement>(null), advised = useRef<HTMLButtonElement>(null);
  const p = playedOn(game, hole), step = phase(p, hole), start = teePoint(hole, settings.tee), order = holesInOrder(settings.order), sum = total(game, order);
  const keep = (g: Game) => { setGame(g); setLost(!saveGame(localStorage, g)); };
  const set = (value: Played) => keep(put(game, hole, value));
  const gauge = useMeasure(gps, m => set(measure(p, m.pos)));
  const {cancel} = gauge;
  useEffect(() => { saveGame(localStorage, game); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { top.current?.scrollTo(0, 0); setPicked(null); const b = advised.current; if (b?.parentElement) b.parentElement.scrollLeft = b.offsetLeft - b.parentElement.clientWidth / 2 + b.clientWidth / 2; }, [step, hole, p.shots.length]);
  useEffect(() => cancel, [hole]); // eslint-disable-line react-hooks/exhaustive-deps

  const live = !game.sim && gps.fix && (gps.state === 'ok' || gps.state === 'weak') && gps.fix.accuracy <= PRECISE ? gps.fix.pos : null;
  const first = p.shots.length === 0, ball = ballAt(p), last = p.shots[p.shots.length - 1];
  const here: LatLon = ball ?? (live && isOnTee(live, hole, start) ? live : start);
  const d = greenDistances(here, hole.green), centre = Math.round(d.centre);
  const best = first ? firstClub(hole, here, bag) : (() => { const a = advise(d.centre, bag, false); return a.kind === 'empty' ? null : a.main; })();
  const clubs = [...bag.filter(c => c.metres !== null).map(c => ({name: c.name, metres: c.metres!})), ...(!first && d.centre < 45 ? [{name: 'Putter', metres: 0}] : [])];
  const club = picked ?? best?.name ?? clubs[0]?.name ?? null;
  const fire = () => {
    if (!club) return;
    if (club === 'Putter') { set({...p, putting: true}); return; }
    if (!game.sim && gps.state === 'off') gps.start();
    set(shoot(p, club, here));
  };
  const arrive = () => { if (game.sim) set(measure(p, pretend(hole, last.from, bag.find(c => c.name === last.club)?.metres ?? 100))); else gauge.measure(); };
  const away = ['away', 'denied', 'error', 'off'].includes(gps.state);
  const n = strokes(p);
  const map = (green: boolean, me: LatLon | null) => <div className="ph-map">{green ? <GreenMap hole={hole} me={me} trusted /> : <HoleMap hole={hole} me={me} trusted marks />}</div>;
  const numbers = (
    <div className="ph-dist" role="status">
      <span><small>inizio</small><b>{d.onGreen ? '–' : Math.round(d.front)}</b></span>
      <span className="ph-mid"><small>centro green</small><b>{centre}</b></span>
      <span><small>fondo</small><b>{d.onGreen ? '–' : Math.round(d.back)}</b></span>
    </div>
  );
  return (
    <Page showHeader={false} enableSystemBarInset={false}>
      <div className="ph ph-game" ref={top}>
        <nav className="ph-nav">
          <BackLink to="/" label="Buche" />
          {first && !p.putting && step === 'choose' && <button type="button" className="ph-small" onClick={() => navigate('/volo', {replace: true, state: {game: true}})}>▶ Video</button>}
          {(p.shots.length > 0 || p.putting) && !gauge.measuring && <button type="button" className="ph-small" onClick={() => set(undo(p, hole))}>Annulla</button>}
        </nav>
        <header className="ph-ghead"><h1>{holeName(hole)}</h1><p className="ph-note">Par {hole.par} · {hole.lengths[settings.tee]} m · hcp {strokeIndex(hole, settings.order)}{sum.holes > 0 && <> · <b>totale {against(sum.strokes, sum.par)}</b></>}</p></header>
        {game.sim && <p className="ph-sim">Prova da casa: la palla si sposta per finta</p>}
        {lost && <p className="ph-sim">Memoria del telefono piena: la partita non si salva</p>}

        {step === 'choose' && <>
          {last?.metres !== undefined && <p className="ph-flash" role="status">{last.club}: <b>{last.metres} m</b>{!game.sim && gauge.accuracy !== null && <small> · GPS ±{Math.ceil(gauge.accuracy)} m</small>}</p>}
          {numbers}
          {map(!first, here)}
          {first && <p className="ph-note">{live && here === live ? 'In linea d’aria da dove sei, sul tee' : `In linea d’aria dai tee ${TEE_NAME[settings.tee].toLowerCase()}`}</p>}
          {first && sum.holes === 0 && !game.sim && away && <button type="button" className="ph-link" onClick={() => keep({...game, sim: true})}>Non sei al campo? Provalo da casa</button>}
          <div className="ph-dock">
          <h2>{n + 1}° colpo: scegli il bastone</h2>
          <div className="ph-clubs" role="group" aria-label="Bastone">
            {clubs.map(c => <button key={c.name} ref={c.name === best?.name ? advised : undefined} type="button" aria-pressed={c.name === club} onClick={() => setPicked(c.name)}><b>{c.name}</b><small>{c.name === 'Putter' ? 'putt' : `${c.metres} m`}{c.name === best?.name ? ' · consigliato' : ''}</small></button>)}
          </div>
          <button type="button" className="ph-main" disabled={!club} onClick={fire}>{club === 'Putter' ? 'Prendo il putter' : `Ho tirato con ${club ?? '…'}`}</button></div>
        </>}

        {step === 'walk' && <>
          {map(false, game.sim ? last.from : live ?? last.from)}
          <div className="ph-walk" role="status">
            {gauge.measuring ? <><b>Sto misurando…</b><span>Resta fermo vicino alla palla{gauge.accuracy !== null && ` · precisione ±${Math.ceil(gauge.accuracy)} m`}</span></>
              : <><b>{live ? `${Math.round(distance(last.from, live))} m` : 'Cammina fino alla palla'}</b><span>{live ? `dal tiro con ${last.club}` : game.sim ? `Hai tirato con ${last.club}` : GPS_TEXT[gps.state] || `Hai tirato con ${last.club}`}</span></>}
            {gauge.problem && <em>{gauge.problem}</em>}
          </div>
          <div className="ph-dock">
            <button type="button" className="ph-main" disabled={gauge.measuring} onClick={arrive}>{gauge.measuring ? 'Un momento…' : 'Sono sulla palla: misura'}</button>
            {!gauge.measuring && <div className="ph-two"><button type="button" className="ph-main ph-plain" onClick={() => set({...p, penalties: p.penalties + 1})}>Penalità +1{p.penalties ? ` (${p.penalties})` : ''}</button><button type="button" className="ph-main ph-plain" onClick={() => set(holeOut(p, hole))}>È in buca!</button></div>}
          </div>
        </>}

        {step === 'green' && <>
          {last?.metres !== undefined && !p.putts && <p className="ph-flash" role="status">{last.club}: <b>{last.metres} m</b>{!game.sim && gauge.accuracy !== null && <small> · GPS ±{Math.ceil(gauge.accuracy)} m</small>}</p>}
          <div className="ph-walk" role="status"><b>{d.onGreen ? 'Sei sul green' : 'Putt da fuori'}</b><span>centro a {centre} m</span></div>
          <div className="ph-putts"><button type="button" aria-label="Togli un putt" disabled={!p.putts} onClick={() => set({...p, putts: p.putts - 1})}>−</button><span role="status"><b>{p.putts}</b> putt</span><button type="button" aria-label="Aggiungi un putt" onClick={() => set({...p, putts: p.putts + 1})}>+</button></div>
          {map(true, ball)}
          <div className="ph-dock"><button type="button" className="ph-main" disabled={!p.putts} onClick={() => set({...p, done: true})}>Palla in buca</button></div>
        </>}

        {step === 'done' && <>
          <div className="ph-score" role="status"><b>{n}</b><span>{n === 1 ? 'colpo' : 'colpi'} · {result(n, hole.par)}</span></div>
          <ul className="ph-shots">{p.shots.map((s, i) => <li key={i}><span>{i + 1}. {s.club}</span><b>{s.metres} m</b></li>)}{p.putts > 0 && <li><span>Putt</span><b>{p.putts}</b></li>}{p.penalties > 0 && <li><span>Penalità</span><b>{p.penalties}</b></li>}</ul>
          <h2>Totale {against(sum.strokes, sum.par)} · {sum.strokes} colpi in {sum.holes} {sum.holes === 1 ? 'buca' : 'buche'}</h2>
          <div className="ph-table">{order.filter(h => playedOn(game, h).done).map(h => { const k = strokes(playedOn(game, h)); return <button type="button" key={holeKey(h)} onClick={() => goTo(h)}><small>{holeName(h)}</small><b className={k < h.par ? 'ph-under' : k > h.par ? 'ph-over-par' : ''}>{k}</b></button>; })}</div>
          <div className="ph-dock"><button type="button" className="ph-main" onClick={() => { if (next) { goTo(next); navigate(playedOn(game, next).shots.length ? '/gioco' : '/volo', {replace: true, state: {game: true}}); } else navigate('/', {replace: true}); }}>{next ? `Vai alla ${holeName(next)}` : 'Fine del giro'}</button></div>
        </>}
      </div>
    </Page>
  );
}
