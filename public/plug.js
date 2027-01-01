/* ===== REAL INSTRUMENTS: listens to digital pianos, keyboards, drum kits and pad boxes plugged in by USB, as many as you like =====
   Used by the music studio (music.html). The instrument sends "this key, this hard" and nothing else: no sound comes down the cable.
   Works in Chrome and Edge on a computer, and Chrome on Android. Not on an iPhone or iPad.

   PADS is what most drum kits send for each pad. If a pad lights the wrong picture, "Teach my drums" on the page puts it right. */
export const PADS = {   // pad: the note numbers a drum kit sends for it
  kick: [35, 36], snare: [37, 38, 39, 40], hat: [22, 42, 44], open: [23, 26, 46], tom1: [48, 50], tom2: [45, 47], tom3: [41, 43, 58], crash: [49, 52, 55, 57], ride: [51, 53, 59]
};
export const PAD_NAMES = ['kick', 'snare', 'hat', 'open', 'tom1', 'tom2', 'tom3', 'crash', 'ride'];
const PLUG_RULES = {
  drumWords: /drum|mps|percussion|trigger|millenium/i,       // a device with one of these in its name is a drum kit
  pianoWords: /piano|keyboard|keys|dp-?\d/i,                 // and one of these is a piano
  drumChannel: 10,                                           // drum kits talk on channel 10
  twice: 0.03,                                               // seconds: two hits on one pad closer than this are one hit
  softest: 4,                                                // hits weaker than this (1 to 127) are ignored: a pad can feel its neighbour
  pedals: [64, 66, 67]                                       // a piano's three pedals: 64 right (sustain), 66 middle, 67 left (soft)
};
const get = k => { try { return JSON.parse(localStorage.getItem(k)) } catch { return null } }, put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch {} };

export function Plug({ hit, key, pedal, changed }) {
  /* hit(pad, strength 0-1, note, device)    a drum pad was hit
     key(note, strength 0-1, down, device)   a key went down or up
     pedal(number, down, device)             a piano pedal went down or up
     changed()                               something was plugged in, unplugged, or used for the first time */
  const P = { on: false, error: '', devices: [], taught: get('leons-world-drums') || {}, kinds: get('leons-world-plugs') || {}, last: null, teaching: null };
  P.can = !!navigator.requestMIDIAccess;
  const builtIn = {}; for (const p in PADS) for (const n of PADS[p]) builtIn[n] = p;
  P.padFor = n => P.taught[n] || builtIn[n] || null;
  const kindOf = d => P.kinds[d.name] || (PLUG_RULES.drumWords.test(d.name) ? 'drums' : PLUG_RULES.pianoWords.test(d.name) ? 'piano' : d.guess || '');
  let lastHit = {};
  function message(d, data, time) {
    const what = data[0] >> 4, channel = (data[0] & 15) + 1, note = data[1], force = data[2];
    if (what === 11 && data[0] < 0xf0 && PLUG_RULES.pedals.includes(note) && channel !== PLUG_RULES.drumChannel) { const on = force >= 64; d.ped = d.ped || {}; if (!!d.ped[note] === on) return; d.ped[note] = on; if (on) P.last = { name: d.name, kind: d.kind, channel, pedal: note, down: true }; if (pedal) pedal(note, on, d); return }
    if (data[0] >= 0xf0 || (what !== 9 && what !== 8)) return;      // the clock, knobs and everything else are left alone
    const down = what === 9 && force > 0, first = !d.used;
    if (!d.guess) d.guess = channel === PLUG_RULES.drumChannel ? 'drums' : 'piano';
    d.used = true; d.kind = kindOf(d); P.last = { name: d.name, kind: d.kind, channel, note, force, down };
    if (first && changed) changed();
    if (d.kind === 'drums') {
      if (!down || force < PLUG_RULES.softest) return;
      if (time - (lastHit[note] ?? -1e9) < PLUG_RULES.twice * 1000) return; lastHit[note] = time;
      if (P.teaching) { const t = P.teaching; if (t.seen.has(note)) return; t.seen.add(note); P.taught[note] = t.pads[t.at]; t.at++; if (t.at >= t.pads.length) { P.teaching = null; put('leons-world-drums', P.taught) } t.step(P.teaching ? t.pads[t.at] : null, note); return }
      hit(P.padFor(note), force / 127, note, d);
    } else { if (channel === PLUG_RULES.drumChannel) return;        // the piano's own rhythm machine is not somebody playing
      key(note, force / 127, down, d) }
  }
  function look(access) {
    const was = P.devices; P.devices = [];
    for (const input of access.inputs.values()) { if (input.state === 'disconnected' || /midi through/i.test(input.name || '')) continue;
      const d = was.find(o => o.id === input.id) || { id: input.id, name: input.name || 'USB', used: false, guess: '' }; d.kind = kindOf(d); input.onmidimessage = e => message(d, e.data, e.timeStamp || performance.now()); P.devices.push(d) }
    if (changed) changed();
  }
  P.connect = async () => {
    if (!P.can) { P.error = 'no'; changed && changed(); return false }
    try { const a = await navigator.requestMIDIAccess({ sysex: false }); P.on = true; P.error = ''; a.onstatechange = () => look(a); look(a); return true }
    catch { P.error = 'refused'; P.on = false; changed && changed(); return false }
  };
  P.auto = async () => {      // allowed before on this device? Then plug in by itself, with nothing to press
    if (!P.can || !navigator.permissions) return; try { const s = await navigator.permissions.query({ name: 'midi' }); if (s.state === 'granted') await P.connect() } catch {}
  };
  P.swap = d => { P.kinds[d.name] = d.kind === 'drums' ? 'piano' : 'drums'; put('leons-world-plugs', P.kinds); d.kind = kindOf(d); changed && changed() };
  P.teach = (pads, step) => { P.taught = {}; P.teaching = { pads, at: 0, seen: new Set(), step }; step(pads[0]) };
  P.skip = () => { const t = P.teaching; if (!t) return; t.at++; if (t.at >= t.pads.length) { P.teaching = null; put('leons-world-drums', P.taught) } t.step(P.teaching ? t.pads[t.at] : null) };
  P.stopTeach = () => { P.teaching = null; P.taught = get('leons-world-drums') || {} };
  P.forget = () => { P.taught = {}; put('leons-world-drums', {}) };
  return P;
}
