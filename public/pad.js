/* ===== GAME CONTROLLERS: play Léon's World with an Xbox, PlayStation, Switch Pro or other USB or Bluetooth controller =====
   Every page loads this file. It reads the controller and then does what a keyboard, a mouse or a finger would do,
   so the games themselves did not have to change.

   In a menu:   stick or D-pad moves the yellow box from button to button.  A chooses.  B goes back.
   In a game:   stick or D-pad are the arrow keys.  A is Space (jump, fire, pull).  X or B is the second button.  START stops the game.
   Anywhere:    the RIGHT stick moves a pointing hand, and A presses with it. Hold A and move to drag.
   In games played by pointing (chess, darts, the card games...) the left stick moves the hand too.

   Not yet tried with a real controller: the numbers below are first guesses. */
const PAD_RULES = {
  dead: 0.28,        // how far a stick must move before it counts (0 to 1). Bigger = you must push further
  press: 0.55,       // how far the left stick must move to count as an arrow key
  hand: 900,         // how fast the pointing hand moves, in screen dots a second
  repeat: 0.38,      // seconds before the yellow box starts moving by itself when you hold the stick
  again: 0.14,       // then it moves this often
  handHides: 4       // seconds before the pointing hand hides when you stop using it
};
(() => {
  if (window.__pad || !navigator.getGamepads) return;
  const R = PAD_RULES, PID = 4477, top = parent === window, page = location.pathname.split('/').pop().replace(/\.html$/, '') || 'index';
  const POINTING = /^(chess|draughts|four|times|target|sudoku|cards|ships|darts|cafe|slowmo|chain|shout|bars)$/.test(page);   // games you play by pointing
  const fr = (() => { try { return (localStorage.getItem('leons-world-lang') || navigator.language || 'en').toLowerCase().startsWith('fr') } catch { return false } })();
  const WORDS = fr ? { hello: 'Manette prête ! Stick : bouger. A : choisir. B : retour. Stick droit : la main qui pointe.' } : { hello: 'Controller ready! Stick: move. A: choose. B: back. Right stick: the pointing hand.' };
  const $ = i => document.getElementById(i), seen = e => !!e && !e.hidden && e.getClientRects().length > 0;
  const st = { using: false, was: {}, hold: {}, keys: {}, hx: innerWidth / 2, hy: innerHeight / 2, handT: -99, down: null, navT: 0, navDir: '', ready: false, said: false, sleeping: true };
  window.__pad = st;

  // ----- a pretend pointer does not really "capture", so stop the browser complaining when a game asks it to -----
  for (const n of ['setPointerCapture', 'releasePointerCapture']) { const real = Element.prototype[n]; Element.prototype[n] = function (id) { if (id === PID) return; return real.call(this, id) } }

  // ----- the yellow box and the pointing hand -----
  let box, hand, toast;
  function furniture() {
    if (box || !document.body) return; const mk = css => { const d = document.createElement('div'); d.setAttribute('aria-hidden', 'true'); d.style.cssText = 'position:fixed;pointer-events:none;z-index:2147483000;display:none;' + css; document.body.append(d); return d };
    box = mk('border:5px solid #ffd21f;border-radius:16px;box-shadow:0 0 0 3px #12275a,0 0 18px 4px #ffd21fcc;transition:left .08s,top .08s,width .08s,height .08s');
    hand = mk('width:36px;height:36px;margin:-18px 0 0 -18px;border-radius:50%;border:5px solid #ffd21f;box-shadow:0 0 0 3px #12275a,inset 0 0 0 3px #12275a;background:#ffffff55');
    hand.innerHTML = '<div style="position:absolute;left:50%;top:50%;width:8px;height:8px;margin:-4px 0 0 -4px;border-radius:50%;background:#12275a"></div>';
    toast = mk('left:50%;bottom:16px;transform:translateX(-50%);max-width:min(560px,92vw);background:#12275a;color:#fff;border:3px solid #ffd21f;border-radius:16px;padding:10px 16px;font:900 16px/1.3 Nunito,system-ui,sans-serif;text-align:center');
  }
  function say(t) { furniture(); if (!toast) return; toast.textContent = t; toast.style.display = 'block'; clearTimeout(say.t); say.t = setTimeout(() => { toast.style.display = 'none' }, 6000) }

  // ----- who is listening: the front page, or the game inside it? -----
  function awake() {
    if (document.visibilityState !== 'visible') return false;
    if (top) { const frame = $('line'), busy = !frame || frame.hidden || seen($('knock')); window.__padTop = busy; return busy }
    try { if (parent.__padTop) return false; if (frameElement && !frameElement.getClientRects().length) return false } catch {}
    return true;
  }
  // ----- where are we: a menu (returns the part of the page to move around in), or a game (returns nothing) -----
  function menuRoot() {
    if (seen($('knock'))) return $('knock');
    const panels = [...document.querySelectorAll('.panel')].filter(seen); if (panels.length) return panels[panels.length - 1];
    if (seen($('map'))) return document.body;
    if (page === 'index') { if (seen($('hello'))) return $('hello'); return [...document.querySelectorAll('.room')].find(seen) || document.body }
    if (/^(bars|shout)$/.test(page)) return document.body;   // these pages are all buttons
    return null;
  }
  const PICK = 'a[href],button,input,select,textarea,summary,[tabindex],.sign';
  function choices(root) { return [...root.querySelectorAll(PICK)].filter(e => !e.disabled && e.getAttribute('tabindex') !== '-1' && !e.closest('[hidden]') && e !== box && (() => { const r = e.getBoundingClientRect(); return r.width > 6 && r.height > 6 })()) }
  let cur = null;
  function current(list) { const a = document.activeElement; if (list.includes(a)) return cur = a; return cur && list.includes(cur) ? cur : null }   // whatever has the focus wins, so a mouse or keyboard and the controller never disagree
  function go(el) { cur = el; if (!el) return; try { el.focus({ preventScroll: true }) } catch {} try { el.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' }) } catch { try { el.scrollIntoView(false) } catch {} } }
  function move(dir, root) {
    const list = choices(root); if (!list.length) return; const from = current(list);
    if (!from) return go(list.find(e => e.classList.contains('go') && inView(e)) || list.find(inView) || list[0]);
    const a = from.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2; let best = null, bestScore = 1e9;
    for (const e of list) { if (e === from) continue; const b = e.getBoundingClientRect(), dx = b.left + b.width / 2 - ax, dy = b.top + b.height / 2 - ay;
      const along = dir === 'l' ? -dx : dir === 'r' ? dx : dir === 'u' ? -dy : dy, across = dir === 'l' || dir === 'r' ? Math.abs(dy) : Math.abs(dx);
      const overlap = dir === 'l' || dir === 'r' ? Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) : Math.min(a.right, b.right) - Math.max(a.left, b.left);   // things in the same row or column come first
      if (along < 6) continue; const score = along + across * (overlap > 0 ? .6 : 2.6); if (score < bestScore) { bestScore = score; best = e } }
    if (best) go(best);
  }
  const inView = e => { const r = e.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth };
  function click(el, x, y) { if (!el) return; if (typeof el.click === 'function' && /^(A|BUTTON|INPUT|LABEL|SUMMARY|SELECT)$/.test(el.tagName)) { if (/^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName)) try { el.focus() } catch {} el.click() }
    else { const r = el.getBoundingClientRect(); el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window, clientX: x ?? r.left + r.width / 2, clientY: y ?? r.top + r.height / 2 })) } }
  function back(root) {
    const tv = (() => { try { return localStorage.getItem('leons-world-tv') === '1' } catch { return false } })();   // in TV mode, leaving a game goes straight back to the tiles, not to a map or a room
    const scope = root || document; for (const sel of ['[data-pad-back]', '#toMenu', '#menu2', '#home', '#worldback', '.back', '#back', '#quit']) { const e = [...scope.querySelectorAll(sel)].find(seen); if (e) { if (tv && !top && e.matches('#home,#worldback')) { try { parent.postMessage('leons-world-home', '*') } catch {} return } return click(e) } }
    if (root && root !== document.body) { const e = [...document.querySelectorAll('#home,#worldback,.back')].find(seen); if (e) return click(e) }
    if (top) { if (location.hash && location.hash !== '#world') location.hash = '#world' } else try { parent.postMessage('leons-world-home', '*') } catch {}
  }
  function stopGame() { for (const sel of ['#quit', '#pause', '#toMenu', '#home', '#worldback']) { const e = [...document.querySelectorAll(sel)].find(seen); if (e) return click(e) } key('Escape', true); key('Escape', false); if (!top) try { parent.postMessage('leons-world-home', '*') } catch {} }

  // ----- pretend keys -----
  const CODE = { ' ': 'Space', ArrowLeft: 'ArrowLeft', ArrowRight: 'ArrowRight', ArrowUp: 'ArrowUp', ArrowDown: 'ArrowDown', Shift: 'ShiftLeft', Enter: 'Enter', Escape: 'Escape' };
  function key(k, down) { if (!!st.keys[k] === down) return; st.keys[k] = down; const a = document.activeElement; if (down && a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) { st.keys[k] = false; return }
    (document.body || document).dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { key: k, code: CODE[k] || k, bubbles: true, cancelable: true, view: window })) }
  function letGo() { for (const k in st.keys) if (st.keys[k]) key(k, false); if (st.down) press(false) }

  // ----- the pretend pointer -----
  function under() { const e = document.elementFromPoint(st.hx, st.hy); return e && e !== document.documentElement ? e : document.body }
  function pointer(type, target, buttons) { target.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, composed: true, view: window, clientX: st.hx, clientY: st.hy, screenX: st.hx, screenY: st.hy, pointerId: PID, pointerType: 'mouse', isPrimary: true, button: type === 'pointermove' ? -1 : 0, buttons, pressure: buttons ? .5 : 0 })) }
  function press(down) {
    if (down) { if (st.down) return; const t = under(); st.down = t; pointer('pointerdown', t, 1) }
    else if (st.down) { const t = st.down, now = under(); st.down = null; pointer('pointerup', t, 0); if (now === t || t.contains(now) || now.contains(t)) click(t.closest('a[href],button,label,summary,.sign,[role=button]') || t, st.hx, st.hy) }
  }
  function moveHand(dx, dy, dt, now) {
    if (!dx && !dy) return; const m = Math.hypot(dx, dy), sp = R.hand * Math.max(.25, Math.min(1.4, Math.min(innerWidth, innerHeight) / 700)) * m * dt;   // a gentle push is slow and exact, a full push is fast
    let x = st.hx + dx / m * sp, y = st.hy + dy / m * sp; const sc = scroller(under());
    if (sc) { if (y < 4 && dy < 0) sc.scrollTop -= sp * 1.2; if (y > innerHeight - 4 && dy > 0) sc.scrollTop += sp * 1.2 }   // push against the top or bottom edge to scroll the page
    st.hx = Math.max(2, Math.min(innerWidth - 2, x)); st.hy = Math.max(2, Math.min(innerHeight - 2, y)); st.handT = now; pointer('pointermove', st.down || under(), st.down ? 1 : 0);
  }
  function scroller(e) { for (; e && e !== document.documentElement; e = e.parentElement) { if (e.scrollHeight > e.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(e).overflowY)) return e } return document.scrollingElement }

  // ----- for games that two people play at the same moment (air hockey, table football): each controller on its own -----
  // The game asks PADS() and gets one {x, y} per controller, each from -1 to 1. Those games move their own pieces, so no pretend arrow keys are sent for them.
  const DIRECT = /^(hockey|foot)$/.test(page);
  window.PADS = () => { let pads = []; try { pads = [...navigator.getGamepads()].filter(q => q && q.connected) } catch {} if (!st.using || !awake()) return [];
    return pads.map(q => { const dz = v => Math.abs(v || 0) > R.dead ? v : 0, bt = i => !!(q.buttons[i] && q.buttons[i].pressed), std = q.mapping === 'standard'; let x = dz(q.axes[0]), y = dz(q.axes[1]);
      if (std) { x += (bt(15) ? 1 : 0) - (bt(14) ? 1 : 0); y += (bt(13) ? 1 : 0) - (bt(12) ? 1 : 0) } else if (q.axes.length === 8) { x += Math.round(q.axes[6] || 0); y += Math.round(q.axes[7] || 0) }
      return { x: Math.max(-1, Math.min(1, x)), y: Math.max(-1, Math.min(1, y)) } }) };

  // ----- read every controller that is plugged in, and add them together -----
  function read() {
    const o = { lx: 0, ly: 0, rx: 0, ry: 0, l: 0, r: 0, u: 0, d: 0, a: 0, b: 0, x: 0, y: 0, start: 0, any: false }; let pads = []; try { pads = [...navigator.getGamepads()].filter(Boolean) } catch {}
    for (const p of pads) { if (!p.connected) continue; const ax = p.axes, bt = i => !!(p.buttons[i] && (p.buttons[i].pressed || p.buttons[i].value > .5)), dz = v => Math.abs(v || 0) > R.dead ? v : 0, std = p.mapping === 'standard';
      o.lx += dz(ax[0]); o.ly += dz(ax[1]);
      if (std) { o.rx += dz(ax[2]); o.ry += dz(ax[3]); o.u |= bt(12); o.d |= bt(13); o.l |= bt(14); o.r |= bt(15); o.a |= bt(0) || bt(7); o.b |= bt(1); o.x |= bt(2) || bt(6); o.y |= bt(3); o.start |= bt(9) || bt(8) || bt(16) }
      else { // a controller the browser does not know: guess. Sticks on the first axes, the D-pad on a "hat", the first button is A, the second is B
        if (ax.length >= 4) { o.rx += dz(ax[2]); o.ry += dz(ax[ax.length >= 6 ? 5 : 3]) }
        const hat = ax.length > 9 ? ax[9] : null; if (hat !== null && hat <= 1.01) { const n = Math.round((hat + 1) * 3.5); o.u |= n === 0 || n === 1 || n === 7; o.r |= n >= 1 && n <= 3; o.d |= n >= 3 && n <= 5; o.l |= n >= 5 && n <= 7 }
        if (ax.length === 8) { o.l |= ax[6] < -.5; o.r |= ax[6] > .5; o.u |= ax[7] < -.5; o.d |= ax[7] > .5 }
        o.a |= bt(0) || bt(2) || bt(3); o.b |= bt(1); o.x |= bt(4) || bt(5) || bt(6) || bt(7); o.start |= bt(8) || bt(9) || bt(10) || bt(11); for (let i = 12; i < 16; i++) if (bt(i)) { o[['u', 'd', 'l', 'r'][i - 12]] = 1 } }
      for (const b of p.buttons) if (b.pressed) o.any = true }
    o.any = o.any || !!(o.lx || o.ly || o.rx || o.ry); o.count = pads.length; return o;
  }

  let last = 0;
  function tick(now) {
    requestAnimationFrame(tick); const dt = Math.min(.05, (now - last) / 1000 || 0); last = now; const p = read();
    if (!p.count) { if (st.using) { letGo(); st.using = false; show() } return }
    if (!awake()) { letGo(); st.sleeping = true; show(false); return }
    if (st.sleeping) { if (p.any) { st.was = { a: 1, b: 1, x: 1, y: 1, start: 1 }; return } st.sleeping = false; st.was = {} }   // wait for every button to be let go before listening on a new page
    if (p.any && !st.using) { st.using = true; furniture(); if (!st.said) { st.said = true; if (top || !parentSaid()) say(WORDS.hello) } st.was = { a: 1, b: 1, x: 1, y: 1, start: 1 }; show(menuRoot()); return }   // the press that wakes the controller up does nothing else
    if (!st.using) return;
    const root = menuRoot(), sx = p.lx > R.press || p.r ? 1 : p.lx < -R.press || p.l ? -1 : 0, sy = p.ly > R.press || p.d ? 1 : p.ly < -R.press || p.u ? -1 : 0;
    const hit = n => p[n] && !st.was[n], handOut = now / 1000 - st.handT < R.handHides;
    // the pointing hand: the right stick everywhere, and the left stick too in games you play by pointing
    let hx = p.rx, hy = p.ry; if (!root && POINTING) { hx += p.lx + (p.r ? .6 : 0) - (p.l ? .6 : 0); hy += p.ly + (p.d ? .6 : 0) - (p.u ? .6 : 0) }
    moveHand(hx, hy, dt, now / 1000);
    if (root) { letKeys(); if (!handOut && !current(choices(root))) move('', root);   // a new menu: put the yellow box on its main button straight away
      const dir = sx < 0 ? 'l' : sx > 0 ? 'r' : sy < 0 ? 'u' : sy > 0 ? 'd' : '';
      if (dir !== st.navDir) { st.navDir = dir; st.navT = R.repeat; if (dir) { st.handT = -99; move(dir, root) } } else if (dir) { st.navT -= dt; if (st.navT <= 0) { st.navT = R.again; move(dir, root) } }
      if (handOut) { if (p.a && !st.down && hit('a')) press(true); if (!p.a && st.down) press(false) }
      else { if (st.down) press(false); if (hit('a')) { const list = choices(root), c = current(list); if (c) click(c); else move('d', root) } }
      if (hit('b') || hit('start')) back(root);
    } else { cur = null; st.navDir = '';
      if (POINTING) { st.handT = Math.max(st.handT, now / 1000 - R.handHides + .5); if (p.a && !st.down) press(true); if (!p.a && st.down) press(false); key(' ', !!p.x); key('Shift', !!p.b) }
      else { if (!DIRECT) { key('ArrowLeft', sx < 0); key('ArrowRight', sx > 0); key('ArrowUp', sy < 0); key('ArrowDown', sy > 0) }
        if (handOut) { if (p.a && !st.down && hit('a')) press(true); if (!p.a && st.down) press(false) } else { if (st.down) press(false); key(' ', !!p.a) }
        key('Shift', !!(p.x || p.b)) }
      key('Enter', !!p.y); if (hit('start')) { letGo(); stopGame() }
    }
    st.was = { a: p.a, b: p.b, x: p.x, y: p.y, start: p.start }; show(root);
  }
  function letKeys() { for (const k in st.keys) if (st.keys[k]) key(k, false) }
  function parentSaid() { try { return !!(parent.__pad && parent.__pad.said) } catch { return false } }
  function show(root) {
    if (!box) return; const now = performance.now() / 1000, handOn = st.using && root !== false && now - st.handT < R.handHides;
    hand.style.display = handOn ? 'block' : 'none'; if (handOn) { hand.style.left = st.hx + 'px'; hand.style.top = st.hy + 'px'; hand.style.transform = st.down ? 'scale(.78)' : '' }
    const el = st.using && root && !handOn ? current(choices(root)) : null; box.style.display = el ? 'block' : 'none';
    if (el) { const r = el.getBoundingClientRect(); box.style.left = r.left - 7 + 'px'; box.style.top = r.top - 7 + 'px'; box.style.width = r.width + 14 + 'px'; box.style.height = r.height + 14 + 'px' }
  }
  // a real finger, mouse or keyboard takes over at once
  for (const ev of ['pointerdown', 'keydown', 'wheel']) addEventListener(ev, e => { if (e.isTrusted && st.using) { letGo(); st.using = false; show() } }, true);
  addEventListener('gamepadconnected', () => { st.ready = true });
  requestAnimationFrame(tick);
  window.__padTest = { read, menuRoot, choices, move, state: st };
})();
