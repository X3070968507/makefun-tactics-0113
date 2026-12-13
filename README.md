# ⚑ Bannerfall — Ashen Vale Tactics

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/X3070968507/makefun-tactics-0113/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/X3070968507/makefun-tactics-0113/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

An original turn-based tactics game built for the make.fun bounty
[Make the best turn-based tactics game](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600).

Ash-raiders have crossed the river at dusk. Five heroes — a banner knight, a
thorn scout, a vale archer, an ember mage and a dawn cleric — hold an 11×8
valley of emberwood, old ruins, high ground and a healing shrine against six
raiders: two ash brutes, an ashbow, a cinder hexer, a soul-draining wraith and
a skirmisher. The banner must not fall.

## How it plays

- **Initiative, not phases.** Every round all eleven units act once, fastest
  first. The turn-order strip at the top shows who is acting, who is done, and
  everyone's health.
- **Move + act, in any order.** Click blue tiles to move (terrain costs
  apply), click a foe inside your red strike range to attack, press **Q** for
  your special ability and **E** to end the activation. Full keyboard play:
  arrows/WASD move the gold cursor, Enter confirms.
- **Damage preview.** Hover any foe to see exact damage, hit chance, whether
  the blow is lethal, and the counterattack you would take — defenders strike
  back at half strength when you are inside their range.
- **Abilities with cooldowns.** Banner Cleave, Ember Volley (plus-shaped arrow
  rain), Ember Nova, Dawn Mend, Thorn Dash — and the raiders have their own,
  including a −4 ATK curse and a health drain.
- **Terrain is armour.** Emberwood +2 DEF, ruins +3 DEF, high ground +2 ATK /
  +1 DEF, the dawn shrine heals, and the river is impassable (but archers
  shoot over it).
- **Planning enemy AI.** Each raider scores every tile it can reach against
  every action from there — expected damage, kills, counterattack risk, focus
  on wounded and soft targets, terrain safety — then commits to the best plan.
- Title and help screens, a battle log, floating damage numbers, particles,
  synthesized sound effects (M to mute), victory/defeat screens with per-hero
  kills and damage, and instant restart (R).

## Run it

Static files, no build step, no network requests — everything is drawn and
synthesized in code.

```sh
node serve.ts          # then open http://localhost:8080
```

Or serve the `game/` folder with any static HTTP server and open
`game/index.html` in a desktop browser.

Hand in / build the dossier (Node 22+):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # writes out/dossier.json
```

Screenshot scenes are reproducible via `?shot=1` … `?shot=4` (see `shots.json`).

## Layout

- `game/index.html` — the page; `game/src/` holds the ES modules:
  `config.js` (map, terrain, classes), `state.js` (pure battle rules),
  `ai.js` (raider planning), `render.js` (all canvas art), `audio.js`
  (synthesized SFX), `main.js` (input, animation, screenshot scenes),
  `rng.js` (seeded RNG).
- `main.ts` — the Node 22 program that assembles the entry and dossier.
- `vendor/makefun-game.ts` — the make.fun kit library, copied unchanged.
- `screenshots/` — four real renders of the game.

MIT licensed — see `LICENSE`.
