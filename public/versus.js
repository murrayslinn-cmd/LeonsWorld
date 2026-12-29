// Léon's World: playing a classmate who is on another tablet.
// A board game page (chess.html, four.html) calls Versus({ start, apply, ended, redraw }).
// Every move is saved on the server. The other tablet asks for news every couple of seconds.
// Nobody can type anything to anybody: there are only the stickers below.

/* ===== RULES ===== */
const VERSUS = {
  askEvery: 2500,        // how often to ask the server for the other player's move, in thousandths of a second
  stickerShows: 4500     // how long a sticker from the other player stays on the screen
};
// The stickers. Only the number travels, so each player reads it in their own language.
const STICKERS = {
  en: ['Hello!', 'Nice move!', 'Oops!', 'Your turn!', 'Good game!', 'Play again?'],
  fr: ['Salut !', 'Joli coup !', 'Oups !', 'À toi !', 'Bien joué !', 'On rejoue ?']
};
/* ================= */

function Versus(hooks) {
  const id = +new URLSearchParams(location.search).get('m');
  const V = { on: !!id, me: 0, opponent: '', status: 'loading', result: '', mine: () => false, sent() {}, say: () => '' };
  if (!id) return V;
  const lang = (() => { try { return localStorage.getItem('leons-world-lang') } catch {} })() === 'fr' ? 'fr' : 'en';
  const W = {
    en: { loading: 'Opening the game...', lost: 'Cannot reach the game. Trying again...', gone: 'This game is not here any more.', invited: n => 'Waiting for ' + n + ' to say yes.', you: 'Your turn', them: n => 'Waiting for ' + n + '...',
      win: 'You win!', lose: n => n + ' wins this one.', draw: 'A draw!', gaveUp: n => n + ' stopped the game. You win!', iGaveUp: 'You stopped the game.', stop: 'Stop the game', sure: 'Sure? Tap again', says: n => n + ':', back: 'Library', sticker: 'Send a sticker' },
    fr: { loading: 'Ouverture de la partie...', lost: 'Impossible de joindre la partie. Nouvel essai...', gone: 'Cette partie n\'existe plus.', invited: n => 'On attend que ' + n + ' dise oui.', you: 'À toi de jouer', them: n => 'On attend ' + n + '...',
      win: 'Tu as gagné !', lose: n => n + ' gagne cette partie.', draw: 'Match nul !', gaveUp: n => n + ' a arrêté la partie. Tu as gagné !', iGaveUp: 'Tu as arrêté la partie.', stop: 'Arrêter la partie', sure: 'Sûr ? Touche encore', says: n => n + ' :', back: 'Bibliothèque', sticker: 'Envoyer un autocollant' }
  }[lang];
  let token = ''; try { token = JSON.parse(localStorage.getItem('leons-world-player')).token } catch {}
  let applied = 0, queue = [], sending = false, started = false, seenSticker = -1, lostLink = false, sure = false, finishedByMove = false;

  async function api(path, body) {
    const r = await fetch(path, { method: body ? 'POST' : 'GET', headers: { authorization: 'Bearer ' + token, ...(body ? { 'content-type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined });
    const d = await r.json().catch(() => ({})); if (!r.ok) { const e = new Error(d.error || 'server'); e.status = r.status; throw e } return d;
  }

  // ----- the strip under the board: stickers, and a button to stop -----
  const css = document.createElement('style');
  css.textContent = '#vsBar{display:flex;gap:6px;flex-wrap:wrap;justify-content:center;width:min(100%,560px);margin:0 auto}#vsBar button{min-height:44px;padding:4px 12px;border-radius:22px;border:0;background:#fff;color:#12275a;font:900 15px Nunito,system-ui,sans-serif;box-shadow:0 3px 0 #0004;cursor:pointer}' +
    '#vsBar button:disabled{opacity:.5}#vsBar .stop{background:#c2182b;color:#fff}#vsBubble{position:fixed;left:50%;top:18%;transform:translateX(-50%);z-index:50;background:#ffd21f;color:#12275a;border-radius:22px;padding:12px 20px;font:400 26px "Lilita One",Impact,sans-serif;box-shadow:0 6px 0 #0005;text-align:center;max-width:90vw}#vsBubble small{display:block;font:900 14px Nunito,system-ui,sans-serif}';
  document.head.append(css);
  const bar = document.createElement('div'); bar.id = 'vsBar'; bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', W.sticker);
  const bubble = document.createElement('div'); bubble.id = 'vsBubble'; bubble.hidden = true; bubble.setAttribute('aria-live', 'polite');
  STICKERS[lang].forEach((text, k) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = text;
    b.onclick = () => { b.disabled = true; setTimeout(() => { b.disabled = false }, 3000); api('/api/match/sticker', { id, sticker: k }).catch(() => {}) }; bar.append(b) });
  const stop = document.createElement('button'); stop.type = 'button'; stop.className = 'stop'; stop.textContent = W.stop;
  stop.onclick = async () => { if (!sure) { sure = true; stop.textContent = W.sure; setTimeout(() => { sure = false; stop.textContent = W.stop }, 3000); return } try { await api('/api/match/resign', { id }); await ask() } catch {} };
  bar.append(stop);
  addEventListener('DOMContentLoaded', () => { (document.getElementById('bar') || document.body).after(bar); document.body.append(bubble) });
  let hideBubble = 0;
  function showSticker(k) { bubble.textContent = ''; const who = document.createElement('small'); who.textContent = W.says(V.opponent); bubble.append(who, STICKERS[lang][k] || ''); bubble.hidden = false; clearTimeout(hideBubble); hideBubble = setTimeout(() => { bubble.hidden = true }, VERSUS.stickerShows) }

  V.mine = () => V.status === 'playing' && applied % 2 === V.me && !queue.length && !V.posting; V.count = () => applied;
  V.say = () => lostLink ? W.lost : V.status === 'loading' ? W.loading : V.status === 'gone' ? W.gone : V.status === 'invited' ? W.invited(V.opponent) : V.status === 'done' ? V.endText() : applied % 2 === V.me && !queue.length ? W.you : W.them(V.opponent);
  V.endText = () => V.result === 'draw' ? W.draw : (V.result === 'a') === (V.me === 0) ? (finishedByMove ? W.win : W.gaveUp(V.opponent)) : finishedByMove ? W.lose(V.opponent) : W.iGaveUp;
  V.backWord = W.back; V.match = null;
  // For games where the server adds something to a move (which card you drew, whether a shot hit): send it, then read the game again.
  // The move comes back through apply() like the other player's moves do.
  V.post = async (move, over) => { if (V.posting) return false; V.posting = true; hooks.redraw(); let ok = true; try { await api('/api/match/move', { id, n: applied, move, over: over || '' }); lostLink = false } catch (e) { ok = false; lostLink = !e.status } V.posting = false; await ask(); return ok };
  V.secret = async secret => { try { await api('/api/match/secret', { id, secret }) } catch {} await ask() };

  // the page tells us about a move the player just made here
  V.sent = (move, over) => { queue.push({ n: applied, move, over: over || '' }); applied++; if (over) { V.status = 'done'; finishedByMove = true; V.result = over === 'draw' ? 'draw' : V.me ? 'b' : 'a' } push(); hooks.redraw() };
  async function push() {
    if (sending) return; sending = true;
    while (queue.length) { try { await api('/api/match/move', { id, ...queue[0] }); queue.shift(); lostLink = false } catch (e) { if (e.status === 409 || e.status === 400 || e.status === 404) { queue = []; started = false; applied = 0; break } lostLink = true; hooks.redraw(); await new Promise(r => setTimeout(r, 3000)) } }
    sending = false; hooks.redraw();
  }
  async function ask() {
    if (queue.length) return;
    let m; try { m = (await api('/api/match?id=' + id)).match; lostLink = false } catch (e) { if (e.status === 404 || e.status === 401) { V.status = 'gone'; stop.hidden = true } else lostLink = true; return hooks.redraw() }
    if (queue.length) return;
    V.me = m.me; V.opponent = m.opponent; V.match = m;
    if (!started) { started = true; applied = 0; hooks.start(m.me); seenSticker = m.stickerN }
    while (applied < m.moves.length) { const last = applied === m.moves.length - 1; if (hooks.apply(m.moves[applied], !last || m.status !== 'playing', applied) === false) break; applied++ }
    const was = V.status; V.status = m.status; V.result = m.result;
    if (m.status === 'done' && was !== 'done') { finishedByMove = m.moves.length > 0 && hooks.finished(); hooks.ended(V.endText()) }
    if (m.stickerN > seenSticker) { seenSticker = m.stickerN; if (m.sticker >= 0) showSticker(m.sticker) }
    stop.hidden = m.status === 'done' || m.status === 'declined'; hooks.redraw();
  }
  async function loop() { if (!document.hidden && V.status !== 'gone') await ask(); setTimeout(loop, VERSUS.askEvery) }
  addEventListener('DOMContentLoaded', loop);
  return V;
}
