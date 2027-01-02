// Léon's World: the "play a friend" list that a game shows on its own menu.
// Friends('sail', box) fills the box with your games of that kind that are still going, and the friends you can invite.
// Nobody types anything: you tap a name. The same games also show in the Arcade's "Play a friend" box.
window.needMe = window.needMe || (done => { if (window.Me) return done(); let s = document.getElementById('meJs'); if (!s) { s = document.createElement('script'); s.id = 'meJs'; s.src = 'me.js'; document.head.append(s) } s.addEventListener('load', () => done()); s.addEventListener('error', () => done()) });   // me.js draws the players' characters. A page that has not loaded it gets it here
function Friends(game, box) {
  const lang = (() => { try { return localStorage.getItem('leons-world-lang') } catch {} })() === 'fr' ? 'fr' : 'en';
  const W = {
    en: { join: 'Join the crew on the front page to play a friend.', alone: 'Nobody else is in your crew yet.', pick: 'Invite a friend:', going: 'Your games:', invites: n => n + ' invites you!', asked: n => 'Waiting for ' + n + ' to say yes', turn: n => 'Your turn against ' + n, wait: n => 'Waiting for ' + n, yes: 'Yes, play', open: 'Open', loading: 'Looking for your friends...',
      errs: { 'match-same': 'You already have a game going with this friend.', 'match-many': 'Too many games open. Finish one first.', server: 'Cannot reach the server. Try again.' } },
    fr: { join: 'Rejoins la bande sur la page d\'accueil pour jouer avec un copain.', alone: 'Il n\'y a encore personne d\'autre dans ta bande.', pick: 'Invite un copain :', going: 'Tes parties :', invites: n => n + ' t\'invite !', asked: n => 'On attend que ' + n + ' dise oui', turn: n => 'À toi de jouer contre ' + n, wait: n => 'On attend ' + n, yes: 'Oui, on joue', open: 'Ouvrir', loading: 'On cherche tes copains...',
      errs: { 'match-same': 'Tu as déjà une partie en cours avec ce copain.', 'match-many': 'Trop de parties en cours. Finis-en une d\'abord.', server: 'Impossible de joindre le serveur. Réessaie.' } }
  }[lang];
  let token = ''; try { token = JSON.parse(localStorage.getItem('leons-world-player')).token } catch {}
  if (!document.getElementById('frCss')) { const css = document.createElement('style'); css.id = 'frCss'; css.textContent = '.frBox{display:grid;gap:8px;text-align:left}.frBox p{margin:4px 0 0;font-weight:900;text-align:center}.frRow{display:flex;gap:8px;align-items:center;background:#fff6c8;border-radius:14px;padding:6px 6px 6px 12px;color:#12275a;font-weight:900}.frRow span{flex:1}.frBox .meFace{margin-right:4px}.frBox button{border:0;cursor:pointer;background:#e4eeff;color:#12275a;border-radius:14px;min-height:48px;padding:4px 14px;font:400 21px "Lilita One",Impact,sans-serif}.frRow button{background:#12275a;color:#fff;font-size:17px;min-height:42px}.frBox .err{color:#c8102e}'; document.head.append(css) }
  const api = async (path, body) => { const r = await fetch(path, { method: body ? 'POST' : 'GET', headers: { authorization: 'Bearer ' + token, ...(body ? { 'content-type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined }); const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.error || 'server'); return d };
  const go = id => { try { if (parent !== window) { parent.location.hash = game + '=m' + id; return } } catch {} location.href = (game === 'golf' ? 'minigolf' : game) + '.html?m=' + id };
  const mk = (tag, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; if (tag === 'button') e.type = 'button'; return e };
  box.textContent = ''; box.className = 'frBox'; if (!token) return void box.append(mk('p', W.join)); box.append(mk('p', W.loading));
  (async () => {
    await new Promise(needMe); const face = n => window.Me ? Me.face(n, 32) : '';
    let mates, all; try { [mates, all] = await Promise.all([api('/api/classmates'), api('/api/matches'), window.Me ? Me.load() : 0]) } catch { box.textContent = ''; return void box.append(mk('p', W.join)) }
    box.textContent = ''; const err = mk('p', '', 'err'), mine = all.matches.filter(m => m.game === game && m.status !== 'done');
    if (mine.length) box.append(mk('p', W.going));
    for (const m of mine) { const row = mk('div', '', 'frRow'), asks = m.status === 'invited' && m.me === 1, b = mk('button', asks ? W.yes : W.open);
      row.append(face(m.opponent), mk('span', asks ? W.invites(m.opponent) : m.status === 'invited' ? W.asked(m.opponent) : m.myTurn ? W.turn(m.opponent) : W.wait(m.opponent)), b);
      b.onclick = async () => { b.disabled = true; try { if (asks) await api('/api/match/answer', { id: m.id, yes: true }); go(m.id) } catch (e) { b.disabled = false; err.textContent = W.errs[e.message] || W.errs.server } }; box.append(row) }
    const free = mates.players.filter(p => !mine.some(m => m.opponent === p.nickname));
    box.append(mk('p', mates.players.length ? (free.length ? W.pick : '') : W.alone));
    for (const p of free) { const b = mk('button', p.nickname); b.prepend(face(p.nickname), ' '); b.onclick = async () => { b.disabled = true; try { go((await api('/api/match/new', { game, opponent: p.id })).id) } catch (e) { b.disabled = false; err.textContent = W.errs[e.message] || W.errs.server } }; box.append(b) }
    box.append(err);
  })();
}

// Friends.open([['pool']]) opens a window over the page with the list for one game. Give several, each with a name, for several lists: [['golf', 'Mini Golf'], ['sail', 'Lake Sailing']].
Friends.open = list => {
  const fr = (() => { try { return localStorage.getItem('leons-world-lang') } catch {} })() === 'fr';
  if (!document.getElementById('frWinCss')) { const css = document.createElement('style'); css.id = 'frWinCss'; css.textContent = '#frWin{position:fixed;inset:0;z-index:40;background:#0b1840cc;display:grid;justify-items:center;align-items:start;padding:14px;overflow-y:auto;touch-action:pan-y}#frWin>div{margin:auto 0;background:#fff;color:#12275a;border-radius:26px;padding:16px 18px 18px;width:min(480px,100%);display:grid;gap:10px;text-align:center;box-shadow:0 8px 0 #0004;font:700 17px/1.4 Nunito,system-ui,sans-serif}#frWin h2{margin:0;font:400 28px/1.1 "Lilita One",Impact,sans-serif}#frWin h3{margin:6px 0 0;font:400 21px/1.1 "Lilita One",Impact,sans-serif;color:#1769e0}#frWin .frBack{border:0;cursor:pointer;background:#e4eeff;color:#12275a;border-radius:14px;min-height:46px;font:900 17px Nunito,system-ui,sans-serif}'; document.head.append(css) }
  const old = document.getElementById('frWin'); if (old) old.remove();
  const win = document.createElement('div'), card = document.createElement('div'), h = document.createElement('h2'), back = document.createElement('button'); win.id = 'frWin'; h.textContent = fr ? 'Joue avec un copain' : 'Play a friend'; card.append(h);
  for (const [game, name] of list) { if (name) { const t = document.createElement('h3'); t.textContent = name; card.append(t) } const box = document.createElement('div'); card.append(box); Friends(game, box) }
  back.type = 'button'; back.className = 'frBack'; back.textContent = fr ? 'Retour' : 'Back'; back.onclick = () => win.remove(); card.append(back); win.append(card); win.addEventListener('pointerdown', e => e.stopPropagation()); document.body.append(win);
};
// A game page that loads this file as <script src="friends.js" data-game="pool"> gets a "Play a friend" button on its menu by itself.
(() => { const me = document.currentScript, game = me && me.dataset.game; if (!game || new URLSearchParams(location.search).get('m')) return;
  addEventListener('DOMContentLoaded', () => { const card = document.querySelector('#menu .card'); if (!card) return; const fr = (() => { try { return localStorage.getItem('leons-world-lang') } catch {} })() === 'fr', b = document.createElement('button'), alts = card.querySelectorAll(':scope > button.alt');
    b.type = 'button'; b.id = 'frBtn'; b.textContent = fr ? 'Joue avec un copain sur une autre tablette' : 'Play a friend on another tablet'; b.style.cssText = 'background:#ffd21f;color:#12275a;border:0;border-radius:16px;min-height:50px;padding:6px 14px;font:900 17px Nunito,system-ui,sans-serif;cursor:pointer;box-shadow:0 4px 0 #0004';
    b.onclick = () => Friends.open([[game]]); if (alts.length) alts[alts.length - 1].before(b); else card.append(b) }) })();
