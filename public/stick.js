// Léon's World: a stick to steer with on a touch screen, in place of separate arrow buttons.
// Stick({ into, move, float, when }) puts a round stick inside "into" and calls move(x, y) as it is pushed:
// x is -1 (full left) to 1 (full right), y is -1 (full up) to 1 (full down), and 0, 0 when it is let go.
// float: give the game's picture here and a finger put down on its left-hand side gets a stick of its own, right under the finger.
// when: a function that says whether such a stick may appear just now (not on a menu, for instance).
const STICK_RULES = {
  dead: 0.18,      // how far the stick must be pushed before anything happens (0.18 = 18% of the way)
  floatSide: 0.6   // a stick under the finger only appears on this much of the screen, from the left
};
function Stick(o) {
  if (!document.getElementById('stickCss')) { const css = document.createElement('style'); css.id = 'stickCss'; css.textContent = '.stick{flex:none;width:112px;height:112px;border-radius:50%;background:#12275a40;border:4px solid #ffffffd9;box-shadow:0 0 0 2px #12275a66;position:relative;touch-action:none;pointer-events:auto;cursor:grab;display:block!important}' +
    '.stick i{position:absolute;left:50%;top:50%;width:50px;height:50px;margin:-25px;border-radius:50%;background:#fff;box-shadow:0 4px 0 #0006,0 0 0 2px #12275a55;pointer-events:none}.stick b{position:absolute;color:#ffffffd9;font-size:14px;line-height:1;pointer-events:none;text-shadow:0 0 3px #12275a}' +
    '.stick b:nth-of-type(1){left:50%;top:4px;transform:translateX(-50%)}.stick b:nth-of-type(2){left:50%;bottom:4px;transform:translateX(-50%)}.stick b:nth-of-type(3){left:5px;top:50%;transform:translateY(-50%)}.stick b:nth-of-type(4){right:5px;top:50%;transform:translateY(-50%)}' +
    '.stick.float{position:fixed;left:0;top:0;margin:-56px 0 0 -56px;z-index:4;pointer-events:none;opacity:.85}@media (max-height:520px){.stick{width:88px;height:88px}.stick i{width:40px;height:40px;margin:-20px}.stick.float{margin:-44px 0 0 -44px}}'; document.head.append(css) }
  const make = arrows => { const e = document.createElement('div'); e.className = 'stick'; e.innerHTML = (arrows ? (o.sides ? '<b></b><b></b>' : '<b>▲</b><b>▼</b>') + '<b>◀</b><b>▶</b>' : '') + '<i></i>'; return e };
  const el = make(true), fl = o.float ? make(false) : null; o.into.prepend(el); if (fl) { fl.classList.add('float'); fl.hidden = true; document.body.append(fl) }
  let p = null;
  function move(e) { if (!p || e.pointerId !== p.id) return; const reach = p.el.offsetWidth * .34; let dx = e.clientX - p.x, dy = e.clientY - p.y, n = Math.hypot(dx, dy);
    if (n > reach) { if (p.el === fl) { p.x += dx * (1 - reach / n); p.y += dy * (1 - reach / n); fl.style.transform = 'translate(' + p.x + 'px,' + p.y + 'px)' } dx *= reach / n; dy *= reach / n; n = reach }   // a stick under the finger follows the finger
    p.el.lastElementChild.style.transform = 'translate(' + dx + 'px,' + dy + 'px)'; const far = n / reach; if (far < STICK_RULES.dead) return o.move(0, 0); o.move(dx / reach, dy / reach) }
  const begin = (e, which, x, y) => { p = { id: e.pointerId, el: which, x, y }; if (which === fl) { fl.hidden = false; fl.style.transform = 'translate(' + x + 'px,' + y + 'px)' } move(e) };
  el.addEventListener('pointerdown', e => { if (p) return; e.preventDefault(); e.stopPropagation(); const b = el.getBoundingClientRect(); begin(e, el, b.left + b.width / 2, b.top + b.height / 2) });
  if (fl) o.float.addEventListener('pointerdown', e => { if (p || e.pointerType === 'mouse' || e.clientX > innerWidth * STICK_RULES.floatSide || (o.when && !o.when())) return; begin(e, fl, e.clientX, e.clientY) });
  addEventListener('pointermove', move);
  for (const ev of ['pointerup', 'pointercancel']) addEventListener(ev, e => { if (p && e.pointerId === p.id) { p.el.lastElementChild.style.transform = ''; if (fl) fl.hidden = true; p = null; o.move(0, 0) } });
  return el;
}
