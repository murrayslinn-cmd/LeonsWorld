/* ===== LÉON'S WORKBENCH: the boxes on the shelf =====
   Each box is a project. They stay on the shelf for ever: there is no deadline.
   To add a box, copy one, change the words (English first, then French) and give it a new id.
   Then add the same id, with its two titles, to BOXES in src/worker.js, so the crew can send in what they built.
     kit: false = stuff from home, true = you need to buy a kit.   studio: true = shows the Slow-Mo Studio button.
     soon: true = a closed box that cannot be opened yet.          pic / steps[0] = the drawings, below in DRAW. */
const BOXES = [
  { id: 'speed', kit: false, studio: true, pic: 'car', title: ['Speed Trap', 'Le radar'],
    mission: ['How fast does your toy car really go? Catch it with your own speed trap.', 'À quelle vitesse roule vraiment ta petite voiture ? Flashe-la avec ton propre radar.'],
    need: [['A toy car', 'Une petite voiture'], ['A track or a plank, and some books to make a slope', 'Une piste ou une planche, et des livres pour faire une pente'], ['Tape and a ruler', 'Du ruban adhésif et une règle'], ['A phone or tablet that films in slow motion', 'Un téléphone ou une tablette qui filme au ralenti']],
    steps: [
      ['speed1', 'Build a slope with the books. Stick two bits of tape across the flat part, exactly 50 cm apart.', 'Fais une pente avec les livres. Colle deux bouts de ruban en travers de la partie plate, à 50 cm exactement l\'un de l\'autre.'],
      ['speed2', 'Prop the phone up at the side so it sees both bits of tape. Film in slow motion and let the car go.', 'Cale le téléphone sur le côté pour qu\'il voie les deux rubans. Filme au ralenti et lâche la voiture.'],
      ['speed3', 'Open the video in the Slow-Mo Studio and choose the speed trap. Put a line on each bit of tape.', 'Ouvre la vidéo dans le Studio Ralenti et choisis le radar. Mets une ligne sur chaque ruban.'],
      ['speed4', 'Read your speed! Now add one more book and see if the car goes faster.', 'Lis ta vitesse ! Ajoute maintenant un livre et regarde si la voiture va plus vite.']],
    own: ['Race three cars. Is the heaviest one the fastest? Guess first, then find out.', 'Fais courir trois voitures. La plus lourde est-elle la plus rapide ? Devine d\'abord, puis vérifie.'],
    science: ['Speed is distance divided by time. The car crosses 50 cm in a blink, far too fast for your eyes. Slow motion takes lots more pictures every second, so you can see almost exactly when it reaches each line. Real speed cameras use distance and time too.', 'La vitesse, c\'est la distance divisée par le temps. La voiture fait 50 cm en un clin d\'œil, bien trop vite pour tes yeux. Le ralenti prend beaucoup plus d\'images par seconde : tu vois presque exactement quand elle arrive à chaque ligne. Certains vrais radars utilisent aussi la distance et le temps.'] },

  { id: 'tower', kit: false, pic: 'tower', title: ['Avalanche Tower', 'La tour anti-avalanche'],
    mission: ['An avalanche is coming! Build a tower out of paper that holds a heavy book up high for 10 seconds.', 'Une avalanche arrive ! Construis une tour en papier qui tient un gros livre en hauteur pendant 10 secondes.'],
    need: [['10 sheets of old paper', '10 feuilles de papier déjà utilisées'], ['Sticky tape', 'Du ruban adhésif'], ['A ruler', 'Une règle'], ['A heavy book', 'Un gros livre']],
    steps: [
      ['tower1', 'Roll a sheet of paper into a tube and tape it so it stays shut.', 'Roule une feuille en tube et colle-la pour qu\'elle reste fermée.'],
      ['tower2', 'Make four tubes, all the same height. Stand them up in a square.', 'Fais quatre tubes de la même hauteur. Mets-les debout en carré.'],
      ['tower3', 'Lay the book on top, gently. Count to ten!', 'Pose le livre dessus, doucement. Compte jusqu\'à dix !'],
      ['tower4', 'Did it hold? Take the book off, tape a sheet of paper on top as a floor, and build a second storey.', 'Ça a tenu ? Enlève le livre, colle une feuille dessus comme plancher et construis un deuxième étage.']],
    own: ['How high can you go with only 10 sheets? Measure it. Try square tubes or triangles too.', 'Jusqu\'où peux-tu monter avec seulement 10 feuilles ? Mesure. Essaie aussi des tubes carrés ou en triangle.'],
    science: ['A flat sheet of paper flops over because it is thin and bends easily. Roll it into a tube and it can no longer fold in just one direction, so it can carry a weight pushing straight down. That is why bones, bicycle frames and chairlift pylons are often tubes.', 'Une feuille à plat s\'écroule parce qu\'elle est fine et se plie facilement. Roulée en tube, elle ne peut plus se plier d\'un seul côté : elle peut porter un poids qui appuie droit vers le bas. C\'est pour ça que les os, les cadres de vélo et les pylônes de télésiège sont souvent des tubes.'] },

  { id: 'catapult', kit: false, pic: 'catapult', title: ['Snowball Catapult', 'La catapulte à boules de neige'],
    mission: ['The yeti is hiding behind a wall of cups. Build a catapult and knock it down with paper snowballs.', 'Le yéti se cache derrière un mur de gobelets. Construis une catapulte et fais-le tomber avec des boules de neige en papier.'],
    need: [['8 lolly sticks (or flat ice cream sticks)', '8 bâtonnets de glace'], ['5 elastic bands', '5 élastiques'], ['A plastic spoon', 'Une cuillère en plastique'], ['Paper to scrunch into snowballs, and some cups', 'Du papier à froisser en boules de neige, et des gobelets']],
    safe: ['Paper or cotton wool only, and never at anyone\'s face or at pets.', 'Seulement du papier ou du coton, et jamais vers un visage ou un animal.'],
    steps: [
      ['cat1', 'Pile up six sticks. Wrap an elastic band tightly round each end.', 'Empile six bâtonnets. Serre un élastique à chaque bout.'],
      ['cat2', 'Take the last two sticks, one on the other. Put a band round one end only.', 'Prends les deux derniers bâtonnets, l\'un sur l\'autre. Mets un élastique d\'un seul côté.'],
      ['cat3', 'Open them like a crocodile\'s mouth and push the pile in between. Hold it there with a band.', 'Ouvre-les comme une gueule de crocodile et glisse la pile entre les deux. Fixe-la avec un élastique.'],
      ['cat4', 'Fix the spoon to the top stick with a band. Load a snowball, press down, let go!', 'Attache la cuillère au bâtonnet du haut avec un élastique. Mets une boule de neige, appuie, lâche !']],
    own: ['Write points on the cups and play against someone. Then move the pile and see what changes: further, or higher?', 'Écris des points sur les gobelets et joue contre quelqu\'un. Puis déplace la pile et regarde ce qui change : plus loin, ou plus haut ?'],
    science: ['When you bend the stick you are putting energy into it, like filling a tank. Let go and it springs back, and all that energy goes into the snowball at once. The spoon is at the far end of the stick because that end moves the furthest, so it moves the fastest.', 'Quand tu plies le bâtonnet, tu y mets de l\'énergie, comme si tu remplissais un réservoir. Quand tu lâches, il se détend et toute cette énergie part d\'un coup dans la boule de neige. La cuillère est au bout du bâtonnet parce que c\'est là qu\'il bouge le plus, donc le plus vite.'] },

  { id: 'controller', kit: false, pic: 'pad', title: ['Invent a Controller', 'Invente une manette'],
    mission: ['Invent your own controller for a game in Léon\'s World. It is made of cardboard and does not have to work: real inventors start like this too.', 'Invente ta propre manette pour un jeu du Monde de Léon. Elle est en carton et n\'a pas besoin de marcher : les vrais inventeurs commencent comme ça aussi.'],
    need: [['A cardboard box', 'Une boîte en carton'], ['Scissors, tape and pens', 'Des ciseaux, du ruban adhésif et des feutres'], ['Bottle tops, string, foil: anything that could be a button', 'Des bouchons, de la ficelle, de l\'aluminium : tout ce qui peut servir de bouton']],
    safe: ['Thick cardboard is hard to cut. Ask a grown-up to help.', 'Le carton épais est dur à couper. Demande de l\'aide à un adulte.'],
    steps: [
      ['pad1', 'Pick a game. What should your hands do: steer, punch, pull, shake?', 'Choisis un jeu. Que doivent faire tes mains : tourner, frapper, tirer, secouer ?'],
      ['pad2', 'Draw the shape on the cardboard, big enough for both hands, and cut it out.', 'Dessine la forme sur le carton, assez grande pour tes deux mains, et découpe-la.'],
      ['pad3', 'Stick on the buttons. Write what each one does.', 'Colle les boutons. Écris à quoi sert chacun.'],
      ['pad4', 'Pretend to play with it. Is it comfy? Can you reach everything? Change it and try again.', 'Fais semblant de jouer avec. C\'est confortable ? Tu atteins tout ? Change-la et recommence.']],
    own: ['Add one secret button that no other controller in the world has.', 'Ajoute un bouton secret qu\'aucune autre manette au monde n\'a.'],
    science: ['What you made is called a prototype: a quick, cheap model for finding out what is wrong before you make the real thing. Inventors often make lots of them. Every one that is not right tells you what to fix next.', 'Ce que tu as fabriqué s\'appelle un prototype : un modèle rapide et pas cher, pour trouver ce qui ne va pas avant de fabriquer le vrai. Les inventeurs en font souvent plein. Chaque essai raté te dit quoi améliorer.'] },

  { id: 'punch', kit: true, soon: true, pic: 'glove', title: ['Punch a Yeti', 'Boxe un yéti'] }
];

// The drawings. Each is 160 wide and 110 high. K is the dark line colour, C cardboard, W wood.
const DRAW = (() => {
  const K = '#12275a', C = '#d9a566', W = '#e8c48a', svg = s => '<svg viewBox="0 0 160 110" aria-hidden="true" focusable="false" stroke-linecap="round" stroke-linejoin="round">' + s + '</svg>';
  const floor = '<path d="M8 98H152" stroke="#b9cbe8" stroke-width="4"/>';
  const car = (x, y, s = 1, col = '#e0162b') => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-22 0v-9q0 -4 5 -4h5l6 -9h14l8 9q8 1 8 6v7z" fill="${col}" stroke="${K}" stroke-width="3"/><path d="M-6 -13l4 -6h8l5 6z" fill="#cfeeff"/><circle cx="-11" r="6" fill="${K}"/><circle cx="12" r="6" fill="${K}"/><circle cx="-11" r="2" fill="#fff"/><circle cx="12" r="2" fill="#fff"/></g>`;
  const tube = (x, y, h, w = 14) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#fff" stroke="${K}" stroke-width="3"/><ellipse cx="${x + w / 2}" cy="${y}" rx="${w / 2}" ry="3.5" fill="#dfe9f8" stroke="${K}" stroke-width="3"/>`;
  const book = (x, y, w = 74, c = '#8b4be8') => `<rect x="${x}" y="${y}" width="${w}" height="16" rx="3" fill="${c}" stroke="${K}" stroke-width="3"/><path d="M${x + 6} ${y + 11}h${w - 9}" stroke="#fff" stroke-width="3"/>`;
  const stick = (x, y, l, r = 0) => `<rect x="${x}" y="${y}" width="${l}" height="7" rx="3.5" fill="${W}" stroke="${K}" stroke-width="2.5" transform="rotate(${r} ${x} ${y + 3.5})"/>`;
  const band = (x, y, h) => `<rect x="${x}" y="${y}" width="6" height="${h}" rx="3" fill="#e0162b" stroke="${K}" stroke-width="2"/>`;
  const track = `<path d="M10 40L62 88H150" fill="none" stroke="${K}" stroke-width="11"/><path d="M10 40L62 88H150" fill="none" stroke="#ff7a1a" stroke-width="6"/>`;
  const tapes = '<path d="M78 78v18" stroke="#12a150" stroke-width="5"/><path d="M134 78v18" stroke="#e0162b" stroke-width="5"/>';
  const wheel = (cx, cy, r) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${K}" stroke-width="17"/><circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${C}" stroke-width="11"/><path d="M${cx - r + 4} ${cy}H${cx + r - 4}M${cx} ${cy}V${cy + r - 4}" stroke="${K}" stroke-width="15"/><path d="M${cx - r} ${cy}H${cx + r}M${cx} ${cy}V${cy + r}" stroke="${C}" stroke-width="9"/>`;
  const tops = (cx, cy) => `<circle cx="${cx - 15}" cy="${cy}" r="7" fill="#e0162b" stroke="${K}" stroke-width="2.5"/><circle cx="${cx + 15}" cy="${cy}" r="7" fill="#1769e0" stroke="${K}" stroke-width="2.5"/><circle cx="${cx}" cy="${cy + 17}" r="6" fill="#ffd21f" stroke="${K}" stroke-width="2.5"/>`;
  const jaws = stick(20, 86, 112) + `<g transform="rotate(-17 24 88)">${stick(20, 78, 112)}</g>` + band(24, 76, 20);
  const pile = `<g>${[0, 1, 2].map(i => `<rect x="74" y="${62 + i * 8}" width="20" height="8" rx="3" fill="${W}" stroke="${K}" stroke-width="2.5"/>`).join('')}</g>`;
  const glove = `<path d="M54 82V46q0 -24 28 -24q30 0 30 26q0 20 -14 26v8z" fill="#e0162b" stroke="${K}" stroke-width="4"/><path d="M54 62q-16 -2 -14 -15q2 -11 15 -7" fill="#e0162b" stroke="${K}" stroke-width="4"/><rect x="52" y="80" width="48" height="16" rx="5" fill="#fff" stroke="${K}" stroke-width="4"/>`;
  const raw = {
    car: floor + '<path d="M14 66h26M8 80h26" stroke="#9db4e6" stroke-width="5"/>' + car(92, 88, 2),
    tower: floor + tube(50, 62, 36) + tube(96, 62, 36) + '<rect x="42" y="54" width="76" height="6" fill="#fff" stroke="#12275a" stroke-width="3"/>' + tube(56, 28, 26) + tube(90, 28, 26) + book(43, 10),
    catapult: floor + `<g transform="translate(0 4)">${jaws}${pile}</g><ellipse cx="127" cy="50" rx="15" ry="8" fill="#6fb7f0" stroke="${K}" stroke-width="3" transform="rotate(-17 127 50)"/><circle cx="126" cy="34" r="12" fill="#fff" stroke="${K}" stroke-width="3"/>`,
    pad: wheel(80, 55, 36) + tops(80, 48),
    glove,
    speed1: floor + book(6, 80, 40, '#1769e0') + book(6, 62, 40, '#12a150') + `<path d="M22 56L74 90H150" fill="none" stroke="${K}" stroke-width="10"/><path d="M22 56L74 90H150" fill="none" stroke="#ff7a1a" stroke-width="5"/><path d="M88 78v20" stroke="#12a150" stroke-width="5"/><path d="M140 78v20" stroke="#e0162b" stroke-width="5"/><path d="M90 58H138M96 52l-7 6l7 6M132 52l7 6l-7 6" fill="none" stroke="${K}" stroke-width="3"/><text x="114" y="46" font-size="17" font-weight="900" text-anchor="middle" fill="${K}">50 cm</text>`,
    speed2: `<g transform="translate(0 -36)">${track}${tapes}</g>` + car(38, 22, .7) + `<path d="M66 84L78 60M118 84L134 60" stroke="#ffd21f" stroke-width="3" stroke-dasharray="2 7"/><rect x="66" y="82" width="52" height="26" rx="5" fill="${K}"/><circle cx="92" cy="95" r="7" fill="#6fb7f0" stroke="#fff" stroke-width="3"/>`,
    speed3: `<rect x="20" y="12" width="120" height="84" rx="10" fill="${K}"/><rect x="28" y="20" width="104" height="68" fill="#cfeeff"/><path d="M28 74H132" stroke="#ff7a1a" stroke-width="6"/>` + car(76, 68, 1) + '<path d="M48 24v60" stroke="#12a150" stroke-width="5"/><path d="M112 24v60" stroke="#e0162b" stroke-width="5"/>',
    speed4: `<path d="M30 86a50 50 0 0 1 100 0" fill="#fff" stroke="${K}" stroke-width="6"/><path d="M44 80a36 36 0 0 1 20 -26" fill="none" stroke="#12a150" stroke-width="8"/><path d="M70 51a36 36 0 0 1 22 1" fill="none" stroke="#ffd21f" stroke-width="8"/><path d="M99 55a36 36 0 0 1 17 25" fill="none" stroke="#e0162b" stroke-width="8"/><path d="M80 86L104 62" stroke="${K}" stroke-width="6"/><circle cx="80" cy="86" r="7" fill="${K}"/>`,
    tower1: `<path d="M22 30h44v60h-44z" fill="#fff" stroke="${K}" stroke-width="3"/><path d="M78 60h16M88 53l8 7l-8 7" fill="none" stroke="#ff7a1a" stroke-width="5"/>` + tube(112, 30, 60, 22) + '<rect x="108" y="54" width="30" height="8" fill="#ffd21f" opacity=".85"/>',
    tower2: floor + tube(62, 34, 46) + tube(106, 34, 46) + tube(40, 46, 50) + tube(84, 46, 50),
    tower3: floor + tube(48, 50, 48) + tube(98, 50, 48) + book(43, 32) + `<text x="138" y="40" font-size="26" font-weight="900" text-anchor="middle" fill="#ff7a1a">10</text>`,
    tower4: floor + tube(50, 64, 34) + tube(96, 64, 34) + '<rect x="42" y="56" width="76" height="6" fill="#fff" stroke="#12275a" stroke-width="3"/>' + tube(56, 22, 34) + tube(90, 22, 34) + '<path d="M138 92V20M130 30l8 -10l8 10" fill="none" stroke="#ff7a1a" stroke-width="5"/>',
    cat1: [0, 1, 2, 3, 4, 5].map(i => stick(22, 32 + i * 8, 116)).join('') + band(34, 28, 56) + band(120, 28, 56),
    cat2: stick(22, 50, 116) + stick(22, 58, 116) + band(32, 45, 25),
    cat3: floor + `<g transform="translate(0 4)">${jaws}${pile}</g>`,
    cat4: floor + `<g transform="translate(0 4)">${jaws}${pile}</g><ellipse cx="127" cy="50" rx="15" ry="8" fill="#6fb7f0" stroke="${K}" stroke-width="3" transform="rotate(-17 127 50)"/><circle cx="86" cy="22" r="10" fill="#fff" stroke="${K}" stroke-width="3"/><path d="M118 36q-8 -16 -20 -16" fill="none" stroke="#ff7a1a" stroke-width="4" stroke-dasharray="3 7"/>`,
    pad1: wheel(38, 56, 22) + `<g transform="translate(60 14) scale(.68)">${glove}</g><text x="146" y="66" font-size="38" font-weight="900" text-anchor="middle" fill="#ff7a1a">?</text>`,
    pad2: `<rect x="16" y="14" width="106" height="82" rx="4" fill="${C}" stroke="${K}" stroke-width="3"/><circle cx="68" cy="55" r="30" fill="none" stroke="${K}" stroke-width="4" stroke-dasharray="7 8"/><g fill="none" stroke="${K}" stroke-width="4"><circle cx="146" cy="82" r="7"/><circle cx="130" cy="92" r="7"/><path d="M142 76L112 46M133 85L118 40"/></g>`,
    pad3: wheel(80, 55, 36) + tops(80, 48),
    pad4: wheel(80, 55, 34) + tops(80, 48) + `<circle cx="42" cy="55" r="12" fill="#f3c9a0" stroke="${K}" stroke-width="3"/><circle cx="118" cy="55" r="12" fill="#f3c9a0" stroke="${K}" stroke-width="3"/><path d="M14 38q-8 17 0 34M146 38q8 17 0 34" fill="none" stroke="#ff7a1a" stroke-width="5"/>`
  };
  return Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, svg(v)]));
})();
