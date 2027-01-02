/* ===== The 3D toolbox shared by the 3D games (Dirt Bikes, Ice Run, Archery, Skydiving) =====
   It sets up the picture, the lights and the sounds, and has a few helpers for building things out of simple shapes.
   three-lite.js is a cut-down copy of three.js. */
import * as X from './three-lite.js';
export { X };
export const $ = i => document.getElementById(i);
export const clamp = (n, a, b) => Math.max(a, Math.min(b, n)), mix = (a, b, t) => a + (b - a) * clamp(t, 0, 1);
export const get = k => { try { return localStorage.getItem(k) } catch {} }, put = (k, v) => { try { localStorage.setItem(k, v) } catch {} };
export const lang = get('leons-world-lang') || ((navigator.language || 'en').toLowerCase().startsWith('fr') ? 'fr' : 'en');
export const V = (x, y, z) => new X.Vector3(x, y, z);

// ----- sounds -----
let ac; export let quiet = false; export const hush = q => { quiet = q };
export function wake() { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); ac.resume() } catch {} }
export function tone(type, f1, f2, d, vol = .15, wait = 0) { if (!ac || quiet) return; try { const t = ac.currentTime + wait, o = ac.createOscillator(), a = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(Math.max(1, f2), t + d); a.gain.setValueAtTime(vol, t); a.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(a).connect(ac.destination); o.start(t); o.stop(t + d) } catch {} }
export function noise(d, vol = .12, f = 900, wait = 0) { if (!ac || quiet) return; try { const n = Math.floor(ac.sampleRate * d), b = ac.createBuffer(1, n, ac.sampleRate), data = b.getChannelData(0); for (let i = 0; i < n; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / n); const s = ac.createBufferSource(), fl = ac.createBiquadFilter(), a = ac.createGain(); s.buffer = b; fl.type = 'lowpass'; fl.frequency.value = f; a.gain.value = vol; s.connect(fl).connect(a).connect(ac.destination); s.start(ac.currentTime + wait) } catch {} }
export const jingle = (notes, gap = .12, vol = .16) => notes.forEach((f, i) => tone('triangle', f, f, .25, vol, i * gap));
addEventListener('pointerdown', wake, true); addEventListener('keydown', wake, true);

// ----- the stage: picture, camera, sky and lights. Throws if the device has no 3D, so the page can offer the older game -----
const LEVELS = [2, 1.3, 1, .75];   // the picture gets lighter by itself on a slow tablet
export function stage({ sky = '#8fd0ff', fogNear = 60, fogFar = 420, fov = 62, far = 900, shadows = false, ground = '#63c85f' } = {}) {
  const R = new X.WebGLRenderer({ canvas: $('c'), antialias: true, powerPreference: 'high-performance' }), scene = new X.Scene(), cam = new X.PerspectiveCamera(fov, 1, .1, far);
  scene.background = new X.Color(sky); scene.fog = new X.Fog(sky, fogNear, fogFar); scene.add(cam);
  const hemi = new X.HemisphereLight('#ffffff', ground, 1.6), sun = new X.DirectionalLight('#fff4d6', 2.4); sun.position.set(30, 60, 20); scene.add(hemi, sun, sun.target);
  if (shadows) { R.shadowMap.enabled = true; R.shadowMap.type = X.PCFShadowMap; sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -.002; sun.shadow.normalBias = .03 }
  const st = { R, scene, cam, hemi, sun, lvl: 0, fov, tallFov: fov + 12 }; let slow = 0, frames = 0;
  st.fit = () => { R.setPixelRatio(Math.min(devicePixelRatio || 1, LEVELS[st.lvl])); R.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.fov = cam.aspect < .8 ? st.tallFov : st.fov; cam.updateProjectionMatrix() };
  st.pace = ms => { if (document.hidden) return; frames++; if (ms > 27) slow++; if (frames >= 90) { if (slow > 45 && st.lvl < LEVELS.length - 1) { st.lvl++; if (st.lvl === 2) sun.castShadow = false; st.fit() } frames = slow = 0 } };
  st.fit(); addEventListener('resize', st.fit); $('c').addEventListener('webglcontextlost', () => location.reload());
  return st;
}

// ----- building things -----
const mats = {};
export const mat = (col, flat) => mats[col + (flat ? 'f' : '')] || (mats[col + (flat ? 'f' : '')] = flat ? new X.MeshBasicMaterial({ color: col }) : new X.MeshLambertMaterial({ color: col }));
export function add(parent, geo, col, pos, rot, scale, shadow) {   // one shape: where, which way round, how big
  const m = new X.Mesh(geo, typeof col === 'string' ? mat(col) : col); if (pos) m.position.set(...pos); if (rot) m.rotation.set(...rot); if (scale) typeof scale === 'number' ? m.scale.setScalar(scale) : m.scale.set(...scale); if (shadow) m.castShadow = true; parent.add(m); return m;
}
export const G = { box: (w, h, d) => new X.BoxGeometry(w, h, d), ball: (r, n = 16) => new X.SphereGeometry(r, n, Math.max(8, n * .75 | 0)), tube: (r1, r2, h, n = 14) => new X.CylinderGeometry(r1, r2, h, n), cone: (r, h, n = 10) => new X.ConeGeometry(r, h, n), cap: (r, h) => new X.CapsuleGeometry(r, h, 6, 14), ring: (r, t, n = 24) => new X.TorusGeometry(r, t, 8, n), disc: (r, n = 24) => new X.CircleGeometry(r, n), flat: (w, h) => new X.PlaneGeometry(w, h) };
export function many(scene, geo, col, list, shadow) {   // lots of the same shape in one go: list of [x, y, z, size, turn, tall]
  const m = new X.InstancedMesh(geo, mat(col), list.length), d = new X.Object3D();
  list.forEach((p, i) => { d.position.set(p[0], p[1], p[2]); d.rotation.set(0, p[4] || 0, 0); d.scale.set(p[3] || 1, (p[5] || 1) * (p[3] || 1), p[3] || 1); d.updateMatrix(); m.setMatrixAt(i, d.matrix) }); m.instanceMatrix.needsUpdate = true; if (shadow) m.castShadow = true; m.frustumCulled = false; scene.add(m); return m;
}
export function ribbon(rows, colours) {   // a strip of ground. rows: [[left x,y,z], [right x,y,z]] one after the other; colours: one per row, or one for all
  const n = rows.length, pos = new Float32Array(n * 6), col = new Float32Array(n * 6), idx = [], c = new X.Color();
  rows.forEach((r, i) => { pos.set(r[0], i * 6); pos.set(r[1], i * 6 + 3); c.set(Array.isArray(colours) ? colours[i % colours.length] : colours); col.set([c.r, c.g, c.b, c.r, c.g, c.b], i * 6); if (i < n - 1) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2) } });
  const g = new X.BufferGeometry(); g.setAttribute('position', new X.BufferAttribute(pos, 3)); g.setAttribute('color', new X.BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new X.Mesh(g, new X.MeshLambertMaterial({ vertexColors: true, side: X.DoubleSide })); m.frustumCulled = false; return m;
}
export function sprinkle(scene, n, col = '#ffffff', size = .25) {   // little flying bits: dust, snow, confetti. Returns { burst(x, y, z, howMany, speed, colour), step(dt, gravity) }
  const p = new Float32Array(n * 3).fill(-999), c = new Float32Array(n * 3).fill(1), v = new Float32Array(n * 3), life = new Float32Array(n), g = new X.BufferGeometry(); let at = 0; const k = new X.Color();
  g.setAttribute('position', new X.BufferAttribute(p, 3)); g.setAttribute('color', new X.BufferAttribute(c, 3)); const m = new X.Points(g, new X.PointsMaterial({ size, vertexColors: true, sizeAttenuation: true })); m.frustumCulled = false; scene.add(m);
  return { burst(x, y, z, count, speed = 4, colour = col, up = 1) { k.set(colour); for (let i = 0; i < count; i++) { const j = at * 3; at = (at + 1) % n; p[j] = x; p[j + 1] = y; p[j + 2] = z; v[j] = (Math.random() - .5) * speed; v[j + 1] = Math.random() * speed * up; v[j + 2] = (Math.random() - .5) * speed; c[j] = k.r; c[j + 1] = k.g; c[j + 2] = k.b; life[j / 3] = .6 + Math.random() * .8 } },
    step(dt, grav = 6) { for (let i = 0; i < n; i++) { if (life[i] <= 0) continue; life[i] -= dt; const j = i * 3; v[j + 1] -= grav * dt; p[j] += v[j] * dt; p[j + 1] += v[j + 1] * dt; p[j + 2] += v[j + 2] * dt; if (life[i] <= 0) p[j + 1] = -999 } g.attributes.position.needsUpdate = g.attributes.color.needsUpdate = true } };
}
export function tree(list, x, y, z, s = 1) { list.push([x, y, z, s, Math.random() * 6]) }
export function forest(scene, list, snowy) {   // pine trees from a list made with tree()
  many(scene, G.tube(.18, .25, 1.2, 6), '#7a4a22', list.map(t => [t[0], t[1] + .6 * t[3], t[2], t[3]]));
  many(scene, G.cone(1.5, 3, 7), snowy ? '#2f7d4f' : '#1f8a4c', list.map(t => [t[0], t[1] + 2.4 * t[3], t[2], t[3], t[4]]));
  many(scene, G.cone(1.1, 2.4, 7), snowy ? '#eef6ff' : '#27a35c', list.map(t => [t[0], t[1] + 3.9 * t[3], t[2], t[3], t[4]]));
}
export function peaks(scene, list, rock = '#8aa0c8', cap = '#ffffff') {   // far mountains: [x, z, how wide, how tall]
  many(scene, G.cone(1, 1, 5), rock, list.map(p => [p[0], p[3] / 2 - 4 + (p[4] || 0), p[1], p[2], p[0], p[3] / p[2]]));
  many(scene, G.cone(1, 1, 5), cap, list.map(p => [p[0], p[3] * .82 - 4 + (p[4] || 0), p[1], p[2] * .36, p[0], p[3] * .36 / (p[2] * .36)]));
}

// ----- words that pop up on top of the picture. Needs <div id="words"></div> and the .w style -----
export function popWord(t, col = '#fff', big = 44, x = 50, y = 38) { const e = document.createElement('div'); e.className = 'w'; e.textContent = t; e.style.cssText = `left:${x}%;top:${y}%;--c:${col};--s:${Math.round(big * clamp(innerWidth / 620, .62, 1.15))}px`; $('words').append(e); setTimeout(() => e.remove(), 950) }
export const goHome = where => { location.href = where };
/* The look shared by the 3D games' menus and buttons */
export const STYLE = `
:root{color-scheme:light;--ink:#12275a;--sun:#ffd21f;--red:#c8102e;--blue:#1769e0;--orange:#ff7a1a;--show:"Lilita One",Impact,sans-serif}
*{box-sizing:border-box;min-width:0}
html,body{height:100%;margin:0;overflow:hidden;background:#38a8f0;color:var(--ink);font:700 17px/1.4 Nunito,system-ui,sans-serif;overscroll-behavior:none}
body{visibility:visible;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}
canvas#c{position:fixed;inset:0;width:100%;height:100%;display:block}
h1,h2{font-family:var(--show);font-weight:400;line-height:1.05;margin:0}
button{font:inherit;color:inherit;border:0;cursor:pointer;touch-action:manipulation}
button:focus-visible{outline:4px solid var(--sun);outline-offset:3px}
[hidden]{display:none!important}
#hud{position:fixed;inset:0;pointer-events:none}
#quit{position:fixed;top:10px;right:12px;background:#fff;border-radius:14px;height:44px;padding:0 14px;box-shadow:0 3px 0 #0003;font-weight:900}
#words{position:absolute;inset:0;overflow:hidden}
.w{position:absolute;transform:translate(-50%,-50%);font:400 var(--s) var(--show);color:var(--c);-webkit-text-stroke:calc(var(--s)/9) var(--ink);paint-order:stroke fill;white-space:nowrap;animation:pop .9s ease-out forwards}
@keyframes pop{0%{transform:translate(-50%,-50%) scale(.4) rotate(-8deg)}15%{transform:translate(-50%,-50%) scale(1.15) rotate(3deg)}30%{transform:translate(-50%,-50%) scale(1)}70%{opacity:1}100%{opacity:0;transform:translate(-50%,-110%) scale(1)}}
#mid{position:absolute;left:50%;top:42%;transform:translate(-50%,-50%);font:400 clamp(70px,20vw,170px)/1 var(--show);color:var(--sun);-webkit-text-stroke:12px var(--ink);paint-order:stroke fill;text-align:center;white-space:nowrap}
#say{position:absolute;left:50%;top:14%;transform:translateX(-50%);width:min(92vw,620px);text-align:center;font:400 clamp(22px,5.5vw,38px)/1.1 var(--show);color:#fff;-webkit-text-stroke:7px var(--ink);paint-order:stroke fill}
.chip{position:absolute;left:12px;top:10px;background:#12275ad9;color:#fff;border-radius:14px;padding:6px 12px;font:400 22px var(--show);display:grid;gap:0;min-width:92px}.chip small{font:900 13px Nunito,system-ui,sans-serif;opacity:.85}
.chip.two{top:74px}
#pad{position:fixed;inset:auto 0 max(12px,2vh);display:flex;gap:8px;padding:0 10px;justify-content:space-between;pointer-events:none}
#pad>div{display:flex;gap:8px}
#pad button{pointer-events:auto;touch-action:none;font:400 clamp(18px,4.6vw,24px)/1.05 var(--show);color:#fff;border-radius:22px;height:92px;width:clamp(78px,21vw,120px);box-shadow:0 6px 0 #0006;background:var(--ink)}
#pad button.act{background:var(--red);width:clamp(110px,30vw,170px)}
#pad button:active,#pad button.on{transform:translateY(5px);box-shadow:0 1px 0 #0006}
.panel{position:fixed;inset:0;display:grid;justify-items:center;align-items:end;padding:12px;overflow-y:auto;touch-action:pan-y}
.panel.mid{align-items:start;background:#0b1840b3}.panel.mid>.card{margin:auto 0}
.card{background:#fff;border-radius:26px;padding:16px 18px 18px;width:min(520px,100%);text-align:center;box-shadow:0 8px 0 #0004;display:grid;gap:10px}
.card p{margin:0}.card h1{font-size:clamp(30px,8vw,44px)}.card h2{font-size:23px}
.go{font:400 27px var(--show);background:var(--red);color:#fff;border-radius:18px;padding:8px 26px;box-shadow:0 5px 0 #7a0a1c;min-height:58px}
.go:active,.alt:active{transform:translateY(3px);box-shadow:none}
.alt{background:#e4eeff;border-radius:14px;min-height:46px;padding:6px 14px;font-weight:900}
.small{font-size:15px}.two{display:grid;grid-template-columns:1fr 1fr;gap:8px}.three{display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px}
.pill{justify-self:center;background:#12275a;color:#fff;border-radius:14px;padding:6px 14px}
.modes button{border-radius:16px;min-height:56px;background:#e4eeff;border:4px solid transparent;font-weight:900;padding:4px}.modes button[aria-pressed="true"]{background:var(--sun);border-color:var(--ink)}
#top{position:absolute;left:0;right:0;top:12px;text-align:center;pointer-events:none;color:#fff;font:400 clamp(34px,9vw,60px) var(--show);-webkit-text-stroke:9px var(--ink);paint-order:stroke fill}
#eBig{font:400 clamp(48px,14vw,76px)/1 var(--show);color:var(--red)}
@media (min-aspect-ratio:5/4){#menu{justify-items:end;align-items:center;padding-right:4vw}#menu .card{width:min(420px,44vw)}#top{right:46%;left:2%}}
@media (max-height:520px){#pad button{height:64px}.card{padding:10px 14px;gap:6px}#top{display:none}}
@media (prefers-reduced-motion:reduce){.w{animation:fade .9s forwards}@keyframes fade{70%{opacity:1}100%{opacity:0}}}
`;
export function dress() { const s = document.createElement('style'); s.textContent = STYLE; document.head.append(s) }
export function no3d(title, label, old) { for (const p of document.querySelectorAll('.panel')) p.hidden = true; $('no3d').hidden = false; $('nT').textContent = title; $('nGo').textContent = label; $('nGo').onclick = () => { location.href = old } }
