// Trasforma il file OpenStreetMap nel piccolo file con le 18 buche usato dall'app.
import {readFileSync, writeFileSync} from 'node:fs';

const here = new URL('.', import.meta.url);
const osm = JSON.parse(readFileSync(new URL('../../golf-dati/osm-parco-de-medici.json', here), 'utf8')).elements;
const card = JSON.parse(readFileSync(new URL('scorecard.json', here), 'utf8'));
const MISTAGGED_GREEN = 1498232038; // green della 9 del Bianco, in OSM risulta fairway
const NEAR = 60;

const round = p => [+p.lat.toFixed(6), +p.lon.toFixed(6)];
const same = (a, b) => a[0] === b[0] && a[1] === b[1];
const [LAT, LON] = [41.815, 12.409];
const xy = ([lat, lon]) => [(lon - LON) * 111194.93 * Math.cos((LAT * Math.PI) / 180), (lat - LAT) * 111194.93];

function join(parts) {
  const open = parts.map(p => [...p]);
  const rings = [];
  while (open.length) {
    let ring = open.shift();
    while (!same(ring[0], ring.at(-1))) {
      const i = open.findIndex(p => [p[0], p.at(-1)].some(e => same(e, ring.at(-1))));
      if (i < 0) throw new Error('Contorno non chiuso');
      const next = open.splice(i, 1)[0];
      ring = ring.concat((same(next[0], ring.at(-1)) ? next : next.reverse()).slice(1));
    }
    rings.push(ring);
  }
  return rings;
}
function shapeOf(e) {
  if (e.type === 'way') return {outer: join([e.geometry.map(round)]), inner: []};
  const pick = role => join(e.members.filter(m => m.type === 'way' && m.role === role).map(m => m.geometry.map(round)));
  return {outer: pick('outer'), inner: pick('inner')};
}
function inside(p, ring) {
  const [x, y] = xy(p);
  let r = false;
  for (let i = 0; i < ring.length - 1; i++) {
    const [ax, ay] = xy(ring[i]), [bx, by] = xy(ring[i + 1]);
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) r = !r;
  }
  return r;
}
function toSegment(p, a, b) {
  const [px, py] = xy(p), [ax, ay] = xy(a), [bx, by] = xy(b);
  const l = (bx - ax) ** 2 + (by - ay) ** 2;
  const t = l ? Math.max(0, Math.min(1, ((px - ax) * (bx - ax) + (py - ay) * (by - ay)) / l)) : 0;
  return Math.hypot(px - ax - t * (bx - ax), py - ay - t * (by - ay));
}
const gap = (line, ring) => Math.min(
  ...ring.flatMap(p => line.slice(1).map((b, i) => toSegment(p, line[i], b))),
  ...line.flatMap(p => ring.slice(1).map((b, i) => toSegment(p, ring[i], b))));

// Toglie i punti che spostano il contorno di meno di mezzo metro.
function simplify(ring) {
  const keep = (a, b) => {
    let worst = 0, at = -1;
    for (let i = a + 1; i < b; i++) {
      const d = toSegment(ring[i], ring[a], ring[b]);
      if (d > worst) [worst, at] = [d, i];
    }
    return worst > 0.5 ? [...keep(a, at), ...keep(at, b).slice(1)] : [ring[a], ring[b]];
  };
  const half = ring.length >> 1;
  return ring.length < 8 ? ring : [...keep(0, half), ...keep(half, ring.length - 1).slice(1)];
}

const kind = e => {
  const g = e.tags?.golf;
  if (e.id === MISTAGGED_GREEN || g === 'green') return 'green';
  if (g === 'fairway') return 'fairway';
  if (g === 'bunker') return 'bunker';
  if (g === 'water_hazard' || g === 'lateral_water_hazard' || e.tags?.natural === 'water') return 'water';
  return null;
};
const shapes = [];
for (const e of osm) {
  const k = kind(e);
  if (!k) continue;
  const {outer, inner} = shapeOf(e);
  shapes.push({id: e.id, kind: k, outer: k === 'green' ? outer : outer.map(simplify), inner: inner.map(simplify)});
}
const greens = shapes.filter(s => s.kind === 'green');
const used = new Set();
const holes = card.map(({way, ...info}) => {
  const line = osm.find(e => e.id === way).geometry.map(round);
  const hits = greens.filter(g => inside(line.at(-1), g.outer[0]));
  if (hits.length !== 1) throw new Error(`${info.nine} ${info.n}: ${hits.length} green alla fine della linea`);
  const near = shapes.filter(s => s.kind !== 'green' && s.outer.some(r => gap(line, r) <= NEAR)).map(s => s.id);
  [hits[0].id, ...near].forEach(id => used.add(id));
  return {...info, line, green: hits[0].id, near};
});
const file = new URL('../src/course/course.json', here);
writeFileSync(file, JSON.stringify({source: '© OpenStreetMap contributors, ODbL', shapes: shapes.filter(s => used.has(s.id)), holes}));
console.log(holes.length, 'buche,', used.size, 'forme,', readFileSync(file).length, 'byte');
