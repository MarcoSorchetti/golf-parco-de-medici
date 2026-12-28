import {Page} from '@wearables-ui-toolkit/mrbd';
import {useEffect, useRef, useState} from 'react';
import {useNavigate} from 'react-router-dom';
import {strokeIndex} from '../course/course';
import type {Level} from '../game/caddie';
import {against, holeKey, playedOn, result, strokes} from '../game/game';
import {useRound} from '../game/useRound';
import {useApp} from '../state';
import {GreenMap, HoleMap} from './HoleMap';
import {holeName} from './HoleScreen';
import {Icon} from './icons';

const BARS: Record<Level, number> = {facile: 1, media: 2, difficile: 3};
export function Difficulty({level}: {level: Level}) {
  return <span className={`ph-level ph-${level}`} aria-label={`Difficoltà stimata: ${level}`}><i>{[1, 2, 3].map(k => <u key={k} className={k <= BARS[level] ? 'on' : ''} />)}</i>{level}</span>;
}
/** La partita: la mappa, le distanze e un tasto solo per dire dov'è la palla. */
export function GameScreen() {
  const {hole, next, goTo, settings, gps} = useApp(), navigate = useNavigate(), r = useRound();
  const {game, p, step, first, last, gauge, advice, pin, walking, sum} = r, d = advice.d;
  const [choosing, setChoosing] = useState<'next' | 'last' | null>(null), near = d.centre < 120, [swap, setSwap] = useState(false), chosen = useRef<HTMLButtonElement>(null);
  const playing = step === 'choose' || step === 'walk', green = playing ? near !== swap : true;
  useEffect(() => { setChoosing(null); }, [step, hole, p.shots.length]);
  useEffect(() => { setSwap(false); }, [near, hole]);
  useEffect(() => { const b = chosen.current, box = b?.parentElement; if (b && box) box.scrollLeft = b.offsetLeft - box.clientWidth / 2 + b.clientWidth / 2; }, [choosing]);
  const video = () => navigate('/volo', {replace: true, state: {game: true}});
  const away = ['away', 'denied', 'error', 'off'].includes(gps.state), views = {hole, me: r.live, trusted: true, aim: advice.aim};
  const from = pin ? 'dal punto scelto' : walking ? 'da dove sei ora' : first ? 'dal tee' : 'dalla palla';
  const club = walking || pin ? advice.club : r.clubs.find(c => c.name === r.club) ?? advice.club;
  return (
    <Page showHeader={false} enableSystemBarInset={false}>
      <div className="ph ph-game" data-step={step}>
        <header className="ph-top">
          <button type="button" className="ph-round" aria-label="Buche" onClick={() => navigate('/', {replace: true})}><Icon name="back" /></button>
          <div><h1>{holeName(hole)}</h1><p>Par {hole.par} · {hole.lengths[settings.tee]} m · Hcp {strokeIndex(hole, settings.order)}{r.extra ? ` · ricevi ${r.extra}` : ''}</p></div>
          {sum.holes > 0 && <b className="ph-total" aria-label="Totale">{against(sum.strokes, sum.par)}</b>}
          <button type="button" className="ph-round" aria-label="Video della buca" onClick={video}><Icon name="play" size={18} solid /></button>
        </header>

        {step !== 'done' && <div className="ph-field-map">
          {green ? <GreenMap {...views} ball={r.at} onPick={playing ? r.setPin : undefined} /> : <HoleMap {...views} ball={r.at} frame={first && !walking ? undefined : r.ball} marks onPick={r.setPin} />}
          {playing && <div className="ph-dist" role="status">
            {d.onGreen ? <span className="ph-mid"><b>Green</b><small>{Math.round(d.centre)} m dal centro</small></span> : <>
              <span><small>fondo</small><b>{Math.round(d.back)}</b></span>
              <span className="ph-mid"><small>centro</small><b>{Math.round(d.centre)}</b></span>
              <span><small>inizio</small><b>{Math.round(d.front)}</b></span></>}
            <em>{from}</em>
          </div>}
          {playing && <button type="button" className="ph-inset" aria-label={green ? 'Mostra tutta la buca' : 'Mostra il green'} onClick={() => setSwap(!swap)}>{green ? <HoleMap hole={hole} me={null} trusted /> : <GreenMap {...views} ball={r.at} me={null} />}</button>}
          {game.sim && <span className="ph-badge">Prova da casa</span>}
          {last?.metres !== undefined && !pin && <button type="button" className="ph-last" aria-label="Cambia il bastone dell’ultimo colpo" onClick={() => setChoosing(choosing === 'last' ? null : 'last')}>{r.p.shots.length}° {last.club} <b>{last.metres} m</b>{gauge.accuracy !== null && !game.sim && <small>±{Math.ceil(gauge.accuracy)}</small>}<Icon name="edit" size={14} /></button>}
        </div>}

        {playing && <section className="ph-panel">
          {choosing
            ? <><div className="ph-ask"><h2>{choosing === 'last' ? 'Con cosa hai tirato?' : 'Che bastone usi?'}</h2><button type="button" className="ph-text" onClick={() => setChoosing(null)}>Fatto</button></div>
              <div className="ph-clubs" role="group" aria-label="Bastone">{r.clubs.map(c => { const on = c.name === (choosing === 'last' ? last?.club : r.club); return <button key={c.name} ref={on ? chosen : undefined} type="button" aria-pressed={on} onClick={() => { if (choosing === 'last') r.fixClub(c.name); else r.setPicked(c.name); setChoosing(null); }}><b>{c.name}</b><small>{c.metres} m</small></button>; })}</div></>
            : <button type="button" className="ph-tip" disabled={walking || !!pin} aria-label={`Bastone consigliato: ${club?.name ?? 'nessuno'}. Tocca per cambiare`} onClick={() => setChoosing('next')}>
              <span><small>{r.picked && !walking && !pin ? 'Hai scelto' : 'Ti consiglio'}</small><b>{d.onGreen ? 'Putter' : club?.name ?? 'Imposta la sacca'}</b></span>
              {!d.onGreen && <span><Difficulty level={advice.level} /><small>{club?.metres ? `${club.metres} m` : ''}{advice.note && !r.picked ? ` · ${advice.note}` : ''}</small></span>}
              <em>{d.onGreen ? 'La palla è sul green' : advice.why}</em>
            </button>}
          {r.problem && <p className="ph-problem" role="alert">{r.problem}</p>}
          {r.lost && <p className="ph-problem" role="alert">Memoria del telefono piena: la partita non si salva.</p>}
          {pin
            ? <div className="ph-two"><button type="button" className="ph-main ph-plain" onClick={() => r.setPin(null)}>Annulla</button><button type="button" className="ph-main" onClick={r.confirmPin}>La palla è qui</button></div>
            : <button type="button" className="ph-main ph-here" disabled={gauge.measuring} onClick={r.here}><Icon name="target" size={24} />{gauge.measuring ? 'Cerco la posizione…' : 'Sono qui'}</button>}
          {!pin && (first
            ? game.sim || !away || sum.holes > 0 ? <p className="ph-hint">Tira, vai alla palla e tocca «Sono qui»</p> : <button type="button" className="ph-text ph-hint" onClick={() => r.keep({...game, sim: true})}>Non sei al campo? Provalo da casa</button>
            : <div className="ph-tools">
              <button type="button" onClick={r.back}><Icon name="undo" size={20} />Annulla</button>
              <button type="button" onClick={() => r.set({...p, penalties: p.penalties + 1})}><Icon name="drop" size={20} />Penalità{p.penalties ? ` ${p.penalties}` : ''}</button>
              <button type="button" onClick={() => r.set({...p, putting: true})} disabled={d.centre > 60}><Icon name="target" size={20} />Putt</button>
              <button type="button" onClick={r.out}><Icon name="flag" size={20} />In buca</button>
            </div>)}
        </section>}

        {step === 'green' && <section className="ph-panel">
          <div className="ph-ask"><h2>{d.onGreen ? 'Sei sul green' : 'Putt da fuori'}</h2><span>{Math.round(d.centre)} m dal centro</span></div>
          <div className="ph-stepper ph-putts"><button type="button" aria-label="Togli un putt" disabled={!p.putts} onClick={() => r.set({...p, putts: p.putts - 1})}><Icon name="minus" /></button><span role="status"><b>{p.putts}</b> putt</span><button type="button" aria-label="Aggiungi un putt" onClick={() => r.set({...p, putts: p.putts + 1})}><Icon name="plus" /></button></div>
          <button type="button" className="ph-main" disabled={!p.putts} onClick={() => r.set({...p, done: true})}><Icon name="flag" />Palla in buca</button>
          <div className="ph-tools ph-tools-one"><button type="button" onClick={r.back}><Icon name="undo" size={20} />Annulla</button></div>
        </section>}

        {step === 'done' && <section className="ph-end">
          <div className="ph-score" role="status"><b>{r.n}</b><span>{result(r.n, hole.par)}<small>{r.n === 1 ? '1 colpo' : `${r.n} colpi`}{r.earned !== null ? ` · ${r.earned} ${r.earned === 1 ? 'punto' : 'punti'}` : ''}</small></span></div>
          <ul className="ph-shots">{p.shots.map((s, i) => <li key={i}><i>{i + 1}</i><span>{s.club}</span><b>{s.metres} m</b></li>)}{p.putts > 0 && <li><i /><span>Putt</span><b>{p.putts}</b></li>}{p.penalties > 0 && <li><i /><span>Penalità</span><b>{p.penalties}</b></li>}</ul>
          <div className="ph-ask"><h2>Totale {against(sum.strokes, sum.par)}</h2><span>{sum.strokes} colpi in {sum.holes} {sum.holes === 1 ? 'buca' : 'buche'}{r.score !== null ? ` · ${r.score} punti` : ''}</span></div>
          <div className="ph-table">{r.order.filter(h => playedOn(game, h).done).map(h => { const k = strokes(playedOn(game, h)); return <button type="button" key={holeKey(h)} aria-label={`${holeName(h)}: ${k} colpi`} onClick={() => goTo(h)}><small>{h.nine === 'blu' ? 'Blu' : 'Bia'} {h.n}</small><b className={k < h.par ? 'ph-under' : k > h.par ? 'ph-over-par' : ''}>{k}</b></button>; })}</div>
          <div className="ph-dock"><button type="button" className="ph-main" onClick={() => { if (next) { goTo(next); navigate(playedOn(game, next).shots.length ? '/gioco' : '/volo', {replace: true, state: {game: true}}); } else navigate('/', {replace: true}); }}>{next ? `Vai alla ${holeName(next)}` : 'Fine del giro'}</button><button type="button" className="ph-text" onClick={r.back}>Correggi questa buca</button></div>
        </section>}
      </div>
    </Page>
  );
}
