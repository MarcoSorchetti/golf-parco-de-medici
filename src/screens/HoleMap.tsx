import {useLayoutEffect, useMemo, useRef, useState, type RefObject} from 'react';
import type {Hole, LatLon} from '../course/course';
import {centroid, distance, toXY} from '../gps/geo';
import {Ground} from './Ground';
import {picture, type Picture} from './pictures';
import {layout, type View} from './view';

type Props = {hole: Hole; me: LatLon | null; trusted: boolean; marks?: boolean};

/** Vista 3D dall'alto. Finché l'immagine non è arrivata, o senza rete, resta il disegno. */
function Scene({hole, v, picture: pic, turn}: {hole: Hole; v: View; picture: Picture; turn?: string}) {
  const [ready, setReady] = useState<string | null>(null), [x, y, width, height] = pic.box;
  return (
    <>
      {ready !== pic.url && <Ground hole={hole} v={v} />}
      <image href={pic.url} x={x} y={y} width={width} height={height} preserveAspectRatio="none" transform={turn} onLoad={() => setReady(pic.url)} />
    </>
  );
}
const line = (v: View, points: LatLon[]) => 'M' + points.map(p => v.place(p).join(' ')).join('L');

function Me({v, me, trusted}: {v: View; me: LatLon | null; trusted: boolean}) {
  if (!me) return null;
  const [x, y] = v.place(me);
  if (x < v.left || x > v.left + v.width || y < v.top || y > v.top + v.height) return null;
  return <circle data-me="" className={trusted ? 'map-me' : 'map-me map-me-doubtful'} vectorEffect="non-scaling-stroke" cx={x} cy={y} r={v.height / 45} />;
}

/** Proporzioni dello spazio disponibile: cambiano tra occhiali, telefono chiuso, aperto o girato. */
function useAspect(svg: RefObject<SVGSVGElement | null>): number {
  const [aspect, setAspect] = useState(0.62);
  useLayoutEffect(() => {
    const el = svg.current;
    if (!el) return;
    const measure = () => { if (el.clientWidth && el.clientHeight) setAspect(Math.round(100 * el.clientWidth / el.clientHeight) / 100); };
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    return () => watch.disconnect();
  }, [svg]);
  return aspect;
}

/** Arco a una distanza nota dal centro del green. */
function Mark({v, hole, metres}: {v: View; hole: Hole; metres: number}) {
  const centre = centroid(hole.green), {line: way} = hole;
  let at: LatLon | null = null;
  for (let i = way.length - 2; i >= 0 && !at; i--) for (let k = 0; k <= 50 && !at; k++) {
    const p: LatLon = [way[i + 1][0] + (way[i][0] - way[i + 1][0]) * k / 50, way[i + 1][1] + (way[i][1] - way[i + 1][1]) * k / 50];
    if (distance(p, centre) >= metres) at = p;
  }
  if (!at || distance(at, way[0]) < 25) return null;
  const [cx, cy] = v.place(centre), [x, y] = v.place(at), a = Math.atan2(y - cy, x - cx), half = 24 / metres;
  const end = (s: number) => [cx + metres * Math.cos(a + s), cy + metres * Math.sin(a + s)];
  const [l, r] = [end(half), end(-half)];
  return (
    <>
      <path className="mark" vectorEffect="non-scaling-stroke" d={`M${l.join(' ')}A${metres} ${metres} 0 0 0 ${r.join(' ')}`} />
      <text className="mark-text" x={r[0] + v.height / 120} y={r[1]} fontWeight={700} fontSize={v.height / 27} dominantBaseline="middle">{metres}</text>
    </>
  );
}

/** Tutta la buca, dal tee al green. */
export function HoleMap({hole, me, trusted, marks = false}: Props) {
  const svg = useRef<SVGSVGElement>(null);
  const aspect = useAspect(svg);
  const v = useMemo(() => layout({from: hole.line[0], to: centroid(hole.green), show: [...hole.line, ...hole.green], margin: 14, aspect}), [hole, aspect]);
  const [tx, ty] = v.place(hole.line[0]), [gx, gy] = v.place(centroid(hole.green)), pole = v.height / 16;
  return (
    <svg ref={svg} className="hole-map" role="img" aria-label="Disegno della buca" viewBox={`${v.left} ${v.top} ${v.width} ${v.height}`}>
      <Scene hole={hole} v={v} picture={picture(hole, 'buca')} />
      <path className="map-line" vectorEffect="non-scaling-stroke" d={line(v, hole.line)} />
      {marks && [100, 150, 200].map(m => <Mark key={m} v={v} hole={hole} metres={m} />)}
      <circle className="map-tee" cx={tx} cy={ty} r={v.height / 70} />
      <path className="flag-pole" vectorEffect="non-scaling-stroke" d={`M${gx} ${gy}V${gy - pole}`} />
      <path className="flag" d={`M${gx} ${gy - pole}l${pole * 0.62} ${pole * 0.24}l${-pole * 0.62} ${pole * 0.24}Z`} />
      <Me v={v} me={me} trusted={trusted} />
    </svg>
  );
}

/** Il green ingrandito, visto dalla parte del giocatore. */
export function GreenMap({hole, me, trusted}: Props) {
  const svg = useRef<SVGSVGElement>(null);
  const aspect = useAspect(svg);
  const centre = centroid(hole.green);
  const from = useRef<{hole: Hole; at: LatLon} | null>(null);
  if (from.current?.hole !== hole) from.current = {hole, at: hole.line[hole.line.length - 2]};
  if (me && trusted && distance(me, centre) > 25) {
    // Il disegno gira solo per cambi veri di direzione, non per le oscillazioni del GPS.
    const angle = (p: LatLon) => Math.atan2(...toXY(centre, p));
    const turn = Math.abs(angle(me) - angle(from.current.at)) % (2 * Math.PI);
    if (Math.min(turn, 2 * Math.PI - turn) > Math.PI / 12) from.current = {hole, at: me};
  }
  const start = from.current.at;
  const v = useMemo(() => layout({from: start, to: centroid(hole.green), show: hole.green, margin: 14, aspect}), [hole, start, aspect]);
  // L'immagine è orientata come la buca: qui si gira come il disegno.
  const base = useMemo(() => layout({from: hole.line[0], to: centroid(hole.green), show: hole.green, margin: 0, aspect: 1}), [hole]);
  const [ax, ay] = base.place(centre), [bx, by] = base.place(hole.line[0]), [px, py] = v.place(hole.line[0]);
  const [cx, cy] = v.place(centre), arm = v.height / 40;
  return (
    <svg ref={svg} className="hole-map" role="img" aria-label="Disegno del green" data-green="" viewBox={`${v.left} ${v.top} ${v.width} ${v.height}`}>
      <Scene hole={hole} v={v} picture={picture(hole, 'green')} turn={`translate(${cx} ${cy}) rotate(${((Math.atan2(py - cy, px - cx) - Math.atan2(by - ay, bx - ax)) * 180) / Math.PI}) translate(${-ax} ${-ay})`} />
      {me && <path className="map-line" vectorEffect="non-scaling-stroke" d={line(v, [me, centre])} />}
      <path className="map-centre" vectorEffect="non-scaling-stroke" d={`M${cx - arm} ${cy}H${cx + arm}M${cx} ${cy - arm}V${cy + arm}`} />
      <Me v={v} me={me} trusted={trusted} />
    </svg>
  );
}
