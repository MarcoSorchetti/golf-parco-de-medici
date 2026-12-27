import {memo, useId, useMemo} from 'react';
import type {Hole, LatLon, Shape} from '../course/course';
import {ownShapes} from '../course/own';
import type {View} from './view';

type XY = [number, number];
const n = (v: number) => v.toFixed(1);

/** Contorno chiuso e morbido che passa per tutti i punti rilevati. */
function smooth(points: XY[]): string {
  const p = points.slice(0, -1), m = p.length;
  if (m < 3) return '';
  const tangent = p.map((_, i) => {
    const a = p[(i + m - 1) % m], b = p[(i + 1) % m], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [(b[0] - a[0]) / d, (b[1] - a[1]) / d];
  });
  let d = `M${n(p[0][0])} ${n(p[0][1])}`;
  for (let i = 0; i < m; i++) {
    const j = (i + 1) % m, a = p[i], b = p[j], k = Math.hypot(b[0] - a[0], b[1] - a[1]) / 3;
    d += `C${n(a[0] + tangent[i][0] * k)} ${n(a[1] + tangent[i][1] * k)} ${n(b[0] - tangent[j][0] * k)} ${n(b[1] - tangent[j][1] * k)} ${n(b[0])} ${n(b[1])}`;
  }
  return d + 'Z';
}

/** Terreno della buca. Le unità sono metri: le strisce del fairway sono larghe 12 m. */
export const Ground = memo(function Ground({hole, v}: {hole: Hole; v: View}) {
  const id = 'g' + useId().replace(/[^a-z0-9]/gi, '');
  const fill = (name: string) => `url(#${id}${name})`;
  const own = useMemo(() => ownShapes(hole), [hole]);
  const ring = (r: LatLon[]) => smooth(r.map(v.place));
  const shape = (s: Shape) => [...s.outer, ...s.inner].map(ring).join('');
  const open = (r: LatLon[]) => 'M' + r.map(p => v.place(p).map(n).join(' ')).join('L');
  const fairways = own.fairways.map(shape).join(''), water = own.water.map(shape).join('');
  const bunkers = own.bunkers.map(shape).join(''), green = ring(hole.green);
  const tees = hole.tees.map(ring).join(''), track = open(hole.line);
  return (
    <>
      <defs>
        <pattern id={id + 'mow'} width="24" height="24" patternUnits="userSpaceOnUse">
          <rect className="mow-a" width="24" height="24" /><rect className="mow-b" width="24" height="12" />
        </pattern>
        <pattern id={id + 'cut'} width="6" height="6" patternUnits="userSpaceOnUse">
          <rect className="cut-a" width="6" height="6" /><rect className="cut-b" width="3" height="6" /><rect className="cut-b" width="6" height="3" />
        </pattern>
        <pattern id={id + 'sand'} width="5" height="5" patternUnits="userSpaceOnUse">
          <rect className="sand-a" width="5" height="5" /><circle className="sand-b" cx="1.2" cy="1.4" r=".35" /><circle className="sand-b" cx="3.7" cy="3.2" r=".3" />
        </pattern>
        <pattern id={id + 'wave'} width="18" height="10" patternUnits="userSpaceOnUse">
          <rect className="wave-a" width="18" height="10" /><path className="wave-b" d="M2 3q2-1.6 4 0t4 0M10 8q2-1.6 4 0t4 0" />
        </pattern>
        <radialGradient id={id + 'tree'} cx=".35" cy=".3" r=".75"><stop className="tree-a" offset="0" /><stop className="tree-b" offset="1" /></radialGradient>
        <clipPath id={id + 'pit'}><path clipRule="evenodd" d={bunkers} /></clipPath>
      </defs>
      {[84, 66, 48].map(w => <path key={w} className="rough" strokeWidth={w} d={track} />)}
      {hole.paths.map((p, i) => <path key={i} className="cart" d={open(p)} />)}
      {hole.ditches.map((p, i) => <path key={i} className="ditch" d={open(p)} />)}
      <path className="fringe" d={fairways} fillRule="evenodd" />
      <path fill={fill('mow')} fillRule="evenodd" d={fairways} />
      <path className="tee-box" d={tees} />
      <path className="shore" fill={fill('wave')} fillRule="evenodd" d={water} />
      {hole.ruins.map((s, i) => <path key={i} className="ruins" d={s.outer.map(r => open(r)).join('')} />)}
      <path className="collar" d={green} />
      <path fill={fill('cut')} d={green} />
      <path className="lip" fill={fill('sand')} fillRule="evenodd" d={bunkers} />
      <path className="pit" clipPath={fill('pit')} transform="translate(.9 1.3)" d={bunkers} />
      {hole.trees.map((p, i) => {
        const [x, y] = v.place(p), r = 3.6 + (i * 7 % 5) * 0.35;
        return <g key={i}><circle className="tree-shade" cx={x + 1.5} cy={y + 2} r={r} /><circle fill={fill('tree')} cx={x} cy={y} r={r} /></g>;
      })}
    </>
  );
});
