# Léon's World

A little planet of games that Léon and his dad make together.

- `public/index.html`: the front page, the Joke Machine and the Magic Show
- `public/minigolf.html`: Mini Golf, nine holes, also in its own file
- `public/flyover.html`: the Summer Resort from the sky, as an eagle or a camera drone, also in its own file
- `public/mx.html`: Dirt Bikes in 3D, a race down the mountain seen from behind the rider
- `public/dirtbike.html`: the first Dirt Bikes, seen from the side. Kept as a menu button, and for devices without 3D
- `public/g3.js`: the toolbox the 3D games share (picture, lights, sounds, simple shapes)
- `public/jump.html`: Skydiving in 3D: formations in freefall, then a parachute to steer onto the target
- `public/skydive.html`: the first Skydiving, seen from above. Kept as a menu button, and for devices without 3D
- `public/bow.html`: Archery in 3D, through your own eyes, with a sight ring for each distance and a camera that rides behind the arrow
- `public/archery.html`: the first Archery. Kept as a menu button, and for devices without 3D
- `public/leons-resort.html`: Léon's Resort, the ski resort game (it was called Léon's Line, and its saves still use `leons-line-` keys)
- `public/bench.js`: the boxes on Léon's Workbench: what to build, in words and drawings
- `public/chain.html`, `public/shout.html`, `public/bars.html`: the pages that go with three of the boxes (the Chain Reaction Cannon, the Shout-o-Meter, the Handlebars)
- `public/tilt.js`: turns a phone's tilt into arrow keys, so homemade handlebars can steer a game
- `public/stick.js`: the round steering stick for touch screens (Ricochet Rescue, Dirt Bikes, Skydiving, the Winter Resort). Cookie Maze and Basketball have their own
- `public/friends.js`: the "play a friend" list a game shows on its own menu (Basketball, Lake Sailing): games that are going, and friends to invite
- `public/pad.js`: game controller support for every page. Loaded by a script tag at the bottom of each page; it turns sticks and buttons into arrow keys, Space, clicks and a pointing hand, so games need no controller code of their own. Settings are in `PAD_RULES` at the top
- `public/hero.html`: Ricochet Rescue, a 3D platform game in the Arcade. Léon climbs a snow mountain and frees three friends by skimming stones. The mountain is the `BLOCKS` list near the top; `hero.html#test` has a robot that plays it
- `public/cafe.html`: the Lakeside Café in the Summer Resort. Customers order in English or French; you fill the tray, cook, add up the bill and give change. The menu and prices are the `MENU` list at the top, the customers are `PEOPLE`; `cafe.html#test` has a robot waiter
- `public/music.html`: Avalanche Studio, the music studio, in 3D. Play with the band, keep songs, film music videos. `band.js` holds the sounds and the `STYLES` list (a new style is a new entry), `plug.js` listens to real instruments plugged in by USB (pianos, keyboards, drum kits, pad boxes, as many as you like; each one chooses its own sound). "Loop that!" makes the last few bars you played go round and round (the loop machine, in `music.html`; the piano's left pedal presses it too). A child can sing on a saved song (the voice is kept in the browser's own store on the device). `dj.js` is the DJ desk: two decks that play saved songs or the band's beats in time with each other, with a crossfader, filters, echo, stutter, scratching and sound pads (`DJ_RULES` at the top); a recorded mix becomes a song. Yeti Says is a copy-the-rhythm game on the studio menu (rules in `SAYS`; its best score is `leons-line-best-yeti-says`, under Music in the Trophy Room). `music.html#test` opens it up for the robot tests
- `public/hoops.html`: Basketball in the Summer Resort, in 3D. Hold SHOOT and let go at the top of the jump. Shootout, Hot Streak, ten Trick shots (the `TRICKS` list), 1-on-1 against Robo-Baller, and Copy my shot against a friend on another tablet. The ball's flight is worked out the same way on every tablet; `hoops.html#test` has pretend players
- `public/sail.html`: Lake Sailing in the Summer Resort, in 3D. Sail from port to port by compass bearing, on a clear day, in fog, or into the wind (zigzagging). How fast the boat goes at each angle to the wind is the `POLAR` list. The ports are the `PORTS` list at the top; `sail.html#test` has a robot skipper. Léon and Nox are copied from `hero.html`

- `public/manifest.webmanifest` and `public/icons/`: what lets a phone install the site as an app, and the home screen icon
- `public/sw.js`: the helper that shows notifications when the site is closed and keeps copies of pages for when there is no internet
- `public/_headers`: a few safety headers Cloudflare adds to every page

Everything in `public/` is the website. Each page is one file of plain HTML, CSS and JavaScript, with no build step.
Each file has a rules block near the top of its script that Léon can change.

## Players and scores

- `src/worker.js`: the little server. It answers anything starting with `/api/`.
- `db/schema.sql`: the database tables (Cloudflare D1, database `leons-world`).
- `wrangler.jsonc`: tells Cloudflare where the site, the server and the database are.

Children join with a class code and a made-up nickname. There are no emails or passwords.
To try it on your own computer: `npm install`, `npx wrangler d1 execute leons-world --local --file db/schema.sql`, then `npm run dev`.

## Boxing
`public/ring.html` is the 3D boxing game (touch, micro:bit gloves or a punch bag). `public/three-lite.js` is a cut-down copy of three.js 0.180 (MIT). `public/boxing.html` is the first, flat boxing game, kept as a button in the new one and for devices without 3D.
