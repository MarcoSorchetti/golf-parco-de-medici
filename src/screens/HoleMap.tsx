import {memo} from 'react';
import type {Hole, LatLon, Shape} from '../course/course';
import {centroid, toXY} from '../gps/geo';

const MARGIN = 30;

/** Disegno con il tee in basso e il green in alto. L'unità è il metro. */
function layout(hole: Hole, aspect: number) {
  const o = hole.line[0];
  const [gx, gy] = toXY(o, centroid(hole.green));
  const d = Math.hypot(gx, gy);
  const place = (p: LatLon): [number, number] => {
    const [x, y] = toXY(o, p);
    return [(x * gy - y * gx) / d, -(x * gx + y * gy) / d];
  };
  const all = [...hole.line, ...hole.green].map(place);
  const xs = all.map(p => p[0]), ys = all.map(p => p[1]);
  let left = Math.min(...xs) - MARGIN, right = Math.max(...xs) + MARGIN;
  const top = Math.min(...ys) - MARGIN, bottom = Math.max(...ys) + MARGIN;
  const extra = (bottom - top) * aspect - (right - left);
  if (extra > 0) { left -= extra / 2; right += extra / 2; }
  return {place, left, top, width: right - left, height: bottom - top};
}
type View = ReturnType<typeof layout>;
const ring = (v: View, r: LatLon[]) => 'M' + r.map(p => v.place(p).map(n => n.toFixed(1)).join(' ')).join('L') + 'Z';
const path = (v: View, s: Shape) => [...s.outer, ...s.inner].map(r => ring(v, r)).join('');

const Ground = memo(function Ground({hole, aspect}: {hole: Hole; aspect: number}) {
  const v = layout(hole, aspect);
  const draw = (shapes: Shape[], name: string) => shapes.map((s, i) => <path key={name + i} className={name} fillRule="evenodd" d={path(v, s)} />);
  const [tx, ty] = v.place(hole.line[0]);
  return (
    <>
      {draw(hole.fairways, 'map-fairway')}
      {draw(hole.water, 'map-water')}
      {draw(hole.bunkers, 'map-bunker')}
      <path className="map-line" vectorEffect="non-scaling-stroke" d={'M' + hole.line.map(p => v.place(p).join(' ')).join('L')} />
      <path className="map-green" d={ring(v, hole.green)} />
      <circle className="map-tee" cx={tx} cy={ty} r={v.height / 60} />
    </>
  );
});

export function HoleMap({hole, me, trusted, aspect}: {hole: Hole; me: LatLon | null; trusted: boolean; aspect: number}) {
  const v = layout(hole, aspect);
  const spot = me && v.place(me);
  const seen = spot && spot[0] >= v.left && spot[0] <= v.left + v.width && spot[1] >= v.top && spot[1] <= v.top + v.height;
  return (
    <svg className="hole-map" role="img" aria-label="Disegno della buca" viewBox={`${v.left} ${v.top} ${v.width} ${v.height}`}>
      <Ground hole={hole} aspect={aspect} />
      {seen && <circle data-me="" className={trusted ? 'map-me' : 'map-me map-me-doubtful'} vectorEffect="non-scaling-stroke" cx={spot[0]} cy={spot[1]} r={v.height / 45} />}
    </svg>
  );
}
