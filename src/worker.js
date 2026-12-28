// Léon's World: the little server that keeps players and scores.
// Pages and pictures come from ./public. Anything starting with /api/ comes here.

/* ===== RULES ===== */
const LOWER_IS_BETTER = /^(swim|sled|rescue|rings|mx|golf|bob-|loon-)/;   // these scores are times, so the smallest wins
const NOT_ON_BOARD = /^mypark/;                                   // everyone's own park is different, so no board
const GAME_NAME = /^[a-z0-9]+(-[a-z0-9]+){0,3}$/;
const MAX_PLAYERS_PER_CLASS = 60;
const MAX_KEY_FAILS = 10;
const RUDE = ['fuck', 'shit', 'bitch', 'cunt', 'dick', 'cock', 'pussy', 'nigg', 'fag', 'whore', 'slut', 'bastard', 'wank', 'penis', 'vagin', 'sex', 'porn', 'nazi', 'hitler', 'rape', 'kill',
  'merde', 'putain', 'pute', 'salope', 'salaud', 'connard', 'connasse', 'encul', 'nique', 'couille', 'batard', 'bordel', 'zizi', 'viol', 'tuer'];
const KEY_WORDS = ['yeti', 'cookie', 'croco', 'marmotte', 'flocon', 'luge', 'igloo', 'pingouin', 'turbo', 'banane', 'pizza', 'robot', 'fusee', 'dragon', 'tigre', 'panda',
  'koala', 'licorne', 'ninja', 'pirate', 'cactus', 'mangue', 'kiwi', 'zebre', 'lama', 'hibou', 'renard', 'castor', 'tornade', 'comete', 'planete', 'soleil'];
/* ================= */

const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
const fail = (error, status = 400) => json({ error }, status);
const plain = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const tidyCode = s => plain(s).replace(/[^a-z0-9]/g, '').toUpperCase();
const tidyKey = s => plain(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

async function sha(text) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(bytes)].map(b => b.toString(16).padStart(2, '0')).join('');
}
function pick(n) { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] % n }
function newToken() { const a = new Uint8Array(24); crypto.getRandomValues(a); return [...a].map(b => b.toString(16).padStart(2, '0')).join('') }
const newKey = () => KEY_WORDS[pick(KEY_WORDS.length)] + '-' + KEY_WORDS[pick(KEY_WORDS.length)] + '-' + (10 + pick(90));

function checkNickname(raw) {
  const nickname = String(raw || '').replace(/\s+/g, ' ').trim();
  if (nickname.length < 2 || nickname.length > 16) return { error: 'nick-length' };
  if (!/^[\p{L}\p{N} _-]+$/u.test(nickname)) return { error: 'nick-letters' };
  const key = plain(nickname).replace(/[^a-z0-9]/g, ''), flat = key.replace(/0/g, 'o').replace(/1/g, 'i').replace(/3/g, 'e').replace(/4/g, 'a').replace(/5/g, 's');
  if (key.length < 2) return { error: 'nick-letters' };
  if (RUDE.some(w => flat.includes(w))) return { error: 'nick-rude' };
  return { nickname, key };
}

async function newDevice(db, playerId) {
  const token = newToken();
  await db.prepare('INSERT INTO devices (token_hash, player_id) VALUES (?, ?)').bind(await sha(token), playerId).run();
  return token;
}
async function whoIs(request, db) {
  const m = /^Bearer ([a-f0-9]{48})$/.exec(request.headers.get('authorization') || '');
  if (!m) return null;
  return db.prepare('SELECT p.id, p.nickname, p.class_id, c.code AS class_code FROM devices d JOIN players p ON p.id = d.player_id JOIN classes c ON c.id = p.class_id WHERE d.token_hash = ?')
    .bind(await sha(m[1])).first();
}
const card = p => ({ id: p.id, nickname: p.nickname, classCode: p.class_code });

async function api(request, env, path) {
  const db = env.DB, method = request.method;
  let body = {};
  if (method === 'POST') { try { body = await request.json() } catch { return fail('bad-json') } }

  if (path === '/api/ping') return json({ ok: true });

  if (path === '/api/join' && method === 'POST') {
    const cls = await db.prepare('SELECT id, code FROM classes WHERE code = ?').bind(tidyCode(body.code)).first();
    if (!cls) return fail('no-class', 404);
    const nick = checkNickname(body.nickname);
    if (nick.error) return fail(nick.error);
    const count = await db.prepare('SELECT count(*) AS n FROM players WHERE class_id = ?').bind(cls.id).first();
    if (count.n >= MAX_PLAYERS_PER_CLASS) return fail('class-full');
    if (await db.prepare('SELECT 1 FROM players WHERE class_id = ? AND nick_key = ?').bind(cls.id, nick.key).first()) return fail('nick-taken', 409);
    const key = newKey();
    const made = await db.prepare('INSERT INTO players (class_id, nickname, nick_key, key_hash) VALUES (?, ?, ?, ?) RETURNING id').bind(cls.id, nick.nickname, nick.key, 'new').first();
    await db.prepare('UPDATE players SET key_hash = ? WHERE id = ?').bind(await sha(made.id + ':' + key), made.id).run();
    return json({ player: { id: made.id, nickname: nick.nickname, classCode: cls.code }, token: await newDevice(db, made.id), key });
  }

  if (path === '/api/comeback' && method === 'POST') {   // a player who already exists, on a new tablet
    const nick = checkNickname(body.nickname);
    const p = nick.error ? null : await db.prepare('SELECT p.id, p.nickname, p.key_hash, p.key_fails, c.code AS class_code FROM players p JOIN classes c ON c.id = p.class_id WHERE c.code = ? AND p.nick_key = ?')
      .bind(tidyCode(body.code), nick.key).first();
    if (!p) return fail('no-player', 404);
    if (p.key_fails >= MAX_KEY_FAILS) return fail('locked', 423);
    if (await sha(p.id + ':' + tidyKey(body.key)) !== p.key_hash) {
      await db.prepare('UPDATE players SET key_fails = key_fails + 1 WHERE id = ?').bind(p.id).run();
      return fail('wrong-key', 403);
    }
    await db.prepare('UPDATE players SET key_fails = 0 WHERE id = ?').bind(p.id).run();
    return json({ player: card(p), token: await newDevice(db, p.id) });
  }

  const me = await whoIs(request, db);
  if (!me) return fail('who-are-you', 401);

  if (path === '/api/me') return json({ player: card(me) });

  if (path === '/api/scores' && method === 'POST') {
    const list = Object.entries(body.scores || {}).slice(0, 80), todo = [];
    for (const [game, value] of list) {
      const score = Number(value);
      if (!GAME_NAME.test(game) || game.length > 40 || NOT_ON_BOARD.test(game) || !Number.isFinite(score) || score <= 0 || score > 1e9) continue;
      const better = LOWER_IS_BETTER.test(game) ? '<' : '>';
      todo.push(db.prepare(`INSERT INTO scores (player_id, game, score) VALUES (?, ?, ?) ON CONFLICT (player_id, game) DO UPDATE SET score = excluded.score, updated_at = datetime('now') WHERE excluded.score ${better} scores.score`)
        .bind(me.id, game, score));
    }
    if (todo.length) await db.batch(todo);
    return json({ ok: true, checked: todo.length });
  }

  if (path === '/api/board') {
    const rows = await db.prepare('SELECT s.game, s.score, p.nickname, p.id FROM scores s JOIN players p ON p.id = s.player_id WHERE p.class_id = ? AND p.hidden = 0').bind(me.class_id).all();
    const games = {};
    for (const r of rows.results) (games[r.game] = games[r.game] || []).push({ nickname: r.nickname, score: r.score, me: r.id === me.id });
    for (const g in games) { const low = LOWER_IS_BETTER.test(g); games[g].sort((a, b) => low ? a.score - b.score : b.score - a.score) }
    return json({ player: card(me), games, lowerIsBetter: Object.keys(games).filter(g => LOWER_IS_BETTER.test(g)) });
  }

  if (path === '/api/leave' && method === 'POST') {   // forget this tablet. The player and the scores stay.
    const m = /^Bearer ([a-f0-9]{48})$/.exec(request.headers.get('authorization') || '');
    await db.prepare('DELETE FROM devices WHERE token_hash = ?').bind(await sha(m[1])).run();
    return json({ ok: true });
  }
  return fail('not-found', 404);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/')) {
      try { return await api(request, env, url.pathname) } catch (e) { console.error(e); return fail('server', 500) }
    }
    return env.ASSETS.fetch(request);
  }
};
