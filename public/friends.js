// Léon's World: the "play a friend" list that a game shows on its own menu.
// Friends('sail', box) fills the box with your games of that kind that are still going, and the friends you can invite.
// Nobody types anything: you tap a name. The same games also show in the Arcade's "Play a friend" box.
function Friends(game, box) {
  const lang = (() => { try { return localStorage.getItem('leons-world-lang') } catch {} })() === 'fr' ? 'fr' : 'en';
  const W = {
    en: { join: 'Join the crew on the front page to play a friend.', alone: 'Nobody else is in your crew yet.', pick: 'Invite a friend:', going: 'Your games:', invites: n => n + ' invites you!', asked: n => 'Waiting for ' + n + ' to say yes', turn: n => 'Your turn against ' + n, wait: n => 'Waiting for ' + n, yes: 'Yes, play', open: 'Open', loading: 'Looking for your friends...',
      errs: { 'match-same': 'You already have a game going with this friend.', 'match-many': 'Too many games open. Finish one first.', server: 'Cannot reach the server. Try again.' } },
    fr: { join: 'Rejoins la bande sur la page d\'accueil pour jouer avec un copain.', alone: 'Il n\'y a encore personne d\'autre dans ta bande.', pick: 'Invite un copain :', going: 'Tes parties :', invites: n => n + ' t\'invite !', asked: n => 'On attend que ' + n + ' dise oui', turn: n => 'À toi de jouer contre ' + n, wait: n => 'On attend ' + n, yes: 'Oui, on joue', open: 'Ouvrir', loading: 'On cherche tes copains...',
      errs: { 'match-same': 'Tu as déjà une partie en cours avec ce copain.', 'match-many': 'Trop de parties en cours. Finis-en une d\'abord.', server: 'Impossible de joindre le serveur. Réessaie.' } }
  }[lang];
  let token = ''; try { token = JSON.parse(localStorage.getItem('leons-world-player')).token } catch {}
  if (!document.getElementById('frCss')) { const css = document.createElement('style'); css.id = 'frCss'; css.textContent = '.frBox{display:grid;gap:8px;text-align:left}.frBox p{margin:4px 0 0;font-weight:900;text-align:center}.frRow{display:flex;gap:8px;align-items:center;background:#fff6c8;border-radius:14px;padding:6px 6px 6px 12px;color:#12275a;font-weight:900}.frRow span{flex:1}.frBox button{border:0;cursor:pointer;background:#e4eeff;color:#12275a;border-radius:14px;min-height:48px;padding:4px 14px;font:400 21px "Lilita One",Impact,sans-serif}.frRow button{background:#12275a;color:#fff;font-size:17px;min-height:42px}.frBox .err{color:#c8102e}'; document.head.append(css) }
  const api = async (path, body) => { const r = await fetch(path, { method: body ? 'POST' : 'GET', headers: { authorization: 'Bearer ' + token, ...(body ? { 'content-type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined }); const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.error || 'server'); return d };
  const go = id => { try { if (parent !== window) { parent.location.hash = game + '=m' + id; return } } catch {} location.href = location.pathname + '?m=' + id };
  const mk = (tag, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; if (tag === 'button') e.type = 'button'; return e };
  box.textContent = ''; box.className = 'frBox'; if (!token) return void box.append(mk('p', W.join)); box.append(mk('p', W.loading));
  (async () => {
    let mates, all; try { [mates, all] = await Promise.all([api('/api/classmates'), api('/api/matches')]) } catch { box.textContent = ''; return void box.append(mk('p', W.join)) }
    box.textContent = ''; const err = mk('p', '', 'err'), mine = all.matches.filter(m => m.game === game && m.status !== 'done');
    if (mine.length) box.append(mk('p', W.going));
    for (const m of mine) { const row = mk('div', '', 'frRow'), asks = m.status === 'invited' && m.me === 1, b = mk('button', asks ? W.yes : W.open);
      row.append(mk('span', asks ? W.invites(m.opponent) : m.status === 'invited' ? W.asked(m.opponent) : m.myTurn ? W.turn(m.opponent) : W.wait(m.opponent)), b);
      b.onclick = async () => { b.disabled = true; try { if (asks) await api('/api/match/answer', { id: m.id, yes: true }); go(m.id) } catch (e) { b.disabled = false; err.textContent = W.errs[e.message] || W.errs.server } }; box.append(row) }
    const free = mates.players.filter(p => !mine.some(m => m.opponent === p.nickname));
    box.append(mk('p', mates.players.length ? (free.length ? W.pick : '') : W.alone));
    for (const p of free) { const b = mk('button', p.nickname); b.onclick = async () => { b.disabled = true; try { go((await api('/api/match/new', { game, opponent: p.id })).id) } catch (e) { b.disabled = false; err.textContent = W.errs[e.message] || W.errs.server } }; box.append(b) }
    box.append(err);
  })();
}
