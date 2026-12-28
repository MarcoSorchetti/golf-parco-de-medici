import {Page, TextStyle, TextView} from '@wearables-ui-toolkit/mrbd';
import {useCallback, useEffect, useMemo, useRef, useState, type ReactNode} from 'react';
import {useLocation, useNavigate} from 'react-router-dom';
import {strokeIndex, type Hole, type LatLon} from '../course/course';
import {move, holePlan, pointAt, type Plan} from '../course/plan';
import {centroid, toXY} from '../gps/geo';
import {useApp} from '../state';
import {cameraAt, project, type Spot, type Track} from './flight';
import {isPhone} from './device';
import {poster} from './PhoneScreens';
import {ownShapes} from '../course/own';
import {holeName} from './HoleScreen';
import {useShot} from './useShot';

const MARKS = [200, 150, 100, 50];
const WORDS = 830; // da qui in giù ci sono le scritte: niente righe né etichette
type Tag = {key: string; text: string; ground: Spot; tone: string};

/** Arco sul terreno a una distanza fissa da un punto, largo 48 m attorno alla linea di gioco. */
function arc(centre: LatLon, through: LatLon): LatLon[] {
  const [e, n] = toXY(centre, through), r = Math.hypot(e, n), a = Math.atan2(n, e), half = Math.min(0.9, 24 / r);
  return Array.from({length: 17}, (_, i) => { const b = a - half + (i * half) / 8; return move(centre, r * Math.cos(b), r * Math.sin(b)); });
}
function Overlay({hole, plan, from, track, time}: {hole: Hole; plan: Plan; from: LatLon; track: Track; time: number}) {
  const origin = hole.line[0], cam = cameraAt(track, time), centre = centroid(hole.green);
  const see = (p: LatLon, h = 0.4) => { const s = project(cam, origin, p, h); return s && s.x > -150 && s.x < 1150 && s.y > 60 && s.y < WORDS ? s : null; };
  const lines: ReactNode[] = [], tags: Tag[] = [], arcs: {m: number; seen: Spot[]}[] = [];
  const draw = (key: string, points: LatLon[], tone: string) => {
    const seen = points.map(p => project(cam, origin, p, 0.4)).filter(s => s !== null);
    if (seen.some(s => s.x > 0 && s.x < 1000 && s.y > WORDS)) return [];
    if (seen.length > 8) lines.push(<polyline key={key} className={`flight-line ${tone}`} points={seen.map(s => `${s.x.toFixed(0)},${s.y.toFixed(0)}`).join(' ')} />);
    return seen;
  };
  const tag = (key: string, text: string, p: LatLon, tone: string, nearest = 9) => { const s = see(p); if (s && s.far > nearest && s.far < 330) tags.push({key, text, ground: s, tone}); };
  let above = 2000; // si parte dalla linea più vicina: quelle troppo schiacciate in lontananza si saltano
  for (const m of MARKS) {
    const p = pointAt(hole, m);
    if (!p || Math.hypot(...toXY(origin, p)) < 30) continue;
    const ends = arc(centre, p), s = project(cam, origin, p);
    if (!s || s.far > 260 || s.y > above - 30) continue;
    above = s.y;
    const seen = draw(`m${m}`, ends, '');
    if (seen.length > 8 && s.far > 12) arcs.push({m, seen});
  }
  const teeing = !track.strokes || time < track.strokes[0].t1 + 0.3, close = time < (track.start ?? (track.strokes ? 2.6 : 0)); // nel primo piano della palla niente scritte sul terreno
  const landed = track.strokes?.find(s => s.putt)?.t0 ?? Infinity; // sul green e nel finale le distanze non servono più
  if (close || time > landed) return null;
  if (teeing && plan.club && plan.left > 0) {
    draw('drive', arc(from, plan.land), 'flight-drive');
    tag('drive', `${plan.club.name} ${plan.club.metres}`, plan.land, 'flight-drive', 14);
  }
  if (teeing) plan.hazards.forEach((h, i) => tag(`h${i}`, `${h.kind} ${h.near}–${h.far}`, h.at, h.reach === 'in' ? 'flight-in' : ''));
  // Le etichette salgono finché non si coprono più.
  const placed: {x: number; y: number; w: number}[] = [];
  const labels = tags.sort((a, b) => b.ground.y - a.ground.y).map(t => {
    const w = t.text.length * 18 + 30, x = Math.max(w / 2 + 8, Math.min(992 - w / 2, t.ground.x));
    let y = Math.min(t.ground.y - 70, 800);
    for (let again = true; again;) { const hit = placed.find(q => Math.abs(q.x - x) < (q.w + w) / 2 + 6 && Math.abs(q.y - y) < 54); again = !!hit; if (hit) y = hit.y - 56; }
    placed.push({x, y, w});
    if (y < 130) return null;
    return (
      <g key={t.key}>
        <line className={`flight-stem ${t.tone}`} x1={x} y1={y + 24} x2={t.ground.x} y2={t.ground.y} />
        <rect className={`flight-tag ${t.tone}`} x={x - w / 2} y={y - 24} width={w} height={48} rx={14} />
        <text className={`flight-text ${t.tone}`} x={x} y={y + 1} fontSize={32} fontWeight={700} textAnchor="middle" dominantBaseline="middle">{t.text}</text>
      </g>
    );
  });
  // Il numero di ogni arco va a destra; se è coperto o fuori schermo a sinistra, altrimenti al centro sopra la linea.
  const numbers = arcs.map(({m, seen}) => {
    const w = String(m).length * 20, byX = [...seen].sort((a, b) => a.x - b.x), left = byX[0], right = byX[byX.length - 1], mid = seen[seen.length >> 1];
    const spots = [{x: right.x + 10 + w / 2, y: right.y}, {x: left.x - 10 - w / 2, y: left.y}, {x: mid.x, y: mid.y - 26}];
    const free = spots.find(q => q.x > w / 2 + 6 && q.x < 994 - w / 2 && q.y > 130 && q.y < 810 && !placed.some(o => Math.abs(o.x - q.x) < (o.w + w) / 2 + 4 && Math.abs(o.y - q.y) < 42));
    if (!free) return null;
    placed.push({...free, w});
    return <text key={`t${m}`} className="flight-text" x={free.x} y={free.y} fontSize={34} fontWeight={700} textAnchor="middle" dominantBaseline="middle">{m}</text>;
  });
  return <svg viewBox="0 0 1000 1000" aria-hidden="true">{lines}{labels}{numbers}</svg>;
}
/** Le informazioni in basso seguono la ripresa: partenza, colpo successivo, green. */
const RESULT: Record<number, string> = {[-1]: 'birdie', 0: 'par', 1: 'bogey'};
/** Le scritte seguono la giocata: ogni colpo si annuncia quando la palla del precedente si ferma. */
function story(plan: Plan, track: Track, time: number, hole: Hole, sand: boolean): [string, string] | null {
  const list = track.strokes; if (!list?.length) return null;
  const i = list.findIndex(s => time < s.t1 + 0.35), g = plan.green;
  if (i < 0) return sand && time > (track.finale ?? 0) + 0.9 ? ['Sei in bunker? Rastrella', 'prima di uscire, per chi viene dopo'] : [`In buca in ${list.length}`, RESULT[list.length - hole.par] ?? ''];
  const s = list[i];
  if (s.putt) return [list[i + 1]?.putt ? `Primo putt · ${s.metres} m` : list[i - 1]?.putt ? 'Secondo putt' : `Putt per il birdie · ${s.metres} m`, hole.rise ? `green rialzato di circa ${hole.rise} m` : `green profondo ${g.depth} m, largo ${g.width} m`];
  const title = `${i + 1}° colpo: ${s.club} · ${s.metres} m`;
  if (i) return [title, list[i + 1].putt ? 'al centro del green' : 'per avvicinarti al green'];
  if (plan.club && plan.club.name === s.club && hole.par > 3 && Math.abs((plan.club.metres ?? 0) - s.metres) > 5) return [title, `esempio: il tuo ${s.club} fa ${plan.club.metres} m`];
  return [title, hole.par === 3 ? `inizio ${g.front} · centro ${g.centre} · fondo ${g.back}` : plan.width ? `lì il fairway è largo ${plan.width} m` : ''];
}
function info(plan: Plan, part: number, rise: number, sand: boolean): [string, string] {
  const {club, green: g} = plan;
  if (sand && part > 0.86) return ['Sei in bunker? Rastrella', 'prima di uscire, per chi viene dopo'];
  if (part > 0.68) return [rise ? `Green rialzato di circa ${rise} m` : `Green: profondo ${g.depth} m, largo ${g.width} m`, `dal tee: inizio ${g.front} · centro ${g.centre} · fondo ${g.back}`];
  if (!club) return [`${g.centre} m al centro del green`, 'Imposta la sacca per il consiglio'];
  if (!plan.left) return [`${club.name} · ${club.metres} m`, `centro ${g.centre} · inizio ${g.front} · fondo ${g.back}`];
  if (part > 0.36 && plan.next) return [`Restano ${plan.left} m · ${plan.next.name}`, plan.nextShort ? `non basta per il green: ${plan.next.metres} m` : `il tuo ${plan.next.name} fa ${plan.next.metres} m`];
  return [`${club.name} · ${club.metres} m`, plan.width ? `lì il fairway è largo ${plan.width} m` : 'lì non c’è fairway'];
}
/** Volo in 3D dal tee al green, oppure la buca giocata alla perfezione. Invio o un tocco passano alla mappa; senza rete ci si va subito. */
export function FlightScreen({perfect = false}: {perfect?: boolean}) {
  const {hole, bag, settings} = useApp(), {from} = useShot(), navigate = useNavigate();
  const [start] = useState(from), plan = useMemo(() => holePlan(hole, start, bag), [hole, start, bag]);
  const video = useRef<HTMLVideoElement>(null), gone = useRef(false), base = `${import.meta.env.BASE_URL}voli/${hole.nine}-${hole.n}${perfect ? '-perfetta' : ''}`;
  const [track, setTrack] = useState<Track | null>(null), [time, setTime] = useState(0), [playing, setPlaying] = useState(false);
  // Sul telefono il video non si chiude mai da solo: aspetta la rete, e se il telefono blocca l'avvio automatico si tocca per partire.
  const [phone] = useState(isPhone), [state, setState] = useState<'load' | 'tap' | 'error' | 'end' | null>('load');
  // Durante il gioco il video introduce la buca: alla fine, o se la rete non basta, si passa da soli alla scelta del bastone.
  const place = useLocation(), inGame = phone && (place.state as {game?: boolean} | null)?.game === true;
  const leave = useCallback(() => { if (!gone.current) { gone.current = true; navigate(inGame ? '/gioco' : phone ? '/scheda' : '/mappa', {replace: true}); } }, [navigate, phone, inGame]);
  useEffect(() => {
    if (!inGame || (state !== 'load' && state !== 'error' && state !== 'end') || (state === 'error' && playing)) return;
    const t = setTimeout(leave, state === 'load' ? 10_000 : state === 'end' ? 1200 : 0);
    return () => clearTimeout(t);
  }, [inGame, state, playing, leave]);
  const play = useCallback((again = false) => {
    const v = video.current;
    if (!v) return;
    if (again) v.load();
    v.muted = true; v.setAttribute('muted', '');
    v.play().catch((e: Error) => { if (e.name === 'NotAllowedError') setState('tap'); });
  }, []);
  useEffect(() => { if (phone) play(); }, [phone, play]);
  // Un'interruzione a metà: si riprende una volta da soli dallo stesso punto, poi si chiede.
  const retried = useRef(false), reached = useRef(0);
  const broken = () => {
    const v = video.current;
    if (!v || !reached.current || retried.current) { setState('error'); return; }
    retried.current = true; setState('load');
    v.addEventListener('loadedmetadata', () => { v.currentTime = reached.current; }, {once: true});
    play(true);
  };
  // Safari segnala attese anche mentre il video va avanti: se il tempo scorre, non sta caricando.
  const moving = () => {
    const now = video.current?.currentTime ?? 0;
    if (now > reached.current) { reached.current = now; setState(s => (s === 'load' ? null : s)); }
  };
  useEffect(() => {
    let alive = true;
    fetch(`${base}.json`).then(r => (r.ok ? r.json() : Promise.reject(new Error()))).then((t: Track) => { if (alive) setTrack(t); }).catch(() => { /* il volo resta senza scritte */ });
    return () => { alive = false; };
  }, [base]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === 'Enter' && !e.repeat) leave(); };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [leave]);
  useEffect(() => {
    const limit = phone ? 0 : setTimeout(leave, playing ? 60_000 : 8000);
    let frame = 0;
    const tick = () => { if (video.current) setTime(video.current.currentTime); frame = requestAnimationFrame(tick); };
    if (playing) tick();
    return () => { clearTimeout(limit); cancelAnimationFrame(frame); };
  }, [playing, leave, phone]);
  const bunkers = useMemo(() => ownShapes(hole).bunkers.length > 0, [hole]), sand = track?.rake ?? bunkers;
  const sharp = window.innerWidth * window.devicePixelRatio > 700 ? '-hd' : '';
  const lead = track?.start ? 2 : 0; // la presentazione comincia dopo il primo piano della palla
  const [first, second] = (track && story(plan, track, time, hole, sand)) ?? info(plan, Math.max(0, time - lead) / ((track?.dur ?? 9) - lead), hole.rise, sand);
  return (
    <Page showHeader={false} enableSystemBarInset={false}>
      <div className="flight" onClick={phone ? undefined : leave}>
        <div className="flight-stage">
          <video ref={video} src={`${base}${sharp}.mp4`} autoPlay muted playsInline aria-label={perfect ? 'Buca perfetta' : 'Presentazione della buca'} poster={phone ? poster(hole) : undefined} onPlaying={() => { setPlaying(true); setState(null); }} onTimeUpdate={phone ? moving : undefined} onWaiting={() => setState('load')} onError={phone ? broken : leave} onEnded={phone ? () => setState('end') : () => setTimeout(leave, 2500)} />
          {phone && state === 'load' && <p className="ph-wait" role="status">Carico il video…</p>}
          {phone && state && state !== 'load' && (!inGame || state === 'tap' || (state === 'error' && playing)) && <div className="ph-over">
            {state === 'error' && <p>Il video non si carica. Controlla la rete.</p>}
            <button type="button" className="ph-main" onClick={() => { reached.current = 0; if (state === 'error') setState('load'); play(state === 'error'); }}>{state === 'tap' ? '▶ Avvia il video' : state === 'error' ? 'Riprova' : 'Rivedi'}</button>
            {state === 'end' && <button type="button" className="ph-main ph-plain" onClick={() => { gone.current = true; navigate(perfect ? '/volo' : '/perfetta', {replace: true}); }}>{perfect ? 'Presentazione della buca' : 'Gioca la buca perfetta'}</button>}
          </div>}
          {track && playing && state !== 'end' && <Overlay hole={hole} plan={plan} from={start} track={track} time={time} />}
        </div>
        {phone && <button type="button" className="ph-small ph-close" onClick={leave}>{inGame ? 'Salta' : 'Chiudi'}</button>}
        <div className="flight-title"><TextView as="p" textStyle={TextStyle.BODY2_EMPHASIZED}>{`${holeName(hole)} · Par ${hole.par} · Hcp ${strokeIndex(hole, settings.order)} · ${hole.lengths[settings.tee]} m`}</TextView></div>
        <div className="flight-info">
          <TextView as="p" role="status" textStyle={TextStyle.BODY2_EMPHASIZED}>{first}</TextView>
          <TextView as="p" textStyle={TextStyle.BODY2}>{second}</TextView>
        </div>
      </div>
    </Page>
  );
}
