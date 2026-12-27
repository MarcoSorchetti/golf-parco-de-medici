// Scena 3D di una buca, costruita dai contorni OpenStreetMap e dagli alberi rilevati dal satellite.
// Sono illustrativi: rilievo del terreno, tipo di alberi, luce. Il fondo resta nero, cioè trasparente sugli occhiali.
import * as THREE from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js';
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js';
import skyUrl from '../../../modelli-3d/cielo/kloofendal_48d_partly_cloudy_puresky.hdr?url';
import course from '../../src/course/course.json';
import {HOLES} from '../../src/course/course.ts';
import {playHole} from '../../src/course/play.ts';
import {DEFAULT_BAG} from '../../src/bag/bag.ts';
import {teePoint} from '../../src/gps/geo.ts';
import canopy from '../../../golf-dati/alberi.json';

const q = new URLSearchParams(location.search), W = +(q.get('w') ?? 600), H = +(q.get('h') ?? 600);
const hole = course.holes.find(h => h.nine === (q.get('nine') ?? 'blu') && h.n === +(q.get('n') ?? 1));
const SKY = q.has('sky'); // versione per telefono: cielo e sfondo, illustrativi. Sugli occhiali il nero è trasparente.
const PLAY = q.has('perfetta'); // la buca giocata colpo per colpo; senza, e' la presentazione dall'alto
const M = 111194.93, [la0, lo0] = hole.line[0], K = M * Math.cos(la0 * Math.PI / 180);
const xz = ([la, lo]) => [(lo - lo0) * K, -(la - la0) * M];
const line = hole.line.map(xz), byId = new Map(course.shapes.map(s => [s.id, s]));
let seed = 7 + hole.n * 31 + (hole.nine === 'blu' ? 0 : 500);
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
// Baricentro del green, lo stesso punto da cui l'app misura le distanze.
const pin = (() => { const p = byId.get(hole.green).outer[0].map(xz); let a = 0, x = 0, z = 0; for (let i = 0; i < p.length - 1; i++) { const c = p[i][0] * p[i + 1][1] - p[i + 1][0] * p[i][1]; a += c; x += (p[i][0] + p[i + 1][0]) * c; z += (p[i][1] + p[i + 1][1]) * c; } return [x / (3 * a), z / (3 * a)]; })();
function toLine([x, z]) {
  let best = 1e9;
  for (let i = 0; i < line.length - 1; i++) {
    const [ax, az] = line[i], dx = line[i + 1][0] - ax, dz = line[i + 1][1] - az, l = dx * dx + dz * dz;
    const k = l ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l)) : 0;
    best = Math.min(best, Math.hypot(x - ax - k * dx, z - az - k * dz));
  }
  return best;
}
// ---- Maschere del terreno: 4 pixel per metro
const PAD = SKY ? 240 : 100, X0 = Math.min(...line.map(p => p[0])) - PAD, X1 = Math.max(...line.map(p => p[0])) + PAD, Z0 = Math.min(...line.map(p => p[1])) - PAD, Z1 = Math.max(...line.map(p => p[1])) + PAD;
const SX = X1 - X0, SZ = Z1 - Z0, PX = Math.min(4, 4096 / Math.max(SX, SZ)), cw = Math.round(SX * PX), ch = Math.round(SZ * PX);
function trace(c, ring) {
  const p = ring.slice(0, -1).map(xz).map(([x, z]) => [(x - X0) * PX, (z - Z0) * PX]), m = p.length;
  const t = p.map((_, i) => { const a = p[(i + m - 1) % m], b = p[(i + 1) % m], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / d, (b[1] - a[1]) / d]; });
  c.moveTo(...p[0]);
  for (let i = 0; i < m; i++) { const j = (i + 1) % m, a = p[i], b = p[j], k = Math.hypot(b[0] - a[0], b[1] - a[1]) / 3; c.bezierCurveTo(a[0] + t[i][0] * k, a[1] + t[i][1] * k, b[0] - t[j][0] * k, b[1] - t[j][1] * k, b[0], b[1]); }
  c.closePath();
}
function mask(draw, blur) {
  const a = new OffscreenCanvas(cw, ch).getContext('2d'); a.fillStyle = a.strokeStyle = '#fff'; a.lineJoin = a.lineCap = 'round'; draw(a);
  const b = new OffscreenCanvas(cw, ch).getContext('2d', {willReadFrequently: true}); b.fillRect(0, 0, cw, ch); b.filter = `blur(${blur * PX}px)`; b.drawImage(a.canvas, 0, 0);
  return b.getImageData(0, 0, cw, ch).data;
}
const kinds = (kind, grow = 0) => c => { for (const s of course.shapes) if (s.kind === kind) { c.beginPath(); [...s.outer, ...s.inner].forEach(r => trace(c, r)); c.fill('evenodd'); if (grow) { c.lineWidth = grow * 2 * PX; c.stroke(); } } };
const lines = (list, width) => c => { c.lineWidth = width * PX; for (const l of list) { c.beginPath(); l.map(xz).forEach(([x, z], i) => c[i ? 'lineTo' : 'moveTo']((x - X0) * PX, (z - Z0) * PX)); c.stroke(); } };
const water = c => { kinds('water')(c); lines(hole.ditches, 2.2)(c); };
const fairway = mask(kinds('fairway'), 0.35), green = mask(kinds('green'), 0.2), collar = mask(kinds('green', 2.6), 0.35), bunker = mask(kinds('bunker'), 0.22), bunkerDeep = mask(kinds('bunker'), 1.1);
const pond = mask(water, 0.25), bank = mask(water, 1.6), tee = mask(c => { c.beginPath(); hole.tees.forEach(r => trace(c, r)); c.fill(); }, 0.25), path = mask(c => { lines(hole.paths, 2.4)(c); kinds('ruins')(c); }, 0.3);
const spot = mask(lines([hole.line], 118), 16), greenSoft = mask(kinds('green', 3), 2.5);
const hill = mask(c => { c.beginPath(); byId.get(hole.green).outer.forEach(r => trace(c, r)); c.fill(); c.lineWidth = (hole.rise > 1 ? 15 : 9) * PX; c.stroke(); }, hole.rise > 1 ? 3 : 2); // salita verso il green rialzato
const stands = []; // alberi disegnati: servono per togliere dal volo quelli davanti alla camera
const treeList = canopy.trees.map(([la, lo, h]) => [...xz([la, lo]), h]).filter(([x, z, h]) => h <= 32 && toLine([x, z]) < (SKY ? 230 : 92));
if (SKY) for (let i = 0, k = 0; k < 420 && i < 9000; i++) { // quinta di alberi inventata, solo sullo sfondo
  const x = X0 - 160 + rnd() * (SX + 320), z = Z0 - 160 + rnd() * (SZ + 320), d = toLine([x, z]); if (d < 215 || d > 380 || Math.sin(x * .021 + 1) * Math.cos(z * .025) < .05) continue; treeList.push([x, z, 7 + rnd() * 11]); k++;
}
const under = mask(c => { for (const [x, z, h] of treeList) { c.beginPath(); c.arc((x - X0) * PX, (z - Z0) * PX, h * .3 * PX, 0, 7); c.fill(); } }, 1.8);
function pack(r, g, b, a) {
  const d = new Uint8Array(cw * ch * 4);
  for (let i = 0; i < d.length; i += 4) { d[i] = r[i]; d[i + 1] = g[i]; d[i + 2] = b[i]; d[i + 3] = a[i]; }
  const t = new THREE.DataTexture(d, cw, ch); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 16; t.needsUpdate = true; return t;
}
const maskA = pack(fairway, green, bunker, pond), maskB = pack(tee, path, collar, spot), maskC = pack(under, bank, bunkerDeep, bunkerDeep);
const sample = (m, x, z) => { const i = Math.round((x - X0) * PX), j = Math.round((z - Z0) * PX); return i < 0 || j < 0 || i >= cw || j >= ch ? 0 : m[(j * cw + i) * 4] / 255; };
const wave = (x, z) => Math.sin(x * 0.045 + 1.3) * Math.cos(z * 0.038) * 0.55 + Math.sin(x * 0.11 + z * 0.09) * 0.18;
const WATER = -0.75;
// Ogni green ha la sua pendenza, le sue onde e il suo taglio (inventati: quelli veri non sono misurati)
const SELF = hole.n + (hole.nine === 'blu' ? 0 : 9), LEAN = SELF * 2.4, STEEP = .016 + .005 * (SELF * 7 % 4), CUT = SELF * 1.1 % 3.1, CUTS = [Math.cos(CUT), Math.sin(CUT)];
const slope = (x, z) => STEEP * Math.max(-11, Math.min(11, (x - pin[0]) * Math.cos(LEAN) + (z - pin[1]) * Math.sin(LEAN))) + .085 * Math.sin(x * .33 + z * .21 + SELF) + .06 * Math.sin(z * .47 - x * .12 + SELF * 2);
const height = (x, z) => {
  const flat = Math.max(sample(greenSoft, x, z), sample(tee, x, z)), b = sample(bunkerDeep, x, z), lip = 4 * b * (1 - b);
  return wave(x, z) * (1 - flat * 0.8) * (1 - sample(bank, x, z)) + flat * 0.45 + sample(greenSoft, x, z) * slope(x, z) + (hole.rise ? (hole.rise * (hole.rise > 1 ? 1.3 : 1.6) - 0.45) * sample(hill, x, z) : 0) - b * b * 1.45 + lip * 0.34 - Math.pow(sample(bank, x, z), 1.3) * 2.4;
};
let ground = height; // altezza della superficie disegnata: serve a palla, fili d'erba e buca visti da vicino
const CUP = .054, clock = {value: 0}; // secondi del volo: muove vento, acqua, nuvole
const rake = {a: {value: new THREE.Vector2(1e5, 0)}, d: {value: new THREE.Vector2(1, 0)}, k: {value: 0}, len: {value: 5}, w: {value: .62}};
// ---- Luci e cielo riflesso
const renderer = new THREE.WebGLRenderer({antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance'});
renderer.setPixelRatio(+(q.get('dpr') ?? 1)); renderer.setSize(W, H); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = SKY ? 1.28 : 1.18; document.body.append(renderer.domElement);
const dir = [pin[0] - line[0][0], pin[1] - line[0][1]], dl = Math.hypot(...dir), fwd = [dir[0] / dl, dir[1] / dl];
const sunDir = new THREE.Vector3(-fwd[1] * 0.75 + fwd[0] * 0.45, 0.62, fwd[0] * 0.75 + fwd[1] * 0.45).normalize();
const scene = new THREE.Scene(); scene.background = new THREE.Color(0); if (SKY) scene.fog = new THREE.FogExp2(new THREE.Color().setRGB(.5, .6, .72), .0012);
const NOISE = `float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*vn(p);p=p*2.03+17.;a*=.5;}return s;}`;
// Cielo fotografato (Poly Haven, CC0): fa da luce ambiente e da sfondo. Il sole della foto viene girato verso quello della scena.
const skyMap = await new HDRLoader().setDataType(THREE.FloatType).loadAsync(skyUrl); skyMap.minFilter = skyMap.magFilter = THREE.LinearFilter; skyMap.wrapS = THREE.RepeatWrapping; skyMap.needsUpdate = true;
let dome;
{
  const {data, width, height: rows} = skyMap.image; let top = 0, col = 0; for (let k = 0; k < width * rows; k++) if (data[k * 4] > top) { top = data[k * 4]; col = k % width; }
  const turn = Math.atan2(sunDir.z, sunDir.x) / 6.283185 + .5 - (col + .5) / width, limit = {value: 9};
  const sky = new THREE.Scene(); sky.add(dome = new THREE.Mesh(new THREE.SphereGeometry(50, 48, 32), new THREE.ShaderMaterial({side: THREE.BackSide, uniforms: {time: clock, map: {value: skyMap}, limit}, vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform sampler2D map;uniform float time,limit;varying vec3 p;void main(){vec3 d=normalize(p);float u=atan(d.z,d.x)/6.283185+.5-(${turn.toFixed(5)})+time*.0006,h=max(d.y,.004);
      vec3 c=textureLod(map,vec2(u,.5+asin(h)/3.14159265),0.).rgb;c=min(c*SKYGAIN,vec3(limit));c=mix(vec3(.5,.6,.72),c,smoothstep(-.01,.13,d.y)*.75+.25);gl_FragColor=vec4(c,1.);}`.replace('SKYGAIN', '.8')})));
  dome.scale.setScalar(20);
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(sky).texture; scene.environmentIntensity = 0.95; limit.value = 3;
}
const sun = new THREE.DirectionalLight(0xffd49a, SKY ? 3.5 : 3.8), cx = (X0 + X1) / 2, cz = (Z0 + Z1) / 2, span = Math.hypot(SX, SZ) / 2;
sun.position.set(cx, 0, cz).addScaledVector(sunDir, 600); sun.target.position.set(cx, 0, cz); sun.castShadow = true;
Object.assign(sun.shadow.camera, {left: -span, right: span, top: span, bottom: -span, near: 10, far: 1300}); sun.shadow.mapSize.set(8192, 8192); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.25; sun.shadow.radius = 2;
scene.add(sun, sun.target, new THREE.HemisphereLight(0xb9ceef, 0x4a6030, SKY ? 1.8 : 1.6));
const SPOT = 'uniform sampler2D mB;uniform vec4 box;varying vec3 wp;\n';
let litCount = 0;
const lit = m => { const key = 'lit' + litCount++; m.customProgramCacheKey = () => key; m.onBeforeCompile = s => { s.uniforms.mB = {value: maskB}; s.uniforms.box = {value: new THREE.Vector4(X0, Z0, SX, SZ)};
  s.vertexShader = 'varying vec3 wp;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvec4 wq=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nwq=instanceMatrix*wq;\n#endif\nwp=(modelMatrix*wq).xyz;');
  s.fragmentShader = SPOT + s.fragmentShader.replace('#include <opaque_fragment>', '' + (SKY ? '' : 'outgoingLight*=smoothstep(.02,.75,texture2D(mB,(wp.xz-box.xy)/box.zw).a);\n') + '#include <opaque_fragment>'); m.userData.extra?.(s); }; return m; };
// ---- Trama dell'erba rasata: decine di migliaia di fili disegnati su un quadrato che si ripete senza giunte
const blades = (() => {
  const n = 2048, c = new OffscreenCanvas(n, n).getContext('2d'); c.fillStyle = 'rgb(96,96,96)'; c.fillRect(0, 0, n, n); c.lineCap = 'round';
  for (let i = 0; i < 90000; i++) {
    const x = rnd() * n, y = rnd() * n, a = rnd() * 6.283, l = 14 + rnd() * 26, b = (rnd() - .5) * 12, dx = Math.cos(a) * l, dy = Math.sin(a) * l, v = 40 + 175 * (i / 90000) ** 1.3 * (.55 + .45 * rnd()), hue = (rnd() - .5) * 26;
    c.strokeStyle = `rgb(${v + hue},${v},${v - Math.abs(hue)})`; c.lineWidth = 2.2 + rnd() * 2.4;
    for (const ox of x < 60 ? [0, n] : x > n - 60 ? [0, -n] : [0]) for (const oy of y < 60 ? [0, n] : y > n - 60 ? [0, -n] : [0]) { c.beginPath(); c.moveTo(x + ox, y + oy); c.quadraticCurveTo(x + ox + dx * .5 - dy * b / l, y + oy + dy * .5 + dx * b / l, x + ox + dx, y + oy + dy); c.stroke(); }
  }
  const d = c.getImageData(0, 0, n, n), m = [0, 0, 0]; for (let i = 0; i < d.data.length; i += 4) for (let k = 0; k < 3; k++) m[k] += d.data[i + k]; for (let k = 0; k < 3; k++) m[k] /= n * n;
  const tex = new THREE.DataTexture(new Uint8Array(d.data.buffer), n, n); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true; tex.anisotropy = 16; tex.needsUpdate = true;
  return {tex: {value: tex}, mean: `vec3(${m.map(v => (v / 255).toFixed(4)).join(',')})`};
})();
// ---- Terreno
const TURF = `vec3 turf(vec2 w,float size){vec3 a=texture2D(bl,w/size).rgb,b=texture2D(bl,mat2(.8,.6,-.6,.8)*w/(size*1.37)+.37).rgb;return (a+b)*.5/${blades.mean};}\n`;
const SHADE = `
      vec2 w=wp.xz,uv=(w-box.xy)/box.zw;vec4 A=texture2D(mA,uv),B=texture2D(mB,uv),C=texture2D(mC,uv);
      float far=clamp(length(vViewPosition)/140.,0.,1.);
      float s1=dot(w,fwd),s2=dot(w,vec2(-fwd.y,fwd.x));
      float n1=fbm(w*.07),n2=fbm(w*.8),n3=mix(vn(w*vec2(9.,14.))*.6+vn(w*31.)*.4,.5,far),n4=fbm(w*.23+40.);
      vec3 rough=mix(vec3(.022,.075,.01),vec3(.085,.18,.022),n2*.7+n3*.35-.05);
      rough=mix(rough,vec3(.16,.19,.045),smoothstep(.48,.75,n1)*.6);rough=mix(rough,vec3(.02,.085,.018),smoothstep(.5,.7,n4)*.55);
      float d1=smoothstep(-.3,.3,sin((s1*.86+s2*.5)*.55+n1*.5)),d2=smoothstep(-.3,.3,sin((s1*.86-s2*.5)*.55-n1*.5));
      vec3 fw=mix(vec3(.045,.165,.014),vec3(.085,.255,.026),${SKY ? '.42+.1*(d1+d2)' : 'd1*.5+d2*.5'});fw*=.84+.3*n3;fw=mix(fw,vec3(.12,.24,.035),smoothstep(.45,.8,n4)*.4);
      vec3 tg=turf(w,.42)*mix(vec3(1.),turf(w,2.6),.3),tf=turf(w,.95)*mix(vec3(1.),turf(w,5.),.45),tr=turf(w,1.9)*mix(vec3(1.),turf(w,8.),.5);
      float band=smoothstep(-.25,.25,sin((s1*${CUTS[0].toFixed(4)}+s2*${CUTS[1].toFixed(4)})*5.6)),speck=fbm(w*1.7+9.);
      vec3 gr=mix(vec3(.072,.17,.034),vec3(.084,.192,.04),band);gr=mix(gr,vec3(.105,.185,.045),smoothstep(.42,.75,speck)*.35);gr*=(.93+.14*n4)*mix(vec3(1.),tg,.62);
      vec3 co=vec3(.05,.135,.022)*mix(vec3(1.),tf,.8);fw*=mix(vec3(1.),tf,.72);rough*=mix(vec3(1.),tr,.85);
      float rip=sin(dot(w,vec2(.8,.6))*9.+fbm(w*.8)*9.);
      vec3 sand=vec3(.6,.45,.25)*(.84+.14*n2+.1*vn(w*24.)+.05*rip*(1.-far));
      vec3 pa=vec3(.34,.29,.22)*(.7+.55*n2);
      vec3 c=rough;float e=(n2-.5)*.35;
      c=mix(c,fw*.7,smoothstep(.08,.4,A.r+e));c=mix(c,fw,smoothstep(.45,.6,A.r+e*.3));
      c=mix(c,pa,smoothstep(.3,.7,B.g+e));c=mix(c,gr*.85,smoothstep(.4,.6,B.r));c=mix(c,co,smoothstep(.4,.6,B.b));c=mix(c,gr,smoothstep(.42,.58,A.g));
      c=mix(c,vec3(.035,.09,.014),smoothstep(.1,.35,A.b+e*.4)*(1.-A.g));float sd=smoothstep(.42,.58,A.b+e*.25);c=mix(c,sand,sd);
      c=mix(c,vec3(.1,.085,.045),smoothstep(.05,.5,A.a));c*=1.-.5*C.r*(1.-sd*.5);
      ${SKY ? `{float dry=smoothstep(.46,.74,fbm(w*.045+11.)),wear=smoothstep(.55,.72,fbm(w*.31+5.)),keep=max(max(A.g,B.r),max(sd,max(A.a,B.g)));
      float mown=smoothstep(.4,.6,max(A.r,B.b));vec3 straw=mix(vec3(.2,.165,.075),vec3(.27,.21,.11),n2),earth=vec3(.17,.12,.07)*(.7+.6*n2);
      c=mix(c,straw,dry*(1.-keep)*mix(.72,.3,mown));c=mix(c,earth,wear*dry*(1.-keep)*(1.-mown)*.7);
      float g0=dot(c,vec3(.3,.6,.1));c=mix(c,vec3(g0)*vec3(1.05,1.,.72),(1.-sd)*(1.-B.g)*.24);c*=1.+.2*(fbm(w*.018)-.5);}` : ''}
      float bare=max(max(sd,smoothstep(.3,.6,B.g+e)),smoothstep(.02,.3,A.a));`;
{
  const step = Math.max(0.6, Math.sqrt(SX * SZ / 900000)), nx = Math.ceil(SX / step), nz = Math.ceil(SZ / step), g = new THREE.PlaneGeometry(SX, SZ, nx, nz); g.rotateX(-Math.PI / 2); g.translate(cx, 0, cz);
  const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, height(p.getX(i), p.getZ(i))); g.computeVertexNormals();
  ground = (x, z) => { const u = (x - X0) / SX * nx, v = (z - Z0) / SZ * nz, i = Math.max(0, Math.min(nx - 1, Math.floor(u))), j = Math.max(0, Math.min(nz - 1, Math.floor(v))), a = u - i, b = v - j, y = (k, l) => p.getY((j + l) * (nx + 1) + i + k); return a + b < 1 ? y(0, 0) + (y(1, 0) - y(0, 0)) * a + (y(0, 1) - y(0, 0)) * b : y(1, 1) + (y(0, 1) - y(1, 1)) * (1 - a) + (y(1, 0) - y(1, 1)) * (1 - b); };
  const m = new THREE.MeshStandardMaterial({roughness: 0.95, envMapIntensity: 0.6});
  m.userData.extra = s => {
    Object.assign(s.uniforms, {mA: {value: maskA}, mC: {value: maskC}, bl: blades.tex, fwd: {value: new THREE.Vector2(...fwd)}, rkA: rake.a, rkD: rake.d, rkK: rake.k, rkL: rake.len, rkW: rake.w});
    s.fragmentShader = 'uniform sampler2D mA,mC;uniform vec2 fwd,rkA,rkD;uniform float rkK,rkL,rkW;uniform sampler2D bl;\n' + NOISE + TURF + s.fragmentShader.replace('#include <map_fragment>', SHADE + `if(length(w-vec2(${pin[0].toFixed(4)},${pin[1].toFixed(4)}))<${CUP})discard;{vec2 rv=w-rkA;float ra=dot(rv,rkD),rb=dot(rv,vec2(-rkD.y,rkD.x));if(ra>-.2&&ra<rkL&&abs(rb)<rkW*1.25&&sd>.5){
      if(ra<rkK){if(abs(rb)<rkW){c*=.62+.5*smoothstep(-.5,.6,sin(rb*36.));c*=1.-.25*smoothstep(rkW*.9,rkW,abs(rb));}}
      else{float st=floor(ra/.62),sx=(mod(st,2.)-.5)*.42;vec2 fp=vec2((fract(ra/.62)-.5)*.62/.2,(rb-sx)/.105);float ff=dot(fp,fp);c*=1.-.6*(1.-smoothstep(.55,1.,ff))+.22*smoothstep(1.,1.3,ff)*(1.-smoothstep(1.3,2.2,ff));}}}
      diffuseColor.rgb=c;`);
  };
  const mesh = new THREE.Mesh(g, lit(m)); mesh.receiveShadow = true; scene.add(mesh); window.land = mesh;
}
if (SKY) { // campagna oltre il rilievo, sfuma nella foschia
  const far = new THREE.Mesh(new THREE.RingGeometry(10, 1400, 96, 1).rotateX(-Math.PI / 2).translate(cx, -5, cz), new THREE.MeshStandardMaterial({color: 0x3c5a20, roughness: 1})); far.receiveShadow = false; scene.add(far);
}
// ---- Erba filo per filo: strati sottili sovrapposti, alti secondo il taglio
{
  const step = 1, vx = Math.ceil(SX / step), vz = Math.ceil(SZ / step), pos = [], idx = [], id = new Map(), LAYERS = 22;
  const vert = (i, j) => { const k = j * (vx + 1) + i; if (!id.has(k)) { const x = X0 + i * step, z = Z0 + j * step; id.set(k, pos.length / 3); pos.push(x, height(x, z), z); } return id.get(k); };
  for (let j = 0; j < vz; j++) for (let i = 0; i < vx; i++) { if (toLine([X0 + (i + .5) * step, Z0 + (j + .5) * step]) > 72) continue; const a = vert(i, j), b = vert(i + 1, j), c = vert(i, j + 1), d = vert(i + 1, j + 1); idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.MeshStandardMaterial({roughness: .9, envMapIntensity: .75});
  m.userData.extra = s => {
    Object.assign(s.uniforms, {mA: {value: maskA}, mC: {value: maskC}, bl: blades.tex, fwd: {value: new THREE.Vector2(...fwd)}, time: clock});
    s.vertexShader = 'uniform sampler2D mA,mB;uniform vec4 box;uniform float time;varying float lay;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      lay=float(gl_InstanceID+1)/${LAYERS}.;{vec2 u=(position.xz-box.xy)/box.zw;vec4 a=texture2D(mA,u),b=texture2D(mB,u);
      float len=mix(.3,.045,smoothstep(.2,.6,max(a.r,b.b)));len=mix(len,.018,smoothstep(.2,.6,max(a.g,b.r)));
      len*=.75+.5*sin(position.x*.31+position.z*.17)*sin(position.z*.27)+.25;
      transformed.y+=len*lay;transformed.xz+=len*lay*lay*vec2(.45+.55*sin(time*2.6-position.x*.22-position.z*.1),.25+.4*sin(time*2.1-position.z*.2));}`);
    s.fragmentShader = 'uniform sampler2D mA,mC;uniform vec2 fwd;uniform float time;uniform sampler2D bl;varying float lay;\n' + NOISE + TURF + s.fragmentShader.replace('#include <map_fragment>', SHADE + `
      if(bare>.35)discard;float sh=smoothstep(.2,.6,max(max(A.r,B.b),max(A.g,B.r)));
      if(sh>.3||length(vViewPosition)<.5)discard;vec2 gc=wp.xz*mix(17.,95.,sh),ci=floor(gc);float bl=h21(ci);vec2 off=vec2(h21(ci+7.),h21(ci+13.))*.5+.25;float rr=length(fract(gc)-off);
      float tall=bl*(.55+.6*vn(w*1.4));if(lay>tall||rr>.62*(1.-lay*.75))discard;
      vec3 tip=mix(vec3(1.35,1.3,.95),vec3(1.15,1.2,.9),sh);
      diffuseColor.rgb=c*mix(vec3(mix(.42,.8,sh)),tip*mix(1.5,1.15,sh),lay)*(.8+.45*h21(ci+3.))*(1.+mix(.55,.16,sh)*(smoothstep(.42,.72,vn(w*.09-time*vec2(.75,.4))*.7+vn(w*.3-time*vec2(1.5,.8))*.3)-.4));`);
  };
  const mesh = new THREE.InstancedMesh(g, lit(m), LAYERS), one = new THREE.Matrix4(); for (let i = 0; i < LAYERS; i++) mesh.setMatrixAt(i, one);
  mesh.receiveShadow = true; mesh.frustumCulled = false; window.grass = mesh; scene.add(mesh);
}
// ---- Acqua
const mirror = new THREE.WebGLRenderTarget(1024, 1024, {type: THREE.HalfFloatType, samples: 4}), mirrorM = {value: new THREE.Matrix4()};
let pool;
{
  const g = new THREE.PlaneGeometry(SX, SZ); g.rotateX(-Math.PI / 2); g.translate(cx, WATER, cz);
  const m = new THREE.ShaderMaterial({uniforms: {time: clock, mA: {value: maskA}, mB: {value: maskB}, box: {value: new THREE.Vector4(X0, Z0, SX, SZ)}, refl: {value: mirror.texture}, mm: mirrorM, above: {value: 0}, sun: {value: sunDir}},
    vertexShader: 'uniform mat4 mm;varying vec3 wp;varying vec4 rp;void main(){wp=position;rp=mm*vec4(position,1.);gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform float time;uniform sampler2D mA,mB,refl;uniform vec4 box;uniform vec3 sun;uniform float above;varying vec3 wp;varying vec4 rp;${NOISE}
    float wv(vec2 r){vec2 o=vec2(time*.45,time*.3);return fbm(r*.55+o)+.45*fbm(r*1.9-o*1.3)+.16*fbm(r*6.+o*2.);}
    void main(){vec2 uv=(wp.xz-box.xy)/box.zw;float a=texture2D(mA,uv).a;if(a<.12)discard;
      float dist=length(cameraPosition-wp),e=.1+dist*.002;float k=wv(wp.xz);vec3 n=normalize(vec3((k-wv(wp.xz+vec2(e,0.)))*.22/e*1.2,1.,(k-wv(wp.xz+vec2(0.,e)))*.22/e*1.2));
      vec3 v=normalize(cameraPosition-wp);vec2 ruv=rp.xy/rp.w+n.xz*vec2(.11,.2);vec3 re=texture2D(refl,clamp(ruv,.002,.998)).rgb;
      float f=.06+.94*pow(1.-max(dot(v,n),0.),4.);float shore=1.-smoothstep(.15,.95,a);
      vec3 deep=mix(vec3(.006,.085,.17),vec3(.02,.19,.22),shore);
      vec3 c=mix(deep,re,clamp(f*.9+.14,0.,.82));vec3 hv=normalize(v+sun);c+=vec3(1.,.8,.5)*pow(max(dot(n,hv),0.),420.)*5.;
      if(above>.5)c=mix(vec3(.02,.15,.3),vec3(.06,.36,.5),shore)*(.8+.5*k)+vec3(.5,.7,.8)*pow(max(dot(n,normalize(vec3(.35,1.,.2))),0.),60.)*.12;
      c=mix(c,vec3(.5,.62,.6),(1.-smoothstep(.2,.42,a))*.22);
      ${SKY ? 'gl_FragColor=vec4(mix(c,vec3(.5,.6,.72),1.-exp(-pow(dist*.0012,2.))),1.);' : 'gl_FragColor=vec4(c*smoothstep(.02,.7,texture2D(mB,uv).a),1.);'}
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`});
  pool = new THREE.Mesh(g, m); scene.add(pool);
}
const clip = new THREE.Plane(new THREE.Vector3(0, 1, 0), -WATER + 0.05);
/** Riprende la scena capovolta sotto il pelo dell'acqua, con il cielo che nella vista normale resta nero. */
function draw(c) {
  if (c.isPerspectiveCamera) {
    c.updateMatrixWorld(); const m = c.clone(); m.matrixAutoUpdate = false;
    const flip = new THREE.Matrix4().makeScale(1, -1, 1); flip.elements[13] = 2 * WATER;
    m.matrixWorld.multiplyMatrices(flip, c.matrixWorld).multiply(new THREE.Matrix4().makeScale(1, -1, 1)); m.matrix.copy(m.matrixWorld); m.matrixWorld.decompose(m.position, m.quaternion, m.scale); m.matrixWorldInverse.copy(m.matrixWorld).invert(); m.matrixWorldAutoUpdate = false;
    mirrorM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(m.projectionMatrix).multiply(m.matrixWorldInverse);
    const tone = renderer.toneMapping; pool.visible = false; window.grass.visible = false; if (window.near3d) window.near3d.visible = false; dome.position.copy(m.position); scene.add(dome); renderer.shadowMap.autoUpdate = false; renderer.clippingPlanes = [clip]; renderer.toneMapping = THREE.NoToneMapping;
    renderer.setRenderTarget(mirror); renderer.render(scene, m); renderer.setRenderTarget(null); renderer.toneMapping = tone; renderer.clippingPlanes = []; renderer.shadowMap.autoUpdate = true; if (!SKY) scene.remove(dome); else dome.position.copy(c.position); pool.visible = window.grass.visible = true; if (window.near3d) window.near3d.visible = true;
  }
  if (c.isPerspectiveCamera) { base.camera = c; composer.render(); } else renderer.render(scene, c);
}
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(W * renderer.getPixelRatio(), H * renderer.getPixelRatio(), {type: THREE.HalfFloatType, samples: 4})), base = new RenderPass(scene, null);
composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(W, H);
composer.addPass(base); composer.addPass(new UnrealBloomPass(new THREE.Vector2(W, H), PLAY ? .07 : .22, .55, .82)); composer.addPass(new OutputPass());
if (SKY) composer.addPass(new ShaderPass({uniforms: {tDiffuse: {value: null}, time: {value: 0}}, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: 'uniform sampler2D tDiffuse;uniform float time;varying vec2 u;float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}void main(){vec3 c=texture2D(tDiffuse,u).rgb;float l=dot(c,vec3(.3,.59,.11));c=mix(c,c*c*(3.-2.*c),.38);c*=mix(vec3(.95,.99,1.06),vec3(1.05,1.01,.94),smoothstep(.1,.75,l));vec2 d=u-.5;c*=1.-.2*dot(d,d);c+=(h(u*917.+time)-.5)*.022;gl_FragColor=vec4(c,1.);}'}));
// ---- Alberi
function leafTexture(needles) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  for (let i = 0; i < (needles ? 150 : 95); i++) {
    const a = rnd() * 6.28, r = Math.sqrt(rnd()) * 50, l = 105 + rnd() * 150;
    x.save(); x.translate(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); x.rotate(rnd() * 6.28); x.fillStyle = `rgb(${l * 0.82},${l},${l * 0.6})`; x.beginPath(); needles ? x.ellipse(0, 0, 11, 1.6, 0, 0, 7) : x.ellipse(0, 0, 8.5, 4.4, 0, 0, 7); x.fill(); x.restore();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
/** Chioma alta 1: molti rametti fogliosi dentro un volume irregolare. Le normali seguono il volume, così la luce è morbida. */
function crown(count, blobs, card, centre) {
  const pos = [], nor = [], uv = [], idx = [], col = [], mid = new THREE.Vector3(...centre), R = () => rnd() - .5;
  const weight = blobs.map(b => b[3] * b[3]), total = weight.reduce((x, y) => x + y, 0);
  for (let i = 0; i < count; i++) {
    let pickAt = rnd() * total, w0 = 0; while (w0 < blobs.length - 1 && (pickAt -= weight[w0]) > 0) w0++;
    const b = blobs[w0], u = rnd() * 2 - 1, a = rnd() * 6.283, s = Math.sqrt(1 - u * u), n = new THREE.Vector3(s * Math.cos(a), u, s * Math.sin(a)), q3 = Math.cbrt(rnd()), r = .45 + .55 * q3 + (rnd() < .12 ? rnd() * .3 : 0);
    const c = new THREE.Vector3(b[0] + n.x * b[3] * r, b[1] + n.y * b[4] * r, b[2] + n.z * b[3] * r);
    const whole = c.clone().sub(mid); whole.y *= 1.2; const wl = whole.length(); whole.normalize();
    const f = n.clone().add(new THREE.Vector3(R(), R(), R()).multiplyScalar(1.6)).normalize(), e1 = new THREE.Vector3(R(), R(), R()).cross(f).normalize(), e2 = f.clone().cross(e1), z = card * (.6 + rnd() * .8);
    const light = (.34 + .66 * Math.min(1, wl / centre[3]) ** 1.5) * (.72 + .28 * (whole.y + 1) / 2) * (.8 + rnd() * .4), warm = rnd();
    const k = pos.length / 3, up = n.clone().multiplyScalar(.45).add(whole).add(new THREE.Vector3(R() * .5, .3 + R() * .5, R() * .5)).normalize();
    for (const [p, w] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const v = c.clone().addScaledVector(e1, p * z).addScaledVector(e2, w * z); pos.push(v.x, v.y, v.z); nor.push(up.x, up.y, up.z); uv.push((p + 1) / 2, (w + 1) / 2); col.push(light * (.86 + .3 * warm), light, light * (1.05 - .3 * warm)); }
    idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); return g;
}
/** Volumi casuali dentro un ellissoide: raggio e semialtezza della chioma, grandezza dei gruppi. */
function mass(n, cy, rx, ry, size, flat) {
  const out = [[0, cy, 0, rx * .62, ry * .7]];
  for (let i = 0; i < n; i++) { const a = i * 2.39996 + rnd() * .5, y = 1 - 2 * (i + .5) / n, s = Math.sqrt(1 - y * y), k = .62 + rnd() * .22, z = size * (.7 + rnd() * .6); out.push([Math.cos(a) * s * rx * k, cy + y * ry * k, Math.sin(a) * s * rx * k, z, z * flat]); }
  return out;
}
{
  const forms = [0, 1, 2].map(k => { const rx = [.36, .31, .4][k], ry = [.36, .39, .32][k], cy = [.6, .59, .62][k]; return {pick: (h, i) => h < 13 && i % 5 !== 4 && i % 3 === k, tint: [0x4f7a2c, 0x64832f, 0x41702f][k], geo: crown(5200, mass(26, cy, rx, ry, .115, .85), .026, [0, cy - .1, 0, rx * 1.05]), needles: false, trunk: .62, arms: 9, fork: .24, tilt: .62, arm: .3}; })
    .concat([0, 1].map(k => { const rx = [.42, .36][k], ry = [.1, .13][k], cy = [.88, .86][k]; return {pick: (h, i) => h >= 13 && i % 2 === k, tint: [0x3f6e2d, 0x4c7a30][k], geo: crown(6000, mass(30, cy, rx, ry, .1, .5), .021, [0, cy - .13, 0, rx * .95]), needles: true, trunk: .86, arms: 11, fork: .6, tilt: .85, arm: .34}; }))
    .concat([{pick: (h, i) => h < 13 && i % 5 === 4, tint: 0x3d6b33, geo: crown(5200, Array.from({length: 22}, (_, i) => { const y = .06 + i * .042, w = .13 * Math.sin(Math.min(1, (1.02 - y) * 1.5) * 1.57) * (.75 + .25 * Math.min(1, y * 6)); return [(rnd() - .5) * .03, y, (rnd() - .5) * .03, w, .07]; }), .017, [0, .4, 0, .2]), needles: true, trunk: .3, arms: 0, fork: 0, tilt: 0, arm: 0}]);
  /** Tronco conico con i rami principali che entrano nella chioma. */
  const wood = f => {
    const parts = [new THREE.CylinderGeometry(.01, .026, f.trunk, 10, 6).translate(0, f.trunk / 2, 0)];
    for (let i = 0; i < f.arms; i++) { const a = i * 2.4 + rnd(), y0 = f.fork + rnd() * (f.trunk - f.fork) * .6, l = f.arm * (.8 + rnd() * .4), tilt = f.tilt * (.75 + rnd() * .4); parts.push(new THREE.CylinderGeometry(.0025, .009, l, 6).translate(0, l / 2, 0).rotateZ(tilt).rotateY(a).translate(0, y0, 0)); }
    const pos = [], nor = [], idx = []; for (const g of parts) { const k = pos.length / 3; pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); idx.push(...Array.from(g.index.array, v => v + k)); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g;
  };
  const all = treeList.filter(([x, z]) => sample(pond, x, z) < .1 && sample(green, x, z) < .1 && sample(bunker, x, z) < .1 && sample(tee, x, z) < .1 && sample(fairway, x, z) < .3);
  window.treeCount = all.length;
  // Alberi scansionati dal vero (Poly Haven, CC0), alleggeriti da build-trees.mjs: pieni vicino al gioco, piu' radi lontano
  const scanned = await Promise.all(['01', '02'].flatMap((n, k) => ['vicino', 'lontano'].map(async lod => {
    const d = new DataView(await (await fetch(new URL(`./alberi/island_tree_${n}-${lod}.bin`, import.meta.url))).arrayBuffer()), counts = [d.getUint32(0, true), d.getUint32(4, true)]; let o = 8;
    const [geo, stem] = counts.map(m => { const p = new Float32Array(m * 3), v = new Float32Array(m * 3), c = new Float32Array(m * 3); for (let i = 0; i < m; i++, o += 14) for (let j = 0; j < 3; j++) { p[i * 3 + j] = d.getInt16(o + j * 2, true) / 16384; v[i * 3 + j] = d.getInt8(o + 6 + j) / 127; c[i * 3 + j] = (d.getUint8(o + 9 + j) / 255) ** 2; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(v, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; });
    return {geo, stem, scan: true, pick: (h, i, t) => (h < 13 ? i % 5 !== 4 : i % 3 === 2) && (i >> 1) % 2 === k && (toLine(t) < 38) === (lod === 'vicino')};
  })));
  forms.splice(0, 3); for (const f of forms) { const was = f.pick; f.pick = (h, i) => was(h, i) && !(h >= 13 && i % 3 === 2); }
  const o = new THREE.Object3D(), c = new THREE.Color();
  for (const f of [...forms, ...scanned]) {
    const list = all.filter((t, i) => f.pick(t[2], i, t)); if (f.scan) console.log('alberi', list.length, f.geo.attributes.position.count / 3); if (!list.length) continue;
    const map = f.scan ? null : leafTexture(f.needles), leaf = lit(new THREE.MeshStandardMaterial({map, alphaTest: f.scan ? 0 : .45, side: THREE.DoubleSide, roughness: .85, vertexColors: true, envMapIntensity: .5}));
    const wind = (s, leafy) => { s.uniforms.time = clock; s.vertexShader = 'uniform float time;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      {float ph=instanceMatrix[3].x*.21+instanceMatrix[3].z*.17,hh=position.y*position.y,gu=.6+.4*sin(time*.7+ph*.5);transformed.x+=hh*gu*(.05*sin(time*1.5+ph)+.018*sin(time*3.7+ph*2.)+.015);transformed.z+=hh*gu*.036*sin(time*1.15+ph*1.7);${leafy ? 'transformed+=.0095*gu*vec3(sin(time*6.+position.y*37.+position.x*51.+ph),sin(time*7.3+position.x*43.+ph),sin(time*5.4+position.z*47.));' : ''}}`); };
    const bark = lit(new THREE.MeshStandardMaterial(f.scan ? {vertexColors: true, roughness: 1} : {color: 0x9a7450, roughness: 1})); bark.userData.extra = s => wind(s, false);
    leaf.userData.extra = s => { wind(s, true); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);').replace('#include <opaque_fragment>', '{vec3 sv=normalize((viewMatrix*vec4('+sunDir.toArray().map(v=>v.toFixed(4)).join(',')+',0.)).xyz);float bk=pow(max(dot(normalize(-vViewPosition),sv),0.),3.);outgoingLight+=diffuseColor.rgb*vec3(1.5,1.35,.5)*bk*' + (SKY ? '.45' : '.9') + '*vColor.r;}\n#include <opaque_fragment>'); };
    const mesh = new THREE.InstancedMesh(f.geo, leaf, list.length), trunk = new THREE.InstancedMesh(f.scan ? f.stem : wood(f), bark, list.length);
    mesh.customDepthMaterial = new THREE.MeshDepthMaterial({depthPacking: THREE.RGBADepthPacking, map, alphaTest: f.scan ? 0 : .45, side: THREE.DoubleSide});
    list.forEach(([x, z, h], i) => { const w = h * (f.scan ? .8 + rnd() * .25 : .95 + rnd() * .35) * (h < 6 ? 1.25 : 1); o.position.set(x, height(x, z) - .1, z); o.rotation.set(0, rnd() * 6.28, 0); o.scale.set(w, h * 1.05, w); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); trunk.setMatrixAt(i, o.matrix); stands.push({x, z, h, i, meshes: [mesh, trunk], matrix: o.matrix.clone()}); mesh.setColorAt(i, f.scan ? c.setRGB(1.9, 2.25, 1.6).offsetHSL((rnd() - .5) * .06, (rnd() - .5) * .1, 0).multiplyScalar(.85 + rnd() * .35) : c.set(f.tint).offsetHSL((rnd() - .5) * .05, (rnd() - .5) * .12, (rnd() - .5) * .07).multiplyScalar(SKY ? 2.35 : 3.1).lerp(new THREE.Color(.34, .33, .2), SKY ? .28 : 0)); });
    for (const m of [mesh, trunk]) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; scene.add(m); }
  }
}
// ---- Ciuffi alti nel rough e canne sulle rive (illustrativi)
function tufts(count, place, size, colour, bladesN, width, zone) {
  const pos = [], nor = [], col = [];
  for (let b = 0; b < bladesN; b++) {
    const a = b * 2.4, dx = Math.cos(a), dz = Math.sin(a), l = .65 + rnd() * .5, lean = .12 + rnd() * .3, ox = (rnd() - .5) * .35, oz = (rnd() - .5) * .35;
    const pt = (y, s) => [ox + dx * lean * y * y + -dz * s * width * (1 - y * .85), y * l, oz + dz * lean * y * y + dx * s * width * (1 - y * .85)];
    for (const [y0, y1] of [[0, .45], [.45, .8], [.8, 1]]) for (const [y, s] of [[y0, -1], [y0, 1], [y1, 1], [y0, -1], [y1, 1], [y1, -1]]) { pos.push(...pt(y, s)); nor.push(dx * .3, .95, dz * .3); const k = .3 + .7 * y; col.push(k, k, k); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const blade = lit(new THREE.MeshStandardMaterial({side: THREE.DoubleSide, roughness: .9, vertexColors: true, envMapIntensity: .6}));
  blade.userData.extra = s => { s.uniforms.time = clock; s.vertexShader = 'uniform float time;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n{float X=instanceMatrix[3].x,Z=instanceMatrix[3].z;transformed.x+=position.y*position.y*(.12+.3*sin(time*2.6-X*.22-Z*.1)+.08*sin(time*7.+X*3.));transformed.z+=position.y*position.y*.2*sin(time*2.1-Z*.2);}'); };
  const mesh = new THREE.InstancedMesh(g, blade, count), o = new THREE.Object3D(), c = new THREE.Color(); let i = 0;
  for (let t = 0; t < count * 60 && i < count; t++) { const f = zone && [zone[0] + rnd() * (zone[1] - zone[0]), (rnd() - .5) * 52], x = f ? line[0][0] + fwd[0] * f[0] - fwd[1] * f[1] : X0 + rnd() * SX, z = f ? line[0][1] + fwd[1] * f[0] + fwd[0] * f[1] : Z0 + rnd() * SZ; if (toLine([x, z]) > 70 || !place(x, z)) continue; const s = size[0] + rnd() * size[1]; o.position.set(x, height(x, z) - .03, z); o.rotation.set(0, rnd() * 6.28, 0); o.scale.set(s, s, s); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); mesh.setColorAt(i++, colour(c)); }
  mesh.count = i; mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; scene.add(mesh);
}
const LINE = Math.hypot(pin[0] - line[0][0], pin[1] - line[0][1]);
const clear = (x, z) => ![fairway, collar, bunkerDeep, tee, path].some(m => sample(m, x, z) > .05), clump = (x, z) => Math.sin(x * .13 + 2) * Math.sin(z * .11) + Math.sin(x * .051 - z * .043);
tufts(16000, (x, z) => (!SKY || Math.hypot(x - line[0][0], z - line[0][1]) > 45) && clear(x, z) && sample(bank, x, z) < .03 && clump(x, z) > .75, [.35, .4], c => c.setHSL(.17 + rnd() * .07, .5, .36 + rnd() * .16), 9, .016);
tufts(5000, (x, z) => { const b = sample(bank, x, z); return b > .16 && b < .5 && clear(x, z) && clump(x * 1.7, z * 1.7) > .35; }, [.8, .9], c => c.setHSL(.15 + rnd() * .09, .45, .38 + rnd() * .16), 11, .02);
if (SKY) {
  const start = line[0], near = (x, z, a, b) => { const s = (x - start[0]) * fwd[0] + (z - start[1]) * fwd[1], o = Math.abs((x - start[0]) * -fwd[1] + (z - start[1]) * fwd[0]); return s > a && s < b && o < 26; };
  const rough = (x, z) => clear(x, z) && sample(bank, x, z) < .03 && sample(bunker, x, z) < .02;
  const pick = [[-22, 45], [LINE - 75, LINE + 25]];
  for (const [a, b] of pick) tufts(70000, (x, z) => near(x, z, a, b) && rough(x, z), [.09, .12], c => c.setHSL(.19 + rnd() * .08, .45, .24 + rnd() * .16), 12, .03, [a, b]);
}
// ---- Rovine romane: il perimetro è quello rilevato, la pianta interna e l'altezza dei muri sono illustrative
{
  const blocks = [], within = (p, r) => { let k = false; for (let i = 0; i < r.length - 1; i++) { const [ax, az] = r[i], [bx, bz] = r[i + 1]; if (az > p[1] !== bz > p[1] && p[0] < (bx - ax) * (p[1] - az) / (bz - az) + ax) k = !k; } return k; };
  for (const s of course.shapes.filter(v => v.kind === 'ruins')) {
    const ring = s.outer[0].map(xz), mx = ring.slice(1).reduce((a, p) => a + p[0], 0) / (ring.length - 1), mz = ring.slice(1).reduce((a, p) => a + p[1], 0) / (ring.length - 1), inner = ring.map(([x, z]) => [mx + (x - mx) * .86, mz + (z - mz) * .92]);
    const wall = (a, b, tall) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / .5)), ph = rnd() * 9; for (let i = 0; i < n; i++) { const k = (i + .5) / n, x = a[0] + (b[0] - a[0]) * k, z = a[1] + (b[1] - a[1]) * k, y = tall * (.55 + .4 * Math.sin(i * .33 + ph) + .22 * Math.sin(i * 1.3 + ph)) + (rnd() - .5) * .16; if (y > .18) blocks.push([x, z, l / n + .03, y, .62, -Math.atan2(b[1] - a[1], b[0] - a[0])]); } };
    for (let i = 0; i < inner.length - 1; i++) wall(inner[i], inner[i + 1], 1.5);
    const x0 = Math.min(...inner.map(p => p[0])), x1 = Math.max(...inner.map(p => p[0])), z0 = Math.min(...inner.map(p => p[1])), z1 = Math.max(...inner.map(p => p[1]));
    const cut = (a, b, tall) => { let from = null; for (let i = 0; i <= 80; i++) { const p = [a[0] + (b[0] - a[0]) * i / 80, a[1] + (b[1] - a[1]) * i / 80], ok = within(p, inner); if (ok && !from) from = p; if ((!ok || i === 80) && from) { wall(from, p, tall); from = null; } } };
    for (let z = z0 + 5; z < z1 - 2; z += 5.2 + rnd() * 2) cut([x0, z], [x1, z], .9 + rnd() * .7);
    cut([mx + 1.5, z0], [mx + 1.5, z1], 1.2);
    for (let i = 0; i < 260; i++) { const x = x0 + rnd() * (x1 - x0), z = z0 + rnd() * (z1 - z0), k = .16 + rnd() * .38; if (within([x, z], inner)) blocks.push([x, z, k * 1.5, k * .7, k, rnd() * 3.1]); }
  }
  if (blocks.length) {
    const m = new THREE.MeshStandardMaterial({color: 0xffffff, roughness: .95, envMapIntensity: .5});
    m.userData.extra = s => { s.fragmentShader = s.fragmentShader.replace('void main() {', NOISE + '\nvoid main() {').replace('#include <map_fragment>', `float row=floor(wp.y*9.),al=(wp.x+wp.z)*2.6+mod(row,2.)*.5;vec2 bf=vec2(fract(al),fract(wp.y*9.));
      float mor=max(step(bf.x,.07),step(bf.y,.16)),bv=h21(vec2(floor(al),row));vec3 br=mix(vec3(.4,.17,.085),vec3(.56,.36,.2),bv);br=mix(br,vec3(.46,.41,.31),step(.72,vn(wp.xz*.7+wp.y)));
      diffuseColor.rgb=mix(br,vec3(.44,.39,.3),mor*.8)*(.72+.5*fbm(wp.xz*3.+wp.y*4.));`); };
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0), lit(m), blocks.length), o = new THREE.Object3D();
    blocks.forEach(([x, z, l, y, w, a], i) => { o.position.set(x, height(x, z) - .1, z); o.rotation.set(0, a, 0); o.scale.set(l, y + .1, w); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); });
    mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; scene.add(mesh);
  }
}
// ---- Bandiera e battitori
const START0 = (() => { // se il punto calcolato cade fuori dal tee disegnato, la palla va al centro del tee piu' vicino
  const p = xz(teePoint(HOLES.find(h => h.nine === hole.nine && h.n === hole.n), 'gialli')); if (sample(tee, ...p) > .9 || !hole.tees.length) return p;
  const mid = hole.tees.map(r => { const q = r.map(xz).slice(1); return [q.reduce((a, v) => a + v[0], 0) / q.length, q.reduce((a, v) => a + v[1], 0) / q.length]; }).sort((a, b) => Math.hypot(a[0] - p[0], a[1] - p[1]) - Math.hypot(b[0] - p[0], b[1] - p[1]))[0];
  const far = Math.hypot(mid[0] - p[0], mid[1] - p[1]); console.log('tee spostato di', far.toFixed(1), 'm'); return far < 30 ? mid : p;
})(), flag = new THREE.Group(); let cloth;
{
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(.013, .013, 2.6, 12).translate(0, 1.3, 0), new THREE.MeshStandardMaterial({color: 0xffffff, roughness: .4, emissive: 0x555555}));
  const g = cloth = new THREE.PlaneGeometry(1.15, .72, 20, 8).translate(.575, 2.2, 0);
  pole.name = 'pole'; flag.add(pole, new THREE.Mesh(g, new THREE.MeshStandardMaterial({color: 0xff2018, side: THREE.DoubleSide, roughness: .7, emissive: 0x700c08}))); flag.children.forEach(m => { m.castShadow = true; }); flag.scale.setScalar(1.25); flag.position.set(pin[0], ground(...pin) - .06, pin[1]); scene.add(flag);
  for (const s of [-2.6, 2.6]) { const b = new THREE.Mesh(new THREE.SphereGeometry(.14, 20, 14), new THREE.MeshStandardMaterial({color: 0xffd21a, roughness: .35})), x = START0[0] - fwd[1] * s, z = START0[1] + fwd[0] * s; b.position.set(x, height(x, z) + .1, z); b.castShadow = true; scene.add(b); }
}
// ---- Riprese
const curve = new THREE.CatmullRomCurve3([...line.slice(0, -1), pin].map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal'), LEN = curve.getLength();
const at = s => { if (s < 0) return new THREE.Vector3(line[0][0] + fwd[0] * s, 0, line[0][1] + fwd[1] * s); return curve.getPointAt(Math.min(1, s / LEN)); };
const cam = new THREE.PerspectiveCamera(48, W / H, .3, 1500), ease = (t, a, b) => { const x = Math.max(0, Math.min(1, (t - a) / (b - a))); return x * x * (3 - 2 * x); };
/** Media di piu' istanti: la scia di una telecamera vera. */
window.shot = (t, dt) => {
  const out = window.mix ??= Object.assign(document.createElement('canvas'), {width: renderer.domElement.width, height: renderer.domElement.height}), c = out.getContext('2d');
  [-.09, .09].forEach((k, i) => { window.fly(Math.max(0, Math.min(1, t + k * dt))); c.globalAlpha = 1 / (i + 1); c.drawImage(renderer.domElement, 0, 0); }); return out.toDataURL('image/jpeg', .95);
};
/** t da 0 a 1 lungo tutta la giocata. */
window.fly = t => {
  aim(t); draw(cam);
};
// ---- La giocata: primo piano della palla, colpi lunghi, due putt, bunker rastrellato
const V = (x, y, z) => new THREE.Vector3(x, y, z), mine = HOLES.find(h => h.nine === hole.nine && h.n === hole.n), START = START0;
const strokes = playHole(mine, teePoint(mine, 'gialli'), DEFAULT_BAG).map(s => ({...s, a: xz(s.from), b: xz(s.to)}));
// Ultimo putt: s.roll secondi per arrivare al bordo, poi DROP secondi veri di caduta, mostrati quattro volte piu' lenti
const DROP = .36, BR = .0214, DEEP = .105;
/** Nei putt si guarda la palla, un po' verso la buca. */
function puttLook(p) { const d = V(pin[0] - p.x, 0, pin[1] - p.z), l = d.length() || 1; return p.clone().addScaledVector(d.divideScalar(l), Math.min(.42, l * .5)).setY(p.y + .05); }
/** Caduta nella buca: avanzamento oltre il centro (m) e altezza rispetto al prato. */
function fall(s) {
  const v = .7, hit = (.05 + CUP - BR) / v, x = s < hit ? -.05 + v * s : CUP - BR - Math.min(.022, .2 * (s - hit)), down = Math.sqrt(DEEP / 4.9), up = 9.8 * down * .4, one = 2 * up / 9.8, u2 = up * .35, two = 2 * u2 / 9.8;
  if (s < down) return [x, -4.9 * s * s]; s -= down; if (s < one) return [x, -DEEP + up * s - 4.9 * s * s]; s -= one; return [x, -DEEP + (s < two ? u2 * s - 4.9 * s * s : 0)];
}
strokes[0].a = START; let clockAt = 3.6;
for (const [i, s] of strokes.entries()) {
  s.dist = Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]); s.u = [(s.b[0] - s.a[0]) / s.dist, (s.b[1] - s.a[1]) / s.dist]; if (s.putt && s.dist < .15) s.u = strokes[i - 1].u;
  const next = strokes[i + 1]; s.t0 = clockAt; s.roll = Math.min(4.6, 1.5 + .42 * s.dist); if (s.putt) { // curva: la palla parte verso monte e scende verso la buca
    const w = [-s.u[1], s.u[0]], tilt = [.15, .35, .5, .65, .85].reduce((a, k) => { const x = s.a[0] + (s.b[0] - s.a[0]) * k, z = s.a[1] + (s.b[1] - s.a[1]) * k; return a + (ground(x + w[0] * .5, z + w[1] * .5) - ground(x - w[0] * .5, z - w[1] * .5)) / 5; }, 0);
    s.bend = Math.max(-.4, Math.min(.4, tilt * s.dist * (.5 + s.dist / 12)));
  }
  s.move = s.putt ? (next ? 1.7 + .33 * s.dist : s.roll + DROP * 4) : 2.1 + s.dist / 80; s.t1 = s.t0 + s.move; clockAt = s.t1 + (s.putt ? 1.7 : next?.putt ? 1.9 : 4.1);
  const side = s.putt ? .07 : .45, back = s.putt ? .42 : 4.2, x = s.a[0] - s.u[0] * back - s.u[1] * side, z = s.a[1] - s.u[1] * back + s.u[0] * side, reach = Math.min(s.dist, 60);
  s.eye = V(x, ground(...(s.putt ? s.a : [x, z])) + (s.putt ? .19 : 1.5), z); s.off = s.eye.clone().sub(V(s.a[0], ground(...s.a), s.a[1]));
  s.look = s.putt ? puttLook(V(s.a[0], ground(...s.a), s.a[1])) : V(s.a[0] + s.u[0] * reach, s.eye.y - .135 * (reach + back), s.a[1] + s.u[1] * reach); // sguardo un po' basso: la palla resta sopra le scritte
}
const last = strokes.at(-1), DUR = PLAY ? last.t1 + 6 : 13, FINALE = PLAY ? DUR - 4.4 : 9.4, end = {eye: V(0, 0, 0), look: V(0, 0, 0), bunker: null};
{ // ripresa finale: oltre il bunker piu' vicino alla bandiera, verso il green
  const mids = course.shapes.filter(s => s.kind === 'bunker' && hole.near.includes(s.id)).map(s => { const q = s.outer[0].map(xz).slice(1); return {r: q, x: q.reduce((a, p) => a + p[0], 0) / q.length, z: q.reduce((a, p) => a + p[1], 0) / q.length}; });
  const near = mids.map(m => ({m, d: Math.hypot(m.x - pin[0], m.z - pin[1])})).filter(q => q.d < 34).sort((a, b) => a.d - b.d)[0]; end.all = mids; end.bunker = near?.m ?? null;
  const d = near ? [(near.m.x - pin[0]) / near.d, (near.m.z - pin[1]) / near.d] : [-last.u[0] * .7 - last.u[1] * .7, -last.u[1] * .7 + last.u[0] * .7], far = near ? near.d + 11.5 : 24, x = pin[0] + d[0] * far, z = pin[1] + d[1] * far;
  end.eye.set(x, Math.max(0, height(x, z)) + 2.7, z); end.look.set(pin[0], height(...pin) + .9, pin[1]); if (near) end.look.lerp(V(near.m.x, height(near.m.x, near.m.z), near.m.z), .5);
}
/** Dov'e' la palla al secondo s, e se sta rotolando o volando. */
function ballAt(s) {
  const k0 = strokes.findLast(q => s >= q.t0) ?? strokes[0], k = Math.max(0, Math.min(1, (s - k0.t0) / k0.move)), last2 = k0 === last; let f, y = 0, x, z;
  if (last2) {
    const e = s - k0.t0, L = k0.dist, D = Math.max(.01, L - .05); let gone; if (e < k0.roll) { const q = Math.max(0, e / k0.roll), c = Math.min(.9, .175 * k0.roll / D); gone = D * ((2 - c) * q - (1 - c) * q * q); } else { const [far, deep] = fall((e - k0.roll) / 4); gone = L + far; y = deep; }
    f = gone / L;
  } else if (k0.putt) f = 1 - (1 - k) ** 2;
  else {
    const green = strokes[strokes.indexOf(k0) + 1]?.putt, carry = green ? .965 : .93, H = Math.min(27, 7 + k0.dist * .13);
    if (k < .7) { const u = k / .7; f = carry * (1.12 * u - .12 * u * u); y = 4 * H * u * (1 - u) * (.86 + .28 * u); }
    else { const v = Math.min(1, (k - .7) / .3); f = carry + (1 - carry) * (1 - (1 - v) ** 2); y = Math.abs(Math.sin(Math.PI * v * 3)) * (1 - v) ** 2.2 * (green ? .8 : 1.5); }
  }
  x = k0.a[0] + (k0.b[0] - k0.a[0]) * f; z = k0.a[1] + (k0.b[1] - k0.a[1]) * f; if (k0.bend && f < 1) { const o = 4 * k0.bend * f * (1 - f); x -= k0.u[1] * o; z += k0.u[0] * o; } const teed = k0 === strokes[0] ? .05 * (1 - Math.min(1, k * 30)) : 0;
  return {p: V(x, (last2 && y < 0 ? ground(...pin) : ground(x, z)) + y + teed, z), y, k, s: k0, f};
}
let working = null;
/** Primo piano della palla sul tee: posizione della camera e punto guardato. */
const teeShot = () => { const q = strokes[0], y = ground(...q.a); return {eye: V(q.a[0] - q.u[0] * .2 + q.u[1] * .035, y + .098, q.a[1] - q.u[1] * .2 - q.u[0] * .035), look: V(q.a[0], y + .072, q.a[1])}; };
/** Presentazione: palla sul tee, poi si sorvola la buca e si gira attorno al green. */
function tour(t0) {
  const s = clock.value = t0 * DUR, t = Math.max(0, (s - 2) / (DUR - 2)), go = ease(t, .07, .74), d = -9 + go * (LEN - (hole.rise ? 50 : 30) + 9), p = at(d), low = hole.rise ? ease(t, .46, .7) : 0, h = 1.9 + 17 * Math.sin(Math.PI * Math.min(1, go * 1.02)) ** 1.25 + 6 * go; // un green rialzato si legge solo ad altezza d'occhio
  const look = at(d + 62 + 40 * go), goal = V(pin[0], hole.rise ? 2 : 1.2, pin[1]); look.y = 1.5; look.lerp(V(pin[0], 1.2, pin[1]), ease(t, .5, .74));
  const orbit = ease(t, .72, 1) * (hole.rise ? .8 : 1.15), r = V(p.x - pin[0], 0, p.z - pin[1]).applyAxisAngle(V(0, 1, 0), orbit); if (hole.rise) r.multiplyScalar(1 - .12 * ease(t, .76, 1));
  cam.position.copy(orbit > 0 ? goal.add(r) : p); cam.position.y = h * (1 - low) + low * (1.75 + Math.max(0, height(cam.position.x, cam.position.z)) + 6.6 * ease(t, .76, .96));
  if (working) look.lerp(V(working.x, 0, working.z), .66 * ease(t, .76, .94)); // alla fine si vedono insieme green e bunker rastrellato
  const start = teeShot(), up = ease(s, 1.4, 3.4); cam.position.lerpVectors(start.eye, cam.position.clone(), up); look.lerpVectors(start.look, look.clone(), ease(s, 1.5, 3.2));
  const clipNear = up < .3 ? .05 : .3; if (Math.abs(cam.near - clipNear) > 1e-6) { cam.near = clipNear; cam.updateProjectionMatrix(); }
  cam.lookAt(look); flag.rotation.y = Math.sin(s * 1.6) * .22; sight.copy(look); alive(t0, t < .3 ? ballAt(0) : null);
}
function aim(t) {
  if (!PLAY) return tour(t);
  const s = clock.value = t * DUR, i = strokes.findLastIndex(q => s >= q.t0), now = strokes[Math.max(0, i)], next = strokes[i + 1], ball = ballAt(s); let look;
  if (i < 0) { // dal primo piano della palla alla posizione del giocatore
    const k = ease(s, 1.3, 3.1), c = V(now.a[0] - now.u[0] * .2 + now.u[1] * .035, height(...now.a) + .098, now.a[1] - now.u[1] * .2 - now.u[0] * .035);
    cam.position.lerpVectors(c, now.eye, k); cam.position.y = c.y + (now.eye.y - c.y) * k ** .8; look = ball.p.clone().setY(ball.p.y + .022).lerp(now.look, ease(s, 1.5, 3.1));
  } else if (now === last) { // la buca vista da vicino, dall'alto, finche' la palla e' sul fondo
    const rem = Math.max(0, now.dist * (1 - ball.f)), w = 1 - ease(rem, .1, Math.min(1.1, now.dist * .97)), hole3 = V(pin[0], ground(...pin), pin[1]), over = hole3.clone().add(V(-now.u[0] * .13 - now.u[1] * .13, .27, -now.u[1] * .13 + now.u[0] * .13)), k = ease(s, FINALE, FINALE + 2);
    const base = V(ball.p.x, ground(ball.p.x, ball.p.z), ball.p.z).lerp(hole3, 1 - ease(rem, 0, .3)); // la camera resta agganciata alla palla fino al bordo
    cam.position.copy(base).add(now.off.clone().lerp(over.sub(hole3), w)).lerp(end.eye, k); cam.position.y += 1.6 * Math.sin(Math.PI * k); look = puttLook(base).lerp(hole3.setY(hole3.y - .025), w).lerp(end.look, k);
  } else if (now.putt) { // rasoterra dietro la palla
    const w = ease(s, now.t0 + now.move * .5, now.t1 + .9); const a0 = Math.atan2(now.off.z, now.off.x), turn = Math.atan2(next.off.z, next.off.x) - a0, a = a0 + Math.atan2(Math.sin(turn), Math.cos(turn)) * w, far = Math.hypot(now.off.x, now.off.z) * (1 - w) + Math.hypot(next.off.x, next.off.z) * w; // gira attorno alla palla senza passarle sopra
    cam.position.copy(ball.p).add(V(Math.cos(a) * far, now.off.y * (1 - w) + next.off.y * w, Math.sin(a) * far)); look = puttLook(ball.p).lerp(ball.p.clone().setY(ball.p.y + .05), Math.sin(Math.PI * w));
  } else {
    const k = Math.min(1, (s - now.t0) / now.move), late = Math.min(1, (s - now.t0) / (now.move + .5)), w = ease(late, .13, 1);
    cam.position.lerpVectors(now.eye, next.eye, w);
    if (next.putt) { // si arriva dalla parte del putt girando attorno alla palla, senza passarle sopra
      const gx = next.a[0], gz = next.a[1], x0 = now.eye.x - gx, z0 = now.eye.z - gz, a0 = Math.atan2(z0, x0), d = Math.atan2(next.off.z, next.off.x) - a0, a = a0 + Math.atan2(Math.sin(d), Math.cos(d)) * ease(late, .3, 1), far = Math.hypot(x0, z0) * (1 - w) + Math.hypot(next.off.x, next.off.z) * w;
      cam.position.x = gx + Math.cos(a) * far; cam.position.z = gz + Math.sin(a) * far;
    }
    cam.position.y += Math.min(16, now.dist * .075) * Math.sin(Math.PI * w) ** 1.3; cam.position.y = Math.max(cam.position.y, height(cam.position.x, cam.position.z) + Math.min(1, .2 + (1 - w) * 9));
    const follow = ball.p.clone(), flat = Math.hypot(follow.x - cam.position.x, follow.z - cam.position.z); follow.y = Math.min(follow.y, cam.position.y + flat * .3);
    look = now.look.clone().lerp(follow, ease(k, 0, i ? .1 : .2)).lerp(next.look, ease(late, .72, 1));
    if (!next.putt) { // prima del colpo successivo la ripresa scende sulla palla, poi torna dal giocatore
      const c = ease(s, now.t1 + .2, now.t1 + 1.5) * (1 - ease(s, next.t0 - 1.3, next.t0 - .15)), g = V(next.a[0], ground(...next.a), next.a[1]);
      cam.position.lerp(g.clone().add(V(-next.u[0] * .27 - next.u[1] * .05, .105, -next.u[1] * .27 + next.u[0] * .05)), c); look.lerp(g.setY(g.y + .035), c);
    }
  }
  const clipNear = cam.position.distanceTo(ball.p) < 2.6 ? .05 : .3; if (Math.abs(cam.near - clipNear) > 1e-6) { cam.near = clipNear; cam.updateProjectionMatrix(); }
  { const putts = strokes.filter(q => q.putt), pull = putts.length > 1 ? ease(s, putts.at(-2).t1 + .1, putts.at(-2).t1 + 1.4) : ease(s, last.t0 - 1.4, last.t0 - .2); flag.position.y = ground(...pin) - .06 + 3.2 * pull * (1 - ease(s, FINALE + .3, FINALE + 1.6)); } // la bandiera viene tolta per l'ultimo putt e poi rimessa
  cam.lookAt(look);
  if (s < last.t1) { // la palla non esce in alto e non finisce sotto le scritte
    cam.updateMatrixWorld(); const v = ball.p.clone().applyMatrix4(cam.matrixWorldInverse.copy(cam.matrixWorld).invert()), up = Math.atan2(v.y, -v.z), top = .37, low = -.235; const yaw = Math.atan2(v.x, -v.z), wide = .36; if (v.z < 0 && Math.abs(yaw) > wide) cam.rotateOnWorldAxis(new THREE.Vector3(0, 1, 0), Math.sign(yaw) * wide - yaw); if (v.z < 0) cam.rotateX(up > top ? up - top : up < low ? up - low : 0);
  }
  flag.rotation.y = Math.sin(s * 1.6) * .22; sight.copy(look); alive(t, ball);
}
// ---- Cose che si muovono: palla, bandiera, fagiani, rastrello (illustrativi)
function newRake() {
  const g = new THREE.Group(), wood = new THREE.MeshStandardMaterial({color: 0xc98a3c, roughness: .6}), dark = new THREE.MeshStandardMaterial({color: 0x20262c, roughness: .5}), add = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.castShadow = true; g.add(m); };
  add(new THREE.CylinderGeometry(.022, .026, 1.9, 10).translate(0, .95, 0), wood); add(new THREE.CylinderGeometry(.03, .03, .3, 10).translate(0, 1.78, 0), dark); add(new THREE.BoxGeometry(.72, .05, .05), dark);
  for (let i = 0; i < 13; i++) add(new THREE.CylinderGeometry(.008, .004, .11, 6).translate(-.33 + i * .055, -.07, 0), dark); return g;
}
/** Fagiano: guarda verso +x. Il maschio e' ramato con testa verde e collare bianco, la femmina e' bruna. */
function newPheasant(male) {
  const g = new THREE.Group(), neck = new THREE.Group(), M3 = (c, o = {}) => new THREE.MeshStandardMaterial({color: c, roughness: .55, side: THREE.DoubleSide, ...o});
  const speck = (c1, c2) => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.fillStyle = c1; x.fillRect(0, 0, 128, 128); x.fillStyle = c2; for (let i = 0; i < 260; i++) { x.beginPath(); x.ellipse(rnd() * 128, rnd() * 128, 3, 1.5, rnd() * 3, 0, 7); x.fill(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return M3(0xffffff, {map: t}); };
  const body = male ? speck('#a8481a', '#2a1208') : speck('#a5855a', '#4a3520'), wing = male ? speck('#8a5a30', '#e0c088') : speck('#93744c', '#3c2a18'), head = male ? M3(0x0d4a3c, {metalness: .35, roughness: .3}) : body, add = (to, geo, mat) => { const m = new THREE.Mesh(geo, mat); m.castShadow = true; to.add(m); return m; };
  const ball = (r, sx, sy, sz) => new THREE.SphereGeometry(r, 20, 14).scale(sx, sy, sz);
  add(g, ball(.15, 1.55, 1, .95).rotateZ(.18).translate(0, .34, 0), body); for (const e of [-1, 1]) add(g, ball(.12, 1.5, .8, .3).rotateZ(.1).translate(-.03, .36, e * .125), wing);
  const tail = add(g, new THREE.ConeGeometry(.06, male ? .85 : .45, 8, 1).scale(1, 1, .5).rotateZ(Math.PI / 2 - .3).translate(male ? -.58 : -.4, male ? .45 : .4, 0), wing); tail.name = 'tail';
  neck.position.set(.17, .4, 0); g.add(neck);
  add(neck, new THREE.CylinderGeometry(.042, .085, .2, 12).rotateZ(-.4).translate(.04, .08, 0), male ? M3(0x7a3014) : body); if (male) add(neck, new THREE.CylinderGeometry(.052, .058, .03, 14).rotateZ(-.4).translate(.075, .155, 0), M3(0xf4f4ee));
  add(neck, ball(.055, 1.15, 1, .9).translate(.105, .215, 0), head); if (male) for (const e of [-1, 1]) add(neck, ball(.026, 1.2, 1, .5).translate(.125, .215, e * .045), M3(0xd01810));
  add(neck, new THREE.ConeGeometry(.018, .06, 8).rotateZ(-Math.PI / 2).translate(.19, .205, 0), M3(0xd8c890)); g.legs = [-1, 1].map(e => { const l = new THREE.Group(); l.position.set(0, .23, e * .05); add(l, new THREE.CylinderGeometry(.01, .01, .23, 6).translate(0, -.115, 0), M3(0x8a7860)); g.add(l); return l; });
  g.neck = neck; g.scale.setScalar(1.3); scene.add(g); return g;
}
// Quelli della Blu 2, in fondo al tee, li ha segnalati chi gioca sul campo; sulle altre buche ce n'e' uno.
const pheasants = (hole.nine === 'blu' && hole.n === 2 ? [[17, -3.4, true, 0], [19, -1.2, false, 2.2], [21.5, 2.6, false, 4], [24, -5.5, true, 1]] : [[19 + rnd() * 5, (rnd() < .5 ? -1 : 1) * (3 + rnd() * 2.5), true, rnd() * 6]]).map(([a, b, male, ph]) => ({g: newPheasant(male), a, b, ph, way: b > 0 ? -1 : 1}));
let worker = null;
// ---- Palla: 388 fossette scavate nella superficie; scritta e numero ridisegnati a mano guardando foto di palline vere
const near = new THREE.Group(); scene.add(near); window.near3d = near; // non si riflette nell'acqua
const ballMesh = (() => {
  // centri delle fossette: punti che si respingono fino a disporsi a nido d'ape
  const N = 388, c = Array.from({length: N}, (_, i) => { const y = 1 - 2 * (i + .5) / N, s = Math.sqrt(1 - y * y), a = i * 2.399963; return [s * Math.cos(a), y, s * Math.sin(a)]; });
  for (let k = 0; k < 160; k++) { const f = c.map(() => [0, 0, 0]); for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) { const d = [0, 1, 2].map(q => c[i][q] - c[j][q]), r2 = d[0] ** 2 + d[1] ** 2 + d[2] ** 2; if (r2 > .16) continue; const w = 1 / (r2 * r2); for (let q = 0; q < 3; q++) { f[i][q] += d[q] * w; f[j][q] -= d[q] * w; } }
    const top = Math.max(...f.map(v => Math.hypot(...v))), step = .03 * (1 - k / 170) / top; c.forEach((p, i) => { for (let q = 0; q < 3; q++) p[q] += f[i][q] * step; const l = Math.hypot(...p); for (let q = 0; q < 3; q++) p[q] /= l; }); }
  const g = new THREE.IcosahedronGeometry(1, 84), P = g.attributes.position, nor = new Float32Array(P.count * 3), uv = new Float32Array(P.count * 2), col = new Float32Array(P.count * 3), R = .0965, D = .0125;
  for (let i = 0; i < P.count; i++) {
    const v = [P.getX(i), P.getY(i), P.getZ(i)], l = Math.hypot(...v); for (let q = 0; q < 3; q++) v[q] /= l; let best = -1, m = null; for (const p of c) { const d = v[0] * p[0] + v[1] * p[1] + v[2] * p[2]; if (d > best) { best = d; m = p; } }
    const a = Math.acos(Math.min(1, best)), x = a / R; let h = 0, slope = 0; if (x < 1) { h = -D * (1 - x * x) ** 1.35; slope = D * 1.35 * (1 - x * x) ** .35 * 2 * x / R; }
    const out = v.map((q, k) => q * best - m[k]), ol = Math.hypot(...out) || 1, n = v.map((q, k) => q - slope * out[k] / ol), nl = Math.hypot(...n), k3 = Math.floor(i / 3) * 3, front = P.getZ(k3) + P.getZ(k3 + 1) + P.getZ(k3 + 2) >= 0 ? 1 : -1, shade = 1 + h / D * .1;
    nor.set(n.map(q => q / nl), i * 3); col.set([shade, shade, shade], i * 3); uv.set([.5 + front * v[0] * .5, .5 + v[1] * .5], i * 2); v.forEach((q, k) => { v[k] = q * (1 + h); }); P.array.set(v, i * 3);
  }
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const w = 2048, skin = Object.assign(document.createElement('canvas'), {width: w, height: w}), x = skin.getContext('2d'), k = w / 2 / 649; x.fillStyle = '#f7f8f6'; x.fillRect(0, 0, w, w); x.setTransform(k, 0, 0, k, w / 2 - 422 * k, w / 2 - 268 * k); x.lineCap = x.lineJoin = 'round';
  const pen = (d, colour, wide) => { x.strokeStyle = colour; x.lineWidth = wide; x.stroke(new Path2D(d)); };
  for (const d of ['M172 122 C130 138 98 120 114 100 C132 76 175 75 232 76 C300 78 345 86 384 64', 'M226 112 C190 170 152 262 95 257 C72 255 60 246 52 232', 'M186 230 C214 214 242 190 264 158 C246 192 222 236 256 229 C290 220 326 172 354 126 C330 172 300 226 336 227 C382 226 442 182 474 126 C494 90 466 80 444 106 C418 138 402 192 424 219 C444 243 482 220 502 204 C540 196 552 160 527 155 C500 153 488 200 508 222 C530 242 568 220 602 158 C584 192 572 236 606 235 C634 230 654 202 660 162 C668 194 694 234 652 237 C692 246 718 214 754 154 C730 200 704 246 740 250 C760 252 770 246 770 236', 'M322 145 L380 142', 'M720 172 L793 185']) pen(d, '#17181a', 17.5);
  x.fillStyle = '#17181a'; for (const [a, b] of [[284, 134], [612, 130]]) { x.beginPath(); x.arc(a, b, 12, 0, 7); x.fill(); }
  pen('M414 391 L449 391 L405 535', '#e8101c', 14); pen('M358 535 L443 536', '#e8101c', 13);
  const map = new THREE.CanvasTexture(skin); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 16;
  const m = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({map, vertexColors: true, roughness: .38, clearcoat: 1, clearcoatRoughness: .1, envMapIntensity: .8, fog: false})); m.castShadow = true; near.add(m); return m;
})(), BALL = .0214;
const peg = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [.0021, 0], [.0022, .034], [.0027, .041], [.0043, .0475], [.0059, .0515], [.0062, .0528], [.0056, .053], [.003, .0512], [0, .0505]].map(p => new THREE.Vector2(...p)), 40), new THREE.MeshPhysicalMaterial({color: 0xf0ebe0, roughness: .45, clearcoat: .4, side: THREE.DoubleSide})); peg.position.set(START[0], ground(...START) + .003, START[1]); near.add(peg);
const soft = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 2, 32, 32, 32); g.addColorStop(0, 'rgba(0,0,0,.75)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
const shade = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({map: soft, transparent: true, depthWrite: false})); near.add(shade);
// Buca scavata: terra in alto, bicchiere bianco sotto; il sole entra solo dove puo' davvero arrivare
const cup = (() => {
  const mat = new THREE.ShaderMaterial({side: THREE.DoubleSide, uniforms: {sun: {value: sunDir}}, vertexShader: 'varying vec3 lp;void main(){lp=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform vec3 sun;varying vec3 lp;${NOISE}void main(){float d=-lp.y;vec2 q=lp.xz+sun.xz*(d/sun.y);float lit=1.-smoothstep(${CUP - .004},${CUP + .001},length(q)),an=atan(lp.z,lp.x);
      vec3 earth=mix(vec3(.13,.085,.045),vec3(.24,.17,.09),vn(vec2(an*22.,d*420.)));earth=mix(earth,vec3(.1,.16,.04),1.-smoothstep(.002,.007,d+.004*vn(vec2(an*60.,1.))));
      float edge=smoothstep(.0225,.0235,d);vec3 c=mix(earth,vec3(.7,.71,.69),edge);c*=1.-.45*(smoothstep(.0225,.0235,d)-smoothstep(.0235,.029,d));
      if(d>${DEEP - .001}){float r=length(lp.xz);c=vec3(.62,.63,.61)*(1.-.5*smoothstep(.0,.0015,.0015-abs(r-.03)));}
      c*=mix(.62,.2,smoothstep(0.,${DEEP},d))+.5*lit;gl_FragColor=vec4(c,1.);}`});
  const g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.CylinderGeometry(CUP, CUP, DEEP, 96, 1, true).translate(0, -DEEP / 2, 0), mat), new THREE.Mesh(new THREE.CircleGeometry(CUP, 64).rotateX(-Math.PI / 2).translate(0, -DEEP, 0), mat)); g.position.set(pin[0], ground(...pin), pin[1]); scene.add(g); return g;
})();
// Fili d'erba veri attorno alla palla sul tee e alla buca, dove la camera sta a pochi centimetri
const lawns = []; // allontanandosi i fili si diradano e resta la trama del prato, senza bordi
function lawn([cx0, cz0], radius, count, tall, to = [cx0, cz0], green = false) {
  const tx = to[0] - cx0, tz = to[1] - cz0, tl = Math.hypot(tx, tz), share = tl * 2 / (tl * 2 + Math.PI * radius); // striscia arrotondata da un punto all'altro
  const g = new THREE.BufferGeometry(), pts = [], ns = [], cs = [], ix = []; [[0, 0, .5, .4], [.36, .05, .48, .66], [.66, .2, .4, .88], [.88, .46, .26, 1.05], [.97, .8, .02, 1.15]].forEach(([y, z, w, k], i) => { for (const s of [-1, 1]) { pts.push(s * w, y, z); ns.push(s * .35, 1, .2); cs.push(k, k, k * .95); } if (i) { const a = i * 2 - 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } });
  g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(ns, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cs, 3)); g.setIndex(ix);
  const mat = new THREE.MeshStandardMaterial({side: THREE.DoubleSide, vertexColors: true, roughness: .7, envMapIntensity: .6}); mat.customProgramCacheKey = () => 'lawn'; mat.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);'); };
  const m = new THREE.InstancedMesh(g, mat, count), o = new THREE.Object3D(), c = new THREE.Color();
  for (let i = 0; i < count; i++) { let a = rnd() * 6.283, d = radius * rnd() ** .8, bx = cx0, bz = cz0; if (tl) { const q = rnd(); if (rnd() < share) { a = Math.atan2(tz, tx) + (rnd() < .5 ? 1 : -1) * Math.PI / 2; bx += tx * q; bz += tz * q; } else if (q < .5) { bx = to[0]; bz = to[1]; } }
    const x = bx + Math.cos(a) * d, z = bz + Math.sin(a) * d, l = tall * (.6 + rnd() * .7) * (1 - .85 * (d / radius) ** 1.5); o.position.set(x, ground(x, z), z); o.rotation.set((rnd() - .5) * .7, rnd() * 6.283, (rnd() - .5) * .7); o.scale.set(tall * (.075 + rnd() * .06), l, l * (.5 + rnd() * .9)); o.updateMatrix(); if (Math.hypot(x - pin[0], z - pin[1]) < CUP + .002) o.matrix.makeScale(0, 0, 0); m.setMatrixAt(i, o.matrix); m.setColorAt(i, c.setRGB(.06, .145, .036).multiplyScalar(1.15 + rnd() * .7).lerp(new THREE.Color(.13, .17, .05), rnd() * .35).lerp(new THREE.Color(.13, .3, .062), Math.min(1, d / radius) ** (green ? .25 : .55) * .9)); if (green) { const s1 = x * fwd[0] + z * fwd[1], s2 = -x * fwd[1] + z * fwd[0], b = Math.sin((s1 * CUTS[0] + s2 * CUTS[1]) * 5.6); m.setColorAt(i, c.multiplyScalar(b > 0 ? 1.04 : .93)); } }
  m.receiveShadow = true; m.frustumCulled = false; near.add(m); lawns.push({m, count, at: V(to[0], ground(...to), to[1]), from: green ? 9 : .5, till: green ? 17 : 4.5});
}
lawn(START, 1.9, 240000, .021); if (PLAY) { for (const s of strokes.slice(1)) if (!s.putt) lawn(s.a, 1.5, 150000, .014); const p1 = strokes.find(s => s.putt); lawn(p1?.a ?? pin, 1.5, Math.round(Math.min(1.1, .45 + .06 * (p1?.dist ?? 6)) * 1e6), .0062, pin, true); }
const TRAIL = 72, tail = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({color: 0xffffff, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false}));
{ const idx = []; for (let i = 0; i < TRAIL - 1; i++) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } tail.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TRAIL * 6), 3)); tail.geometry.setIndex(idx); tail.frustumCulled = false; near.add(tail); }
function showBall(s, ball) {
  const d = ball.p.distanceTo(cam.position), size = ball.s === last && ball.y < 0 ? BALL : Math.max(BALL, d * .0055), rest = ball.s === strokes[0] && ball.k <= 0 ? .004 : .003, sunk = ball.s === last && ball.y < 0; ballMesh.position.copy(ball.p); ballMesh.position.y += size + rest * (sunk ? 0 : 1); ballMesh.material.color.setScalar((ball.s === last ? .74 : .9) * (sunk ? 1 + ball.y / DEEP * .3 : 1)); ballMesh.scale.setScalar(size); ballMesh.visible = true;
  const yaw = Math.atan2(ball.s.u[0], ball.s.u[1]); ballMesh.rotation.set(0, 0, 0); ballMesh.rotateY(yaw + Math.PI - .12); if (ball.k > 0 && ball.k < 1) ballMesh.rotateX(ball.f * ball.s.dist * (ball.s.putt ? 24 : 1.7));
  peg.visible = s < strokes[0].t0 + .1; const grow = 1 + Math.max(0, ball.y) * .2; shade.position.set(ball.p.x - sunDir.x * size * 1.1, ground(ball.p.x, ball.p.z) + .009, ball.p.z - sunDir.z * size * 1.1); shade.rotation.y = Math.atan2(-sunDir.z, sunDir.x); shade.scale.set(size * 4.2 * grow, 1, size * 2.7 * grow); shade.material.opacity = !sunk ? .8 / (1 + Math.max(0, ball.y) * .5) : 0;
  const from = ball.s.t0, till = from + ball.s.move * .7, a = tail.geometry.attributes.position; tail.visible = !ball.s.putt && s > from && s < till + 1;
  if (tail.visible) { const to = Math.min(s, till), least = .45 * d * ease(to - from, .45, 1); let begin = Math.max(from + .001, to - 1.1); while (begin < to - .05 && ballAt(begin).p.distanceTo(cam.position) < least) begin += .02; // la parte di scia che passa sopra la ripresa non si disegna
    const pts = Array.from({length: TRAIL}, (_, i) => { const p = ballAt(begin + (to - begin) * i / (TRAIL - 1)).p; p.y += BALL; return p; }), side = V(0, 0, 0), dirv = V(0, 0, 0);
    pts.forEach((p, i) => { dirv.subVectors(pts[Math.min(TRAIL - 1, i + 1)], pts[Math.max(0, i - 1)]); side.subVectors(cam.position, p); const w = Math.max(.006, side.length() * .0019) * (.35 + .65 * i / TRAIL); side.cross(dirv).normalize().multiplyScalar(w); a.setXYZ(i * 2, p.x + side.x, p.y + side.y, p.z + side.z); a.setXYZ(i * 2 + 1, p.x - side.x, p.y - side.y, p.z - side.z); }); a.needsUpdate = true; tail.material.opacity = .85 * (1 - ease(s, till + .1, till + 1)); }
}
function alive(t, ball) {
  for (const l of lawns) l.m.count = Math.max(1, Math.round(l.count * (1 - ease(cam.position.distanceTo(l.at), l.from, l.till))));
  const s = clock.value, p = cloth.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, x * (.17 * Math.sin(x * 5.2 - s * 9) + .06 * Math.sin(x * 9 + y * 3 - s * 14))); } p.needsUpdate = true; cloth.computeVertexNormals();
  const wx = -fwd[1], wz = fwd[0], thick = Math.max(.5, cam.position.distanceTo(flag.position) * .075); flag.getObjectByName('pole').scale.set(thick, 1, thick); if (ball) showBall(PLAY ? s : 0, ball); else ballMesh.visible = peg.visible = shade.visible = tail.visible = false;
  for (const f of pheasants) { // camminano, si fermano e beccano
    const u = s * .8 + f.ph, cyc = u % 3.2, walking = cyc < 1.9, gone = (Math.floor(u / 3.2) * 1.9 + Math.min(cyc, 1.9) - f.ph * .6) * .55, off = f.b + f.way * gone, x = line[0][0] + fwd[0] * f.a + wx * off, z = line[0][1] + fwd[1] * f.a + wz * off;
    f.g.position.set(x, height(x, z), z); f.g.rotation.y = Math.atan2(-wz * f.way, wx * f.way) + .25 * Math.sin(u * .9); f.g.neck.rotation.z = walking ? -.12 + .14 * Math.sin(s * 11 + f.ph) : -1.9 * ease(cyc, 1.95, 2.2) * (1 - ease(cyc, 2.95, 3.2)) + .18 * Math.sin(s * 16) * (cyc > 2.2 && cyc < 2.95); f.g.legs.forEach((l, i) => { l.rotation.z = walking ? Math.sin(s * 11 + f.ph + i * Math.PI) * .55 : 0; });
  }
  if (worker) { const k = ease(s, FINALE + .9, DUR - .5), d = k * rake.len.value, x = rake.a.value.x + rake.d.value.x * d, z = rake.a.value.y + rake.d.value.y * d; rake.k.value = d; worker.position.set(x, height(x, z) + .11 * worker.scale.x, z); worker.rotation.set(0, Math.atan2(rake.d.value.x, rake.d.value.y), 0); worker.rotateX(.78 + .05 * Math.sin(s * 5)); }
}
const sight = new THREE.Vector3(), none = new THREE.Matrix4().makeScale(0, 0, 0);
function clearView(on) { for (const s of stands) if (s.blocks) for (const m of s.meshes) { m.setMatrixAt(s.i, on ? none : s.matrix); m.instanceMatrix.needsUpdate = true; } }
{ // un rastrello accanto a ogni bunker; in quello piu' vicino alla ripresa finale il rastrello lavora
  const mids = end.all; let eye = end.eye, target = end.bunker && {m: end.bunker};
  if (!PLAY) { // nella presentazione lavora nel bunker meglio inquadrato alla fine
    aim(1); eye = cam.position.clone(); target = mids.filter(m => Math.hypot(m.x - pin[0], m.z - pin[1]) < 34).map(m => { const dx = pin[0] - eye.x, dz = pin[1] - eye.z, l = Math.hypot(dx, dz), a = ((m.x - eye.x) * dx + (m.z - eye.z) * dz) / l, o = Math.abs((m.x - eye.x) * dz - (m.z - eye.z) * dx) / l; return {m, bad: a < 4 ? 1e3 : o + a * .2}; }).filter(q => q.bad < 1e3).sort((a, b) => a.bad - b.bad)[0]; working = target?.m ?? null;
  }
  for (const m of mids) if (m !== target?.m) { const e = m.r[Math.floor(rnd() * m.r.length)], k = 1.12, x = m.x + (e[0] - m.x) * k, z = m.z + (e[1] - m.z) * k, g = newRake(); g.position.set(x, height(x, z) + .12, z); g.rotation.set(0, rnd() * 6, 0); g.rotateX(1.5); scene.add(g); }
  if (target) {
    const {m} = target, dx = pin[0] - eye.x, dz = pin[1] - eye.z, l = Math.hypot(dx, dz), sx = -dz / l, sz = dx / l, inside = u => sample(bunker, m.x + sx * u, m.z + sz * u) > .9; let a = 0, b = 0; while (a > -2.8 && inside(a - .5)) a -= .5; while (b < 2.2 && inside(b + .5)) b += .5;
    rake.a.value.set(m.x + sx * (a + .4), m.z + sz * (a + .4)); rake.d.value.set(sx, sz); rake.len.value = Math.max(1.5, (b - a) * .72); worker = newRake(); worker.scale.setScalar(1.45); scene.add(worker);
  }
}
for (let k = 0; k <= 420; k++) {
  aim(k / 420); const p = cam.position, dx = sight.x - p.x, dz = sight.z - p.z, l = Math.hypot(dx, dz), reach = Math.min(l, 45);
  for (const s of stands) { const a = Math.max(0, Math.min(reach, ((s.x - p.x) * dx + (s.z - p.z) * dz) / l)), off = Math.hypot(p.x + dx / l * a - s.x, p.z + dz / l * a - s.z), y = p.y + (sight.y - p.y) * a / l; if (off < s.h * .46 + 1.5 && y < s.h * 1.15) s.blocks = true; }
}
/** Dove si vede la palla sullo schermo (0-1) al secondo s. */
window.ballSpot = s => { aim(s / DUR); cam.updateMatrixWorld(); const v = ballMesh.position.clone().project(cam); return [+(v.x / 2 + .5).toFixed(3), +(.5 - v.y / 2).toFixed(3), v.z < 1]; };
window.hidden = stands.filter(s => s.blocks).length; clearView(true);
/** Vista esatta dall'alto, in metri, orientata tee in basso e green in alto. */
window.top3d = ({x, y, width, height: hh, w, h, from, to}) => {
  const a = xz(from), b = xz(to), d = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / d, (b[1] - a[1]) / d], r = [-u[1], u[0]];
  const mx = x + width / 2, my = -(y + hh / 2), px = a[0] + r[0] * mx + u[0] * my, pz = a[1] + r[1] * mx + u[1] * my;
  clearView(false); renderer.setPixelRatio(1); renderer.setSize(w, h); const c = new THREE.OrthographicCamera(-width / 2, width / 2, hh / 2, -hh / 2, 1, 900);
  c.up.set(u[0], 0, u[1]); c.position.set(px, 400, pz); c.lookAt(px, 0, pz); flag.visible = false; const e0 = renderer.toneMappingExposure; renderer.toneMappingExposure = 1.75; pool.material.uniforms.above.value = 1; draw(c); pool.material.uniforms.above.value = 0; renderer.toneMappingExposure = e0; clearView(true); flag.visible = true;
};
window.fly(+(q.get('t') ?? 0)); window.story = {dur: +DUR.toFixed(2), finale: +FINALE.toFixed(2), start: 2.6, rake: (() => { if (!worker) return false; aim(1); cam.updateMatrixWorld(); const v = worker.position.clone().project(cam); return v.z < 1 && Math.abs(v.x) < .9 && v.y < .9 && v.y > -.78 && worker.position.distanceTo(cam.position) < 45; })()}; if (PLAY) Object.assign(window.story, {strokes: strokes.map(s => ({putt: s.putt, club: s.club, metres: s.metres, t0: +s.t0.toFixed(2), t1: +s.t1.toFixed(2)}))}); window.ready = true;
if (q.has('play')) { const t0 = performance.now(); (function go(n) { window.fly(((n - t0) / 1000 / DUR) % 1); requestAnimationFrame(go); })(t0); }
/** Posizione della camera a ogni istante, per agganciare le scritte dell'app al terreno. */
window.track = (frames, step) => { const out = []; for (let i = 0; i < frames; i += step) { window.fly(i / (frames - 1)); const p = cam.position, k = cam.quaternion; out.push([p.x, p.y, p.z].map(v => +v.toFixed(2)).concat([k.x, k.y, k.z, k.w].map(v => +v.toFixed(5)))); } return out; };
