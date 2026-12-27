// Trasforma il file OpenStreetMap nel piccolo file con le 18 buche usato dall'app.
import {readFileSync, writeFileSync} from 'node:fs';

const here = new URL('.', import.meta.url);
const osm = JSON.parse(readFileSync(new URL('../../golf-dati/osm-parco-de-medici.json', here), 'utf8')).elements;
const card = JSON.parse(readFileSync(new URL('scorecard.json', here), 'utf8'));
const extra = JSON.parse(readFileSync(new URL('../../golf-dati/osm-contorno.json', here), 'utf8')).elements;
const ruins = JSON.parse(readFileSync(new URL('../../golf-dati/osm-rovine.json', here), 'utf8')).elements;
// Metri di dislivello tra green e fairway riferiti da chi gioca sul campo: stime a occhio, non misure.
const rises = JSON.parse(readFileSync(new URL('green-rialzati.json', here), 'utf8'));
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
  if (e.tags?.historic) return 'ruins';
  if (g === 'fairway') return 'fairway';
  if (g === 'bunker') return 'bunker';
  if (g === 'water_hazard' || g === 'lateral_water_hazard' || e.tags?.natural === 'water') return 'water';
  return null;
};
const shapes = [];
for (const e of [...osm.filter(x => !ruins.some(r => r.id === x.id)), ...ruins]) {
  const k = kind(e);
  if (!k) continue;
  const {outer, inner} = shapeOf(e);
  shapes.push({id: e.id, kind: k, outer: k === 'green' ? outer : outer.map(simplify), inner: inner.map(simplify)});
}
const greens = shapes.filter(s => s.kind === 'green');
const used = new Set();
// Contorno del disegno: solo elementi presenti in OpenStreetMap, niente di inventato.
const lines = card.map(c => osm.find(e => e.id === c.way).geometry.map(round));
const off = (p, line) => Math.min(...line.slice(1).map((b, i) => toSegment(p, line[i], b)));
const metres = (a, b) => Math.hypot(xy(a)[0] - xy(b)[0], xy(a)[1] - xy(b)[1]);
const spread = (line, step) => line.slice(1).flatMap((b, i) => {
  const a = line[i], n = Math.max(1, Math.round(metres(a, b) / step));
  return Array.from({length: n}, (_, k) => [+(a[0] + (b[0] - a[0]) * k / n).toFixed(6), +(a[1] + (b[1] - a[1]) * k / n).toFixed(6)]);
});
const allTrees = extra.flatMap(e => e.tags.natural === 'tree' ? [round(e)] : e.tags.natural === 'tree_row' ? spread(e.geometry.map(round), 8) : []);
const teeRings = osm.filter(e => e.type === 'way' && e.tags?.golf === 'tee').map(e => simplify(e.geometry.map(round)));
const middle = ring => ring.slice(1).reduce((s, p) => [s[0] + p[0] / (ring.length - 1), s[1] + p[1] / (ring.length - 1)], [0, 0]);
/** Tratti di una linea vicini alla buca. */
function pieces(all, line, within = 55) {
  return all.flatMap(way => {
    const out = [[]];
    for (const p of spread(way, 12).concat([way.at(-1)])) off(p, line) <= within ? out.at(-1).push(p) : out.at(-1).length && out.push([]);
    return out.filter(r => r.length > 1).map(open => open.length < 4 ? open : thin(open));
  });
}
const thin = r => r.filter((p, i) => i === 0 || i === r.length - 1 || toSegment(p, r[i - 1], r[i + 1]) > 0.4);
const ways = test => extra.filter(e => e.type === 'way' && test(e.tags)).map(e => e.geometry.map(round));
const allPaths = ways(t => t.golf === 'cartpath' || t.highway === 'track' || t.highway === 'service'), allDitches = ways(t => t.waterway);
const holes = card.map(({way, ...info}) => {
  const line = osm.find(e => e.id === way).geometry.map(round);
  const hits = greens.filter(g => inside(line.at(-1), g.outer[0]));
  if (hits.length !== 1) throw new Error(`${info.nine} ${info.n}: ${hits.length} green alla fine della linea`);
  const near = shapes.filter(s => s.kind !== 'green' && s.outer.some(r => gap(line, r) <= NEAR)).map(s => s.id);
  [hits[0].id, ...near].forEach(id => used.add(id));
  const tees = teeRings.filter(r => { const m = middle(r), d = off(m, line); return d <= 25 && metres(m, line[0]) < 160 && lines.every(l => off(m, l) >= d); });
  const trees = allTrees.filter(p => off(p, line) <= 55);
  const paths = pieces(allPaths, line, 28), ditches = pieces(allDitches, line);
  return {...info, rise: rises[`${info.nine}-${info.n}`] ?? 0, tees, trees, paths, ditches, line, green: hits[0].id, near};
});
const file = new URL('../src/course/course.json', here);
writeFileSync(file, JSON.stringify({source: '© OpenStreetMap contributors, ODbL', shapes: shapes.filter(s => used.has(s.id)), holes}));
console.log(holes.length, 'buche,', used.size, 'forme,', readFileSync(file).length, 'byte');
