/* ===== THE BAND: every sound in the music studio, and the songs the band knows =====
   All the sounds are made by the browser. There are no recordings, so nothing has to be downloaded and nobody else owns them. */

/* ===== RULES: change a number, save, and the band changes ===== */
export const BAND_RULES = {
  most: 56,             // the most notes sounding at once. Past this the oldest one stops
  loud: 0.8,            // how loud everything is
  ahead: 0.14,          // seconds the band plans ahead. Bigger is safer on a slow tablet
  follow: 3,            // the band follows your notes once you have played this many in a bar
  drummerRests: 4,      // seconds the Yeti waits after your last real drum hit before he plays the drums again
  echo: 0.16            // how much the room echoes
};
/* The styles. beat: one letter or dot for each sixteenth of a bar. bass: 0 the chord's note, 5 its fifth, 8 the one above.
   chords: which chord of the key in each bar. key: the home note. minor: sad or serious; without it, happy */
export const STYLES = {
  rock:   { name: ['Rock', 'Rock'], col: '#e0162b', bpm: 118, key: 45, minor: true, chords: [0, 0, 5, 6, 0, 0, 3, 6],
            kick: 'x.....x.x.x.....', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.', bass: '0.0.0.0.0.0.5.8.', guitar: 'X...x.x.X...x...', keys: 'X...............', bell: '................', gSound: 'crunch', kSound: 'organ' },
  funk:   { name: ['Funk', 'Funk'], col: '#8b4be8', bpm: 102, key: 40, minor: true, chords: [0, 0, 3, 3, 0, 0, 5, 6],
            kick: 'x..x..x...x..x..', snare: '....x..x.x..x...', hat: 'xxxxxxxxxxxxxxxx', bass: '0..8..0...5.8.0.', guitar: '..x..xx...x..x..', keys: '....x.....x.....', bell: 'x...x...x...x...', gSound: 'pluck', kSound: 'epiano' },
  disco:  { name: ['Disco', 'Disco'], col: '#ff4fa3', bpm: 124, key: 45, minor: true, chords: [0, 5, 2, 6], swing: 0,
            kick: 'x...x...x...x...', snare: '....x.......x...', hat: '..x...x...x...x.', bass: '0.8.0.8.0.8.0.8.', guitar: '..x.x.x...x.x.x.', keys: 'X.......X.......', bell: '................', gSound: 'pluck', kSound: 'strings' },
  reggae: { name: ['Reggae', 'Reggae'], col: '#12a150', bpm: 78, key: 43, chords: [0, 3, 4, 3], swing: .18,
            kick: '........x.......', snare: '........x.......', hat: 'x.x.x.x.x.x.x.x.', bass: '0...0.5.....8.5.', guitar: '....x.......x...', keys: '..x...x...x...x.', bell: '....x...........', gSound: 'pluck', kSound: 'organ' },
  spooky: { name: ['Spooky', 'Hanté'], col: '#3b2a8c', bpm: 92, key: 38, minor: true, chords: [0, 5, 0, 6], 
            kick: 'x.......x..x....', snare: '............x...', hat: '....x.......x...', bass: '0.....0.5.......', guitar: 'x.....x.....x...', keys: 'x.x.x.x.x.x.x.x.', bell: '........x.......', gSound: 'pluck', kSound: 'musicbox' }
};
export const LEADS = ['piano', 'guitar', 'synth', 'trumpet', 'marimba', 'woof', 'drums'];   // what you can play with your fingers
/* ============================================================= */

const MAJOR = [0, 2, 4, 5, 7, 9, 11], MINOR = [0, 2, 3, 5, 7, 8, 10], FIVE = { major: [0, 2, 4, 7, 9], minor: [0, 3, 5, 7, 10] };
export const scaleOf = s => s.minor ? MINOR : MAJOR, fiveOf = s => s.minor ? FIVE.minor : FIVE.major;
export const chordNotes = (s, d) => { const sc = scaleOf(s); return [0, 2, 4].map(i => s.key + sc[(d + i) % 7] + 12 * Math.floor((d + i) / 7)) };
export const fits = (s, note) => scaleOf(s).includes(((note - s.key) % 12 + 12) % 12);           // is this piano key in the key of the song?
export const best = (s, note) => fiveOf(s).includes(((note - s.key) % 12 + 12) % 12);            // one of the five that always sound good
export const touchNote = (s, i) => { const f = fiveOf(s), base = s.key + 24; return base + f[i % 5] + 12 * Math.floor(i / 5) };   // the coloured bars: five good notes, over and over
const hz = n => 440 * Math.pow(2, (n - 69) / 12);

export let ac = null, out = null, tap = null, room = null;
let hiss = null; const strings = new Map();
export function wake() {
  if (!ac) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return; ac = new A({ latencyHint: 'interactive' });
    const press = ac.createDynamicsCompressor(); press.threshold.value = -20; press.ratio.value = 8; press.attack.value = .004; press.release.value = .16;
    out = ac.createGain(); out.gain.value = BAND_RULES.loud; const level = ac.createGain(); level.gain.value = .72; out.connect(press); press.connect(level); level.connect(ac.destination); tap = level;      // the last two stop a busy moment from crackling
    const n = ac.sampleRate * 1.3 | 0, b = ac.createBuffer(2, n, ac.sampleRate); for (const c of [0, 1]) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.2) }
    const con = ac.createConvolver(); con.buffer = b; room = ac.createGain(); room.gain.value = BAND_RULES.echo; room.connect(con); con.connect(out);
    hiss = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const h = hiss.getChannelData(0); for (let i = 0; i < h.length; i++) h[i] = Math.random() * 2 - 1 }
  if (ac.state !== 'running') ac.resume().catch(() => {});
}
/* Each note is built from a handful of pieces. They go in a bag, and the bag is thrown away when the note has finished.
   Without this the pieces pile up, the computer runs out of breath, and after half a minute the sound crackles and stops. */
let bag = null, bags = [], light = false, slowFor = 0, wasA = 0, wasP = 0, bus = null;   // bus: where the note being built goes. null: straight to the loudspeakers. The DJ decks give each deck its own
const N = n => { bag.bits.push(n); return n }, until = t => { bag.end = Math.max(bag.end, t) }, bin = b => { for (const n of b.bits) try { n.disconnect() } catch {} b.bits = [] };
function sweep() {
  if (!ac) return; const t = ac.currentTime, p = performance.now() / 1000; bags = bags.filter(b => b.end + .1 > t || (bin(b), false));
  if (ac.state === 'running' && p - wasP < 1 && !document.hidden) { slowFor = (t - wasA) < (p - wasP) * .9 ? slowFor + 1 : Math.max(0, slowFor - .25); if (slowFor >= 3 && !light) { light = true; room.disconnect(); console.warn('music: slow computer, lighter sound') } } wasA = t; wasP = p;   // the sound clock is falling behind: play fewer notes at once and leave out the echo
}
setInterval(sweep, 250);
export const load = () => ({ notes: bags.length, light });
function amp(t, v, a, d, pan = 0, wet = true) {      // a note's loudness: up quickly, then fading away
  const g = N(ac.createGain()); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0005, t + a + d);
  let end = g; bag.gains.push(g); if (pan && ac.createStereoPanner) { const p = N(ac.createStereoPanner()); p.pan.value = pan; g.connect(p); end = p } end.connect(bus || out); if (wet && !bus) end.connect(room); return g;
}
function osc(type, f, t, d, to, f2) { const o = N(ac.createOscillator()); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d); o.connect(to); o.start(t); o.stop(t + d + .05); until(t + d + .05); return o }
function air(t, d, to, type, f, q = .8) { const s = N(ac.createBufferSource()), l = N(ac.createBiquadFilter()); s.buffer = hiss; s.loop = true; l.type = type; l.frequency.value = f; l.Q.value = q; s.connect(l); l.connect(to); s.start(t, Math.random() * .5); s.stop(t + d + .05); until(t + d + .05); return l }
function low(f, to, q = .7) { const l = N(ac.createBiquadFilter()); l.type = 'lowpass'; l.frequency.value = f; l.Q.value = q; l.connect(to); return l }
function string(note, bright) {      // a plucked string, worked out once for each note and kept
  const k = note + (bright ? 'b' : 'd'); if (strings.has(k)) return strings.get(k);
  const sr = ac.sampleRate, n = sr * 1.8 | 0, b = ac.createBuffer(1, n, sr), d = b.getChannelData(0), len = Math.max(2, Math.round(sr / hz(note))), line = new Float32Array(len); let was = 0;
  for (let i = 0; i < len; i++) { const r = Math.random() * 2 - 1; line[i] = was = bright ? r : was * .6 + r * .4 }
  for (let i = 0, j = 0; i < n; i++) { const nx = (j + 1) % len, v = line[j]; d[i] = v; line[j] = (v + line[nx]) * .5 * .9965; j = nx }
  const fix = hz(note) * (len + .5) / sr, made = { b, fix }; strings.set(k, made); return made;
}
function pluck(t, note, v, d, to, bright) { const s = N(ac.createBufferSource()), m = string(note, bright); s.buffer = m.b; s.playbackRate.value = m.fix; s.connect(to); s.start(t); s.stop(t + d + .1); until(t + d + .1) }
let crunchCurve; function crunch(to) { const w = N(ac.createWaveShaper()); if (!crunchCurve) { crunchCurve = new Float32Array(1024); for (let i = 0; i < 1024; i++) { const x = i / 512 - 1; crunchCurve[i] = Math.tanh(x * 9) } } w.curve = crunchCurve; const l = low(2600, to); w.connect(l); return w }

const DRUMS = {
  kick: (t, v) => { const g = amp(t, 1.0 * v, .002, .26, 0, false); osc('sine', 150, t, .28, g, 42); const c = amp(t, .25 * v, .001, .02, 0, false); osc('triangle', 900, t, .02, c) },
  snare: (t, v) => { const g = amp(t, .55 * v, .001, .17, .05); air(t, .18, g, 'highpass', 1500); const b = amp(t, .45 * v, .001, .1, .05, false); osc('triangle', 210, t, .12, b, 150) },
  hat: (t, v) => { const g = amp(t, .2 * v, .001, .04, .25, false); air(t, .05, g, 'highpass', 8000) },
  open: (t, v) => { const g = amp(t, .2 * v, .001, .3, .25); air(t, .32, g, 'highpass', 7200) },
  tom1: (t, v) => { const g = amp(t, .7 * v, .002, .24, -.25); osc('sine', 230, t, .26, g, 150) },
  tom2: (t, v) => { const g = amp(t, .75 * v, .002, .28, 0); osc('sine', 175, t, .3, g, 110) },
  tom3: (t, v) => { const g = amp(t, .8 * v, .002, .34, .3); osc('sine', 125, t, .36, g, 74) },
  crash: (t, v) => { const g = amp(t, .34 * v, .001, 1.3, -.3); air(t, 1.35, g, 'highpass', 4200); const h = amp(t, .1 * v, .001, .8, -.3); air(t, .85, h, 'bandpass', 3100, 4) },
  ride: (t, v) => { const g = amp(t, .14 * v, .001, .5, .35); air(t, .55, g, 'bandpass', 6800, 2); const b = amp(t, .07 * v, .001, .5, .35); osc('square', 2640, t, .5, b) },
  bell: (t, v) => { const g = amp(t, .13 * v, .001, .14, .4); osc('square', 562, t, .15, g); osc('square', 845, t, .15, g) },
  shake: (t, v) => { const g = amp(t, .12 * v, .02, .05, -.2, false); air(t, .08, g, 'highpass', 6000) },
  stick: (t, v) => { const g = amp(t, .4 * v, .001, .04, 0); osc('square', 1900, t, .04, g, 1500) },
  bark: (t, v) => { woof(t, 57, v, .18) },
  horn: (t, v) => { const g = amp(t, .34 * v, .02, .75, 0), q = low(1700, g, 2); for (const f of [349, 440, 523]) { osc('sawtooth', f, t, .75, q); osc('sawtooth', f * 1.012, t, .75, q) } },
  laser: (t, v) => { const g = amp(t, .3 * v, .002, .3, .2); osc('sawtooth', 2400, t, .3, low(3200, g, 5), 140) },
  clap: (t, v) => { for (const w of [0, .012, .026]) { const g = amp(t + w, .5 * v, .001, w === .026 ? .16 : .02, -.1); air(t + w, .18, g, 'bandpass', 1300, 1.4) } },
  scratch: (t, v) => { const g = amp(t, .5 * v, .004, .11, 0, false), l = air(t, .12, g, 'bandpass', 700, 5); l.frequency.exponentialRampToValueAtTime(2600, t + .1) },
  scratch2: (t, v) => { const g = amp(t, .5 * v, .004, .11, 0, false), l = air(t, .12, g, 'bandpass', 2400, 5); l.frequency.exponentialRampToValueAtTime(600, t + .1) },
  siren: (t, v) => { const g = amp(t, .2 * v, .03, 1.1, -.2), o = osc('square', 620, t, 1.1, low(2200, g)); o.frequency.linearRampToValueAtTime(1180, t + .4); o.frequency.linearRampToValueAtTime(620, t + .8); o.frequency.linearRampToValueAtTime(1180, t + 1.1) }
};
function woof(t, note, v, d) { const f = hz(note), g = amp(t, .5 * v, .012, Math.min(.3, d + .08), 0), l = N(ac.createBiquadFilter()); l.type = 'bandpass'; l.Q.value = 1.6; l.frequency.setValueAtTime(600, t); l.frequency.linearRampToValueAtTime(1300, t + .06); l.frequency.linearRampToValueAtTime(500, t + .2); l.connect(g); const o = osc('sawtooth', f * .8, t, .28, l); o.frequency.linearRampToValueAtTime(f * 1.06, t + .05); o.frequency.linearRampToValueAtTime(f * .94, t + .25); const n = amp(t, .1 * v, .004, .08); air(t, .1, n, 'bandpass', 1200) }
const VOICES = {
  piano: (t, n, v, d) => { const l = Math.min(2.4, d + .5), g = amp(t, .34 * v, .003, l), f = hz(n), q = low(Math.min(9000, f * (3 + v * 5)), g); osc('triangle', f, t, l, q); const h = N(ac.createGain()); h.gain.value = .22; h.connect(q); osc('sine', f * 2.003, t, l, h); osc('sawtooth', f * .999, t, l, h) },
  guitar: (t, n, v, d) => { const g = amp(t, .2 * v, .002, Math.max(.35, Math.min(1.8, d + .5)), -.15); pluck(t, n, v, 1.7, crunch(g), true) },
  synth: (t, n, v, d) => { const l = Math.max(.25, d + .2), g = amp(t, .2 * v, .008, l, .1), f = hz(n), q = low(f * 2, g, 6); q.frequency.setValueAtTime(f * 7, t); q.frequency.exponentialRampToValueAtTime(f * 2, t + l); osc('sawtooth', f * 1.006, t, l, q); osc('sawtooth', f * .994, t, l, q); osc('square', f / 2, t, l, q) },
  trumpet: (t, n, v, d) => { const l = Math.max(.3, d + .12), g = amp(t, .24 * v, .035, l, .1), f = hz(n), q = low(f * 2, g, 1.5); q.frequency.linearRampToValueAtTime(f * 6, t + .07); const o = osc('sawtooth', f, t, l, q), w = N(ac.createOscillator()), wg = N(ac.createGain()); w.frequency.value = 5.6; wg.gain.setValueAtTime(0, t); wg.gain.linearRampToValueAtTime(f * .012, t + .3); w.connect(wg).connect(o.frequency); w.start(t); w.stop(t + l); until(t + l) },
  marimba: (t, n, v) => { const f = hz(n), g = amp(t, .5 * v, .001, .5, .1), h = amp(t, .12 * v, .001, .09, .1); osc('sine', f, t, .55, g); osc('sine', f * 4, t, .1, h) },
  woof: (t, n, v, d) => woof(t, n - 12, v * 1.2, d),
  bass: (t, n, v, d) => { const l = Math.min(.9, d + .1), g = amp(t, .5 * v, .004, l, 0, false), q = low(620, g, 2); osc('sawtooth', hz(n), t, l, q); const s = amp(t, .34 * v, .004, l, 0, false); osc('sine', hz(n), t, l, s) },
  crunch: (t, n, v, d) => { const g = amp(t, .095 * v, .003, Math.max(.16, d), -.35), c = crunch(g), h = N(ac.createGain()); h.gain.value = .5; h.connect(c); for (const k of [0, 7]) { osc('sawtooth', hz(n + k) * 1.002, t, Math.max(.2, d), h) } },
  pluck: (t, n, v, d) => { const g = amp(t, .2 * v, .002, Math.max(.09, Math.min(.5, d)), -.35); pluck(t, n, v, .5, g, true) },
  organ: (t, n, v, d) => { const g = amp(t, .07 * v, .01, d + .1, .35), f = hz(n); for (const k of [1, 2, 3]) osc('sine', f * k, t, d + .1, g) },
  epiano: (t, n, v, d) => { const g = amp(t, .13 * v, .003, d + .3, .35), f = hz(n); osc('sine', f, t, d + .3, g); const h = amp(t, .04 * v, .001, .2, .35); osc('sine', f * 7, t, .2, h) },
  strings: (t, n, v, d) => { const g = amp(t, .045 * v, .09, d + .3, .35), f = hz(n), q = low(2400, g); osc('sawtooth', f * 1.004, t, d + .4, q); osc('sawtooth', f * .996, t, d + .4, q) },
  musicbox: (t, n, v) => { const g = amp(t, .11 * v, .001, .8, .35), f = hz(n + 12); osc('sine', f, t, .8, g); const h = amp(t, .035 * v, .001, .3, .35); osc('sine', f * 3.01, t, .3, h) }
};
/* One sound. voice: a name from VOICES, or 'drum', where note is the name of the drum. to: leave it out, unless the sound goes through a deck of the DJ desk */
export function sound(voice, note, v = .8, d = .3, when = 0, to = null) {
  if (!ac) return null; const t = Math.max(ac.currentTime, when || 0); v = Math.max(.05, Math.min(1, v)); bag = { bits: [], gains: [], end: t }; bus = to;
  try { voice === 'drum' ? (DRUMS[note] || DRUMS.snare)(t, v) : (VOICES[voice] || VOICES.piano)(t, note, v, Math.max(.05, d)) } catch {}
  const mine = bag; bag = null; bus = null; bags.push(mine); while (bags.length > (light ? BAND_RULES.most / 2 : BAND_RULES.most)) bin(bags.shift());
  mine.stop = (fade = .12) => { const n = ac.currentTime; for (const g of mine.gains) try { g.gain.cancelScheduledValues(n); g.gain.setTargetAtTime(0, n, fade / 3) } catch {} mine.end = Math.min(mine.end, n + fade * 2) };   // let go of a key
  return mine;
}

// ----- the band itself: looks a little way ahead, and plays what is coming -----
export function Band(play) {
  /* play(part, voice, note, strength, length, when): called a moment before each note. part: drums, bass, guitar, keys or bell */
  const B = { on: false, style: 'rock', who: { drums: true, bass: true, guitar: true, keys: true, bell: true }, t0: 0, step: 0, chord: 0, energy: .3, drummer: -99, heard: [], timer: 0, bar: 0, followed: false };
  const S = () => STYLES[B.style]; B.s = S;
  B.six = () => 60 / S().bpm / 4; B.beat = (t = ac ? ac.currentTime : 0) => B.on ? (t - B.t0) / (B.six() * 4) : 0;
  B.start = (style = B.style, wait = .1) => { B.stop(); B.style = style; wake(); if (!ac) return; B.on = true; B.step = 0; B.bar = 0; B.heard = []; B.chord = S().chords[0]; B.t0 = ac.currentTime + wait; B.timer = setInterval(B.plan, 30); B.plan() };
  B.stop = () => { clearInterval(B.timer); B.on = false };
  B.hear = (note, t) => { B.heard.push([note, t]); B.energy = Math.min(1, B.energy + .07) };   // tell the band what you played, so it can follow
  B.drummed = t => { B.drummer = t; B.energy = Math.min(1, B.energy + .03) };
  function pickChord(t) {      // listen to your last bar and choose the chord that fits it best
    const len = B.six() * 16, st = S(), mine = B.heard.filter(h => h[1] > t - len); B.heard = B.heard.filter(h => h[1] > t - len * 2); const plan = st.chords[B.bar % st.chords.length]; B.followed = mine.length >= BAND_RULES.follow; if (!B.followed) return plan;
    let top = plan, most = -1; for (let d = 0; d < 7; d++) { if (d === (st.minor ? 1 : 6)) continue; const c = chordNotes(st, d).map(n => n % 12); let s = d === plan ? 1.2 : d === 0 ? .4 : 0; for (const [n, at] of mine) { const i = c.indexOf(n % 12); if (i >= 0) s += (i === 0 ? 1.3 : 1) * (at > t - len / 2 ? 1.2 : 1) } if (s > most) { most = s; top = d } } return top }
  B.plan = () => {
    if (!B.on || !ac) return; const now = ac.currentTime, until = now + BAND_RULES.ahead, six = B.six(); 
    if (B.t0 + B.step * six < now - .4) B.step = Math.ceil((now - B.t0) / six);      // the tablet fell asleep: carry on from here
    while (B.t0 + B.step * six < until) { const st = S(), i = B.step % 16, swing = i % 2 ? (st.swing || 0) * six : 0, t = B.t0 + B.step * six + swing, E = B.energy;
      if (i === 0) { B.bar = B.step / 16; B.chord = pickChord(t); B.energy = Math.max(.2, B.energy * .86) }
      const c = chordNotes(st, B.chord), last = B.bar % 4 === 3, human = now - B.drummer < BAND_RULES.drummerRests, acc = i % 4 === 0 ? 1 : .78;
      if (B.who.drums) { if (human) { if (i % 2 === 0) play('drums', 'drum', 'shake', acc, .1, t) }        // you are the drummer now: the Yeti only shakes a shaker
        else { if (last && i >= 12) play('drums', 'drum', ['snare', 'tom1', 'tom2', 'tom3'][i - 12], .9, .1, t);
          else { if (st.snare[i] === 'x') play('drums', 'drum', 'snare', acc * .95, .1, t); if (st.hat[i] === 'x') play('drums', 'drum', E > .6 && i % 8 === 6 ? 'open' : 'hat', acc * .8, .1, t) }
          if (st.kick[i] === 'x') play('drums', 'drum', 'kick', .95, .1, t); if (i === 0 && B.bar % 4 === 0 && B.bar) play('drums', 'drum', 'crash', .5 + E * .5, .1, t) } }
      if (B.who.bass && st.bass[i] !== '.') { const k = { 0: 0, 5: 7, 8: 12 }[st.bass[i]], root = c[0] - (c[0] > 47 ? 12 : 0), fifth = k === 7 ? c[2] - c[0] : k; play('bass', 'bass', root + fifth, .85 * acc, six * 1.7, t) }
      if (B.who.guitar && st.guitar[i] !== '.') { const long = st.guitar[i] === 'X'; if (st.gSound === 'crunch') play('guitar', 'crunch', c[0], .7 + E * .3, six * (long ? 3.4 : 1.2), t); else if (B.style === 'spooky') play('guitar', 'pluck', c[(B.step / 2 | 0) % 3] + 12, .8, .4, t); else c.forEach((n, j) => play('guitar', 'pluck', n + 12, .6 + E * .25, six * .9, t + j * .006)) }
      if (B.who.keys && st.keys[i] !== '.') { const long = st.keys[i] === 'X'; if (st.kSound === 'musicbox') play('keys', 'musicbox', c[[0, 1, 2, 1][(i / 2) % 4]] + 24, .8, .5, t); else c.forEach(n => play('keys', st.kSound, n + 12, .75, six * (long ? (st.keys.lastIndexOf('X') > 0 ? 7.5 : 15) : 1.4), t)) }
      if (B.who.bell && st.bell[i] === 'x') play('bell', 'drum', 'bell', .8 * acc, .1, t);
      if (B.who.bell && last && i === 15 && B.bar % 8 === 7) play('bell', 'drum', 'bark', 1, .2, t);
      B.step++ }
  };
  return B;
}
