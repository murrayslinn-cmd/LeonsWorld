// Léon's World: playing a friend who is on another tablet.
// A board game page (chess.html, four.html) calls Versus({ start, apply, ended, redraw }).
// Every move is saved on the server. The other tablet asks for news every couple of seconds.
// Nobody can type anything to anybody: there are only the stickers below.

/* ===== RULES ===== */
const VERSUS = {
  askEvery: 2500,        // how often to ask the server for the other player's move, in thousandths of a second
  stickerShows: 4500     // how long a sticker from the other player stays on the screen
};
// The messages. Nobody types: you pick one from this list, and only its number travels, so each player reads it in their own language.
// To add one, put it at the END of both lists (the same place in each), add its number to SHOWN, and raise MATCH.stickers in src/worker.js.
const STICKERS = {
  en: ['Hello!', 'Nice move!', 'Oops!', 'Your turn!', 'Good game!', 'Play again?', 'Yes!', 'No thanks', 'Be right back', 'I\'m back!', 'Wait a second', 'Good luck!', 'Ha ha!', 'Wow!', 'Thanks!', 'I have to go. Bye!'],
  fr: ['Salut !', 'Joli coup !', 'Oups !', 'À toi !', 'Bien joué !', 'On rejoue ?', 'Oui !', 'Non merci', 'Je reviens tout de suite', 'Je suis là !', 'Attends une seconde', 'Bonne chance !', 'Ha ha !', 'Waouh !', 'Merci !', 'Je dois y aller. Salut !']
};
const SHOWN = [0, 11, 1, 13, 12, 2, 14, 3, 10, 8, 9, 15, 4, 5, 6, 7];   // the order they appear in when the list is opened
const ASKS = { 5: [6, 7] };   // a question comes with its answers: when "Play again?" arrives, "Yes!" and "No thanks" are offered right under it
/* ================= */

window.needMe = window.needMe || (done => { if (window.Me) return done(); let s = document.getElementById('meJs'); if (!s) { s = document.createElement('script'); s.id = 'meJs'; s.src = 'me.js'; document.head.append(s) } s.addEventListener('load', () => done()); s.addEventListener('error', () => done()) });   // me.js draws the players' characters. A page that has not loaded it gets it here
function Versus(hooks) {
  const id = +new URLSearchParams(location.search).get('m');
  const V = { on: !!id, me: 0, opponent: '', status: 'loading', result: '', mine: () => false, sent() {}, say: () => '' };
  if (!id) return V;
  const lang = (() => { try { return localStorage.getItem('leons-world-lang') } catch {} })() === 'fr' ? 'fr' : 'en';
  const W = {
    en: { loading: 'Opening the game...', lost: 'Cannot reach the game. Trying again...', gone: 'This game is not here any more.', invited: n => 'Waiting for ' + n + ' to say yes.', you: 'Your turn', them: n => 'Waiting for ' + n + '...',
      win: 'You win!', lose: n => n + ' wins this one.', draw: 'A draw!', gaveUp: n => n + ' stopped the game. You win!', iGaveUp: 'You stopped the game.', stop: 'Stop the game', sure: 'Sure? Tap again', says: n => n + ':', back: 'Library', sticker: 'Send a message', talk: 'Messages', sentIt: 'Sent!', yesAgain: 'Yes, restarting now', again: n => n + ' said yes! Here we go again...' },
    fr: { loading: 'Ouverture de la partie...', lost: 'Impossible de joindre la partie. Nouvel essai...', gone: 'Cette partie n\'existe plus.', invited: n => 'On attend que ' + n + ' dise oui.', you: 'À toi de jouer', them: n => 'On attend ' + n + '...',
      win: 'Tu as gagné !', lose: n => n + ' gagne cette partie.', draw: 'Match nul !', gaveUp: n => n + ' a arrêté la partie. Tu as gagné !', iGaveUp: 'Tu as arrêté la partie.', stop: 'Arrêter la partie', sure: 'Sûr ? Touche encore', says: n => n + ' :', back: 'Bibliothèque', sticker: 'Envoyer un message', talk: 'Messages', sentIt: 'Envoyé !', yesAgain: 'Oui, on recommence tout de suite', again: n => n + ' a dit oui ! C\'est reparti...' }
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
    '#vsBar button:disabled{opacity:.5}#vsBar .stop{background:#c2182b;color:#fff}#vsBubble{position:fixed;left:50%;top:18%;transform:translateX(-50%);z-index:50;background:#ffd21f;color:#12275a;border-radius:22px;padding:12px 20px;font:400 26px "Lilita One",Impact,sans-serif;box-shadow:0 6px 0 #0005;text-align:center;max-width:90vw}#vsBubble small{display:block;font:900 14px Nunito,system-ui,sans-serif}' +
    '#vsBar .talk{background:#ffd21f}#vsFaces{display:inline-flex;align-items:center}#vsFaces .meFace+.meFace{margin-left:-8px}#vsBubble small .meFace{margin-right:6px}#vsTray{display:flex;gap:6px;flex-wrap:wrap;justify-content:center;width:min(100%,560px);margin:8px auto 0;padding:10px;border-radius:18px;background:#ffffff26}#vsTray button,#vsBubble button{white-space:nowrap;min-height:44px;padding:4px 12px;border-radius:22px;border:0;background:#fff;color:#12275a;font:900 15px Nunito,system-ui,sans-serif;box-shadow:0 3px 0 #0004;cursor:pointer}#vsTray button:disabled{opacity:.5}#vsBubble div{display:flex;gap:8px;justify-content:center;margin-top:8px}';
  document.head.append(css);
  const bar = document.createElement('div'); bar.id = 'vsBar'; bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', W.sticker);
  const bubble = document.createElement('div'); bubble.id = 'vsBubble'; bubble.hidden = true; bubble.setAttribute('aria-live', 'polite');
  // The messages are folded away behind one yellow button, so the screen stays clear. Picking one sends it and folds the list again.
  const tray = document.createElement('div'); tray.id = 'vsTray'; tray.hidden = true; tray.setAttribute('role', 'group'); tray.setAttribute('aria-label', W.sticker);
  const talk = document.createElement('button'); talk.type = 'button'; talk.className = 'talk'; talk.textContent = '💬 ' + W.talk; talk.setAttribute('aria-expanded', 'false');
  const fold = open => { tray.hidden = !open; talk.setAttribute('aria-expanded', String(open)) };
  talk.onclick = () => fold(tray.hidden);
  const send = k => { fold(false); talk.disabled = true; talk.textContent = '💬 ' + W.sentIt; setTimeout(() => { talk.disabled = false; talk.textContent = '💬 ' + W.talk }, 2500); api('/api/match/sticker', { id, sticker: k }).catch(() => {}) };
  for (const k of SHOWN) { const b = document.createElement('button'); b.type = 'button'; b.textContent = STICKERS[lang][k]; b.onclick = () => send(k); tray.append(b) }
  const faces = document.createElement('span'); faces.id = 'vsFaces'; bar.append(faces, talk);
  const showFaces = () => { if (!window.Me || !V.opponent) return; let mine = ''; try { mine = JSON.parse(localStorage.getItem('leons-world-player')).nickname } catch {} faces.replaceChildren(Me.face(mine, 40), Me.face(V.opponent, 40)); faces.title = mine + ' · ' + V.opponent }; V.faces = showFaces;
  const stop = document.createElement('button'); stop.type = 'button'; stop.className = 'stop'; stop.textContent = W.stop;
  stop.onclick = async () => { if (!sure) { sure = true; stop.textContent = W.sure; setTimeout(() => { sure = false; stop.textContent = W.stop }, 3000); return } try { await api('/api/match/resign', { id }); await ask() } catch {} };
  bar.append(stop);
  addEventListener('DOMContentLoaded', () => { (document.getElementById('bar') || document.body).after(bar); bar.after(tray); document.body.append(bubble) });
  let hideBubble = 0, noNext = false, going = false;
  function goTo(next) { if (going || !next) return; going = true; const game = V.match && V.match.game; try { if (parent !== window && game) { parent.location.hash = game + '=m' + next; return } } catch {} location.search = '?m=' + next }
  function showSticker(k) { bubble.textContent = ''; const who = document.createElement('small'); who.textContent = W.says(V.opponent); if (window.Me) who.prepend(Me.face(V.opponent, 30)); bubble.append(who, STICKERS[lang][k] || '');
    if (ASKS[k]) { const row = document.createElement('div'); for (const a of ASKS[k]) { const b = document.createElement('button'), restart = k === 5 && a === 6 && V.status === 'done'; b.type = 'button';   // once the game is over, "Yes" to "Play again?" starts the next game by itself, and the button says so
        b.textContent = restart ? W.yesAgain : STICKERS[lang][a]; b.onclick = async () => { bubble.hidden = true; if (!restart) return send(a); try { goTo((await api('/api/match/rematch', { id })).id) } catch { send(a) } }; row.append(b) } bubble.append(row) }
    bubble.hidden = false; clearTimeout(hideBubble); hideBubble = setTimeout(() => { bubble.hidden = true }, ASKS[k] ? 20000 : VERSUS.stickerShows) }

  V.mine = () => V.status === 'playing' && applied % 2 === V.me && !queue.length && !V.posting; V.count = () => applied;
  V.say = () => lostLink ? W.lost : V.status === 'loading' ? W.loading : V.status === 'gone' ? W.gone : V.status === 'invited' ? W.invited(V.opponent) : V.status === 'done' ? V.endText() : applied % 2 === V.me && !queue.length ? W.you : W.them(V.opponent);
  V.endText = () => V.result === 'draw' ? W.draw : (V.result === 'a') === (V.me === 0) ? (finishedByMove ? W.win : W.gaveUp(V.opponent)) : finishedByMove ? W.lose(V.opponent) : W.iGaveUp;
  V.backWord = W.back; V.match = null;
  // For games where the server adds something to a move (which card you drew, whether a shot hit): send it, then read the game again.
  // The move comes back through apply() like the other player's moves do.
  V.post = async (move, over) => { if (V.posting) return false; V.posting = true; hooks.redraw(); let ok = true; try { await api('/api/match/move', { id, n: applied, move, over: over || '' }); lostLink = false } catch (e) { ok = false; lostLink = !e.status } V.posting = false; await ask(); return ok };
  V.secret = async secret => { try { await api('/api/match/secret', { id, secret }) } catch {} await ask() };

  // the page tells us about a move the player just made here. An 'over' of 'lose' means the player who just moved lost, so the win goes to the other one
  V.sent = (move, over) => { queue.push({ n: applied, move, over: over || '' }); applied++; if (over) { V.status = 'done'; finishedByMove = true; V.result = over === 'draw' ? 'draw' : (over === 'lose') !== !!V.me ? 'b' : 'a' } push(); hooks.redraw() };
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
    if (!started) { started = true; applied = 0; hooks.start(m.me); seenSticker = m.stickerN; needMe(() => { showFaces(); if (window.Me) Me.load().then(() => { showFaces(); hooks.redraw() }) }) }
    while (applied < m.moves.length) { const last = applied === m.moves.length - 1; if (hooks.apply(m.moves[applied], !last || m.status !== 'playing', applied) === false) break; applied++ }
    const was = V.status; V.status = m.status; V.result = m.result;
    if (m.status === 'done' && was !== 'done') { finishedByMove = m.moves.length > 0 && hooks.finished(); hooks.ended(V.endText()) }
    if (!m.next) noNext = true; else if (noNext && !going) { bubble.textContent = W.again(V.opponent); bubble.hidden = false; clearTimeout(hideBubble); setTimeout(() => goTo(m.next), 1600) }   // the other player said yes to "Play again?" while this page was open
    if (m.stickerN > seenSticker) { seenSticker = m.stickerN; if (m.sticker >= 0) showSticker(m.sticker) }
    stop.hidden = m.status === 'done' || m.status === 'declined'; hooks.redraw();
  }
  async function loop() { if (!document.hidden && V.status !== 'gone') await ask(); setTimeout(loop, VERSUS.askEvery) }
  addEventListener('DOMContentLoaded', loop);
  return V;
}
