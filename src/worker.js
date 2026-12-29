// Léon's World: the little server that keeps players and scores.
// Pages and pictures come from ./public. Anything starting with /api/ comes here.

/* ===== RULES ===== */
const LOWER_IS_BETTER = /^(swim|sled|rescue|rings|mx|golf|bob-|loon-)/;   // these scores are times or golf shots, so the smallest wins
const NOT_ON_BOARD = /^(mypark|stars)/;                                   // everyone's own park is different, so no board
const GAME_NAME = /^[a-z0-9]+(-[a-z0-9]+){0,3}$/;
const MAX_PLAYERS_PER_CLASS = 60;
const MAX_KEY_FAILS = 10;
const STORY = { titleMax: 60, bodyMin: 20, bodyMax: 4000, waitingEach: 3, perClass: 300, pagesMax: 8, pageMax: 1500 };
const MEDIA = { pic: { max: 500000, types: ['image/jpeg', 'image/png', 'image/webp'] }, sound: { max: 1400000, types: ['audio/webm', 'audio/mp4', 'audio/ogg', 'audio/mpeg', 'audio/aac', 'audio/wav'] },
  clip: { max: 1900000, types: ['video/mp4', 'video/webm'] }, spare: 40 };   // pictures and voice recordings for stories, and short clips for a challenge, in bytes. The database takes 2 MB at most in one row
const CHALLENGE = { titleMax: 60, entryTitleMax: 40, starsEach: 3, keep: 12 };   // each player has 3 stars to give in a challenge, never to their own clip. The class keeps its last 12 challenges
const LETTER = { min: 3, max: 600, perDay: 3, perClass: 300, kinds: ['idea', 'question', 'problem', 'hello'] };   // letters to the people who run the class. Nobody but the class parent sees one unless the parent passes it on
const MATCH = { games: ['chess', 'four', 'draughts', 'times', 'target', 'sudoku', 'cards', 'ships', 'pool', 'darts'], openEach: 8, movesMax: 600, stickers: 6, keepDays: 30 };   // board games against a classmate on another tablet. Stickers are numbers from a fixed list: no typed words
const MOVE = { chess: /^[a-h][1-8][a-h][1-8][nbrq]?$/, four: /^[0-6]$/, draughts: /^\d{1,2}(-\d{1,2}){1,12}$/, times: /^[01][1-9]$/, target: /^s\d{1,2}$/, sudoku: /^t\d{1,5}$/, cards: /^(d|p-([abcd][1-9p]|w[0-3]-[abcd]))$/, ships: /^[0-7][0-7]$/,
  pool: /^[0-9a-z.,;:|>-]{3,2400}$/,   // one visit to the table: each shot (angle, power) and where every ball stopped. The tablets do the physics; the server only passes it on
  darts: /^[stdbm]\d{1,2}(,[stdbm]\d{1,2}){0,2}$/ };   // one visit: up to three darts, like t20,s5,d16 (single, double, triple, bull, miss)
// Yeti Cards: 44 cards. Four colours (a b c d), each with 1 to 9 and a +2 (p), and four wild yetis (w0 to w3). The server shuffles and only tells each player their own cards.
const CARDS = { hand: 6 };
function deal(seed) { const d = []; for (const c of 'abcd') for (const v of '123456789p') d.push(c + v); for (let i = 0; i < 4; i++) d.push('w' + i);
  let s = seed % 2147483647 || 1; for (let i = d.length - 1; i > 0; i--) { s = s * 16807 % 2147483647; const j = s % (i + 1); [d[i], d[j]] = [d[j], d[i]] }
  let k = 2 * CARDS.hand; while (d[k][0] === 'w' || d[k][1] === 'p') k++; [d[2 * CARDS.hand], d[k]] = [d[k], d[2 * CARDS.hand]]; return d }   // the first card on the table is always a plain number
function cardsView(m, moves, mine) {   // replay the moves to see who has been dealt which cards
  const d = deal(m.seed), got = [d.slice(0, CARDS.hand), d.slice(CARDS.hand, 2 * CARDS.hand)], played = [[], []]; let next = 2 * CARDS.hand + 1, plus = false;
  const draw = (who, n) => { for (let i = 0; i < n && next < d.length; i++) got[who].push(d[next++]) };
  moves.forEach((mv, i) => { const who = i % 2; if (plus) draw(who, 2); plus = false; if (mv[0] === 'd') draw(who, 1); const c = mv.split('-')[1]; if (c) { played[who].push(c); plus = c[1] === 'p' } });
  if (plus && moves.length) draw(moves.length % 2, 2);   // a +2 was just played: the next player already holds the two cards
  const hand = who => got[who].filter(c => !played[who].includes(c));
  return { start: d[2 * CARDS.hand], mine: hand(mine), theirs: hand(1 - mine).length, left: d.length - next, hands: [hand(0), hand(1)] } }
// Battleships: 8 by 8, ships of 4, 3, 3 and 2 squares. A secret is the squares of each ship, like "00,01,02,03;20,30,40;..."
const SHIPS = [4, 3, 3, 2];
function shipsOk(secret) { const ships = String(secret || '').split(';').map(s => s.split(',')); if (ships.length !== SHIPS.length) return false; const seen = new Set();
  return ships.every((cells, i) => { if (cells.length !== SHIPS[i] || !cells.every(c => /^[0-7][0-7]$/.test(c) && !seen.has(c) && seen.add(c))) return false;
    const rs = cells.map(c => +c[0]), cs = cells.map(c => +c[1]), row = rs.every(r => r === rs[0]), col = cs.every(c => c === cs[0]), line = (row ? cs : rs).slice().sort((x, y) => x - y);
    return (row || col) && line.every((v, k) => !k || v === line[k - 1] + 1) }) }
const PARENT = { passwordMin: 8, tries: 8, lockSeconds: 900 };   // 8 wrong parent passwords locks the parents' page for 15 minutes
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

// ----- the parent who runs a class: one password per class, scrambled 100,000 times before it is stored -----
async function scramble(password, saltHex) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const salt = new Uint8Array(saltHex.match(/../g).map(h => parseInt(h, 16)));
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 100000 }, key, 256);
  return [...new Uint8Array(bits)].map(b => b.toString(16).padStart(2, '0')).join('');
}
async function parentGate(db, body) {   // gives back the class when the parent password is right
  const cls = await db.prepare('SELECT id, code, parent_hash, parent_salt, parent_fails, parent_fail_at FROM classes WHERE code = ?').bind(tidyCode(body.code)).first();
  if (!cls) return { stop: fail('no-class', 404) };
  if (!cls.parent_hash) return { stop: fail('no-parent-yet', 409) };
  const now = Math.floor(Date.now() / 1000), recent = now - cls.parent_fail_at < PARENT.lockSeconds;
  if (cls.parent_fails >= PARENT.tries && recent) return { stop: fail('locked', 423) };
  if (await scramble(String(body.password || ''), cls.parent_salt) !== cls.parent_hash) {
    await db.prepare('UPDATE classes SET parent_fails = ?, parent_fail_at = ? WHERE id = ?').bind(recent ? cls.parent_fails + 1 : 1, now, cls.id).run();
    return { stop: fail('wrong-password', 403) };
  }
  if (cls.parent_fails) await db.prepare('UPDATE classes SET parent_fails = 0 WHERE id = ?').bind(cls.id).run();
  return { cls };
}
async function parentApi(db, path, body) {
  if (path === '/api/parent/claim') {   // the first time only: whoever runs the class chooses the password
    const cls = await db.prepare('SELECT id, parent_hash FROM classes WHERE code = ?').bind(tidyCode(body.code)).first();
    if (!cls) return fail('no-class', 404);
    if (cls.parent_hash) return fail('already-set', 409);
    const password = String(body.password || '');
    if (password.length < PARENT.passwordMin || password.length > 100) return fail('short-password');
    const salt = newToken().slice(0, 32);
    const done = await db.prepare("UPDATE classes SET parent_hash = ?, parent_salt = ?, parent_fails = 0 WHERE id = ? AND parent_hash = ''").bind(await scramble(password, salt), salt, cls.id).run();
    return done.meta.changes ? json({ ok: true }) : fail('already-set', 409);
  }
  const gate = await parentGate(db, body);
  if (gate.stop) return gate.stop;
  const cls = gate.cls, id = Number(body.id) || 0;
  if (path === '/api/parent/list') {
    const stories = await db.prepare('SELECT s.id, s.title, s.body, s.pages, s.lang, s.status, s.created_at AS at, p.nickname FROM stories s JOIN players p ON p.id = s.player_id WHERE s.class_id = ? ORDER BY s.id DESC').bind(cls.id).all();
    const players = await db.prepare('SELECT p.id, p.nickname, p.key_fails, p.created_at AS at, (SELECT count(*) FROM scores s WHERE s.player_id = p.id) AS scores FROM players p WHERE p.class_id = ? ORDER BY p.nick_key').bind(cls.id).all();
    const tidy = s => ({ id: s.id, title: s.title, pages: pagesOf(s), lang: s.lang, nickname: s.nickname, at: s.at });
    const ch = await db.prepare('SELECT id, title_en, title_fr, status FROM challenges WHERE class_id = ? ORDER BY id DESC').bind(cls.id).all();
    const en = await db.prepare('SELECT e.id, e.challenge_id, e.title, e.media_id, e.status, p.nickname, (SELECT count(*) FROM entry_stars x WHERE x.entry_id = e.id) AS stars FROM entries e JOIN players p ON p.id = e.player_id WHERE e.class_id = ? ORDER BY e.id').bind(cls.id).all();
    const challenges = ch.results.map(c => ({ id: c.id, title: { en: c.title_en, fr: c.title_fr }, open: c.status === 'open', entries: en.results.filter(e => e.challenge_id === c.id).map(e => ({ id: e.id, title: e.title, clip: e.media_id, nickname: e.nickname, waiting: e.status !== 'ok', stars: e.stars })) }));
    const lt = await db.prepare('SELECT l.id, l.kind, l.body, l.status, l.opened, l.reply, l.created_at AS at, p.nickname FROM letters l JOIN players p ON p.id = l.player_id WHERE l.class_id = ? ORDER BY l.id DESC').bind(cls.id).all();
    const own = await db.prepare('SELECT owner_player_id AS id FROM classes WHERE id = ?').bind(cls.id).first();
    return json({ classCode: cls.code, challenges, ownerId: own.id || 0, letters: lt.results.map(l => ({ id: l.id, kind: l.kind, body: l.body, nickname: l.nickname, passed: l.status === 'passed', opened: !!l.opened, reply: l.reply, at: l.at })), waiting: stories.results.filter(s => s.status !== 'ok').map(tidy), shelf: stories.results.filter(s => s.status === 'ok').map(tidy),
      players: players.results.map(p => ({ id: p.id, nickname: p.nickname, scores: p.scores, locked: p.key_fails >= MAX_KEY_FAILS, at: p.at })) });
  }
  if (path === '/api/parent/media') {   // the parent looks at a picture or listens to a recording before approving
    const m = await db.prepare('SELECT mime, data FROM media WHERE id = ? AND class_id = ?').bind(id, cls.id).first();
    return m ? sendMedia(m) : fail('not-found', 404);
  }
  if (path === '/api/parent/story') {
    if (body.action === 'approve') await db.prepare("UPDATE stories SET status = 'ok' WHERE id = ? AND class_id = ?").bind(id, cls.id).run();
    else if (body.action === 'delete') await db.batch([db.prepare('DELETE FROM media WHERE story_id = ? AND class_id = ?').bind(id, cls.id), db.prepare('DELETE FROM stories WHERE id = ? AND class_id = ?').bind(id, cls.id)]);
    else return fail('bad-action');
    return json({ ok: true });
  }
  if (path === '/api/parent/letter') {   // pass a letter on to the mailbox owner, answer it, or throw it away
    if (body.action === 'pass') await db.prepare("UPDATE letters SET status = 'passed' WHERE id = ? AND class_id = ?").bind(id, cls.id).run();
    else if (body.action === 'reply') { const text = tidyStory(body.text); if (text.length < 1 || text.length > LETTER.max) return fail('letter-length');
      await db.prepare('UPDATE letters SET reply = ?, reply_opened = 0 WHERE id = ? AND class_id = ?').bind(text, id, cls.id).run() }
    else if (body.action === 'delete') await db.prepare('DELETE FROM letters WHERE id = ? AND class_id = ?').bind(id, cls.id).run();
    else return fail('bad-action');
    return json({ ok: true });
  }
  if (path === '/api/parent/challenge') {   // start a new challenge (the one before closes), close one, open it again, or delete it with all its clips
    if (body.action === 'new') {
      const en = tidyLine(body.en), fr = tidyLine(body.fr) || en;
      if (en.length < 2 || en.length > CHALLENGE.titleMax || fr.length > CHALLENGE.titleMax) return fail('challenge-title');
      const n = await db.prepare('SELECT count(*) AS n FROM challenges WHERE class_id = ?').bind(cls.id).first();
      if (n.n >= CHALLENGE.keep) return fail('challenge-many', 429);
      await db.batch([db.prepare("UPDATE challenges SET status = 'closed' WHERE class_id = ?").bind(cls.id), db.prepare('INSERT INTO challenges (class_id, title_en, title_fr) VALUES (?, ?, ?)').bind(cls.id, en, fr)]);
    } else if (body.action === 'close') await db.prepare("UPDATE challenges SET status = 'closed' WHERE id = ? AND class_id = ?").bind(id, cls.id).run();
    else if (body.action === 'open') await db.batch([db.prepare("UPDATE challenges SET status = 'closed' WHERE class_id = ?").bind(cls.id), db.prepare("UPDATE challenges SET status = 'open' WHERE id = ? AND class_id = ?").bind(id, cls.id)]);
    else if (body.action === 'delete') await db.batch([
      db.prepare('DELETE FROM entry_stars WHERE challenge_id = ? AND challenge_id IN (SELECT id FROM challenges WHERE class_id = ?)').bind(id, cls.id),
      db.prepare('DELETE FROM media WHERE class_id = ? AND entry_id IN (SELECT id FROM entries WHERE challenge_id = ?)').bind(cls.id, id),
      db.prepare('DELETE FROM entries WHERE challenge_id = ? AND class_id = ?').bind(id, cls.id),
      db.prepare('DELETE FROM challenges WHERE id = ? AND class_id = ?').bind(id, cls.id)]);
    else return fail('bad-action');
    return json({ ok: true });
  }
  if (path === '/api/parent/entry') {   // watch a clip, then show it to the class or delete it
    if (body.action === 'approve') await db.prepare("UPDATE entries SET status = 'ok' WHERE id = ? AND class_id = ?").bind(id, cls.id).run();
    else if (body.action === 'delete') await db.batch([db.prepare('DELETE FROM entry_stars WHERE entry_id IN (SELECT id FROM entries WHERE id = ? AND class_id = ?)').bind(id, cls.id),
      db.prepare('DELETE FROM media WHERE entry_id = ? AND class_id = ?').bind(id, cls.id), db.prepare('DELETE FROM entries WHERE id = ? AND class_id = ?').bind(id, cls.id)]);
    else return fail('bad-action');
    return json({ ok: true });
  }
  if (path === '/api/parent/player') {
    const p = await db.prepare('SELECT id FROM players WHERE id = ? AND class_id = ?').bind(id, cls.id).first();
    if (!p) return fail('no-player', 404);
    if (body.action === 'unlock') await db.prepare('UPDATE players SET key_fails = 0 WHERE id = ?').bind(id).run();
    else if (body.action === 'owner') await db.prepare('UPDATE classes SET owner_player_id = ? WHERE id = ?').bind(id, cls.id).run();   // this player's mailbox gets the letters
    else if (body.action === 'remove') await db.batch([db.prepare('DELETE FROM entry_stars WHERE player_id = ? OR entry_id IN (SELECT id FROM entries WHERE player_id = ?)').bind(id, id)]
      .concat([db.prepare('UPDATE classes SET owner_player_id = NULL WHERE owner_player_id = ?').bind(id)], [db.prepare('DELETE FROM matches WHERE a_id = ? OR b_id = ?').bind(id, id)], ['scores', 'devices', 'media', 'stories', 'entries', 'letters', 'ghosts'].map(t => db.prepare(`DELETE FROM ${t} WHERE player_id = ?`).bind(id)), db.prepare('DELETE FROM players WHERE id = ?').bind(id)));
    else return fail('bad-action');
    return json({ ok: true });
  }
  return fail('not-found', 404);
}
const tidyLine = s => String(s || '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
const tidyStory = s => String(s || '').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ').replace(/[ \t]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim();

const pagesOf = s => { try { const p = JSON.parse(s.pages || ''); if (Array.isArray(p) && p.length) return p } catch {} return [{ text: s.body, pic: null, sound: null }] };
const sendMedia = m => new Response(new Uint8Array(m.data), { headers: { 'content-type': m.mime, 'cache-control': 'private, max-age=86400', 'x-content-type-options': 'nosniff' } });

async function api(request, env, path) {
  const db = env.DB, method = request.method;
  if (path === '/api/media' && method === 'POST') {   // a picture or a voice recording for a story. It arrives as the file itself, not as JSON
    const me = await whoIs(request, db); if (!me) return fail('who-are-you', 401);
    const kind = new URL(request.url).searchParams.get('kind'), rule = MEDIA[kind], mime = (request.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
    if (!rule || kind === 'spare' || !rule.types.includes(mime)) return fail('media-type');
    const data = await request.arrayBuffer();
    if (!data.byteLength) return fail('media-type');
    if (data.byteLength > rule.max) return fail('media-big', 413);
    await db.prepare("DELETE FROM media WHERE player_id = ? AND story_id IS NULL AND entry_id IS NULL AND created_at < datetime('now', '-1 day')").bind(me.id).run();   // tidy away files that never went into a story
    if (kind === 'clip') await db.prepare("DELETE FROM media WHERE player_id = ? AND kind = 'clip' AND entry_id IS NULL").bind(me.id).run();   // clips are big, so only the newest unsent one is kept
    const n = await db.prepare('SELECT count(*) AS n FROM media WHERE player_id = ? AND story_id IS NULL AND entry_id IS NULL').bind(me.id).first();
    if (n.n >= MEDIA.spare) return fail('media-many', 429);
    const made = await db.prepare('INSERT INTO media (class_id, player_id, kind, mime, size, data) VALUES (?, ?, ?, ?, ?, ?)').bind(me.class_id, me.id, kind, mime, data.byteLength, data).run();
    return json({ id: made.meta.last_row_id });
  }
  if (path.startsWith('/api/media/') && method === 'GET') {   // only your own class can fetch it, and only once the story is approved (or it is your own)
    const me = await whoIs(request, db); if (!me) return fail('who-are-you', 401);
    const m = await db.prepare("SELECT m.mime, m.data FROM media m LEFT JOIN stories s ON s.id = m.story_id LEFT JOIN entries e ON e.id = m.entry_id WHERE m.id = ? AND m.class_id = ? AND (m.player_id = ? OR s.status = 'ok' OR e.status = 'ok')").bind(Number(path.slice(11)) || 0, me.class_id, me.id).first();
    return m ? sendMedia(m) : fail('not-found', 404);
  }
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

  if (path.startsWith('/api/parent/')) return method === 'POST' ? parentApi(db, path, body) : fail('not-found', 404);

  const me = await whoIs(request, db);
  if (!me) return fail('who-are-you', 401);

  if (path === '/api/stories' && method === 'GET') {   // the class's stories that a parent has approved, plus your own that are still waiting
    const rows = await db.prepare("SELECT s.id, s.title, s.body, s.pages, s.lang, s.status, s.player_id, p.nickname FROM stories s JOIN players p ON p.id = s.player_id WHERE s.class_id = ? AND (s.status = 'ok' OR s.player_id = ?) ORDER BY s.id").bind(me.class_id, me.id).all();
    return json({ stories: rows.results.map(s => ({ id: s.id, title: s.title, pages: pagesOf(s), lang: s.lang, author: s.nickname, mine: s.player_id === me.id, waiting: s.status !== 'ok' })) });
  }
  if (path === '/api/stories' && method === 'POST') {   // a new story always starts as waiting
    const title = tidyLine(body.title), lang = body.lang === 'fr' ? 'fr' : 'en';
    const raw = Array.isArray(body.pages) && body.pages.length ? body.pages : [{ text: body.body }];
    if (raw.length > STORY.pagesMax) return fail('story-long');
    const pages = raw.map(p => ({ text: tidyStory(p && p.text), pic: Number(p && p.pic) || null, sound: Number(p && p.sound) || null })), text = pages.map(p => p.text).filter(Boolean).join('\n\n');
    if (title.length < 2 || title.length > STORY.titleMax) return fail('story-title');
    if (text.length < STORY.bodyMin) return fail('story-short');
    if (text.length > STORY.bodyMax || pages.some(p => p.text.length > STORY.pageMax)) return fail('story-long');
    const n = await db.prepare("SELECT (SELECT count(*) FROM stories WHERE player_id = ? AND status != 'ok') AS mine, (SELECT count(*) FROM stories WHERE class_id = ?) AS everyone").bind(me.id, me.class_id).first();
    if (n.mine >= STORY.waitingEach) return fail('story-wait', 429);
    if (n.everyone >= STORY.perClass) return fail('story-full', 429);
    const ids = pages.flatMap(p => [[p.pic, 'pic'], [p.sound, 'sound']]).filter(x => x[0]);
    for (const [id, kind] of ids) {   // every picture and recording must be this player's own, and not already in another story
      const m = await db.prepare('SELECT id FROM media WHERE id = ? AND player_id = ? AND kind = ? AND story_id IS NULL').bind(id, me.id, kind).first();
      if (!m) return fail('media-gone');
    }
    const made = await db.prepare('INSERT INTO stories (class_id, player_id, lang, title, body, pages) VALUES (?, ?, ?, ?, ?, ?)').bind(me.class_id, me.id, lang, title, text, JSON.stringify(pages)).run();
    if (ids.length) await db.batch(ids.map(([id]) => db.prepare('UPDATE media SET story_id = ? WHERE id = ? AND player_id = ?').bind(made.meta.last_row_id, id, me.id)));
    return json({ ok: true });
  }

  // ----- playing a classmate on another tablet -----
  if (path === '/api/ghost' && method === 'POST') {   // my best run of a race. Only a better one replaces it
    const game = String(body.game || ''), score = Number(body.score), xs = Array.isArray(body.xs) ? body.xs.slice(0, 600).map(n => Math.round(Number(n) || 0)) : [];
    if (!GAME_NAME.test(game) || !LOWER_IS_BETTER.test(game) || !(score > 0 && score < 1e6) || xs.length < 8) return fail('bad-ghost');
    await db.prepare("INSERT INTO ghosts (player_id, game, score, data) VALUES (?, ?, ?, ?) ON CONFLICT (player_id, game) DO UPDATE SET score = excluded.score, data = excluded.data, updated_at = datetime('now') WHERE excluded.score < ghosts.score").bind(me.id, game, score, JSON.stringify(xs)).run();
    return json({ ok: true });
  }
  if (path === '/api/ghosts' && method === 'GET') {   // the fastest classmates' runs of one race
    const rows = await db.prepare('SELECT g.score, g.data, p.nickname FROM ghosts g JOIN players p ON p.id = g.player_id WHERE p.class_id = ? AND p.hidden = 0 AND g.game = ? AND g.player_id != ? ORDER BY g.score LIMIT 8').bind(me.class_id, String(new URL(request.url).searchParams.get('game') || ''), me.id).all();
    return json({ ghosts: rows.results.map(g => ({ nickname: g.nickname, t: g.score, xs: JSON.parse(g.data) })) });
  }
  if (path === '/api/classmates') {
    const rows = await db.prepare('SELECT id, nickname FROM players WHERE class_id = ? AND id != ? AND hidden = 0 ORDER BY nick_key').bind(me.class_id, me.id).all();
    return json({ players: rows.results });
  }
  const seeMatch = (m, full) => { const mine = m.a_id === me.id ? 0 : 1, moves = JSON.parse(m.moves);
    return { id: m.id, game: m.game, me: mine, opponent: mine ? m.a_name : m.b_name, status: m.status, result: m.result, count: moves.length, myTurn: m.status === 'playing' && moves.length % 2 === mine,
      ...(full ? { moves, sticker: mine ? m.sticker_a : m.sticker_b, stickerN: mine ? m.sticker_a_n : m.sticker_b_n } : {}),
      ...(full && m.game === 'cards' ? (v => ({ cards: { start: v.start, mine: v.mine, theirs: v.theirs, left: v.left } }))(cardsView(m, moves, mine)) : {}),
      ...(full && m.game === 'ships' ? { ready: [!!m.secret_a, !!m.secret_b], secret: mine ? m.secret_b : m.secret_a, theirSecret: m.status === 'done' ? (mine ? m.secret_a : m.secret_b) : '' } : {}) } };
  const MATCH_ROW = 'SELECT m.*, pa.nickname AS a_name, pb.nickname AS b_name FROM matches m JOIN players pa ON pa.id = m.a_id JOIN players pb ON pb.id = m.b_id';
  if (path === '/api/matches' && method === 'GET') {
    await db.prepare("DELETE FROM matches WHERE class_id = ? AND updated_at < datetime('now', ?)").bind(me.class_id, '-' + MATCH.keepDays + ' days').run();
    const rows = await db.prepare(MATCH_ROW + " WHERE ((m.a_id = ?1 AND m.hide_a = 0) OR (m.b_id = ?1 AND m.hide_b = 0)) AND m.status != 'declined' ORDER BY m.status = 'done', m.updated_at DESC LIMIT 40").bind(me.id).all();
    const list = rows.results.map(m => seeMatch(m));
    return json({ matches: list, waiting: list.filter(m => m.myTurn || (m.status === 'invited' && m.me === 1)).length });
  }
  if (path === '/api/match' && method === 'GET') {
    const m = await db.prepare(MATCH_ROW + ' WHERE m.id = ? AND (m.a_id = ? OR m.b_id = ?)').bind(Number(new URL(request.url).searchParams.get('id')) || 0, me.id, me.id).first();
    return m ? json({ match: seeMatch(m, true) }) : fail('no-match', 404);
  }
  if (path.startsWith('/api/match/') && method === 'POST') {
    if (path === '/api/match/new') {
      if (!MATCH.games.includes(body.game)) return fail('bad-game');
      const other = await db.prepare('SELECT id FROM players WHERE id = ? AND class_id = ? AND id != ?').bind(Number(body.opponent) || 0, me.class_id, me.id).first();
      if (!other) return fail('no-player', 404);
      const n = await db.prepare("SELECT (SELECT count(*) FROM matches WHERE (a_id = ?1 OR b_id = ?1) AND status IN ('invited', 'playing')) AS open, (SELECT count(*) FROM matches WHERE game = ?3 AND status IN ('invited', 'playing') AND ((a_id = ?1 AND b_id = ?2) OR (a_id = ?2 AND b_id = ?1))) AS same").bind(me.id, other.id, body.game).first();
      if (n.same) return fail('match-same', 409);
      if (n.open >= MATCH.openEach) return fail('match-many', 429);
      const made = await db.prepare('INSERT INTO matches (class_id, game, a_id, b_id, seed) VALUES (?, ?, ?, ?, ?)').bind(me.class_id, body.game, me.id, other.id, 1 + pick(2147483000)).run();
      return json({ id: made.meta.last_row_id });
    }
    if (path === '/api/match/forget') {   // clear finished games out of my own list: one game, or all of them. The other player still has theirs
      const one = body.all ? '' : ' AND id = ' + (Number(body.id) || 0);
      await db.batch([db.prepare(`UPDATE matches SET hide_a = 1 WHERE a_id = ? AND status = 'done'${one}`).bind(me.id), db.prepare(`UPDATE matches SET hide_b = 1 WHERE b_id = ? AND status = 'done'${one}`).bind(me.id),
        db.prepare("DELETE FROM matches WHERE status = 'done' AND hide_a = 1 AND hide_b = 1 AND (a_id = ?1 OR b_id = ?1)").bind(me.id)]);
      return json({ ok: true });
    }
    const m = await db.prepare('SELECT * FROM matches WHERE id = ? AND (a_id = ? OR b_id = ?)').bind(Number(body.id) || 0, me.id, me.id).first();
    if (!m) return fail('no-match', 404);
    const mine = m.a_id === me.id ? 0 : 1, moves = JSON.parse(m.moves), touch = "updated_at = datetime('now')";
    if (path === '/api/match/answer') {   // the invited player says yes or no
      if (mine !== 1 || m.status !== 'invited') return fail('bad-action');
      await db.prepare(`UPDATE matches SET status = ?, ${touch} WHERE id = ?`).bind(body.yes ? 'playing' : 'declined', m.id).run();
      return json({ ok: true });
    }
    if (path === '/api/match/secret') {   // battleships: where I hid my ships. It can be set once, and the other player never sees it until the game is over
      if (m.game !== 'ships' || m.status !== 'playing' || (mine ? m.secret_b : m.secret_a) || !shipsOk(body.secret)) return fail('bad-action');
      await db.prepare(mine ? `UPDATE matches SET secret_b = ?, ${touch} WHERE id = ?` : `UPDATE matches SET secret_a = ?, ${touch} WHERE id = ?`).bind(String(body.secret), m.id).run();
      return json({ ok: true });
    }
    if (path === '/api/match/move') {
      let move = String(body.move || ''); const n = Number(body.n);
      if (n === moves.length - 1 && moves[n].slice(0, move.length) === move && n % 2 === mine) return json({ ok: true });   // the same move sent twice: fine
      if (m.status !== 'playing' || moves.length % 2 !== mine || n !== moves.length) return fail('not-your-turn', 409);
      if (!MOVE[m.game].test(move) || moves.length >= MATCH.movesMax) return fail('bad-move');
      let over = body.over;
      if (m.game === 'cards') { const v = cardsView(m, moves, mine), c = move.split('-')[1]; if (c && !v.mine.includes(c)) return fail('bad-move');   // you can only play a card you hold
        const stuck = move === 'd' && !v.left && moves[moves.length - 1] === 'd'; if (!stuck && !(over === 'win' && c && v.mine.length === 1)) over = '' }   // a win is your last card; when the pile is empty and both pass, fewer cards wins
      if (m.game === 'ships') {   // the server looks at the other player's hidden ships and writes the answer after the shot: m miss, h hit, s sunk
        if (!m.secret_a || !m.secret_b) return fail('not-ready', 409);
        const shots = moves.filter((x, i) => i % 2 === mine).map(x => x.slice(0, 2)); if (shots.includes(move)) return fail('bad-move');
        const ships = (mine ? m.secret_a : m.secret_b).split(';').map(s => s.split(',')), hit = ships.find(s => s.includes(move)); shots.push(move);
        move += !hit ? 'm' : hit.every(c => shots.includes(c)) ? 's' : 'h'; over = ships.every(s => s.every(c => shots.includes(c))) ? 'win' : '';
      }
      moves.push(move);
      const result = over === 'win' ? (mine ? 'b' : 'a') : over === 'lose' ? (mine ? 'a' : 'b') : over === 'draw' ? 'draw' : '';
      await db.prepare(`UPDATE matches SET moves = ?, status = ?, result = ?, ${touch} WHERE id = ?`).bind(JSON.stringify(moves), result ? 'done' : 'playing', result, m.id).run();
      return json({ ok: true });
    }
    if (path === '/api/match/resign') {   // give up, or take back an invitation nobody has answered
      if (m.status === 'invited' && mine === 0) await db.prepare('DELETE FROM matches WHERE id = ?').bind(m.id).run();
      else if (m.status === 'playing') await db.prepare(`UPDATE matches SET status = 'done', result = ?, ${touch} WHERE id = ?`).bind(mine ? 'a' : 'b', m.id).run();
      else return fail('bad-action');
      return json({ ok: true });
    }
    if (path === '/api/match/sticker') {
      const k = Number(body.sticker);
      if (!Number.isInteger(k) || k < 0 || k >= MATCH.stickers || m.status === 'invited' || m.status === 'declined') return fail('bad-action');
      await db.prepare(mine ? 'UPDATE matches SET sticker_b = ?, sticker_b_n = sticker_b_n + 1 WHERE id = ?' : 'UPDATE matches SET sticker_a = ?, sticker_a_n = sticker_a_n + 1 WHERE id = ?').bind(k, m.id).run();
      return json({ ok: true });
    }
    return fail('not-found', 404);
  }

  if (path === '/api/letters' && method === 'GET') {   // the letters you sent (with any answer), and, for the mailbox owner, the letters passed on to you
    const mine = await db.prepare('SELECT id, kind, body, reply, reply_opened, created_at AS at FROM letters WHERE player_id = ? AND hide_sender = 0 ORDER BY id DESC LIMIT 30').bind(me.id).all();
    const own = await db.prepare('SELECT owner_player_id AS id FROM classes WHERE id = ?').bind(me.class_id).first(), owner = own.id === me.id;
    const inbox = owner ? (await db.prepare("SELECT l.id, l.kind, l.body, l.opened, l.created_at AS at, p.nickname FROM letters l JOIN players p ON p.id = l.player_id WHERE l.class_id = ? AND l.status = 'passed' AND l.hide_owner = 0 ORDER BY l.id DESC LIMIT 60").bind(me.class_id).all()).results : [];
    const sent = mine.results.map(l => ({ id: l.id, kind: l.kind, body: l.body, reply: l.reply, replyOpened: !!l.reply_opened, at: l.at }));
    return json({ owner, sent, inbox: inbox.map(l => ({ id: l.id, kind: l.kind, body: l.body, nickname: l.nickname, opened: !!l.opened, at: l.at })),
      unread: sent.filter(l => l.reply && !l.replyOpened).length + inbox.filter(l => !l.opened).length });
  }
  if (path === '/api/letters' && method === 'POST') {
    const text = tidyStory(body.body), kind = LETTER.kinds.includes(body.kind) ? body.kind : 'hello';
    if (text.length < LETTER.min || text.length > LETTER.max) return fail('letter-length');
    const n = await db.prepare("SELECT (SELECT count(*) FROM letters WHERE player_id = ? AND created_at > datetime('now', '-1 day')) AS today, (SELECT count(*) FROM letters WHERE class_id = ?) AS everyone").bind(me.id, me.class_id).first();
    if (n.today >= LETTER.perDay) return fail('letter-wait', 429);
    if (n.everyone >= LETTER.perClass) return fail('letter-full', 429);
    await db.prepare('INSERT INTO letters (class_id, player_id, kind, body) VALUES (?, ?, ?, ?)').bind(me.class_id, me.id, kind, text).run();
    return json({ ok: true });
  }
  if (path === '/api/letters/hide' && method === 'POST') {   // clear a letter out of your own letterbox. what = 'sent' for one you wrote, 'inbox' for one in the owner's mailbox
    const id = Number(body.id) || 0;
    if (body.what === 'inbox') await db.prepare("UPDATE letters SET hide_owner = 1, opened = 1 WHERE id = ? AND class_id = ? AND status = 'passed' AND (SELECT owner_player_id FROM classes WHERE id = ?) = ?").bind(id, me.class_id, me.class_id, me.id).run();
    else await db.prepare('UPDATE letters SET hide_sender = 1, reply_opened = 1 WHERE id = ? AND player_id = ?').bind(id, me.id).run();
    return json({ ok: true });
  }
  if (path === '/api/letters/open' && method === 'POST') {   // an envelope has been opened: your own answer, or a letter in the owner's mailbox
    const id = Number(body.id) || 0;
    await db.batch([db.prepare('UPDATE letters SET reply_opened = 1 WHERE id = ? AND player_id = ?').bind(id, me.id),
      db.prepare("UPDATE letters SET opened = 1 WHERE id = ? AND class_id = ? AND status = 'passed' AND (SELECT owner_player_id FROM classes WHERE id = ?) = ?").bind(id, me.class_id, me.class_id, me.id)]);
    return json({ ok: true });
  }
  if (path === '/api/challenge' && method === 'GET') {   // the newest challenge of the class, with the clips a parent has approved and your own
    const c = await db.prepare('SELECT id, title_en, title_fr, status FROM challenges WHERE class_id = ? ORDER BY id DESC LIMIT 1').bind(me.class_id).first();
    if (!c) return json({ challenge: null });
    const rows = await db.prepare("SELECT e.id, e.title, e.media_id, e.status, e.player_id, p.nickname, (SELECT count(*) FROM entry_stars x WHERE x.entry_id = e.id) AS stars, (SELECT count(*) FROM entry_stars x WHERE x.entry_id = e.id AND x.player_id = ?) AS starred FROM entries e JOIN players p ON p.id = e.player_id WHERE e.challenge_id = ? AND (e.status = 'ok' OR e.player_id = ?) ORDER BY e.id").bind(me.id, c.id, me.id).all();
    const given = await db.prepare('SELECT count(*) AS n FROM entry_stars WHERE challenge_id = ? AND player_id = ?').bind(c.id, me.id).first();
    return json({ challenge: { id: c.id, title: { en: c.title_en, fr: c.title_fr }, open: c.status === 'open', starsLeft: Math.max(0, CHALLENGE.starsEach - given.n),
      entries: rows.results.map(e => ({ id: e.id, title: e.title, clip: e.media_id, nickname: e.nickname, mine: e.player_id === me.id, waiting: e.status !== 'ok', stars: e.stars, starred: !!e.starred })) } });
  }
  if (path === '/api/challenge/enter' && method === 'POST') {   // one clip each. Sending another one replaces the first, and it waits for a parent again
    const c = await db.prepare("SELECT id FROM challenges WHERE id = ? AND class_id = ? AND status = 'open'").bind(Number(body.challenge) || 0, me.class_id).first();
    if (!c) return fail('no-challenge', 404);
    const title = tidyLine(body.title), flat = plain(title).replace(/[^a-z0-9]/g, '');
    if (title.length < 2 || title.length > CHALLENGE.entryTitleMax || RUDE.some(w => flat.includes(w))) return fail('entry-title');
    const m = await db.prepare("SELECT id FROM media WHERE id = ? AND player_id = ? AND kind = 'clip' AND entry_id IS NULL").bind(Number(body.clip) || 0, me.id).first();
    if (!m) return fail('media-gone');
    const old = await db.prepare('SELECT id FROM entries WHERE challenge_id = ? AND player_id = ?').bind(c.id, me.id).first();
    if (old) await db.batch([db.prepare('DELETE FROM entry_stars WHERE entry_id = ?').bind(old.id), db.prepare('DELETE FROM media WHERE entry_id = ? AND player_id = ?').bind(old.id, me.id), db.prepare('DELETE FROM entries WHERE id = ?').bind(old.id)]);
    const made = await db.prepare('INSERT INTO entries (challenge_id, class_id, player_id, title, media_id) VALUES (?, ?, ?, ?, ?)').bind(c.id, me.class_id, me.id, title, m.id).run();
    await db.prepare('UPDATE media SET entry_id = ? WHERE id = ?').bind(made.meta.last_row_id, m.id).run();
    return json({ ok: true });
  }
  if (path === '/api/challenge/star' && method === 'POST') {   // give a star to a classmate's clip, or take it back
    const e = await db.prepare("SELECT e.id, e.challenge_id, e.player_id FROM entries e JOIN challenges c ON c.id = e.challenge_id WHERE e.id = ? AND e.class_id = ? AND e.status = 'ok' AND c.status = 'open'").bind(Number(body.entry) || 0, me.class_id).first();
    if (!e) return fail('no-challenge', 404);
    if (e.player_id === me.id) return fail('own-clip');
    if (body.on === false) await db.prepare('DELETE FROM entry_stars WHERE entry_id = ? AND player_id = ?').bind(e.id, me.id).run();
    else {
      const given = await db.prepare('SELECT count(*) AS n FROM entry_stars WHERE challenge_id = ? AND player_id = ?').bind(e.challenge_id, me.id).first();
      if (given.n >= CHALLENGE.starsEach) return fail('no-stars', 429);
      await db.prepare('INSERT OR IGNORE INTO entry_stars (entry_id, player_id, challenge_id) VALUES (?, ?, ?)').bind(e.id, me.id, e.challenge_id).run();
    }
    return json({ ok: true });
  }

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
    const rows = await db.prepare("SELECT s.game, s.score, p.nickname, p.id FROM scores s JOIN players p ON p.id = s.player_id WHERE p.class_id = ? AND p.hidden = 0 AND s.game != 'stars'").bind(me.class_id).all();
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
