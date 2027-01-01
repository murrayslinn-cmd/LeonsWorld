/* ===== THE DJ DECKS: two decks that play your songs, always in time with each other =====
   Used by the music studio (music.html). A deck plays a saved song, or one of the band's own beats, round and round.
   Nothing here is a recording: a song is a list of notes, so a deck can play it faster, slower or in another key, and each part can be switched off. */
import * as M from './band.js';
import { STYLES, sound, wake, chordNotes } from './band.js';

/* ===== RULES: change a number, save, and the decks change ===== */
export const DJ_RULES = {
  slowest: 70, fastest: 160,   // how slow and how fast the tempo buttons go, in beats a minute
  step: 2,                     // how much one press of a tempo button changes it
  roll: 0.5,                   // STUTTER repeats this much of a beat, over and over
  echo: 0.45,                  // how long ECHO goes on bouncing: 0 once, 0.8 for ages
  longest: 90,                 // the longest mix you can record, in seconds
  pads: ['horn', 'laser', 'clap', 'scratch', 'siren', 'bark']   // the six sound buttons. The names are sounds in band.js
};
/* ============================================================== */

export function Decks({ lang, songs, show, finish, note }) {
  /* songs()            the saved songs
     show(when, part, note, strength, voice)   tell the stage a note is coming, so the band and the lights move
     finish(song)       a recorded mix is ready to be named and kept
     note(words)        flash a few words on the screen */
  const fr = lang === 'fr', R = DJ_RULES, T = fr ? {
    pick: 'Choisis une chanson', mine: 'Tes chansons', beats: 'Les rythmes du groupe', beat: n => 'Rythme ' + n.toLowerCase(), none: 'Pas encore de chanson : enregistre-en une avec le groupe !', empty: 'Choisir…', back: 'Retour',
    stems: { drums: 'Batterie', bass: 'Basse', tune: 'Mélodie', me: 'Moi' }, filter: 'Filtre', echo: 'Écho', stutter: 'Bégaie', tempo: 'Tempo', rec: 'Enregistrer le mix', recOn: s => 'Arrêter ' + s + ' s', nothing: 'Lance une platine d\'abord !',
    pads: { horn: 'Klaxon', laser: 'Laser', clap: 'Clap', scratch: 'Scratch', siren: 'Sirène', bark: 'Ouaf' }, names: ['Le mix du Yéti', 'DJ Nox', 'Mix de la montagne', 'Boum boum mix', 'Le mix givré'], play: 'Lancer la platine ', stop: 'Arrêter la platine '
  } : {
    pick: 'Pick a song', mine: 'Your songs', beats: 'The band\'s beats', beat: n => n + ' beat', none: 'No songs yet: record one with the band!', empty: 'Pick…', back: 'Back',
    stems: { drums: 'Drums', bass: 'Bass', tune: 'Tune', me: 'Me' }, filter: 'Filter', echo: 'Echo', stutter: 'Stutter', tempo: 'Tempo', rec: 'Record the mix', recOn: s => 'Stop ' + s + ' s', nothing: 'Start a deck first!',
    pads: { horn: 'Horn', laser: 'Laser', clap: 'Clap', scratch: 'Scratch', siren: 'Siren', bark: 'Woof' }, names: ['Yeti Mix', 'DJ Nox', 'Mountain Mix', 'Boom Boom Mix', 'Frozen Mix'], play: 'Start deck ', stop: 'Stop deck '
  };
  const now = () => M.ac ? M.ac.currentTime : 0, clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; if (tag === 'button') e.type = 'button'; return e };
  const D = { on: false, bpm: 118, t0: 0, b0: 0, done: 0, roll: null, rec: null, tape: [], decks: [], timer: 0, x: .5, out: null };
  D.beat = (t = now()) => D.b0 + (t - D.t0) * D.bpm / 60; const timeAt = b => D.t0 + (b - D.b0) * 60 / D.bpm;

  // ----- what a deck can play -----
  function fromSong(s) { const q = s.bpm / 60000, st = STYLES[s.style] || STYLES.rock, len = Math.max(4, Math.round(s.len * s.bpm / 60 / 4) * 4);
    return { name: s.name, style: s.style in STYLES ? s.style : 'rock', bpm: s.bpm, key: st.key, len, ev: s.ev.map(e => ({ b: e[0] * q, part: e[1], voice: e[2], note: e[3], v: e[4] / 100, d: e[5] / 100 })).filter(e => e.b < len) } }
  function beatOf(k) {   // the band's own beat in one style, written out the way the band plays it
    const st = STYLES[k], ev = [], six = 60 / st.bpm / 4, add = (i, part, voice, n, v, d) => ev.push({ b: i / 4, part, voice, note: n, v, d });
    st.chords.forEach((ch, bar) => { const c = chordNotes(st, ch); for (let i = 0; i < 16; i++) { const at = bar * 16 + i, acc = i % 4 === 0 ? 1 : .78;
      if (st.kick[i] === 'x') add(at, 'drums', 'drum', 'kick', .95, .1); if (st.snare[i] === 'x') add(at, 'drums', 'drum', 'snare', acc * .95, .1); if (st.hat[i] === 'x') add(at, 'drums', 'drum', 'hat', acc * .8, .1); if (st.bell[i] === 'x') add(at, 'bell', 'drum', 'bell', .8 * acc, .1);
      if (st.bass[i] !== '.') { const j = { 0: 0, 5: 7, 8: 12 }[st.bass[i]], root = c[0] - (c[0] > 47 ? 12 : 0); add(at, 'bass', 'bass', root + (j === 7 ? c[2] - c[0] : j), .85 * acc, six * 1.7) }
      if (st.guitar[i] !== '.') { const long = st.guitar[i] === 'X'; if (st.gSound === 'crunch') add(at, 'guitar', 'crunch', c[0], .8, six * (long ? 3.4 : 1.2)); else c.forEach(n => add(at, 'guitar', 'pluck', n + 12, .7, six * .9)) }
      if (st.keys[i] !== '.') { const long = st.keys[i] === 'X'; if (st.kSound === 'musicbox') add(at, 'keys', 'musicbox', c[[0, 1, 2, 1][(i / 2 | 0) % 4]] + 24, .8, .5); else c.forEach(n => add(at, 'keys', st.kSound, n + 12, .75, six * (long ? 7.5 : 1.4))) } } });
    return { name: T.beat(st.name[fr ? 1 : 0]), style: k, bpm: st.bpm, key: st.key, len: st.chords.length * 4, ev } }

  // ----- the wires: each deck has its own filter and its own side of the crossfader -----
  function wire() { if (D.out) return; const ac = M.ac; D.out = ac.createGain(); D.out.connect(M.out); D.send = ac.createGain(); D.send.gain.value = 0; D.delay = ac.createDelay(1.5); D.fb = ac.createGain(); D.fb.gain.value = R.echo; D.out.connect(D.send); D.send.connect(D.delay); D.delay.connect(D.fb); D.fb.connect(D.delay); D.delay.connect(M.out);
    for (const k of D.decks) { k.inp = ac.createGain(); k.lp = ac.createBiquadFilter(); k.lp.type = 'lowpass'; k.lp.frequency.value = 20000; k.hp = ac.createBiquadFilter(); k.hp.type = 'highpass'; k.hp.frequency.value = 20; k.fade = ac.createGain(); k.inp.connect(k.lp); k.lp.connect(k.hp); k.hp.connect(k.fade); k.fade.connect(D.out) } }
  function fades() { const lv = [Math.min(1, 2 * (1 - D.x)), Math.min(1, 2 * D.x)]; D.decks.forEach((k, i) => { k.level = lv[i]; if (k.fade) k.fade.gain.setTargetAtTime(lv[i], now(), .02) }) }   /* in the middle both decks are at full */
  function filter(k, v) { k.filt = v; if (!k.lp) return; k.lp.frequency.setTargetAtTime(v < 0 ? 180 * Math.pow(110, 1 + v) : 20000, now(), .03); k.hp.frequency.setTargetAtTime(v > 0 ? 20 * Math.pow(150, v) : 20, now(), .03) }
  function setBpm(n) { n = clamp(Math.round(n), R.slowest, R.fastest); const t = now(), b = D.beat(t); D.bpm = n; D.t0 = t; D.b0 = b; if (D.delay) D.delay.delayTime.setTargetAtTime(60 / n * .75, t, .05); draw() }

  // ----- playing: a moment before each note is due, play it -----
  function spans(b0, b1) {   // while STUTTER is held, the same little bit of the beat is read again and again
    if (D.roll === null) return [[b0, b1, b0]]; const r = R.roll, out = []; let b = b0;
    while (b < b1 - 1e-9) { const n = Math.floor((b - D.roll) / r), end = Math.min(b1, D.roll + (n + 1) * r), v = D.roll - r + (b - D.roll - n * r); out.push([v, v + end - b, b]); b = end } return out }
  const group = e => /^[TPD]$/.test(e.part) ? 'me' : e.part === 'drums' || e.part === 'bell' ? 'drums' : e.part === 'bass' ? 'bass' : 'tune';
  function play(k, e, at) { if (!k.stems[group(e)] || k.scr) return; const n = e.voice === 'drum' ? e.note : e.note + k.shift, d = e.d * k.track.bpm / D.bpm;
    sound(e.voice, n, e.v, d, at, k.inp); if (k.level > .2) show(at, e.part, n, e.v * k.level, e.voice); if (D.rec && at >= D.rec.from && k.level > .08) D.tape.push([at, e.part, e.voice, n, e.v * k.level, d]) }
  function tick() { if (!D.on || !M.ac) return; const t = now(), b1 = D.beat(t + M.BAND_RULES.ahead), b0 = Math.max(D.done, D.beat(t - .4)); D.done = b1; if (b1 <= b0) return;
    for (const [v0, v1, r0] of spans(b0, b1)) for (const k of D.decks) { if (!k.on || !k.track) continue; const len = k.track.len, p0 = v0 - k.origin, p1 = v1 - k.origin; if (p1 <= 0) continue; const a = Math.max(0, p0);
      for (let n = Math.floor(a / len); n * len < p1; n++) for (const e of k.track.ev) { const p = n * len + e.b; if (p >= a && p < p1) play(k, e, timeAt(r0 + p - p0)) } }
    if (D.rec) { if (t - D.rec.from > R.longest) stopRec(); else if ((t * 2 | 0) !== D.rec.shown) { D.rec.shown = t * 2 | 0; draw() } } }
  function load(k, track) { k.track = track; k.on = false; const ref = D.decks[0].track || D.decks[1].track; for (const o of D.decks) if (o.track) o.shift = o.track === ref ? 0 : ((ref.key - o.track.key) % 12 + 18) % 12 - 6;   /* the second deck is moved into the key of the first, so they sound good together */
    if (!D.decks.some(o => o.on)) setBpm(track.bpm); draw() }
  function toggle(k) { if (!k.track) return choose(k); wake(); k.on = !k.on; if (k.on) { if (D.decks.some(o => o !== k && o.on)) k.origin = Math.ceil(D.beat() / 4 + .02) * 4; else { D.t0 = now() + .08; D.b0 = 0; D.done = 0; k.origin = 0 } }   /* a deck always comes in on a bar line of the other one */
    draw() }
  function pad(name) { wake(); sound('drum', name, 1, .3, 0, D.out); show(now(), 'T', name, 1, 'drum'); if (D.rec && now() >= D.rec.from) D.tape.push([now(), 'T', 'drum', name, 1, .3]) }
  function hold(what, on) { if (what === 'echo') { if (D.send) D.send.gain.setTargetAtTime(on ? .75 : 0, now(), .02) } else D.roll = on ? Math.floor(D.beat() / R.roll) * R.roll : null; ui[what].classList.toggle('on', on) }

  // ----- recording a mix: it becomes a song like any other, so it can have a video too -----
  function startRec() { if (!D.decks.some(k => k.on)) return note(T.nothing); D.tape = []; D.rec = { from: timeAt(Math.ceil(D.beat() / 4 - .01) * 4), shown: 0 }; draw() }
  function stopRec() { const r = D.rec, end = now(); D.rec = null; draw(); if (!r) return; const list = D.tape.filter(e => e[0] < end); D.tape = []; if (!list.length || end - r.from < 1.5) return note(T.nothing);
    const k = D.decks.find(o => o.on && o.track) || D.decks.find(o => o.track);
    finish({ name: T.names[Math.random() * T.names.length | 0], style: k.track.style, bpm: Math.round(D.bpm), len: +(end - r.from).toFixed(2), made: Date.now(), human: list.filter(e => /^[TPD]$/.test(e[1])).length, mix: true,
      ev: list.map(e => [Math.max(0, Math.round((e[0] - r.from) * 1000)), e[1], e[2], e[3], Math.round(e[4] * 100), Math.round(e[5] * 100)]).sort((p, q) => p[0] - q[0]) }) }

  // ----- the desk on the screen -----
  const css = el('style'); css.textContent = `
#dj{position:fixed;inset:auto 0 0;z-index:2;display:grid;grid-template-columns:1fr minmax(210px,290px) 1fr;gap:8px;padding:8px 8px max(8px,env(safe-area-inset-bottom));background:linear-gradient(#120c2c00,#120c2ce6 22%);align-items:end;touch-action:manipulation}
#dj .dk,#dj .md{background:#12275aee;border-radius:18px;padding:8px;display:grid;gap:6px;justify-items:center}
#dj button{min-height:40px;border-radius:12px;background:#ffffffe8;color:var(--ink);font-weight:900;font-size:14px;padding:2px 8px;border:3px solid transparent}
#dj button[aria-pressed="true"]{background:var(--sun);border-color:#fff}#dj button[aria-pressed="false"]{opacity:.6}
#dj .nm{width:100%;background:var(--c,#1769e0);color:#fff;font:400 18px var(--show);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;opacity:1!important}
#dj .plat{width:clamp(84px,19vh,150px);aspect-ratio:1;touch-action:none;cursor:grab;border-radius:50%}
#dj .r{display:flex;gap:5px;flex-wrap:wrap;justify-content:center;width:100%}#dj .r button{flex:1 1 0;min-width:50px}
#dj .pl{background:#12a150;color:#fff;font-size:18px;opacity:1!important;flex:0 0 56px!important}#dj .pl[aria-pressed="true"]{background:#e0162b;border-color:transparent}
#dj input[type=range]{width:100%;accent-color:#ffd21f;height:26px;margin:0}
#dj .pads{display:grid;grid-template-columns:repeat(3,1fr);gap:5px;width:100%}#dj .pads button{background:#8b2fc9;color:#fff}
#dj .fx button{background:#0fa3a3;color:#fff;touch-action:none}#dj .fx button.on{background:var(--sun);color:var(--ink)}
#dj .bpm b{color:#fff;font:400 20px var(--show);min-width:96px;text-align:center;align-self:center}#dj .bpm button{flex:0 0 46px;font-size:20px}
#dj .xf{display:flex;gap:6px;align-items:center;width:100%;color:#fff;font:400 18px var(--show)}
#dj .rec{width:100%}#dj .rec.on{background:#e0162b;color:#fff}#dj .rec::before{content:"";display:inline-block;width:12px;height:12px;border-radius:50%;background:#e0162b;margin-right:7px}#dj .rec.on::before{background:#fff;border-radius:3px}
#dj .lb{color:#cfd8f5;font-weight:900;font-size:12px;display:flex;gap:6px;align-items:center;width:100%}
#djPick .list{display:grid;gap:6px;max-height:52vh;overflow-y:auto;touch-action:pan-y}#djPick .list button{min-height:46px;border-radius:14px;background:#eef3ff;font-weight:900;text-align:left;padding:4px 12px}#djPick .list button small{display:block;opacity:.7}#djPick h2{font-size:20px;margin:6px 0 0;text-align:left}
@media (max-width:700px){#dj{grid-template-columns:1fr 1fr;gap:6px}#dj .md{grid-column:1/3;grid-row:2;grid-template-columns:1fr 1fr;align-items:center}#dj .plat{width:clamp(60px,12vh,104px)}#dj button{font-size:12px;min-height:36px}#dj .dk .r{display:grid;grid-template-columns:1fr 1fr}#dj .dk .pl{grid-column:1/3}#dj .dk .r button{min-width:0;padding:2px 3px}#dj .bpm{flex-wrap:nowrap}#dj .bpm b{min-width:0;font-size:17px}}
@media (max-height:480px){#dj .plat{display:none}#dj button{min-height:30px}#dj .dk,#dj .md{padding:5px;gap:4px}#dj .dk .r{display:grid;grid-template-columns:repeat(4,1fr)}#dj .dk .pl{grid-column:1/5}#dj .dk .r button{min-width:0;padding:2px 2px;font-size:11px}}`;
  document.head.append(css);
  const root = el('div'); root.id = 'dj'; root.hidden = true; const pick = el('div', 'panel mid'), card = el('div', 'card'); pick.id = 'djPick'; pick.hidden = true; pick.append(card); const ui = {};
  function mkDeck(i) { const k = { i, track: null, on: false, origin: 0, shift: 0, level: 1, filt: 0, ang: 0, scr: null, stems: { drums: true, bass: true, tune: true, me: true }, ui: {} }, box = el('div', 'dk'), u = k.ui;
    u.name = el('button', 'nm'); u.name.onclick = () => choose(k); u.plat = el('canvas', 'plat'); u.plat.width = u.plat.height = 220; const row = el('div', 'r'); u.play = el('button', 'pl'); u.play.onclick = () => { toggle(k); u.play.blur() }; row.append(u.play);
    u.stems = {}; for (const g of Object.keys(k.stems)) { const b = el('button', '', T.stems[g]); b.onclick = () => { k.stems[g] = !k.stems[g]; b.blur(); draw() }; u.stems[g] = b; row.append(b) }
    const fl = el('label', 'lb', T.filter); u.filt = el('input'); u.filt.type = 'range'; u.filt.min = -100; u.filt.max = 100; u.filt.value = 0; u.filt.setAttribute('aria-label', T.filter + ' ' + 'AB'[i]); u.filt.oninput = () => { let v = u.filt.value / 100; if (Math.abs(v) < .1) v = 0; filter(k, v) }; u.filt.onchange = () => { if (Math.abs(u.filt.value) < 10) u.filt.value = 0 }; fl.append(u.filt);
    box.append(u.name, u.plat, row, fl);
    const ang = e => { const r = u.plat.getBoundingClientRect(); return Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2) };
    u.plat.addEventListener('pointerdown', e => { e.preventDefault(); wake(); try { u.plat.setPointerCapture(e.pointerId) } catch {} k.scr = { a: ang(e), acc: 0, t: 0 }; if (k.inp) k.inp.gain.setTargetAtTime(0, now(), .01) });
    u.plat.addEventListener('pointermove', e => { const q = k.scr; if (!q) return; const a = ang(e); let da = a - q.a; if (da > Math.PI) da -= 2 * Math.PI; if (da < -Math.PI) da += 2 * Math.PI; q.a = a; k.ang += da; q.acc += da; const t = performance.now(); if (Math.abs(q.acc) > .22 && t - q.t > 60) { pad(q.acc > 0 ? 'scratch' : 'scratch2'); q.acc = 0; q.t = t } });
    for (const n of ['pointerup', 'pointercancel']) u.plat.addEventListener(n, () => { if (!k.scr) return; k.scr = null; if (k.inp) k.inp.gain.setTargetAtTime(1, now(), .01) });
    D.decks.push(k); return box }
  const a = mkDeck(0), mid = el('div', 'md'), b = mkDeck(1);
  const bpm = el('div', 'r bpm'), slow = el('button', '', '−'), fast = el('button', '', '+'); ui.bpm = el('b'); slow.setAttribute('aria-label', T.tempo + ' −'); fast.setAttribute('aria-label', T.tempo + ' +'); slow.onclick = () => setBpm(D.bpm - R.step); fast.onclick = () => setBpm(D.bpm + R.step); bpm.append(slow, ui.bpm, fast);
  const fx = el('div', 'r fx'); for (const w of ['echo', 'stutter']) { const q = ui[w] = el('button', '', T[w]); q.addEventListener('pointerdown', e => { e.preventDefault(); wake(); hold(w, true) }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) q.addEventListener(n, () => hold(w, false)); fx.append(q) }
  const pads = el('div', 'pads'); R.pads.forEach(n => { const q = el('button', '', T.pads[n] || n); q.addEventListener('pointerdown', e => { e.preventDefault(); pad(n) }); q.onclick = e => { if (!e.detail) pad(n) }; pads.append(q) });   /* a keyboard or controller press has no pointer, so it comes as a click */
  const xf = el('div', 'xf'); ui.x = el('input'); ui.x.type = 'range'; ui.x.min = 0; ui.x.max = 100; ui.x.value = 50; ui.x.setAttribute('aria-label', 'A ↔ B'); ui.x.oninput = () => { D.x = ui.x.value / 100; fades() }; xf.append(el('span', '', 'A'), ui.x, el('span', '', 'B'));
  ui.rec = el('button', 'rec'); ui.rec.onclick = () => { ui.rec.blur(); D.rec ? stopRec() : startRec() };
  const left = el('div'), right = el('div'); left.style.cssText = right.style.cssText = 'display:grid;gap:6px;width:100%'; left.append(bpm, fx, xf); right.append(pads, ui.rec); mid.append(left, right); root.append(a, mid, b); document.body.append(root, pick);
  function choose(k) { const mine = songs().map(fromSong), list = el('div', 'list'), row = t => { const q = el('button', '', t.name), s = el('small', '', STYLES[t.style].name[fr ? 1 : 0] + ' · ' + t.bpm); q.append(s); q.onclick = () => { pick.hidden = true; load(k, t) }; return q };
    const h1 = el('h1', '', T.pick + ' ' + 'AB'[k.i]), back = el('button', 'alt', T.back); back.onclick = () => { pick.hidden = true };
    const h2 = el('h2', '', T.mine), h3 = el('h2', '', T.beats); list.append(h2, ...(mine.length ? mine.map(row) : [el('p', '', T.none)]), h3, ...Object.keys(STYLES).map(s => row(beatOf(s)))); card.replaceChildren(h1, list, back); pick.hidden = false }
  function draw() { ui.bpm.textContent = D.bpm + ' BPM'; ui.rec.classList.toggle('on', !!D.rec); ui.rec.textContent = D.rec ? T.recOn(Math.max(0, Math.floor(now() - D.rec.from))) : T.rec;
    for (const k of D.decks) { const u = k.ui; u.name.textContent = 'AB'[k.i] + ' · ' + (k.track ? k.track.name : T.empty); u.name.style.setProperty('--c', k.track ? STYLES[k.track.style].col : '#1769e0'); u.play.textContent = k.on ? '■' : '▶'; u.play.setAttribute('aria-pressed', k.on); u.play.setAttribute('aria-label', (k.on ? T.stop : T.play) + 'AB'[k.i]); for (const g in u.stems) u.stems[g].setAttribute('aria-pressed', k.stems[g]) } }
  function platter(k) { const c = k.ui.plat, x = c.getContext('2d'), w = c.width, r = w / 2; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, w, w); x.translate(r, r); x.rotate(k.ang); x.fillStyle = '#0c0c14'; x.beginPath(); x.arc(0, 0, r - 2, 0, 7); x.fill(); x.strokeStyle = '#2a2a3a'; x.lineWidth = 2; for (const q of [.88, .76, .64, .52]) { x.beginPath(); x.arc(0, 0, r * q, 0, 7); x.stroke() }
    x.fillStyle = k.track ? STYLES[k.track.style].col : '#565b70'; x.beginPath(); x.arc(0, 0, r * .4, 0, 7); x.fill(); x.fillStyle = '#fff'; x.fillRect(-3, -r * .4, 6, r * .3); x.fillStyle = '#0c0c14'; x.beginPath(); x.arc(0, 0, 6, 0, 7); x.fill(); x.fillStyle = '#ffffff30'; x.fillRect(-2, -r + 6, 4, r * .42) }

  // ----- keys, for a keyboard or a game controller -----
  const held = {};
  addEventListener('keydown', e => { if (!D.on || !pick.hidden || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return; const c = e.code, btn = document.activeElement?.tagName === 'BUTTON' && e.isTrusted && /^(Space|Enter)$/.test(c); if (btn) return;
    if (/^Digit[1-6]$/.test(c)) pad(R.pads[c[5] - 1]); else if (c === 'KeyQ' || c === 'Space') toggle(D.decks[0]); else if (c === 'KeyP' || c === 'ShiftLeft') toggle(D.decks[1]); else if (c === 'Enter') pad(R.pads[0]);
    else if (c === 'ArrowLeft' || c === 'ArrowRight') { D.x = clamp(D.x + (c === 'ArrowLeft' ? -.125 : .125), 0, 1); ui.x.value = D.x * 100; fades() } else if (c === 'ArrowUp' || c === 'ArrowDown') setBpm(D.bpm + (c === 'ArrowUp' ? R.step : -R.step));
    else if (c === 'KeyE' || c === 'KeyS') { const w = c === 'KeyE' ? 'echo' : 'stutter'; held[c] = w; hold(w, true) } else return; e.preventDefault() });
  addEventListener('keyup', e => { const w = held[e.code]; if (w) { delete held[e.code]; hold(w, false) } });

  D.open = () => { wake(); if (!M.ac) return; wire(); D.on = true; D.roll = null; D.rec = null; D.t0 = now(); D.b0 = 0; D.done = 0; root.hidden = false; const mine = songs(); if (!D.decks[0].track) load(D.decks[0], mine[0] ? fromSong(mine[0]) : beatOf('rock')); if (!D.decks[1].track) load(D.decks[1], beatOf(mine[0] ? mine[0].style in STYLES ? mine[0].style : 'rock' : 'funk')); fades(); for (const k of D.decks) filter(k, k.filt); clearInterval(D.timer); D.timer = setInterval(tick, 30); draw() };
  D.close = () => { if (!D.on) return; D.on = false; clearInterval(D.timer); D.rec = null; D.roll = null; for (const k of D.decks) { k.on = false; k.scr = null; if (k.inp) k.inp.gain.value = 1 } if (D.send) D.send.gain.value = 0; for (const w of ['echo', 'stutter']) ui[w].classList.remove('on'); root.hidden = true; pick.hidden = true };
  D.step = dt => { for (const k of D.decks) { if (k.on && !k.scr) k.ang += dt * D.bpm / 60 * Math.PI; platter(k) } };
  D.toggle = toggle; D.load = load; D.pad = pad; D.hold = hold; D.beatOf = beatOf; D.fromSong = fromSong; D.setBpm = setBpm; D.startRec = startRec; D.stopRec = stopRec; D.filter = filter;
  return D;
}
