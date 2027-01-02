// Léon's World: your own character.
// Every player has a "look": nine letters or digits, one for each part below (skin, hair, hair colour, hat, hat colour, top, trousers, face, ears).
// Nobody draws or uploads anything: you tap choices, so a look can never show a real face or a rude word.
// Me.svg(look) draws it. Me.of(nickname) finds a friend's look. Me.face(nickname, 40) makes a small round picture to put beside a name.
// A player who has not chosen yet gets a look worked out from their nickname, so everyone has one from the start.

/* ===== RULES: the choices. Add a colour at the END of a list, never in the middle, or everybody's look changes ===== */
const ME = {
  skin: ['#ffe2c9', '#ffd0a8', '#eab58a', '#c98d5f', '#9a643f', '#6b4226'],
  hair: ['short', 'spiky', 'bob', 'long', 'bunches', 'curly', 'pony', 'none'],
  hairCol: ['#e8c766', '#b07a3c', '#6b4426', '#2a211c', '#d9622b', '#b8bcc6', '#2f8fe8', '#ff6fae', '#35b56a', '#8a3fd1'],
  hat: ['none', 'beanie', 'bobble', 'cap', 'helmet', 'chef'],
  hatCol: ['#e6304b', '#ff7a1a', '#ffd21f', '#1a8558', '#7ac943', '#17a398', '#1769e0', '#1c2c55', '#8a3fd1', '#ff6fae', '#f4f4f8', '#2b3045'],
  top: ['#e6304b', '#ff7a1a', '#ffd21f', '#1a8558', '#7ac943', '#17a398', '#1769e0', '#1c2c55', '#8a3fd1', '#ff6fae', '#f4f4f8', '#2b3045'],
  legs: ['#1c2c55', '#2b3045', '#8d94a8', '#3a6fb0', '#c2182b', '#1a8558', '#8a3fd1', '#b08a50'],
  face: ['none', 'glasses', 'shades', 'goggles', 'freckles'],
  ears: ['none', 'aids', 'implants'],
  order: ['skin', 'hair', 'hairCol', 'hat', 'hatCol', 'top', 'legs', 'face', 'ears'],
  askEvery: 45000      // how often a page may ask the server for the crew's looks, in thousandths of a second
};
/* ================= */

const Me = (() => {
  const LEON = 'leon';   // Léon's own figure: his cap and his implants. Only the server can give it to a player, so nobody else can be Léon
  const get = k => { try { return localStorage.getItem('leons-world-' + k) } catch { return null } }, put = (k, v) => { try { localStorage.setItem('leons-world-' + k, v) } catch {} };
  const D = '0123456789abcdefghijklmnopqrstuvwxyz';
  const ok = c => c === LEON || (typeof c === 'string' && c.length === ME.order.length && [...c].every((ch, i) => { const n = D.indexOf(ch); return n >= 0 && n < ME[ME.order[i]].length }));
  const read = c => { const o = {}; ME.order.forEach((k, i) => { o[k] = D.indexOf(c[i]) }); return o };
  const write = o => ME.order.map(k => D[o[k] || 0]).join('');
  const key = n => String(n || '').toLowerCase();
  function from(name) {   // the look a nickname gets before its player has chosen: always the same for the same nickname
    let h = 2166136261; for (const ch of key(name)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0 }
    const pick = n => { const v = h % n; h = Math.floor(h / n) + 977; return v };
    return write({ skin: pick(6), hair: pick(7), hairCol: pick(5), hat: pick(5), hatCol: pick(10), top: pick(10), legs: pick(4), face: 0, ears: 0 });
  }
  const random = () => { const r = n => Math.floor(Math.random() * n), o = {}; for (const k of ME.order) o[k] = r(ME[k].length); if (r(3)) o.face = 0; if (r(5)) o.ears = 0; if (r(4)) o.hairCol = r(5); return write(o) };
  const player = () => { try { return JSON.parse(get('player')) || null } catch { return null } };
  let cache = null; const looks = () => { if (!cache) { try { cache = JSON.parse(get('looks')) || {} } catch { cache = {} } } return cache };
  function mine() {   // my own look. In a crew: the one the crew has for me, then the one made on this device, then the one from my nickname. Not in a crew: the one made here
    const p = player(), saved = get('look'), here = ok(saved) && saved !== LEON;
    if (p) { const l = looks()[key(p.nickname)]; return ok(l) ? l : here ? saved : from(p.nickname) }
    if (here) return saved; const starter = random(); put('look', starter); return starter;
  }
  const of = name => { const p = player(); if (p && key(p.nickname) === key(name)) return mine(); const l = looks()[key(name)]; return ok(l) ? l : from(name) };
  let asking = null;
  function load(force) {   // ask the server for the looks of everyone in my crew, and keep them for the games to read
    const p = player(); if (!p || !p.token) return Promise.resolve(looks());
    if (!force && Date.now() - (+get('looks-at') || 0) < ME.askEvery) return Promise.resolve(looks()); if (asking) return asking;
    asking = fetch('/api/looks', { headers: { authorization: 'Bearer ' + p.token } }).then(r => r.ok ? r.json() : null).then(d => { asking = null;
      if (d && d.looks) { cache = {}; for (const l of d.looks) if (ok(l.look)) cache[key(l.nickname)] = l.look; put('looks', JSON.stringify(cache)); put('looks-at', String(Date.now())) } return looks() }).catch(() => { asking = null; return looks() });
    return asking;
  }
  async function save(code) {   // keep my look on this device and, if I am in a crew, tell the crew
    if (!ok(code) || code === LEON) return false; put('look', code); const p = player(); if (!p || !p.token) return true;
    try { const r = await fetch('/api/look', { method: 'POST', headers: { authorization: 'Bearer ' + p.token, 'content-type': 'application/json' }, body: JSON.stringify({ look: code }) });
      if (r.ok) { looks()[key(p.nickname)] = code; put('looks', JSON.stringify(looks())) } return r.ok } catch { return false }
  }
  const mix = (a, b, t) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');
  function parts(code) {   // a look as plain colours and names, for the games that build their own figures
    if (code === LEON) return { leon: true, skin: ME.skin[1], hair: 'short', hairCol: ME.hairCol[0], hat: 'cap', hatCol: '#1f4fa8', top: '#1769e0', legs: '#1c2c55', face: 'none', ears: 'implants' };
    const o = read(ok(code) ? code : from('')), out = {}; for (const k of ME.order) out[k] = ME[k][o[k]]; return out;
  }

  // ----- the drawing: a head, a body, two arms and two legs, on a page 120 wide. A bust is the top of the same drawing -----
  const INK = '#12275a';
  function svg(code, o = {}) {
    const p = parts(code), s = p.skin, h = p.hairCol, hc = p.hatCol, L = ' stroke="' + INK + '" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"';
    const P = (d, fill, line = L) => '<path d="' + d + '" fill="' + fill + '"' + line + '/>', C = (x, y, r, fill, more = L) => '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + fill + '"' + more + '/>';
    const both = f => f(1) + f(-1), X = (x, sd) => 60 + (x - 60) * sd;   // draw something on the left, then its mirror on the right
    let back = '', front = '', hat = '', face = '', ears = '';
    const capTop = 'M31 50C28 26 44 17 60 17C76 17 92 26 89 50C84 40 76 35 60 35C46 35 36 40 31 50Z';
    if (p.hair === 'short' || p.hair === 'bunches' || p.hair === 'pony') front = P(capTop, h);
    if (p.hair === 'spiky') front = P('M31 50L29 33L38 37L40 21L50 29L56 12L64 27L74 15L78 31L91 25L89 50C82 40 72 36 60 36C48 36 38 40 31 50Z', h);
    if (p.hair === 'bob') { back = P('M27 50C27 26 42 17 60 17C78 17 93 26 93 50L93 72Q93 81 84 81L36 81Q27 81 27 72Z', h); front = P('M31 49C30 28 44 18 60 18C76 18 90 28 89 49C80 42 70 39 60 39C50 39 40 42 31 49Z', h) }
    if (p.hair === 'long') { back = P('M26 50C26 25 42 16 60 16C78 16 94 25 94 50L97 101Q78 109 60 104Q42 109 23 101Z', h); front = P('M31 50C29 28 44 18 60 18C76 18 91 28 89 50C86 38 78 30 66 30C52 32 40 40 31 50Z', h) }
    if (p.hair === 'bunches') back = both(sd => C(X(23, sd), 62, 12, h) + C(X(31, sd), 52, 3.4, '#ffd21f'));
    if (p.hair === 'pony') back = P('M84 28C105 24 114 50 103 76C99 61 94 51 84 44Z', h);
    if (p.hair === 'curly') { back = both(sd => C(X(28, sd), 55, 9, h)); front = [[34, 41], [41, 28], [53, 21], [67, 21], [79, 28], [86, 41]].map(([x, y]) => C(x, y, 11, h)).join('') + P('M38 40C42 30 50 27 60 27C70 27 78 30 82 40C74 37 68 36 60 36C52 36 46 37 38 40Z', h, ' stroke="none"') }
    if (p.leon) hat = P('M29 42C29 18 45 11 60 11C75 11 91 18 91 42Z', '#1f4fa8') + P('M39 42C38 22 48 13 60 13C72 13 82 22 81 42Z', '#ffffff') + P('M27 41Q60 33 93 41Q94 50 60 48Q26 50 27 41Z', '#e8a020') + C(60, 27, 7, '#17a398') + C(60, 27, 3.6, '#ff7a1a', '');
    else if (p.hat === 'beanie' || p.hat === 'bobble') hat = P('M28 44C28 18 44 10 60 10C76 10 92 18 92 44Z', hc) + '<rect x="26" y="37" width="68" height="13" rx="6" fill="' + mix(hc, '#ffffff', .4) + '"' + L + '/>' + (p.hat === 'bobble' ? C(60, 8, 9, mix(hc, '#ffffff', .75)) : '');
    else if (p.hat === 'cap') hat = P('M29 42C29 18 45 11 60 11C75 11 91 18 91 42Z', hc) + P('M27 41Q60 33 93 41Q94 50 60 48Q26 50 27 41Z', mix(hc, '#000000', .25)) + C(60, 12, 3, mix(hc, '#000000', .25));
    else if (p.hat === 'helmet') hat = P('M25 54C22 20 42 7 60 7C78 7 98 20 95 54L87 54C88 44 78 38 60 38C42 38 32 44 33 54Z', hc) + P('M54 8h12v30h-12z', mix(hc, '#ffffff', .7), ' stroke="none"') + both(sd => '<path d="M' + X(30, sd) + ' 56L' + X(47, sd) + ' 77" fill="none"' + L + '/>');
    else if (p.hat === 'chef') hat = C(44, 13, 12, '#fff') + C(76, 13, 12, '#fff') + C(60, 7, 14, '#fff') + P('M34 22h52v17h-52z', '#fff') + '<path d="M44 26v9M60 26v9M76 26v9" fill="none" stroke="#c9d3e6" stroke-width="2"/>';
    face = both(sd => C(X(49, sd), 52, 4, '#12183a', '') + C(X(49, sd) + 1.3, 50.6, 1.3, '#fff', '') + '<ellipse cx="' + X(41, sd) + '" cy="62" rx="5" ry="3.2" fill="#ff7a6a" opacity=".5"/>') + '<path d="M50 64Q60 73 70 64" fill="none" stroke="#8c2f1a" stroke-width="3" stroke-linecap="round"/>';
    if (p.face === 'freckles') face += both(sd => [[38, 59], [42, 57], [45, 60]].map(([x, y]) => C(X(x, sd), y, 1.2, '#a8623a', '')).join(''));
    if (p.face === 'glasses' || p.face === 'shades') face += both(sd => C(X(48, sd), 52, 9, p.face === 'shades' ? '#12183a' : '#ffffff66', ' stroke="' + INK + '" stroke-width="3"') + (p.face === 'shades' ? '<path d="M' + X(43, sd) + ' 49l4 -3" stroke="#fff" stroke-width="2" stroke-linecap="round"/>' : '') + '<path d="M' + X(39, sd) + ' 51L' + X(31, sd) + ' 49" fill="none"' + L + '/>') + '<path d="M57 52h6" fill="none"' + L + '/>';
    if (p.face === 'goggles') face += both(sd => '<rect x="' + (X(29, sd) - 3) + '" y="46" width="6" height="11" rx="2" fill="' + INK + '"/>') + '<rect x="34" y="41" width="52" height="22" rx="11" fill="#ff7a1a"' + L + '/><rect x="39" y="45" width="42" height="14" rx="7" fill="#7fd4ff"/><path d="M45 49l6 -2M55 49l3 -1" stroke="#fff" stroke-width="2" stroke-linecap="round"/>';
    const bean = (sd, col) => '<rect x="' + (X(25, sd) - 3.5) + '" y="45" width="7" height="14" rx="3.5" fill="' + col + '"' + L + '/>';
    if (p.ears === 'aids') ears = both(sd => bean(sd, '#1769e0') + '<path d="M' + X(27, sd) + ' 46Q' + X(30, sd) + ' 42 ' + X(32, sd) + ' 50" fill="none" stroke="#9fd0ff" stroke-width="2"/>');
    if (p.ears === 'implants') ears = both(sd => '<path d="M' + X(25, sd) + ' 46L' + X(27, sd) + ' 38" fill="none" stroke="#cbb894" stroke-width="2.4"/>' + bean(sd, '#ead9bd') + C(X(27, sd), 33, 7.5, '#ead9bd') + C(X(27, sd), 33, 3, '#8c7a60', ''));
    const body = both(sd => '<rect x="' + (X(50, sd) - 7) + '" y="128" width="14" height="44" rx="6" fill="' + p.legs + '"' + L + '/><ellipse cx="' + X(48, sd) + '" cy="174" rx="11" ry="6.5" fill="#f4f4f8"' + L + '/>') +
      both(sd => '<path d="M' + X(40, sd) + ' 94L' + X(25, sd) + ' 124" fill="none" stroke="' + INK + '" stroke-width="17.5" stroke-linecap="round"/><path d="M' + X(40, sd) + ' 94L' + X(25, sd) + ' 124" fill="none" stroke="' + p.top + '" stroke-width="13" stroke-linecap="round"/>' + C(X(23, sd), 130, 7, s)) +
      '<rect x="52" y="72" width="16" height="16" fill="' + s + '"' + L + '/><rect x="36" y="83" width="48" height="56" rx="14" fill="' + p.top + '"' + L + '/>' + (p.leon ? '<rect x="47" y="98" width="26" height="18" rx="4" fill="#fff"/><rect x="52" y="103" width="16" height="8" rx="2" fill="#ff7a1a"/>' : '');
    const head = both(sd => C(X(31, sd), 53, 6.5, s)) + C(60, 50, 29, s);
    const box = o.bust ? '12 -8 96 96' : '0 -10 120 194', w = o.size || 120, ht = o.bust ? w : Math.round(w * 194 / 120);
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + box + '" width="' + w + '" height="' + ht + '" aria-hidden="true">' + back + body + head + face + front + hat + ears + '</svg>';
  }
  function pic(code, size = 36) {   // a small round picture of a look
    if (typeof document === 'undefined') return null;
    if (!document.getElementById('meCss')) { const css = document.createElement('style'); css.id = 'meCss'; css.textContent = '.meFace{display:inline-block;flex:none;border-radius:50%;overflow:hidden;background:#cfe4ff;vertical-align:middle;line-height:0;box-shadow:0 0 0 2px #fff}'; document.head.append(css) }
    const e = document.createElement('me-face'); e.className = 'meFace'; e.style.width = e.style.height = size + 'px'; e.innerHTML = svg(code, { bust: true, size }); return e;
  }
  const face = (name, size) => pic(of(name), size);   // the same, for a nickname: to put beside a friend's name
  return { ok, read, write, from, random, mine, of, load, save, parts, svg, face, pic, mix, LEON, forget() { cache = null; try { localStorage.removeItem('leons-world-look'); localStorage.removeItem('leons-world-looks'); localStorage.removeItem('leons-world-looks-at') } catch {} } };
})();
if (typeof window !== 'undefined') { window.Me = Me; window.ME = ME }
if (typeof module !== 'undefined') module.exports = { Me, ME };
