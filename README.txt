THE HAPPY ROOMS
===============
(Formerly Upby'ere.) Live at https://happy-rooms.pages.dev

TRY IT ON YOUR OWN COMPUTER
  Open index.html in Chrome or Edge and click "Just me, no call".
  (Snapshots of the built-in pictures only work once it's hosted. Browsers block them for pages opened as a file.)

PUT IT ONLINE FOR COLLEAGUES
  Drag this whole "upbyere" folder onto https://app.netlify.com/drop (free).
  Share the address it gives you with #your-room-name on the end, e.g.
  https://something.netlify.app/#friday-social
  The first person in opens the room. Everyone after that knocks, and anyone inside can let them in: the first
  "Let in" lets them in for everyone. They're only turned away if everyone inside says "Not this time" (with one
  person inside, that's just them); then they stay in the hallway and can knock again.

THE HALLWAY (landing page)
  Everyone arrives in a 3D hallway (hall.js). Move the mouse to look around (drag on phones), type your name on
  the floating card and click the door to knock. When you're let in, the door opens onto the live meeting and you
  walk through. The framed pictures are the first four scenes in scenes/scenes.js, and the plaque shows the room.
  If a browser can't do 3D, it falls back to the simple sign-in card automatically.
  It's done out like the backrooms: yellow wallpaper, damp carpet, humming strip lights (one flickers).
  Turn round and the corridor at the back goes round a corner... and you're back in the same hallway.
  It loops for ever, in both directions. There are also two left turns into a little maze of passages
  (with an EXIT sign that lies). Every way through it brings you back out of the right-hand wall... of the same hallway.
  The maze layout is the MAZE grid in hall.js: '.' is passage, '#' is solid.
  It's drawn in a 32-bit console style (chunky pixels, wobbly polygons, dithered colours). Turn that off, or make
  it more or less chunky, with retro and retroLines in hallway/hallway.js.
  Walk with the arrow keys / W A S D, Space to jump, C to crouch (to see the low-down pictures).
  On a computer, click anywhere in the hallway to look round with the mouse like a shooter game (a dot marks the
  middle; click to use whatever it's on); Esc gives you the pointer back. On phones, hold ▲ / ▼ to walk and drag the picture to turn round. Things to do while you wait to be let in:
  - the TV: walk up and press E (or click it) to see the agency's landing page, with a button to open the site
  - the arcade: "Late for the Meeting" (arcade.js), an original game starring Biscuit the dog.
    Space/↑ jump, ↓ duck, Esc to leave. The cabinet art and the game share the same dog, so they match.
  - the water cooler: press E (or click it), then click the blue tap for a cup of water or the red tap for a glass
    of red wine (or ← / →). Three glasses and you're drunk for 30 seconds; every glass after that adds 10 more,
    and every cup of water takes 10 off. Drunk, the hallway swims and you stagger; it follows you into the
    meeting too (and survives a reload): the page sways and your mouse pointer drifts and lags, and clicks land
    where the wobbly pointer is. Sober up completely and the count starts again.
  Change the hallway pictures and the TV's website and picture in hallway/hallway.js.
  The door: a sliding sign shows whether anyone's in, live. Red "In a meeting" means knock and wait to be let in;
  green "Available" means nobody's there and you'll walk straight in. The metal plaque beside the door says
  "Office of Ross Popejoy": change it with nameplate in hallway/hallway.js.
  Jumping: Space (or the Jump button on phones) jumps. Along the long corridor at the back there's stuff lying about (a fallen
  filing cabinet, a wet-floor sign, a box, a bucket): jump over them for 10 points each, or land on top. Best score is kept in
  the browser. The obstacle list is OBST in hall.js.
  The mirror: walk up and press E (or tap it) and ask it a yes-or-no question. It's a magic 8-ball and answers
  with one of the 20 classic replies. The question isn't sent or saved anywhere.
  Knocking: each click on the door plays one of the recorded knocks in sounds/ (knock-1.wav to knock-5.wav),
  cut from a single recording, shuffled so the same one never plays twice in a row. The room hears the same
  knocks, muffled through the door. Swap them for your own by replacing the files or editing knocks in
  hallway/hallway.js.

LETTING THE WEBSITE PLAY ON THE TV
  At the moment happyendingagency.co.uk tells browsers not to show it inside other sites, so the TV shows a
  screenshot (hallway/tv-landing.jpg) instead. To browse the real site on the TV:
  1. On the agency website's hosting, add this response header:
       Content-Security-Policy: frame-ancestors 'self' https://happy-rooms.pages.dev https://*.happy-rooms.pages.dev
     and remove any X-Frame-Options header.
  2. In hallway/hallway.js set embed: true.
  To update the screenshot, save a new 16:9 image over hallway/tv-landing.jpg.

IF A ROOM SAYS SOMEONE'S IN BUT NOBODY IS
  The knocking message names who's inside ("Waiting for Ioan to let you in"). If that's you, it's an old tab:
  joining from a new tab in the same browser moves your call over and the old tab says so. Tabs that lose their
  connection (a laptop that slept) let go of the room by themselves, anyone listed who doesn't answer the door
  is skipped, and if nobody answers at all you're let in once the room clears (usually under a minute).
  Someone alone in a room with the tab hidden for 10 minutes leaves automatically. When a knock arrives in a
  background tab, the tab's title says "🔔 ... wants to join".

BUSINESS CARDS (hallway)
  With the mouse locked (or tapping on a phone), clicking at nothing in particular flicks one of your business cards
  (your name, a random 90s title). They fly spinning like a frisbee, with a little lift and a curve, bounce off
  walls and furniture, and settle on the floor. Up to 40 lie about; the oldest tidy themselves away.

THE HALLWAY GAME (hallgame.js)
  Shelves and side tables turn up in different places every visit (and the jumpable junk in the back corridor
  moves about too), with odds and ends on them. Knock them off with business cards: 20 points for the tiny things,
  15, 10 or 5 as they get bigger; jumping over the junk is still 10. Clear the lot and a fresh set appears.
  100 points: the KITCHEN opens (end of the back corridor, left). Coffee: each makes you a bit quicker and your cards
  faster, but the fifth gives you the jitters (shaking screen, dark edges, 30 seconds). The fridge has beers (same as
  the wine) and Ross's sandwich (20 points).
  200 points: the TOILETS open (end of the back corridor, right). Click a loo to start a private meeting in that
  cubicle: a room of its own for two (a third is told it's engaged). One wall is for drawing on (click and drag,
  pick a colour from the dots); drawings are saved per office and everyone sees them. Saved in the same Cloudflare
  KV storage as the snapshots and scenes (the SCENES binding), via functions/api/wall.js. Without that binding the
  wall still works, but only for you, until you leave.

CONTROLLERS, VR AND HEAD CONTROL
  A console controller works in the hallway (left stick walk, right stick look, A jump, B crouch, X use/knock,
  right trigger flick a card) and in the boardroom (either stick looks about).
  In the boardroom your character's head follows where you look, on everyone else's screen.
  Phone VR (boardroom): on phones there's a VR button. It goes full screen with a picture for each eye, for the
  slot-in phone headsets, and you look about by moving your head. Tap to re-centre; ✕ to come out.
  The name card shows a 3D preview of who you'll be; 🎲 Shuffle until you like it. The shuffle picks everything (there's
  no man or woman button): mostly men and women in work clothes, now and then someone dressed down in their own clothes
  (casual) or Santa (any time of year), and very rarely Shakespeare, the bronze statue from the street, ruff, cloak and
  all, with your face in bronze too. The odds are SHUFFLE_ODDS in boardroom.js (2% Shakespeare, 8% Santa, 10% casual).
  First-time visitors get one shuffle automatically. Lost property hats and costumes still work on top.

THE BOARDROOM (the meeting room in 3D)
  boardroom.js and characters.js. In a call, the Boardroom view (the default) puts everyone round a big table in a
  PSX-style 3D boardroom. Each person is one of five low-poly characters (two men, three women; models/people,
  converted from the bought FBX models to small .glb files), picked at random per person and kept in their browser.
  They wear suits: models/people/<model>_suit.png is a map baked from each 3D model (which garment every texel is,
  its fabric shading, where pinstripes go), so jackets have long sleeves, lapels, buttons and pockets, with the shirt
  at the collar, V and cuffs. Colours are put on per person: men in matching suits (pinstripes sometimes) with a shirt
  and a loud tie (pinstripes run down the sleeves too, drawn by the shader as the men's arms have little texture).
  Women are in 80s power dressing over high-waisted pleated trousers (belted, creased, turned up, tapered to the ankle
  on the model itself): either a long open double-breasted jacket with wide lapels (often a matching suit, sometimes
  in a small check, sometimes a bold colour) over a white blouse, or just the blouse tucked in (<model>_blouse.png).
  Women mostly sit knee over knee and never ankle on knee; men mostly sit upright, sometimes ankle on knee.
  While someone talks, simple retro gestures go on top of the animation (characters.js, GESTURES): a hand beat, open
  palms, a jab, a shrug, a table thump when they're loud, and nods; snappy, and stepped at 12 frames a second.
  Set REPAINT_CLOTHES = false in characters.js to see the models' own clothes. The skin takes the person's skin tone.
  Their live face is pinned onto the character's face by the eyes and mouth (from the face tracker, sent to everyone
  ten times a second), so it follows their head, and is blended in with a soft edge.
  They move with Mixamo animations (models/people/anims.json; the seated idles, standing idle and walk picked for the project, the
  rest from the team's Mixamo folder), retargeted onto each model's skeleton when the page loads:
  four ways of sitting (each person gets one), sitting and talking (or getting aggravated) while they speak,
  walking, standing gesturing, and pointing at the screen while presenting. Heads turn to whoever is talking.
  Coming in: the hallway door opens onto the 3D boardroom seen from just inside its door (in the middle of the long
  wall); you walk through, then round to your seat. First person: you look out from your own seat, and everyone sits in the same seats on everyone's screen
  (seats go in order of peer id, the head of the table first). Drag to look around, scroll to zoom, click someone
  to look at them, double-click to go back. Talk for over 25 seconds and your character gets up and paces about.
  Whoever shares their screen goes and presents beside the projector screen. The projector is drawn at full
  resolution (the rest of the room is low-res and dithered), so shared screens stay sharp; click it to see the
  share full screen, with a Back to the boardroom button. Who you are comes from the shuffle on the name card, and is
  kept in your browser ('upbyere-gender' and 'upbyere-look').
  If the models can't load, it falls back to simpler built-in characters. The Scene and Grid views are still there.

THE BOARDROOM (one room)
  There's just one meeting room, The Boardroom, so there's no room to pick: everyone who comes in ends up there, and
  old links to the offices (#joshs-office and so on) open it too. For a private meeting, two people can go into a
  toilet cubicle (its own little room for two, as before).
  Behind the scenes it keeps the key of the old first office (Ross' Office), so its toilet wall drawings, Employee of
  the Month and street spray tags carry on. The room's label, plaque and painting are in hallway/hallway.js; add more
  rooms there and the picker comes back. Coolidge's paintings are public domain.

THE GALLERY (in the office)
  Three projects from the website, a wall each, picked in hallway/hallway.js (gallery: [...], by their web address):
  now Red Nose Day 2026 on the back wall, BBC Cricket on the left-hand wall and Red Bull London on the right-hand wall.
  Leave the list empty for the newest three on the Projects page. Read live by functions/website.js (cached a few
  hours). Each wall starts with the project's name, then its moving pictures: first the case study's own videos (the
  website's video blocks, and embedded Vimeo/YouTube videos, shown as a still with a play badge, click to watch), then
  big GIFs (they play when you're close), then background loops; then its big still pictures. Each in page order,
  until the wall is full. On phones everything on the wall is a still: tap one to watch it. Left out: client logos and small page details: pictures under 1500 px on the long side or 800 on the
  short, anything with 'logo' in its name or alt text, anything see-through, and flat logo-like graphics (one colour
  filling most of it). No paragraphs of text. Click a piece to see it big, with a link to the project. Tune it in
  lobby.js (BIG and fitForWall).

PICKING THINGS UP, THROWING THEM, SHOVING AND SMASHING (in the office)
  Nearly everything has a weight (office.js: MASS, and anything with userData.phys): monitors 5 kg, computers 7-9,
  keyboards 1, chairs 12-15, the kitchen chairs 5, plants, printers, the bucket and the wet floor sign, books; then
  the heavy things: tables 28-32, desks 40, filing cabinets 30-55, sofas 55-75, the vending machine 220.
  Click a thing (or tap it) to pick it up, click again (or right click, or G) to throw it, Q to put it down (phones: the
  Put down button). The lighter it is, the further it goes. It works the same with the mouse free or steering. E is
  only for using things, as before. Anything over 26 kg is too heavy to lift: click it fast to shove it, and the faster
  you click the harder you shove (a meter shows how hard). A few clicks a second flips a table; it takes about six a
  second, kept up, to tip the vending machine over. Desks and sofas also shove when you walk into them. Walking into
  the lighter things pushes them along. Chairs: click the seat to sit, the back to pick it up.
  Lost property also has a fire axe (a slower swing that chops things up much faster), a blunderbuss (click to
  fire a spray of shot: holes in the walls, things blown about; it takes a moment to reload) and a box of grenades
  (click to throw one; it ticks, then goes off: everything nearby blown apart and away, books off the shelves,
  scorch marks). They all put you in mouse-steering mode. Right click or G throws the bat, the axe or the gun;
  Q puts it down (a grenade: back in the box). There's one of each, except the grenades.
  The baseball bat (lost property) puts you in mouse-steering mode: click to swing. Monitors crack (the computer still
  works, with the cracks over its screen), keyboards lose keys, glass smashes (the vending machine's window, and its
  snacks fall out; the coffee table's top), the fridge and the vending machine dent, books come off the shelves, cups
  and things on the shelves go over. Everything can take so much (by its weight), then it breaks apart into pieces you
  can pick up too. Not the walls, the fitted furniture or the reception desk. Everything breaks the same way: knocks add up, then it comes
  apart into the parts it's made of (a sofa's cushions, arms and back; a chair's seat, back and legs; a monitor's screen
  off its back). Only the fridge and the vending machine dent (their panels are made for it). Mugs and glasses smash.
  Keyboards: click one to pick it up and it's a weapon, like the bat. It loses keys with every hit and breaks after four.
  The damage bill (top left) adds up what you've broken, and remembers your worst day.
  Hidden things: give a sofa a couple of whacks and a lighter falls out of it; smash the vending machine (or its window) and a
  sledgehammer falls out; the tall filing cabinet has a leaf blower in it.
  Flames are drawn by a little shader (physics.js: FIRE_FS): rising, flickering tongues, white-hot to dark red, with
  sparks and a glow on the floor. Throw the flamethrower on a fire and it hisses for a second, then the tank goes up:
  a huge blast that sets everything round it alight.
  The carpet catches too (office and reception): from whatever's burning on it, or the flamethrower, and the fire
  creeps across the floor patch by patch, setting light to what's standing on it, and leaves it charred black.
  Smoke: the bigger the fire, the thicker the haze (physics.js: updateHaze): it fills the place from the ceiling down,
  the far side of the room disappears into it, and it hangs about after the fire.s out (the sprinklers clear it faster).
  Fire: hold the lighter to something (hold the button down). Paper, plants and sofas go up fast, desks and chairs
  slower, metal hardly at all. It spreads to whatever's near, blackens things, and they crumble to ash. Enough smoke
  (only once it's a big fire: about half a room ablaze, floor and all; they stop as soon as it's out) and the fire alarm goes and the sprinklers come on (they put fires out, short the computers, and leave the floor
  slippery for a minute). They're effective: a few seconds and things are out, and nothing new catches in the wet. The fire extinguisher (lost property) puts fires out (hold the button; it pushes you back).
  A grenade can set loose paper and plants alight, not much else.
  Electricity: throw a drink over a computer and it sparks and smokes; three and it catches fire, and the power may
  trip. Smashing five monitors trips it too. Power off: the lights go out, the computers and the vending machine stop.
  The fuse box is on the wall by the kitchen door: E to reset it (or to flip the main switch yourself). Smash the
  fuse box and the power's gone until you come back.
  The water cooler: smash it and the water spreads across the floor. It's slippery (you slide).
  The ceiling: shoot it with the blunderbuss and the tiles come down and the lights pop.
  The sledgehammer goes through the two big pillars in the office (the one in the middle, and the one off the back wall
  by the breakout area): plasterboard right through, in blocks (office.js: breakable). Grenades and rockets too. Knock
  out enough and you can walk (or crouch) through. The wall by the vending machine (the stationery cupboard's) and the
  pillar with the security room in it can't be broken. The leaf blower (hold the button) blows paper, cups and light things away, and fans a fire.
  The armoury: shove the vending machine out of the way (walk into its side and it scoots along the wall, or click it
  fast, or smash it) and there's a door behind it, the same wallpaper as the wall, marked STATIONERY CUPBOARD. Once the
  machine's well clear, walk up to it and it swings open on white light; through it is a long white room with glowing display
  walls, round ceiling lights and a glossy black floor: far bigger than the gap behind that wall could hold (office.js:
  armoury, in the dead space behind reception; eggs.js does the door and the jump in and out). Every gun on the walls
  works: click one to take it, Q to hang it back up (outside the armoury, Q puts it down). Pistol, big revolver, golden
  pistol, machine gun, little machine gun, minigun (spins up), pump shotgun, long rifle, flamethrower, alien laser and
  the disintegrator (hold the button: a beam that cuts, burns and knocks holes in things), ray gun and zapper (bolts
  that scorch and set things smouldering), rocket launcher and triple rocket launcher, and on the pedestal at the end
  the Pipsqueak: tiny, and it throws you across the room. All shooter-style (the mouse steering, the dot in the
  middle). Out through the door at the end of the room ("BACK TO WORK") and you're back by the vending machine.
  It runs on Rapier (a physics engine, loaded from a CDN the first time you reach for something, about 750 KB). Each
  thing stays part of the office's furniture until it's touched. It's just you: everyone has their own office to
  wreck, and it's all back in place next time you come in. physics.js does the work; the corner desk and the filing
  cabinet with the fax on it are fixed.

PORTFOLIO DROP-OFFS (the guest book) AND THE FAX
  The guest book on the reception counter is the portfolio drop-off: each one becomes a row in a Google Sheet,
  "Happy Rooms – Portfolio Drop-offs" (when, name, email, portfolio link, message, country), newest at the top. The
  last three columns are for you: Rating (★ to ★★★★★), Skills (pick from the list; tick "Allow multiple selections"
  in its Data validation to pick several) and Notes. Use the filter buttons on the header row to sort and filter by
  any of them. To connect the sheet (once):
    1. Open the sheet, then Extensions > Apps Script. Replace what's there with sheet/portfolio-apps-script.gs. Save.
    2. Deploy > New deployment > type Web app. Execute as: Me. Who has access: Anyone. Deploy, allow it, and copy the
       web app URL.
    3. In the Cloudflare dashboard (Workers & Pages > hq-happyending > Settings > Variables and Secrets) add a secret
       called PORTFOLIO_SHEET_URL with that URL, for Production (and Preview if you want to try it there). Redeploy.
  Until then (or if Google's down) drop-offs are kept in the site's own storage as a backup (KV, 'portfolio:' keys),
  so nothing's lost. functions/api/portfolio.js does the work, with a hidden box to catch robots and one drop-off a
  minute from each connection.
  The fax opens a new email in your own email app (like the computers' email), to hello@happyendingagency.co.uk, with
  your message and name: you press send there, from your own account. The fax machine plays along.

MOVING THE PICTURE, CARTOON FACES, SNAPSHOTS
  Move picture (in the call's menu): drag the background about, scroll or pinch to zoom, double-click to go
  back to automatic framing, Done to save it for everyone. By itself the picture frames itself around its faces.
  You can also drag a picture or clip from your computer straight onto the call to add it as a scene.
  Face finding looks for people, animals (the add-on finder) and cartoon faces (big white eyes with pupils,
  like The Simpsons). Anything it misses can still be added with Adjust spots.
  Snapshot downloads the picture as before, and also hangs it in the hallway: the 21 picture frames (5 big ones in
  the hallway, the rest dotted round the maze, some very high, some low, some propped on the floor) show the
  newest 24 snapshots, topped up with the hallway pictures. Older snapshots are deleted automatically; the
  backgrounds never are. With the team library on everyone sees them; otherwise only in your own browser.
  Note that anyone who opens the site sees the snapshots in the hallway.

IN A CALL
  Mic / Camera          turn yours on and off. Everyone sees a "Muted" label on your tile when your mic is off.
  Mute (on a tile)      turns that person's mic off for everyone. They can turn it back on themselves.
  Mute for me           stops you hearing that person. Only affects you.
  Mute everyone else    for meetings: turns everyone else's mic off.
  Share screen          shares a screen, window or tab (laptops/desktops only). Your face stays in the scene;
                        everyone else switches to your screen. One person shares at a time.
  Chat                  typed messages to everyone in the room. People who join later don't see earlier messages.
  ⚙ (settings)          pick your mic, camera and speakers/headphones, mid-call. The camera and mic open separately
                        when you join, so a mic that won't start (another app like Teams or Zoom has it, or it's been
                        unplugged) doesn't stop you joining: you come in with "No mic" and a note saying why, and can
                        pick one in ⚙ once it's free. Picking a mic uses exactly that one, and everyone hears the
                        switch straight away, without calling again.

INVITE
  Invite opens a retro phone. Tap the keys like an old phone (2 once = a, twice = b), * types @, # types . / .com / .co.uk.
  Send opens your email app with the invite and link filled in. Addresses you've sent to are remembered (▲▼).

SAVED SCENES (TEAM LIBRARY)
  Important: until the team library is switched on, uploads and face-spot changes are saved in your browser,
  for that exact web address only. Each preview link (like backrooms.upbyere.pages.dev) counts as a different
  site, so things saved on one won't show on another. Switch the team library on for Production AND Preview
  (step 2 below) and everything is shared everywhere.
  Anything added with "+ Add a scene", and any face-spot changes (Adjust spots > Done), are saved for next time.
  Until the team library is switched on, they're saved in each person's own browser only.
  To switch on the team library so everyone shares them (one-off, about 5 minutes):
    1. Cloudflare dashboard > Storage & Databases > KV > Create a namespace. Call it upbyere-scenes.
    2. Workers & Pages > upbyere > Settings > Bindings > Add > KV namespace.
       Variable name: SCENES    KV namespace: upbyere-scenes
       Do this for Production, and for Preview too if you want it on preview links.
    3. Optional but recommended: Settings > Variables and Secrets > Add, type Secret,
       name LIBRARY_KEY, value = a team password. People are asked for it once.
    4. Deployments > redeploy the latest deployment (or push any change) so it takes effect.
  The footer says "Scenes save to the team library" when it's working.

  scenes/            The default pictures plus scenes.js, which lists them and where the faces go.
                     The first entry in scenes.js is the one everyone starts on.
  Add a new default: in the app, click "+ Add a scene", pick the picture, click "Adjust spots",
                     place the faces, click "Copy spots", paste the line into scenes/scenes.js
                     and copy the picture into the scenes folder with the same file name.
  Remove a default:  delete its line in scenes.js.
  Hand-drawn farm:   it's still in as the last option. To hide it, open index.html, search for
                     includeDrawnFarm and change true to false.

EXTRAS
  extras/poker-test-loop.mp4   A test clip that uses green face markers. Add it with "+ Add a scene"
                               to see faces follow moving heads. "Make a scene" in the app explains
                               how to make your own in C4D, Blender or After Effects.

CHANGING THE WEB ADDRESS
  The site's address comes from the Cloudflare project name (upbyere). To get a matching address you can either
  add a custom domain (Workers & Pages > upbyere > Custom domains), e.g. rooms.happyendingagency.co.uk,
  or make a new Pages project called happy-rooms from the same GitHub repo (it would then be happy-rooms.pages.dev;
  redo the SCENES binding on the new project).

PICTURE RIGHTS
  The knock sounds were cut from a recording you supplied ("door knock" by tanweraman). Check its licence
  before rolling out (if it came from Pixabay, their licence allows this use).
  The fonts in fonts/ are free to use: Anton for the logo (SIL OFL 1.1), and for the arcade Luckiest Guy
  (Apache 2.0) and Press Start 2P (SIL OFL 1.1).
  Biscuit, the cabinet art and the game are original to The Happy Rooms.
  Dogs Playing Poker (C. M. Coolidge, 1903) is public domain. Check you're allowed to use the
  other pictures before rolling this out across the company.

OUT ON THE STREET (street/)
  Reception's glass doors (HAPPY ENDING · PUSH) lead outside: walk up to them and press E, or click them.
  You come out at 36-42 New Inn Yard, EC2A 3EY, into the blocks round the office (about 500 x 500 m),
  rebuilt from OpenStreetMap: real building outlines and floor counts, road widths from the mapped kerbs,
  red-route lines on the A10, double yellows, zebras and Belisha beacons, street signs, trees and lamp posts,
  the Overground viaduct. Map data (c) OpenStreetMap contributors (ODbL), credited on the page.
  You are your own office character (same model and outfit, read from this browser). C cycles through the ten
  casual characters from the PSX pack (models/street/, exported from the .blend files), who also wander about as
  passers-by (the People button turns them off). Shift runs, Space jumps, F aerial view, V first person,
  H back to the office door. At the door, E or "Go back inside" brings you back in just inside the glass doors.
  Time and weather are live: the sun is where it really is over Shoreditch right now (low and early to set in winter),
  with shadows to match; after dark the street lamps come on and windows light up (offices in the working day,
  homes in the evening, few in the small hours). The weather comes from Open-Meteo (free, no key, every 10 minutes):
  blue sky and hard shadows when it's fine, grey sky, even light and soft faint shadows when it's overcast, rain
  (wet, shiny streets), fog or snow. The Sky button picks any time and weather instead; ?time=21:30&weather=rain
  in the address does the same (weather: clear, partly, cloudy, rain, fog, snow).
  street/app.js is built from street/src (esbuild, three.js left to the page's import map, same 0.170 as the office):
    npx esbuild street/src/game.js --bundle --format=esm --minify --target=es2020 \
      --supported:top-level-await=true --external:three --external:'three/addons/*' --external:three-mesh-bvh --outfile=street/app.js
  street/src/build.py turns an OpenStreetMap extract into street/scene.json.
  Building looks come from a street survey (Nov 2026): specific buildings are set by OpenStreetMap id in OVERRIDE in
  build.py (the office, the Tea Building, 168 Shoreditch High St, Colt House, Boxpark's containers, Village
  Underground's Tube carriages...), and every other building takes its street's character (STREET_LOOKS:
  Victorian stock brick and cream stucco on Shoreditch High St, brick warehouses with stone bands on Great Eastern St,
  banded warehouses on Curtain Rd, the Boundary Estate's red brick with buff bands round Arnold Circus). The
  facade designs themselves are in street/src/textures.js.
  New Inn Yard (Dec 2026) is built from street photos instead: street/src/detail.js lays out each building face
  bay by bay (real window openings with steel glazing bars, doors, canopies, roller shutters, louvres, arches, sills,
  hanging signs, air-con, roof rails) for the studios, the black corner building, 36-42 and the narrow brick one, the
  yellow stock-brick warehouse, the grocer's corner, the slip-brick block opposite and the hotel over the yard; plus
  weeping trees in cage guards, bollards, flat-head lamps, the yard gate, roll cages, planters, A-boards and festoon
  lights, and the Overground's curve as a concrete deck on columns that you can walk under. All its signs, boards and
  graphics are made up. street/src/detail_build.py then adds the ground changes to scene.json (a real south pavement,
  brick pavers, granite kerb channels, the yard's stone paving, no yellow lines): run it after build.py.
  Beyond New Inn Yard, street/src/survey.js describes buildings from a Street View survey (Dec 2026, working out
  from New Inn Yard: everything within 90 m, then the main streets to 160 m), one line per face, which gen() lays
  out bay by bay (shopfronts, steel/sash/modern windows, doors, shutters, arches, cornices, awnings, billboards).
  Every other street-facing face gets the same treatment automatically from its old look (autoDetail), using the
  list of street faces detail_build.py writes into scene.json. survey_plan.py lists the faces and viewpoints for
  the next ring: python3 street/src/survey_plan.py 160 260.
  Traffic and trees (street/src/traffic.js): the cars are GGBot's PSX Style Cars (CC0; estate, saloon, hatchback and
  van in their colours, not the police car, taxi, mail van or old ones), split in Blender into a body and four wheels
  pivoting at their hubs, scaled to metres, models/vehicles/<type>_<colour>.glb. Their sounds (engine loop, start,
  stop, doors, horn, handbrake) are in models/sfx/*.mp3. Cars drive the road network detail_build.py builds from the
  street centre lines (S.traffic: a lane each way, on the left), turn at junctions, slow for corners and stop for
  whatever's in front, you included. The map's street trees use the tree pack.
  Driving (street/src/carphys.js): every car is a rigid body on four tyres with a grip curve, weight transfer,
  rear or front drive, wheelspin, locking brakes and a handbrake, so it slides, drifts and spins like San Andreas.
  Walls come from the collision map; crashes are impulses at the contact point and dent the bodywork where they land.
  Hit a car in traffic and it comes loose: its driver brakes, honks, waits, steers back to its lane and carries on,
  or if it's wrecked or stuck it's towed away once you're out of sight. Skid marks, tyre smoke, sparks, a smoking
  engine when it's badly hurt (it dies at zero). Engine pitch follows the revs through the gears (carsound.js).
  Shoreditch High Street station: OSM has it as a 14 m block on the ground; detail_build.py lifts it (and the curve of
  the box into it) to stand on columns from 7 m, and reconnects Braithwaite Street under it, through the goods yard
  hoardings and under the old brick viaduct's arch to the south (road, pavements, double yellows, a traffic route).
  detail.js draws the box in its slotted precast panels with strip lights under the soffit, round columns clear of
  the road, the steel-clad ticket hall with its orange lettering and glass stair box (station(), ticketHall()), and
  the brick viaduct with its arch, blind arches and tags (arches()).
  Knocking things over (street/src/breakables.js): lamp posts, traffic light and Belisha beacon posts, street-name
  signs and bins aren't in the solid map; each has its own circle, tested against cars' whole boxes. Hit one fast
  enough (lamps 4.5 m/s, bins 1.8) and its triangles are folded away in the merged mesh and a copy topples (posts,
  about their base, the way you hit them) or is flung (bins); a knocked lamp goes dark. They're put back once you're
  70 m away and it's been 40 seconds.
  Spray cans (street/src/spray.js, functions/api/spray.js): a cluster on Ebor Street's east pavement (pink dot on the
  map). E picks them up; hold the mouse (or Spray on a phone) to paint where the cross is, 1-0 colours, [ ] nozzle,
  G puts them away. Rays go through three-mesh-bvh (from the import map, built the first time you pick up the cans).
  Paint lands on see-through 2 m canvas patches laid 12 mm off each flat surface; strokes are kept per office in
  api/spray (KV SCENES, newest 1500) like the toilets' api/wall, or in this browser if that isn't set up. Paint on
  cars is just for now.
  Litter and rats (street/src/litter.js, models/litter/): about 12,000 bits of rubbish (fag ends, napkins, newspapers,
  cups, cans, bottles, pizza boxes, cardboard boxes, bin bags) scattered from a fixed seed, so it's the same street
  for everyone: in the gutters, heaped against walls, around bins and bags, a few loose on the pavement and road.
  Only what's within 75 m of you is drawn (one instanced mesh per piece). Everything sleeps until something disturbs
  it: a passing car's wind blows paper and cups about (harder behind it, and harder the faster it goes), anything it
  hits or runs over is thrown or punted (bags and boxes only move if hit), and you kick cans and bottles as you walk.
  Paper flutters, cans and bottles roll and clink, upright bottles and cups fall over, and kerbs stop things rolling
  up out of the gutter. Now and then (more often at night) a rat runs along a wall near you, stops to sniff, sometimes
  darts across the road, bolts if you get close, turns back from cars and squeaks.
  The rubbish comes from two paid packs (PSX Disposed by Loading Screen, PSX Motel trash by AssetsFactory) whose
  licences forbid giving the files out on their own, and this repo is public, so they're baked into one combined
  litter.glb rather than committed as the original files. Keep the original packs out of the repo. The rat is
  models/litter/rat.glb, converted from the Rat.obj you supplied (it came without a licence; check where it's from).
  Animation: Quaternius's Universal Animation Library 1 and 2 (CC0). The clips used (idle, walk, formal walk, jog,
  sprint, jump, landing, dive-roll, on the phone, arms folded, chatting, no, yes, dancing) are baked into
  models/people/anims_ual.json as each bone's world turn from the T-pose plus the hips' height, and retargeted onto
  the Mixamo-rigged characters (you and the passers-by) in people.js. Passers-by stop for a phone call, a stretch or
  a little dance, and dive out of the way of cars.
  The photo lap (Dec 10 2026, your own photos round New Inn Yard, Anning St, Bateman's Row, New Inn St / Broadway
  and the square; street/src/photolap.js on top of detail.js): the fronts in the photos are modelled bay by bay the
  same way as the rest (FRONTS in photolap.js): Tesco Express on both faces (near-black brick, wrapped shop windows,
  its white-and-blue fascia and the square sign out on the corner), Tonkotsu and Weekday's slip-brick block (the
  ramen bar's navy banner and hanging sign, Weekday's green blades and fascia), ustwo's canopy sign, The Box Office's
  timber-framed glass, the New Inn St warehouse and the telephone exchange's graffiti'd end. The shops' signs are
  painted in code (SIGN_ART, from the photos) and the fascias glow after dark.
  Bateman's Row now goes under the railway bridge (the arches' block is cut where the road runs through, blue-painted
  wall and bollards inside; cars drive it too). Shakespeare sits on his bench by the New Inn Yard Santander dock: one
  of the passers-by's rigged models in the meeting room's sitting pose, cast in bronze from its own texture, with a
  ruff and cloak, on a 2.6 m curved bench of timber slats on stainless ends (?shpose=sit_talk:1 tries other poses).
  Also: the dock with its bikes, Sheffield stands, Victorian lamps, planters and setts in the square, Tonkotsu's red
  chairs and blue planter, Oat's tables, commercial bins, bollards, the JCDecaux street screens, a tall board on the
  hoarded corner, and parked cars (traffic.js's own GGBot cars, handbrake on: the grey estate by the arch café, the
  van on Anning St, a line on King John Court; cars stuck behind one get towed out of sight). The HQ marker is now at
  the Protein Studios door. Run after build.py and detail_build.py: python3 street/tools/lap_build.py
  BILLBOARDS are yours to change: street/billboards/billboards.json says which picture in that folder goes on which
  board (ids and sizes in street/billboards/README.txt: shs-48sheet, batemans-row, shs-corner, holywell-lane,
  jcd-1..3 and their backs jcd-1b..3b). Boards not listed show a made-up poster. Reload the page; nothing to rebuild.
  The look: the same 32-bit console pass as the office (a ~270-line picture blown up into chunky pixels, 15-bit colour
  with a 4x4 dither, and the PlayStation wobble on the characters and street furniture), plus a San Andreas-style
  grade by time and weather (warm by day, orange at dusk, teal at night, flat under cloud), a soft PS2 glow, haze and
  a vignette (street/src/post.js). The lived-in layer: grime at the foot of walls and soot at the top, rain streaks
  under the sills, dark contact shadows where walls meet the pavement, graffiti and fly-posters (all invented),
  manholes, drains, road patches, stains and chewing gum, litter bins, bin bags and wheelie bins, drifting clouds.
  City sound is made in code (street/src/audio.js): traffic, cars passing, a distant siren, birds by day, rain.
  Retro pixels, City sound and Passers-by can be switched off in the Sky and settings panel.

