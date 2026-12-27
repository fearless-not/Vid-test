# NARLYA Aloft

An endless 2.5D sky-bouncing arcade game built with **PlayCanvas** and plain JavaScript.
Launch NARLYA, a neon-purple narwhal in goggles and a backwards cap, out of the sea and fly as far as you can:
tap to jump, eat tacos to earn more jumps, and bounce off clouds and silly objects.

## Run it

You need [Node.js](https://nodejs.org) 22.12 or newer. Nothing has to be installed just to play.

```bash
cd game
node tools/serve.mjs          # then open http://localhost:8080
```

Any static web server works too. Opening `index.html` directly from disk does **not**
work, because browsers block JavaScript modules on `file://`.

## Full screen

The game fills the whole window. Pressing PLAY also asks the browser for true full screen (and, on phones,
landscape); the button next to the settings gear or the **F** key toggles it. A phone held upright is asked to
turn sideways. On Android, open the game in Chrome itself (not inside another app's frame), or use
"Add to Home screen" to launch it without any browser bars.

## How to play

| Action | Phone | Desktop |
|---|---|---|
| Launch / jump (uses 1 taco) | tap | Space, left-click, Enter or Up |
| Pause / back | pause button | Esc or P |
| Confirm in menus | tap | Enter (arrow keys move focus) |

- **Four worlds by height:** Harbour Sky (from the sea), Sunset Heights (110 m), Groovetopia (270 m) and
  Outer Space (480 m), where gravity fades. The bar on the right shows where you are.
- **Free bounces:** clouds and the objects of each world. Hit two in quick succession for a named combo.
- **Vehicles:** broomstick, speedboat, motorcycle, submarine, sleigh, rocket and a parachute present.
  Grab one to ride it; tapping steers upward for free.
- **Taco limit:** you can hold 12 jumps at most, so spend them carefully.
- **Special combos:** hit all three pieces of a set in one chain for a bonus and 2 extra tacos.
- **Combo ladder:** keep bouncing and collecting to climb it; the meter shows the count and time left.
  Triple (8 sand dollars, 1 taco), Quad (15, 1 taco, bubble shield), Penta (25, Taco Turbo), Mega (30, 1 taco).
  Named recipes such as Rocket Breakfast or Grand Buffet pay out for the right mix.
- **Pickups:** tacos (1 jump), loaded tacos (2), a flaming taco (**Taco Turbo**), taco towers and dreidels
  (burst into tacos), espresso (dash), penguin (punches you forward), prize wheel (random reward),
  portals (shuffle your outfit), coffins (underwater boost) and sand dollars.
- **Crows:** they circle, spot you (a red "!" warns you), then dive. A hit covers the screen in crows.
- **Hazards:** bees, hair dryers, tornadoes, thunder clouds, TNT, disco balls,
  space rocks and octopi. Turbo and vehicles smash through them.
- **Deep Dive:** underwater, watch for sharks, jellyfish, pufferfish, anglerfish and anchors, and grab Bubble
  Shield, Pearl Oyster, Starfish Magnet, Seahorse Dash and Sunken Chest.
- **Speed:** the flight keeps getting faster the farther you go (announced every 250 m), while tacos, clouds and
  boosts grow scarcer.
- **Splashdown:** hit the sea and NARLYA freezes in a block of ice above your distance, best and sand dollars.
- **Shop:** every bounce object, vehicle and wearable sits in an ice cube with its price underneath. Tap a cube
  to watch NARLYA try it out; tap the price to buy or wear it. Buying objects and vehicles adds them to the sky.
  With the snorkel, hitting the sea takes you underwater once per flight.

## Design studio (approving new elements)

New element designs are only added to the game after they have been picked.

```
npm run studio      # opens on http://localhost:8081
npm run approve     # copies the picked designs into src/render/approved.js
npm run thumbs      # redraws the icons
```

Each screen shows three designs for one element. Tap the one you want (or "Keep current" /
"None, redo"). Picks are saved to `../design/approvals.json`. "All 162" lists every element,
its family and its batch. The catalogue is `studio/roster.js`; candidate designs are in
`studio/batch*.js`. The studio is not part of the published zip. A newly approved element also
needs an entry in `PROPS` (and `FAMILIES`) in `src/config.js`.

## Publish it

```bash
cd game
npm run package               # creates dist/narly-aloft.zip
```

- **itch.io:** new project, kind "HTML", upload the ZIP, tick "This file will be played in the browser".
  Enable fullscreen and mobile-friendly options.
- **Netlify / Cloudflare Pages / Vercel:** deploy the `game` folder as a static site. No build command.
- **GitHub Pages:** publish **only** the `game` folder, never the repository root. In the repository
  settings set Pages → Source to "GitHub Actions", add this as `.github/workflows/pages.yml`,
  and run it from the Actions tab:

```yaml
name: Publish game
on: workflow_dispatch
permissions: { contents: read, pages: write, id-token: write }
jobs:
  deploy:
    runs-on: ubuntu-latest
    environment: github-pages
    steps:
      - uses: actions/checkout@v4
      - uses: actions/upload-pages-artifact@v3
        with: { path: game }
      - uses: actions/deploy-pages@v4
```

## Code layout

```
src/config.js            every tunable: physics, areas, objects, wearables, prices
src/sim/                 game rules with no rendering (runs in Node)
  physics.js             gravity, jump, bounce, landing
  run.js                 player, collisions, pickups, combos, rush, diving
  generator.js           endless world streaming and difficulty
  bot.js                 autopilot used by tests
src/core/                save data, shop and rewards, audio synth, input
src/render/              PlayCanvas models, NARLYA, the object catalogue, backdrops, particles
src/ui/                  menus, HUD, shop, icons
src/game.js              state machine and camera
assets/thumbs/           shop pictures rendered from the 3D models (npm run thumbs)
tests/                   logic tests, browser tests, balance simulator
```

## Test and tune

```bash
cd game
npm test                      # logic tests, no install needed
npm run simulate              # autopilot distance and reward report
npm install && npm run test:e2e   # real browser: touch, mouse, keyboard, shop, saving
```

The browser tests need Google Chrome or Chromium; set `CHROME_PATH` if it is not found.

## Saving

Progress is kept in the browser's `localStorage` under `narly-aloft:v1`. It belongs to one
browser on one device and one web address, so it does not follow a player to another site.
If storage is blocked (some private modes), the game still plays but does not save.

## Assets and licences

All 3D models, pictures, sound effects and music are original and generated by code. `design/narly-concept.png`
at the repository root is AI-generated concept art for the character and is not shipped with the game.
Third-party files in `vendor/`: the [PlayCanvas engine](https://github.com/playcanvas/engine) (MIT)
and the [Fredoka](https://fonts.google.com/specimen/Fredoka) font (SIL Open Font Licence).
