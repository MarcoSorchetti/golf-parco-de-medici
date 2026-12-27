// Alleggerisce gli alberi scansionati di Poly Haven (CC0) per il volo 3D. Uso: node scripts/build-trees.mjs   (serve ../modelli-3d)
// Ogni foglia diventa un rombo con il colore medio della sua foto; tronco e rami restano quelli rilevati, con meno triangoli.
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import sharp from 'sharp';
const src = new URL('../../modelli-3d/', import.meta.url).pathname, out = new URL('3d/alberi/', import.meta.url).pathname; mkdirSync(out, {recursive: true});
const SIZE = {SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4}, TYPE = {5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array};
const sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = a => Math.hypot(...a), unit = a => { const l = len(a) || 1; return a.map(v => v / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
let seed = 5; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;
async function light(name) {
  const g = JSON.parse(readFileSync(`${src}${name}/${name}.gltf`)), bin = readFileSync(`${src}${name}/${g.buffers[0].uri}`);
  const get = i => { const a = g.accessors[i], v = g.bufferViews[a.bufferView], T = TYPE[a.componentType], o = bin.byteOffset + (v.byteOffset ?? 0) + (a.byteOffset ?? 0), n = a.count * SIZE[a.type]; return new T(bin.buffer.slice(o, o + n * T.BYTES_PER_ELEMENT)); };
  const parts = {};
  for (const p of g.meshes[0].primitives) {
    const P = get(p.attributes.POSITION), I = get(p.indices), U = get(p.attributes.TEXCOORD_0), n = P.length / 3, q = Uint32Array.from({length: n}, (_, i) => i), f = x => { while (q[x] !== x) x = q[x] = q[q[x]]; return x; };
    for (let i = 0; i < I.length; i += 3) { const a = f(I[i]); q[f(I[i + 1])] = a; q[f(I[i + 2])] = f(a); }
    const groups = new Map(); for (let i = 0; i < I.length; i += 3) { const r = f(I[i]); groups.has(r) ? groups.get(r).push(i) : groups.set(r, [i]); }
    const m = g.materials[p.material], uri = g.images[g.textures[m.pbrMetallicRoughness.baseColorTexture.index].source].uri, {data, info} = await sharp(`${src}${name}/${uri}`).removeAlpha().raw().toBuffer({resolveWithObject: true});
    const pix = (u, v) => { const x = Math.floor((u - Math.floor(u)) * info.width) % info.width, y = Math.floor((v - Math.floor(v)) * info.height) % info.height, k = (y * info.width + x) * 3; return [data[k], data[k + 1], data[k + 2]].map(c => (c / 255) ** 2.2); };
    parts[m.name.endsWith('leaves') ? 'leaf' : m.name.endsWith('branches') ? 'twig' : 'trunk'] = {P, I, U, groups: [...groups.values()], pix};
  }
  let top = 0; for (const k of ['leaf']) for (let i = 1; i < parts[k].P.length; i += 3) top = Math.max(top, parts[k].P[i]);
  const at = (o, i) => [o.P[i * 3], o.P[i * 3 + 1], o.P[i * 3 + 2]].map(v => v / top);
  // ---- foglie
  const L = parts.leaf, leaves = L.groups.map(tris => {
    const ids = [...new Set(tris.flatMap(i => [L.I[i], L.I[i + 1], L.I[i + 2]]))], pts = ids.map(i => at(L, i)), mid = [0, 1, 2].map(k => pts.reduce((s, p) => s + p[k], 0) / pts.length);
    let a = pts[0], b = pts[0]; for (const p of pts) if (len(sub(p, mid)) > len(sub(a, mid))) a = p; for (const p of pts) if (len(sub(p, a)) > len(sub(b, a))) b = p;
    const e1 = unit(sub(b, a)); let side = null, w = 0; for (const p of pts) { const d = sub(p, mid), o = sub(d, e1.map(v => v * dot(d, e1))); if (len(o) > w) { w = len(o); side = unit(o); } }
    const col = [0, 0, 0]; let c = 0; for (const i of ids) { const q = L.pix(L.U[i * 2], L.U[i * 2 + 1]); if (q[1] > .02) { q.forEach((v, k) => { col[k] += v; }); c++; } }
    return {a, b, mid, side: side ?? [1, 0, 0], w, col: c ? col.map(v => v / c) : [.1, .17, .03], n: unit(cross(e1, side ?? [0, 1, 0]))};
  });
  // luce dentro la chioma: quante foglie coprono ogni punto verso l'alto e verso fuori
  const cell = .045, dens = new Map(), key = p => p.map(v => Math.floor(v / cell)).join(); for (const l of leaves) dens.set(key(l.mid), (dens.get(key(l.mid)) ?? 0) + 1);
  const rays = [[0, 1, 0], [.7, .7, 0], [-.7, .7, 0], [0, .7, .7], [0, .7, -.7], [1, .1, 0], [-1, .1, 0], [0, .1, 1], [0, .1, -1]], open = p => rays.reduce((s, r) => { let d = 0; for (let k = 1; k < 9; k++) d += dens.get(key(p.map((v, i) => v + r[i] * cell * k))) ?? 0; return s + Math.exp(-d / 95); }, 0) / rays.length;
  const cx = [0, 2].map(k => leaves.reduce((s, l) => s + l.mid[k], 0) / leaves.length), cy = leaves.reduce((s, l) => s + l.mid[1], 0) / leaves.length;
  for (const l of leaves) { l.open = open(l.mid); l.out = unit([l.mid[0] - cx[0], (l.mid[1] - cy) * 1.4 + .12, l.mid[2] - cx[1]]); }
  const foliage = (share, grow) => {
    const pos = [], nor = [], col = [];
    for (const l of leaves) { if (rnd() > share) continue;
      const e = sub(l.b, l.a), up = dot(l.n, l.out) < 0 ? l.n.map(v => -v) : l.n, n = unit(up.map((v, k) => v * .75 + l.out[k] * .7)), s = l.side.map(v => v * l.w * grow * 1.05), h = e.map(v => v * grow * .5), m = l.mid, k = .2 + .95 * l.open;
      const A = sub(m, h), B = m.map((v, i) => v + h[i]), C = m.map((v, i) => v + s[i] - h[i] * .1), D = m.map((v, i) => v - s[i] - h[i] * .1);
      for (const p of [A, C, D, C, B, D]) { pos.push(...p); nor.push(...n); col.push(...l.col.map(v => v * k)); } }
    return {pos, nor, col};
  };
  // ---- legno: si tengono i rami piu' grandi e si uniscono i vertici vicini
  const wood = (list, grid) => {
    const pos = [], col = [], pick = list.flatMap(([o, tris]) => tris.map(i => [o, i]));
    const snap = p => p.map(v => Math.round(v / grid) * grid);
    for (const [o, i] of pick) { const t = [0, 1, 2].map(k => o.I[i + k]), p = t.map(j => snap(at(o, j))); if (len(cross(sub(p[1], p[0]), sub(p[2], p[0]))) < 1e-9) continue; p.forEach((v, k) => { pos.push(...v); col.push(...o.pix(o.U[t[k] * 2], o.U[t[k] * 2 + 1])); }); }
    // normali morbide
    const sum = new Map(), id = k => pos.slice(k * 3, k * 3 + 3).map(v => v.toFixed(4)).join(); for (let k = 0; k < pos.length / 3; k += 3) { const p = [0, 1, 2].map(j => pos.slice((k + j) * 3, (k + j) * 3 + 3)), n = cross(sub(p[1], p[0]), sub(p[2], p[0])); for (let j = 0; j < 3; j++) { const s = sum.get(id(k + j)) ?? [0, 0, 0]; sum.set(id(k + j), s.map((v, i) => v + n[i])); } }
    const nor = []; for (let k = 0; k < pos.length / 3; k++) nor.push(...unit(sum.get(id(k)))); return {pos, nor, col};
  };
  const reach = (o, tris) => { const lo = [9, 9, 9], hi = [-9, -9, -9]; for (const i of tris) at(o, o.I[i]).forEach((v, k) => { lo[k] = Math.min(lo[k], v); hi[k] = Math.max(hi[k], v); }); return len(sub(hi, lo)); };
  const twigs = parts.twig.groups.map(t => [parts.twig, t, reach(parts.twig, t)]).sort((a, b) => b[2] - a[2]), trunk = parts.trunk.groups.map(t => [parts.trunk, t]);
  const sets = {vicino: [foliage(1, 1.5), wood([...trunk, ...twigs.slice(0, 900)], .0022)], lontano: [foliage(.55, 1.9), wood([...trunk, ...twigs.slice(0, 120)], .009)]};
  for (const [lod, [f, w]] of Object.entries(sets)) {
    const nf = f.pos.length / 3, nw = w.pos.length / 3, b = Buffer.alloc(8 + (nf + nw) * 14); b.writeUInt32LE(nf, 0); b.writeUInt32LE(nw, 4); let o = 8; // posizione 3×int16 (÷16384), normale 3×int8, colore 3×uint8, 2 di riempimento
    for (const s of [f, w]) for (let i = 0; i < s.pos.length / 3; i++, o += 14) { for (let k = 0; k < 3; k++) { b.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(s.pos[i * 3 + k] * 16384))), o + k * 2); b.writeInt8(Math.round(s.nor[i * 3 + k] * 127), o + 6 + k); b[o + 9 + k] = Math.min(255, Math.round(Math.sqrt(s.col[i * 3 + k]) * 255)); } }
    writeFileSync(`${out}${name}-${lod}.bin`, b); console.log(name, lod, 'triangoli foglie', nf / 3, 'legno', nw / 3, (b.length / 1e6).toFixed(1) + ' MB');
  }
  const box = [0, 1, 2].map(k => [Math.min(...leaves.map(l => l.mid[k])).toFixed(2), Math.max(...leaves.map(l => l.mid[k])).toFixed(2)]); console.log(name, 'altezza vera', top.toFixed(2), 'm, chioma', box.join(' '));
}
await Promise.all(['island_tree_01', 'island_tree_02'].map(light));
