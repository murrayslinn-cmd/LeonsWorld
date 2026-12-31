/* ===== HANDLEBARS: steer a game by turning a phone =====
   A phone knows which way is down. This file reads that and pretends to press the arrow keys and Space,
   so any game that works with a keyboard works with homemade handlebars too.
   It only does anything once Handlebars have been switched on, on the Handlebars page (bars.html).
   Not yet tried on a real phone: the numbers below are first guesses. */
const BARS_RULES = {
  turnOn: 0.26,     // how far you must turn before it counts (0.26 is about 15 degrees). Bigger = you must turn further
  turnOff: 0.16,    // how far back before it lets go. Must be smaller than turnOn
  smooth: 0.35,     // 0 to 1. Smaller = steadier but slower to react
  yank: 7,          // how hard a pull up is a JUMP. Bigger = you must pull harder
  yankWait: 450     // thousandths of a second before another jump counts
};
const BARS = (() => {
  const get = k => { try { return localStorage.getItem(k) } catch {} }, put = (k, v) => { try { localStorage.setItem(k, v) } catch {} };
  const apple = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);   // Apple phones count the other way round
  const st = { on: false, steer: 0, side: 0, jump: 0, seen: false };   // side: -1 left, 0 straight, 1 right. jump: the time of the last one
  let listeners = [], keys = true, pill = null, lastJump = -1e9;
  const wanted = () => get('leons-world-bars') === '1', flipped = () => get('leons-world-bars-flip') === '1';
  const key = (type, k) => { if (keys) dispatchEvent(new KeyboardEvent(type, { key: k, bubbles: true, cancelable: true })) };
  const tell = () => { for (const f of listeners) f(st) };
  function setSide(s) { if (s === st.side) return; if (st.side) key('keyup', st.side < 0 ? 'ArrowLeft' : 'ArrowRight'); st.side = s; if (s) key('keydown', s < 0 ? 'ArrowLeft' : 'ArrowRight') }
  function move(e) {
    const a = e.accelerationIncludingGravity; if (!a || a.x === null || a.y === null) return;
    st.seen = true;
    const turn = ((screen.orientation && screen.orientation.angle) || +window.orientation || 0) * Math.PI / 180, sign = apple ? -1 : 1;
    const sx = sign * (a.x * Math.cos(turn) - a.y * Math.sin(turn));   // how much of "up" points to the side of the screen
    let steer = Math.max(-1, Math.min(1, -sx / 9.81)); if (flipped()) steer = -steer;
    st.steer += (steer - st.steer) * BARS_RULES.smooth;
    const m = Math.abs(st.steer); setSide(m > BARS_RULES.turnOn ? Math.sign(st.steer) : m < BARS_RULES.turnOff ? 0 : st.side);
    const p = e.acceleration, pull = p && p.x !== null ? Math.hypot(p.x, p.y, p.z) : Math.abs(Math.hypot(a.x, a.y, a.z || 0) - 9.81), now = performance.now();
    if (pull > BARS_RULES.yank && now - lastJump > BARS_RULES.yankWait) { lastJump = now; st.jump = now; key('keydown', ' '); setTimeout(() => key('keyup', ' '), 120) }
    tell();
  }
  async function start() {   // must be called from a tap on Apple phones, which ask first
    if (st.on) return true;
    try { if (window.DeviceMotionEvent && DeviceMotionEvent.requestPermission && (await DeviceMotionEvent.requestPermission()) !== 'granted') return false } catch { return false }
    if (!window.DeviceMotionEvent) return false;
    addEventListener('devicemotion', move); st.on = true; put('leons-world-bars', '1'); awake(); draw(); tell(); return true;
  }
  // Nobody touches the screen while steering, so the phone would dim and lock itself mid-race. Ask it to stay awake while handlebars are on
  let lock = null;
  async function awake() { try { if (st.on && !lock && navigator.wakeLock && document.visibilityState === 'visible') { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null }) } } catch {} }
  document.addEventListener('visibilitychange', awake);   // the phone lets go of it whenever the page is hidden, so ask again when it comes back
  function stop(forget = true) { removeEventListener('devicemotion', move); setSide(0); if (lock) { try { lock.release() } catch {} lock = null } st.on = false; st.steer = 0; if (forget) put('leons-world-bars', '0'); draw(); tell() }
  // ----- the little sign that shows in a game while handlebars are on -----
  const W = { en: ['Handlebars on', 'Tap for handlebars', 'Switch off'], fr: ['Guidon activé', 'Touche pour le guidon', 'Éteindre'] }[(get('leons-world-lang') || navigator.language || 'en').toLowerCase().startsWith('fr') ? 'fr' : 'en'];
  function draw() {
    if (!pill) return; pill.hidden = !wanted() && !st.on; pill.textContent = st.on ? W[0] + '  ✕' : W[1]; pill.setAttribute('aria-label', st.on ? W[0] + '. ' + W[2] : W[1]);
  }
  function sign() {   // called by a game page: shows the sign, and starts by itself where the phone allows it
    if (pill || !wanted()) return;
    pill = document.createElement('button'); pill.type = 'button';
    pill.style.cssText = 'position:fixed;left:50%;top:6px;transform:translateX(-50%);z-index:50;min-height:44px;padding:0 14px;border:0;border-radius:22px;background:#12275a;color:#fff;font:900 15px Nunito,system-ui,sans-serif;box-shadow:0 3px 0 #0005;opacity:.92;cursor:pointer';
    pill.addEventListener('pointerdown', e => e.stopPropagation()); pill.onclick = () => { st.on ? stop() : start() };
    document.body.append(pill); draw();
    start();   // an Apple phone says no until the sign is tapped; the others start by themselves
  }
  return { state: st, start, stop, sign, wanted, flipped, flip: () => put('leons-world-bars-flip', flipped() ? '0' : '1'), listen: f => listeners.push(f), keys: on => { keys = on; if (!on) st.side = 0 }, feed: move };
})();
