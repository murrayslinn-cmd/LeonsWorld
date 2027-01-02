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
const CHALLENGE = { titleMax: 60, entryTitleMax: 40, starsEach: 3, keep: 12 };   // each player has 3 stars to give in each box, never to their own build. The class parent can add up to 12 boxes of their own
const BOXES = {   // the boxes on Léon's Workbench that take photos and clips. The ids are the ones in public/bench.js
  speed: ['Speed Trap', 'Le radar'], tower: ['Avalanche Tower', 'La tour anti-avalanche'], catapult: ['Snowball Catapult', 'La catapulte à boules de neige'], controller: ['Invent a Controller', 'Invente une manette'],
  chain: ['Chain Reaction Cannon', 'La réaction en chaîne'], bars: ['Handlebars', 'Le guidon'], shout: ['Shout-o-Meter', 'Le cri-o-mètre'], mind: ['The Mind Reader', 'Le lecteur de pensées']
};
const LETTER = { min: 3, max: 600, perDay: 3, perClass: 300, kinds: ['idea', 'question', 'problem', 'hello'] };   // letters to the people who run the class. Nobody but the class parent sees one unless the parent passes it on
const MATCH = { games: ['chess', 'four', 'draughts', 'times', 'target', 'sudoku', 'cards', 'ships', 'pool', 'darts', 'golf', 'hoops', 'sail'], openEach: 8, movesMax: 600, stickers: 16, keepDays: 30 };   // board games against a classmate on another tablet. Stickers are numbers from a fixed list: no typed words
const MOVE = { chess: /^[a-h][1-8][a-h][1-8][nbrq]?$/, four: /^[0-6]$/, draughts: /^\d{1,2}(-\d{1,2}){1,12}$/, times: /^[01][1-9]$/, target: /^s\d{1,2}$/, sudoku: /^t\d{1,5}$/, cards: /^(d|p-([abcd][1-9p]|w[0-3]-[abcd]))$/, ships: /^[0-7][0-7]$/,
  pool: /^[0-9a-z.,;:|>-]{3,2400}$/,   // one visit to the table: each shot (angle, power) and where every ball stopped. The tablets do the physics; the server only passes it on
  darts: /^[stdbm]\d{1,2}(,[stdbm]\d{1,2}){0,2}$/,
  hoops: /^-?\d{1,5}\.-?\d{1,5}\.-?\d{1,5}\.-?\d{1,5}\.-?\d{1,5}\.[01]$/,   // basketball, Copy my shot: one shot. Where the shooter stood, how the ball left the hands, and whether it went in, so the other tablet can show it
  sail: /^t\d{2,5}(;-?\d{1,3}\.-?\d{1,3}){4,400}$/,   // a sailing race: the time in tenths of a second, then where the boat was every two seconds, so the other sailor can race its ghost
  golf: /^g\d{1,2}(;-?\d{1,5}\.\d{1,4}\.\d{1,7}\.-?\d{1,6}\.-?\d{1,6}\.[0-3]){0,9}$/ };   // one hole played by one player: the number of shots, then each shot (angle, power, when, where the ball stopped, what happened) so the other tablet can show it   // one visit: up to three darts, like t20,s5,d16 (single, double, triple, bull, miss)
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
// Mini golf holes that children build. The green is always the same rectangle; the pieces are checked one by one, so nothing odd can be stored.
const GOLF = { perClass: 60, waitingEach: 3, nameMax: 24, pieces: 14, courseMax: 9 };
function tidyHole(h) {
  if (!h || typeof h !== 'object') return null;
  const int = (v, lo, hi) => { const n = Math.round(Number(v)); return Number.isFinite(n) && n >= lo && n <= hi ? n : NaN }, dec = (v, lo, hi) => { const n = Math.round(Number(v) * 10) / 10; return Number.isFinite(n) && Math.abs(n) >= lo && Math.abs(n) <= hi ? n : NaN };
  const ok = a => a.every(n => !Number.isNaN(n)), X = v => int(v, 40, 320), Y = v => int(v, 40, 560);
  const out = { tee: [int(h.tee && h.tee[0], 52, 308), int(h.tee && h.tee[1], 52, 548)], cup: [int(h.cup && h.cup[0], 56, 304), int(h.cup && h.cup[1], 56, 544)], green: [[40, 40, 320, 40, 320, 560, 40, 560]] };
  if (!ok(out.tee) || !ok(out.cup) || Math.hypot(out.tee[0] - out.cup[0], out.tee[1] - out.cup[1]) < 60) return null;
  const box = z => { const b = [X(z[0]), Y(z[1]), int(z[2], 20, 280), int(z[3], 20, 520)]; return ok(b) && b[0] + b[2] <= 320 && b[1] + b[3] <= 560 ? b : [NaN] };
  const kinds = { wall: z => [X(z[0]), Y(z[1]), X(z[2]), Y(z[3])], sand: box, water: box, ice: box, slope: z => [...box(z), int(z[4], -300, 300), int(z[5], -300, 300)],
    bump: z => [X(z[0]), Y(z[1]), int(z[2], 10, 26)], mill: z => [X(z[0]), Y(z[1]), int(z[2], 40, 90), dec(z[3], .5, 2)], block: z => [X(z[0]), Y(z[1]), int(z[2], 30, 120), int(z[3], 10, 30), int(z[4], -200, 200), int(z[5], -200, 200), dec(z[6], 1, 5)] };
  let count = 0;
  for (const k in kinds) { if (h[k] === undefined) continue; if (!Array.isArray(h[k])) return null; const list = [];
    for (const z of h[k]) { if (!Array.isArray(z)) return null; const piece = kinds[k](z); if (!ok(piece)) return null; list.push(piece); if (++count > GOLF.pieces) return null }
    if (list.length) out[k] = list }
  return out;
}
const holeOut = r => ({ ...JSON.parse(r.data), name: [r.name, r.name], par: r.par, by: r.nickname, id: r.id });
const PARENT = { passwordMin: 8, tries: 8, lockSeconds: 900 };   // 8 wrong parent passwords locks the parents' page for 15 minutes
const RUDE = ['fuck', 'shit', 'bitch', 'cunt', 'dick', 'cock', 'pussy', 'nigg', 'fag', 'whore', 'slut', 'bastard', 'wank', 'penis', 'vagin', 'sex', 'porn', 'nazi', 'hitler', 'rape', 'kill',
  'merde', 'putain', 'pute', 'salope', 'salaud', 'connard', 'connasse', 'encul', 'nique', 'couille', 'batard', 'bordel', 'zizi', 'viol', 'tuer'];
const JOKE = { qMax: 200, aMax: 160, waitingEach: 3, perClass: 300, key: /^((en|fr)\d{1,4}|k\d{1,9})$/ };   // jokes the crew sends in to the Joke Machine, and the crew's HA HA and GROAN votes
const JOKE_TABLES = [
  "CREATE TABLE IF NOT EXISTS jokes ( id INTEGER PRIMARY KEY AUTOINCREMENT, class_id INTEGER NOT NULL REFERENCES classes(id), player_id INTEGER NOT NULL REFERENCES players(id), lang TEXT NOT NULL DEFAULT 'en', q TEXT NOT NULL, a TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'waiting', created_at TEXT NOT NULL DEFAULT (datetime('now')) )",
  'CREATE INDEX IF NOT EXISTS jokes_class ON jokes(class_id, status)',
  "CREATE TABLE IF NOT EXISTS joke_votes ( class_id INTEGER NOT NULL REFERENCES classes(id), player_id INTEGER NOT NULL REFERENCES players(id), joke TEXT NOT NULL, vote INTEGER NOT NULL, updated_at TEXT NOT NULL DEFAULT (datetime('now')), PRIMARY KEY (player_id, joke) )",
  'CREATE INDEX IF NOT EXISTS joke_votes_class ON joke_votes(class_id, joke)'
];
let jokesReady = false;
// A player's character: nine letters or digits, one for each part (see public/me.js). The numbers are how many choices each part has: keep them in step with ME there.
const LOOK_SIZES = [6, 8, 10, 6, 12, 12, 8, 5, 3], LOOK_LEON = 'leon';   // 'leon' is Léon's own figure. It is only ever set by hand in the database, and a player who has it keeps it
const lookOk = c => typeof c === 'string' && c.length === LOOK_SIZES.length && [...c].every((ch, i) => { const n = '0123456789abcdefghijklmnopqrstuvwxyz'.indexOf(ch); return n >= 0 && n < LOOK_SIZES[i] });
let looksReady = false;
async function lookTable(db) {   // the same table as db/migrate-15-looks.sql, made the first time it is needed
  if (looksReady) return; await db.prepare("CREATE TABLE IF NOT EXISTS looks (player_id INTEGER PRIMARY KEY REFERENCES players(id), look TEXT NOT NULL, updated_at TEXT NOT NULL DEFAULT (datetime('now')))").run(); looksReady = true;
}
async function jokeTables(db) {   // the same tables as db/migrate-14-jokes.sql, made the first time they are needed
  if (jokesReady) return; await db.batch(JOKE_TABLES.map(q => db.prepare(q))); jokesReady = true;
}
const rudeWords = text => plain(text).split(/[^a-z0-9]+/).some(w => RUDE.some(r => w.startsWith(r)));   // looks at the start of each word, so 'computer' and 'grapes' are fine
const PUSH = { perPlayer: 6, ttl: 86400, contact: 'https://leonsworld.app',   // notifications when the site is closed. A player can switch them on for up to 6 devices
  hosts: /^(fcm\.googleapis\.com|android\.googleapis\.com|[a-z0-9.-]+\.push\.services\.mozilla\.com|[a-z0-9.-]+\.notify\.windows\.com|[a-z0-9.-]+\.push\.apple\.com)$/,   // the only places the server will ever send one to
  arcade: ['pool', 'darts', 'golf', 'hoops', 'sail'],
  games: { en: { chess: 'Chess', four: 'Four in a Row', draughts: 'Draughts', times: 'Times-Table Four', target: 'Number Target', sudoku: 'Sudoku', cards: 'Yeti Cards', ships: 'Battleships', pool: 'Pool', darts: 'Darts', golf: 'Mini Golf', hoops: 'Basketball', sail: 'Lake Sailing' },
    fr: { chess: 'Échecs', four: 'Puissance Quatre', draughts: 'Dames', times: 'Puissance Tables', target: 'Le Compte est Bon', sudoku: 'Sudoku', cards: 'Cartes Yéti', ships: 'Bataille Navale', pool: 'Billard', darts: 'Fléchettes', golf: 'Mini-golf', hoops: 'Basket', sail: 'Voile sur le lac' } },
  says: { en: { invite: (n, g) => n + ' invites you to play ' + g + '!', yes: (n, g) => n + ' said yes! Time to play ' + g + '.', turn: (n, g) => 'Your turn! ' + n + ' has played in ' + g + '.', done: (n, g) => 'Your game of ' + g + ' with ' + n + ' is finished. Come and see!', test: () => 'It works! This is how you will hear that a friend wants to play.' },
    fr: { invite: (n, g) => n + ' t\'invite à jouer : ' + g + ' !', yes: (n, g) => n + ' a dit oui ! C\'est parti : ' + g + '.', turn: (n, g) => 'À toi de jouer ! ' + n + ' a joué (' + g + ').', done: (n, g) => 'Ta partie avec ' + n + ' est finie (' + g + '). Viens voir !', test: () => 'Ça marche ! C\'est comme ça que tu sauras qu\'un copain veut jouer.' } } };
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

// ----- notifications (Web Push). The message is locked so that only the player's own browser can read it; Google or Apple only carry it -----
const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = s => Uint8Array.from(atob(String(s).replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const glue = (...parts) => { const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let at = 0; for (const p of parts) { out.set(p, at); at += p.length } return out };
async function hkdf(salt, ikm, info, len) {
  const key = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, key, len * 8));
}
async function lockPush(sub, text) {   // RFC 8291, "aes128gcm"
  const enc = new TextEncoder(), theirs = unb64u(sub.p256dh), auth = unb64u(sub.auth);
  const theirKey = await crypto.subtle.importKey('raw', theirs, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const pair = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const ours = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey));
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: theirKey }, pair.privateKey, 256));
  const ikm = await hkdf(auth, shared, glue(enc.encode('WebPush: info\0'), theirs, ours), 32), salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16), nonce = await hkdf(salt, ikm, enc.encode('Content-Encoding: nonce\0'), 12);
  const key = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const body = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, key, glue(enc.encode(text), new Uint8Array([2]))));
  const head = new Uint8Array(21); head.set(salt); new DataView(head.buffer).setUint32(16, 4096); head[20] = ours.length;
  return glue(head, ours, body);
}
let vapidKept = null;
async function vapid(db) {   // the server's own signing key. It is made the first time it is needed and kept in the database
  if (vapidKept) return vapidKept;
  let row = await db.prepare("SELECT v FROM settings WHERE k = 'vapid'").first();
  if (!row) {
    const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    const v = JSON.stringify({ jwk: await crypto.subtle.exportKey('jwk', pair.privateKey), pub: b64u(await crypto.subtle.exportKey('raw', pair.publicKey)) });
    await db.prepare("INSERT OR IGNORE INTO settings (k, v) VALUES ('vapid', ?)").bind(v).run();
    row = await db.prepare("SELECT v FROM settings WHERE k = 'vapid'").first();
  }
  const kept = JSON.parse(row.v);
  return vapidKept = { pub: kept.pub, key: await crypto.subtle.importKey('jwk', kept.jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']) };
}
async function sendPush(db, sub, message, topic) {
  let status = 0;
  try {
    const v = await vapid(db), enc = new TextEncoder(), where = new URL(sub.endpoint);
    const claim = b64u(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' }))) + '.' + b64u(enc.encode(JSON.stringify({ aud: where.origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: PUSH.contact })));
    const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, v.key, enc.encode(claim));
    const r = await fetch(sub.endpoint, { method: 'POST', body: await lockPush(sub, JSON.stringify(message)),
      headers: { authorization: 'vapid t=' + claim + '.' + b64u(sig) + ', k=' + v.pub, 'content-encoding': 'aes128gcm', 'content-type': 'application/octet-stream', ttl: String(PUSH.ttl), urgency: 'high', ...(topic ? { topic } : {}) } });
    status = r.status;
  } catch (e) { console.error('push', e); status = -1 }
  if (status === 404 || status === 410) await db.prepare('DELETE FROM push_subs WHERE id = ?').bind(sub.id).run();   // that browser has switched notifications off
  else await db.prepare("UPDATE push_subs SET last_status = ?, last_at = datetime('now'), fails = CASE WHEN ? BETWEEN 200 AND 299 THEN 0 ELSE fails + 1 END WHERE id = ?").bind(status, status, sub.id).run();
  return status;
}
async function tell(db, playerId, kind, from, game, matchId) {   // tell every device of one player, each in its own language
  const subs = await db.prepare('SELECT id, endpoint, p256dh, auth, lang FROM push_subs WHERE player_id = ? AND fails < 8').bind(playerId).all(), out = [];
  for (const sub of subs.results) { const lang = sub.lang === 'fr' ? 'fr' : 'en';
    out.push(await sendPush(db, sub, { title: "Léon's World", body: PUSH.says[lang][kind](from, PUSH.games[lang][game] || game), tag: matchId ? 'm' + matchId : kind,
      url: kind === 'test' ? '/#me' : kind === 'invite' ? (PUSH.arcade.includes(game) ? '/#arcade' : '/#library') : '/#' + game + '=m' + matchId }, matchId ? 'm' + matchId : '')) }
  return out;
}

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
  return db.prepare('SELECT p.id, p.nickname, p.class_id, c.code AS class_code, d.token_hash AS device FROM devices d JOIN players p ON p.id = d.player_id JOIN classes c ON c.id = p.class_id WHERE d.token_hash = ?')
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
  await jokeTables(db); await lookTable(db);
  if (path === '/api/parent/list') {
    const stories = await db.prepare('SELECT s.id, s.title, s.body, s.pages, s.lang, s.status, s.created_at AS at, p.nickname FROM stories s JOIN players p ON p.id = s.player_id WHERE s.class_id = ? ORDER BY s.id DESC').bind(cls.id).all();
    const players = await db.prepare('SELECT p.id, p.nickname, p.key_fails, p.created_at AS at, (SELECT count(*) FROM scores s WHERE s.player_id = p.id) AS scores FROM players p WHERE p.class_id = ? ORDER BY p.nick_key').bind(cls.id).all();
    const tidy = s => ({ id: s.id, title: s.title, pages: pagesOf(s), lang: s.lang, nickname: s.nickname, at: s.at });
    const ch = await db.prepare('SELECT id, title_en, title_fr, status, box FROM challenges WHERE class_id = ? ORDER BY id DESC').bind(cls.id).all();
    const en = await db.prepare('SELECT e.id, e.challenge_id, e.title, e.media_id, e.status, (SELECT kind FROM media WHERE id = e.media_id) AS kind, p.nickname, (SELECT count(*) FROM entry_stars x WHERE x.entry_id = e.id) AS stars FROM entries e JOIN players p ON p.id = e.player_id WHERE e.class_id = ? ORDER BY e.id').bind(cls.id).all();
    const challenges = ch.results.map(c => ({ id: c.id, box: c.box || '', title: { en: c.title_en, fr: c.title_fr }, open: c.status === 'open', entries: en.results.filter(e => e.challenge_id === c.id).map(e => ({ id: e.id, title: e.title, clip: e.media_id, pic: e.kind === 'pic', nickname: e.nickname, waiting: e.status !== 'ok', stars: e.stars })) }));
    const lt = await db.prepare('SELECT l.id, l.kind, l.body, l.status, l.opened, l.reply, l.created_at AS at, p.nickname FROM letters l JOIN players p ON p.id = l.player_id WHERE l.class_id = ? ORDER BY l.id DESC').bind(cls.id).all();
    const own = await db.prepare('SELECT owner_player_id AS id FROM classes WHERE id = ?').bind(cls.id).first();
    const hl = await db.prepare('SELECT h.id, h.name, h.par, h.data, h.status, p.nickname FROM holes h JOIN players p ON p.id = h.player_id WHERE h.class_id = ? ORDER BY h.id DESC').bind(cls.id).all();
    const jk = await db.prepare('SELECT j.id, j.lang, j.q, j.a, j.status, p.nickname FROM jokes j JOIN players p ON p.id = j.player_id WHERE j.class_id = ? ORDER BY (j.status = \'ok\'), j.id DESC').bind(cls.id).all();
    return json({ classCode: cls.code, challenges, jokes: jk.results.map(j => ({ id: j.id, lang: j.lang, q: j.q, a: j.a, nickname: j.nickname, waiting: j.status !== 'ok' })), holes: hl.results.map(r => ({ ...holeOut(r), waiting: r.status !== 'ok' })), ownerId: own.id || 0, letters: lt.results.map(l => ({ id: l.id, kind: l.kind, body: l.body, nickname: l.nickname, passed: l.status === 'passed', opened: !!l.opened, reply: l.reply, at: l.at })), waiting: stories.results.filter(s => s.status !== 'ok').map(tidy), shelf: stories.results.filter(s => s.status === 'ok').map(tidy),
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
  if (path === '/api/parent/hole') {   // a mini golf hole a child built: let the class play it, or delete it
    if (body.action === 'approve') await db.prepare("UPDATE holes SET status = 'ok' WHERE id = ? AND class_id = ?").bind(id, cls.id).run();
    else if (body.action === 'delete') await db.prepare('DELETE FROM holes WHERE id = ? AND class_id = ?').bind(id, cls.id).run();
    else return fail('bad-action');
    return json({ ok: true });
  }
  if (path === '/api/parent/joke') {   // a joke a child sent in: put it in the crew's Joke Machine, or delete it (with the votes it had)
    if (body.action === 'approve') await db.prepare("UPDATE jokes SET status = 'ok' WHERE id = ? AND class_id = ?").bind(id, cls.id).run();
    else if (body.action === 'delete') await db.batch([db.prepare('DELETE FROM joke_votes WHERE class_id = ? AND joke = ?').bind(cls.id, 'k' + id), db.prepare('DELETE FROM jokes WHERE id = ? AND class_id = ?').bind(id, cls.id)]);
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
  if (path === '/api/parent/challenge') {   // add a box of your own to the Workbench, take it off the shelf (close), put it back (open), or delete it with everything sent to it
    if (body.action === 'new') {
      const en = tidyLine(body.en), fr = tidyLine(body.fr) || en;
      if (en.length < 2 || en.length > CHALLENGE.titleMax || fr.length > CHALLENGE.titleMax) return fail('challenge-title');
      const n = await db.prepare('SELECT count(*) AS n FROM challenges WHERE class_id = ? AND box IS NULL').bind(cls.id).first();
      if (n.n >= CHALLENGE.keep) return fail('challenge-many', 429);
      await db.prepare('INSERT INTO challenges (class_id, title_en, title_fr) VALUES (?, ?, ?)').bind(cls.id, en, fr).run();
    } else if (body.action === 'close') await db.prepare("UPDATE challenges SET status = 'closed' WHERE id = ? AND class_id = ?").bind(id, cls.id).run();
    else if (body.action === 'open') await db.prepare("UPDATE challenges SET status = 'open' WHERE id = ? AND class_id = ?").bind(id, cls.id).run();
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
      .concat([db.prepare('UPDATE classes SET owner_player_id = NULL WHERE owner_player_id = ?').bind(id)], [db.prepare('DELETE FROM matches WHERE a_id = ? OR b_id = ?').bind(id, id)], ['scores', 'devices', 'media', 'stories', 'entries', 'letters', 'ghosts', 'push_subs', 'holes', 'jokes', 'joke_votes', 'looks'].map(t => db.prepare(`DELETE FROM ${t} WHERE player_id = ?`).bind(id)), db.prepare('DELETE FROM players WHERE id = ?').bind(id)));
    else return fail('bad-action');
    return json({ ok: true });
  }
  return fail('not-found', 404);
}
const tidyLine = s => String(s || '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
const tidyStory = s => String(s || '').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ').replace(/[ \t]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim();

const pagesOf = s => { try { const p = JSON.parse(s.pages || ''); if (Array.isArray(p) && p.length) return p } catch {} return [{ text: s.body, pic: null, sound: null }] };
const sendMedia = m => new Response(new Uint8Array(m.data), { headers: { 'content-type': m.mime, 'cache-control': 'private, max-age=86400', 'x-content-type-options': 'nosniff' } });

async function api(request, env, path, ctx) {
  const db = env.DB, method = request.method;
  const later = work => { const p = work.catch(e => console.error('push', e)); if (ctx && ctx.waitUntil) ctx.waitUntil(p) };   // send notifications after the answer has gone back, so nobody waits for them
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

  if (path === '/api/holes' && method === 'GET') {   // the class's approved mini golf holes, plus my own that are still waiting
    const rows = await db.prepare("SELECT h.id, h.name, h.par, h.data, h.status, h.player_id, p.nickname FROM holes h JOIN players p ON p.id = h.player_id WHERE h.class_id = ? AND (h.status = 'ok' OR h.player_id = ?) ORDER BY h.id").bind(me.class_id, me.id).all();
    return json({ holes: rows.results.map(r => ({ ...holeOut(r), mine: r.player_id === me.id, waiting: r.status !== 'ok' })) });
  }
  if (path === '/api/holes' && method === 'POST') {   // a new hole always starts as waiting
    const name = tidyLine(body.name), flat = plain(name).replace(/[^a-z0-9]/g, ''), hole = tidyHole(body.hole), par = Math.round(Number(body.par));
    if (name.length < 2 || name.length > GOLF.nameMax || RUDE.some(w => flat.includes(w))) return fail('hole-name');
    if (!hole || !(par >= 1 && par <= 8)) return fail('hole-bad');
    const n = await db.prepare("SELECT (SELECT count(*) FROM holes WHERE player_id = ? AND status != 'ok') AS mine, (SELECT count(*) FROM holes WHERE class_id = ?) AS everyone").bind(me.id, me.class_id).first();
    if (n.mine >= GOLF.waitingEach) return fail('hole-wait', 429);
    if (n.everyone >= GOLF.perClass) return fail('hole-full', 429);
    await db.prepare('INSERT INTO holes (class_id, player_id, name, par, data) VALUES (?, ?, ?, ?, ?)').bind(me.class_id, me.id, name, Math.max(2, Math.min(6, par)), JSON.stringify(hole)).run();
    return json({ ok: true });
  }
  if (path === '/api/holes/delete' && method === 'POST') { await db.prepare('DELETE FROM holes WHERE id = ? AND player_id = ?').bind(Number(body.id) || 0, me.id).run(); return json({ ok: true }) }

  if (path === '/api/push/key') return json({ key: (await vapid(db)).pub });
  if (path === '/api/push/on' && method === 'POST') {   // this device wants notifications. The browser gives us an address to send them to
    let where; try { where = new URL(String(body.endpoint || '')) } catch { return fail('bad-push') }
    if (where.protocol !== 'https:' || !PUSH.hosts.test(where.hostname) || where.href.length > 1000 || !/^[\w-]{80,100}$/.test(body.p256dh || '') || !/^[\w-]{16,30}$/.test(body.auth || '')) return fail('bad-push');
    await db.prepare('INSERT INTO push_subs (player_id, device, endpoint, p256dh, auth, lang) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (endpoint) DO UPDATE SET player_id = excluded.player_id, device = excluded.device, p256dh = excluded.p256dh, auth = excluded.auth, lang = excluded.lang, fails = 0')
      .bind(me.id, me.device, where.href, body.p256dh, body.auth, body.lang === 'fr' ? 'fr' : 'en').run();
    await db.prepare('DELETE FROM push_subs WHERE player_id = ?1 AND id NOT IN (SELECT id FROM push_subs WHERE player_id = ?1 ORDER BY id DESC LIMIT ?2)').bind(me.id, PUSH.perPlayer).run();
    return json({ ok: true });
  }
  if (path === '/api/push/off' && method === 'POST') { await db.prepare('DELETE FROM push_subs WHERE player_id = ? AND endpoint = ?').bind(me.id, String(body.endpoint || '')).run(); return json({ ok: true }) }
  if (path === '/api/push/test' && method === 'POST') {   // send one to myself, to see that it arrives
    const mine = await db.prepare('SELECT id, endpoint, p256dh, auth, lang FROM push_subs WHERE player_id = ? AND endpoint = ?').bind(me.id, String(body.endpoint || '')).first();
    if (!mine) return fail('bad-push', 404);
    const lang = mine.lang === 'fr' ? 'fr' : 'en', status = await sendPush(db, mine, { title: "Léon's World", body: PUSH.says[lang].test(), tag: 'test', url: '/#me', always: true });
    return json({ ok: status >= 200 && status < 300, status });
  }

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
      const m = await db.prepare('SELECT id FROM media WHERE id = ? AND player_id = ? AND kind = ? AND story_id IS NULL AND entry_id IS NULL').bind(id, me.id, kind).first();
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
      ...(full ? { next: m.next_id || 0 } : {}), ...(full && m.game === 'golf' ? { setup: (() => { try { return JSON.parse(m.setup) } catch { return 'easy' } })() } : {}),
      ...(full && m.game === 'ships' ? { ready: [!!m.secret_a, !!m.secret_b], secret: mine ? m.secret_b : m.secret_a, theirSecret: m.status === 'done' ? (mine ? m.secret_a : m.secret_b) : '' } : {}) } };
  const MATCH_ROW = 'SELECT m.*, pa.nickname AS a_name, pb.nickname AS b_name FROM matches m JOIN players pa ON pa.id = m.a_id JOIN players pb ON pb.id = m.b_id';
  if (path === '/api/matches' && method === 'GET') {
    if (!pick(50)) await db.prepare("DELETE FROM matches WHERE class_id = ? AND updated_at < datetime('now', ?)").bind(me.class_id, '-' + MATCH.keepDays + ' days').run();   // tidy old games now and then, not on every ask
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
      let setup = '';
      if (body.game === 'golf') {   // the course both players share: the easy nine, the hard nine, or up to nine of the class's own holes, copied so that the game still works if a hole is deleted later
        const ids = Array.isArray(body.setup) ? [...new Set(body.setup.map(Number).filter(Number.isInteger))].slice(0, GOLF.courseMax) : null;
        if (!ids) setup = JSON.stringify(body.setup === 'hard' ? 'hard' : 'easy');
        else { const rows = ids.length ? await db.prepare(`SELECT h.id, h.name, h.par, h.data, p.nickname FROM holes h JOIN players p ON p.id = h.player_id WHERE h.class_id = ? AND h.status = 'ok' AND h.id IN (${ids.map(() => '?').join(',')})`).bind(me.class_id, ...ids).all() : { results: [] };
          const holes = ids.map(i => rows.results.find(r => r.id === i)).filter(Boolean).map(holeOut); if (!holes.length) return fail('hole-bad'); setup = JSON.stringify(holes) }
      }
      const made = await db.prepare('INSERT INTO matches (class_id, game, a_id, b_id, seed, setup) VALUES (?, ?, ?, ?, ?, ?)').bind(me.class_id, body.game, me.id, other.id, 1 + pick(2147483000), setup).run();
      later(tell(db, other.id, 'invite', me.nickname, body.game, made.meta.last_row_id));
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
    if (path === '/api/match/rematch') {   // one player asked "Play again?" and the other said yes: the next game starts at once, and the other player goes first this time
      if (m.status !== 'done' || (m.sticker_a !== 5 && m.sticker_b !== 5)) return fail('bad-action');
      if (m.next_id) return json({ id: m.next_id });
      const other = mine ? m.a_id : m.b_id, n = await db.prepare("SELECT (SELECT count(*) FROM matches WHERE (a_id = ?1 OR b_id = ?1) AND status IN ('invited', 'playing')) AS open, (SELECT id FROM matches WHERE game = ?3 AND status IN ('invited', 'playing') AND ((a_id = ?1 AND b_id = ?2) OR (a_id = ?2 AND b_id = ?1)) LIMIT 1) AS same").bind(me.id, other, m.game).first();
      if (n.same) return json({ id: n.same });
      if (n.open >= MATCH.openEach) return fail('match-many', 429);
      const made = await db.prepare("INSERT INTO matches (class_id, game, a_id, b_id, seed, setup, status) VALUES (?, ?, ?, ?, ?, ?, 'playing')").bind(m.class_id, m.game, m.b_id, m.a_id, 1 + pick(2147483000), m.setup).run(), next = made.meta.last_row_id;
      const kept = await db.prepare('UPDATE matches SET next_id = ? WHERE id = ? AND next_id = 0').bind(next, m.id).run();
      if (!kept.meta.changes) { await db.prepare('DELETE FROM matches WHERE id = ?').bind(next).run(); return json({ id: (await db.prepare('SELECT next_id FROM matches WHERE id = ?').bind(m.id).first()).next_id }) }
      later(tell(db, other, 'yes', me.nickname, m.game, next));
      return json({ id: next });
    }
    if (path === '/api/match/answer') {   // the invited player says yes or no
      if (mine !== 1 || m.status !== 'invited') return fail('bad-action');
      await db.prepare(`UPDATE matches SET status = ?, ${touch} WHERE id = ?`).bind(body.yes ? 'playing' : 'declined', m.id).run();
      if (body.yes) later(tell(db, m.a_id, 'yes', me.nickname, m.game, m.id));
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
      const saved = await db.prepare(`UPDATE matches SET moves = ?, status = ?, result = ?, ${touch} WHERE id = ? AND status = 'playing' AND json_array_length(moves) = ?`).bind(JSON.stringify(moves), result ? 'done' : 'playing', result, m.id, moves.length - 1).run();
      if (!saved.meta.changes) return fail('not-your-turn', 409);   // two moves arrived at the same moment: only the first one counts
      later(tell(db, mine ? m.a_id : m.b_id, result ? 'done' : 'turn', me.nickname, m.game, m.id));
      return json({ ok: true });
    }
    if (path === '/api/match/resign') {   // give up, or take back an invitation nobody has answered
      if (m.status === 'invited' && mine === 0) await db.prepare('DELETE FROM matches WHERE id = ?').bind(m.id).run();
      else if (m.status === 'playing') { await db.prepare(`UPDATE matches SET status = 'done', result = ?, ${touch} WHERE id = ?`).bind(mine ? 'a' : 'b', m.id).run(); later(tell(db, mine ? m.a_id : m.b_id, 'done', me.nickname, m.game, m.id)) }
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

  if (path === '/api/jokes' && method === 'GET') {   // the crew's votes on every joke, my own votes, and the crew's own jokes that a parent has approved (plus mine that are still waiting)
    await jokeTables(db);
    const all = await db.prepare('SELECT joke, sum(vote > 0) AS ha, sum(vote < 0) AS groan FROM joke_votes WHERE class_id = ? GROUP BY joke').bind(me.class_id).all();
    const mine = await db.prepare('SELECT joke, vote FROM joke_votes WHERE player_id = ?').bind(me.id).all();
    const rows = await db.prepare("SELECT j.id, j.lang, j.q, j.a, j.status, j.player_id, p.nickname FROM jokes j JOIN players p ON p.id = j.player_id WHERE j.class_id = ? AND (j.status = 'ok' OR j.player_id = ?) ORDER BY j.id").bind(me.class_id, me.id).all();
    return json({ votes: Object.fromEntries(all.results.map(r => [r.joke, [r.ha, r.groan]])), mine: Object.fromEntries(mine.results.map(r => [r.joke, r.vote])),
      jokes: rows.results.map(r => ({ id: r.id, lang: r.lang, q: r.q, a: r.a, by: r.nickname, mine: r.player_id === me.id, waiting: r.status !== 'ok' })) });
  }
  if (path === '/api/jokes' && method === 'POST') {   // a new joke always starts as waiting
    await jokeTables(db);
    const q = tidyLine(body.q), a = tidyLine(body.a), lang = body.lang === 'fr' ? 'fr' : 'en';
    if (q.length < 3 || a.length < 1) return fail('joke-short');
    if (q.length > JOKE.qMax || a.length > JOKE.aMax) return fail('joke-long');
    if (rudeWords(q + ' ' + a)) return fail('joke-rude');
    const n = await db.prepare("SELECT (SELECT count(*) FROM jokes WHERE player_id = ? AND status != 'ok') AS mine, (SELECT count(*) FROM jokes WHERE class_id = ?) AS everyone").bind(me.id, me.class_id).first();
    if (n.mine >= JOKE.waitingEach) return fail('joke-wait', 429);
    if (n.everyone >= JOKE.perClass) return fail('joke-full', 429);
    await db.prepare('INSERT INTO jokes (class_id, player_id, lang, q, a) VALUES (?, ?, ?, ?, ?)').bind(me.class_id, me.id, lang, q, a).run();
    return json({ ok: true });
  }
  if (path === '/api/jokes/vote' && method === 'POST') {   // HA HA or GROAN. Voting again on the same joke changes the vote
    await jokeTables(db);
    const joke = String(body.joke || ''), vote = Number(body.vote) > 0 ? 1 : -1;
    if (!JOKE.key.test(joke)) return fail('bad-joke');
    await db.prepare("INSERT INTO joke_votes (class_id, player_id, joke, vote) VALUES (?, ?, ?, ?) ON CONFLICT (player_id, joke) DO UPDATE SET vote = excluded.vote, updated_at = datetime('now')").bind(me.class_id, me.id, joke, vote).run();
    return json({ ok: true });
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
  if (path === '/api/bench' && method === 'GET') {   // every box the class has used or been given, with the builds a parent has approved and your own
    const cs = await db.prepare("SELECT id, title_en, title_fr, box FROM challenges WHERE class_id = ? AND status = 'open' ORDER BY id").bind(me.class_id).all();
    const rows = await db.prepare("SELECT e.id, e.challenge_id, e.title, e.media_id, e.status, e.player_id, p.nickname, (SELECT kind FROM media WHERE id = e.media_id) AS kind, (SELECT count(*) FROM entry_stars x WHERE x.entry_id = e.id) AS stars, (SELECT count(*) FROM entry_stars x WHERE x.entry_id = e.id AND x.player_id = ?1) AS starred FROM entries e JOIN players p ON p.id = e.player_id WHERE e.class_id = ?2 AND (e.status = 'ok' OR e.player_id = ?1) ORDER BY e.id DESC").bind(me.id, me.class_id).all();
    const given = await db.prepare('SELECT challenge_id, count(*) AS n FROM entry_stars WHERE player_id = ? GROUP BY challenge_id').bind(me.id).all();
    return json({ boxes: cs.results.map(c => ({ id: c.id, box: c.box || '', title: { en: c.title_en, fr: c.title_fr }, starsLeft: Math.max(0, CHALLENGE.starsEach - ((given.results.find(g => g.challenge_id === c.id) || {}).n || 0)),
      entries: rows.results.filter(e => e.challenge_id === c.id).map(e => ({ id: e.id, title: e.title, clip: e.media_id, pic: e.kind === 'pic', nickname: e.nickname, mine: e.player_id === me.id, waiting: e.status !== 'ok', stars: e.stars, starred: !!e.starred })) })) });
  }
  if (path === '/api/challenge/enter' && method === 'POST') {   // one photo or clip each in every box. Sending another one replaces the first, and it waits for a parent again
    const key = String(body.box || '');
    if (Object.hasOwn(BOXES, key)) await db.prepare('INSERT OR IGNORE INTO challenges (class_id, title_en, title_fr, box) VALUES (?, ?, ?, ?)').bind(me.class_id, ...BOXES[key], key).run();   // the first build sent to a box makes its row
    const c = await db.prepare("SELECT id FROM challenges WHERE class_id = ?1 AND status = 'open' AND ((?2 != '' AND box = ?2) OR (?2 = '' AND id = ?3 AND box IS NULL))").bind(me.class_id, key, Number(body.challenge) || 0).first();
    if (!c) return fail('no-challenge', 404);
    const title = tidyLine(body.title), flat = plain(title).replace(/[^a-z0-9]/g, '');
    if (title.length < 2 || title.length > CHALLENGE.entryTitleMax || RUDE.some(w => flat.includes(w))) return fail('entry-title');
    const m = await db.prepare("SELECT id FROM media WHERE id = ? AND player_id = ? AND kind IN ('clip', 'pic') AND entry_id IS NULL AND story_id IS NULL").bind(Number(body.clip) || 0, me.id).first();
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

  if (path === '/api/looks' && method === 'GET') {   // what everyone in my crew looks like, me included
    await lookTable(db);
    const rows = await db.prepare('SELECT p.nickname, l.look FROM looks l JOIN players p ON p.id = l.player_id WHERE p.class_id = ? AND (p.hidden = 0 OR p.id = ?)').bind(me.class_id, me.id).all();
    return json({ looks: rows.results });
  }
  if (path === '/api/look' && method === 'POST') {   // I chose my character. Only choices from the lists can be stored: nothing is drawn or typed
    if (!lookOk(body.look)) return fail('bad-look');
    await lookTable(db);
    const now = await db.prepare('SELECT look FROM looks WHERE player_id = ?').bind(me.id).first();
    if (now && now.look === LOOK_LEON) return fail('look-kept', 409);
    await db.prepare("INSERT INTO looks (player_id, look) VALUES (?, ?) ON CONFLICT (player_id) DO UPDATE SET look = excluded.look, updated_at = datetime('now')").bind(me.id, body.look).run();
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
    await db.batch([db.prepare('DELETE FROM push_subs WHERE device = ?').bind(me.device), db.prepare('DELETE FROM devices WHERE token_hash = ?').bind(await sha(m[1]))]);
    return json({ ok: true });
  }
  return fail('not-found', 404);
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/')) {
      try { return await api(request, env, url.pathname, ctx) } catch (e) { console.error(e); return fail('server', 500) }
    }
    return env.ASSETS.fetch(request);
  }
};
