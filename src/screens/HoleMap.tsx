import {memo, useLayoutEffect, useMemo, useRef, useState, type RefObject} from 'react';
import type {Hole, LatLon, Shape} from '../course/course';
import {ownShapes} from '../course/own';
import {centroid, distance, toXY} from '../gps/geo';

type Frame = {from: LatLon; to: LatLon; show: LatLon[]; margin: number; aspect: number};
type Props = {hole: Hole; me: LatLon | null; trusted: boolean};

/** Riquadro in metri, con `from` in basso e `to` in alto. */
function layout({from, to, show, margin, aspect}: Frame) {
  const [gx, gy] = toXY(from, to);
  const d = Math.hypot(gx, gy);
  const place = (p: LatLon): [number, number] => {
    const [x, y] = toXY(from, p);
    return [(x * gy - y * gx) / d, -(x * gx + y * gy) / d];
  };
  const all = show.map(place);
  const xs = all.map(p => p[0]), ys = all.map(p => p[1]);
  let left = Math.min(...xs) - margin, right = Math.max(...xs) + margin;
  let top = Math.min(...ys) - margin, bottom = Math.max(...ys) + margin;
  const wide = (bottom - top) * aspect - (right - left);
  if (wide > 0) { left -= wide / 2; right += wide / 2; }
  const tall = (right - left) / aspect - (bottom - top);
  if (tall > 0) { top -= tall / 2; bottom += tall / 2; }
  return {place, left, top, width: right - left, height: bottom - top};
}
type View = ReturnType<typeof layout>;
const ring = (v: View, r: LatLon[]) => 'M' + r.map(p => v.place(p).map(n => n.toFixed(1)).join(' ')).join('L') + 'Z';
const path = (v: View, s: Shape) => [...s.outer, ...s.inner].map(r => ring(v, r)).join('');

const Ground = memo(function Ground({hole, v}: {hole: Hole; v: View}) {
  const own = useMemo(() => ownShapes(hole), [hole]);
  const draw = (shapes: Shape[], name: string) => shapes.map((s, i) => <path key={name + i} className={name} fillRule="evenodd" d={path(v, s)} />);
  return (
    <>
      {draw(own.fairways, 'map-fairway')}
      {draw(own.water, 'map-water')}
      {draw(own.bunkers, 'map-bunker')}
      <path className="map-green" d={ring(v, hole.green)} />
    </>
  );
});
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

/** Tutta la buca, dal tee al green. */
export function HoleMap({hole, me, trusted}: Props) {
  const svg = useRef<SVGSVGElement>(null);
  const aspect = useAspect(svg);
  const v = useMemo(() => layout({from: hole.line[0], to: centroid(hole.green), show: [...hole.line, ...hole.green], margin: 14, aspect}), [hole, aspect]);
  const [tx, ty] = v.place(hole.line[0]);
  return (
    <svg ref={svg} className="hole-map" role="img" aria-label="Disegno della buca" viewBox={`${v.left} ${v.top} ${v.width} ${v.height}`}>
      <Ground hole={hole} v={v} />
      <path className="map-line" vectorEffect="non-scaling-stroke" d={line(v, hole.line)} />
      <circle className="map-tee" cx={tx} cy={ty} r={v.height / 60} />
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
  const [cx, cy] = v.place(centre), arm = v.height / 40;
  return (
    <svg ref={svg} className="hole-map" role="img" aria-label="Disegno del green" data-green="" viewBox={`${v.left} ${v.top} ${v.width} ${v.height}`}>
      <Ground hole={hole} v={v} />
      {me && <path className="map-line" vectorEffect="non-scaling-stroke" d={line(v, [me, centre])} />}
      <path className="map-centre" vectorEffect="non-scaling-stroke" d={`M${cx - arm} ${cy}H${cx + arm}M${cx} ${cy - arm}V${cy + arm}`} />
      <Me v={v} me={me} trusted={trusted} />
    </svg>
  );
}
