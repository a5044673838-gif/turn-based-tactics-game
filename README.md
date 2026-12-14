# turn-based-tactics-game

[![make.fun](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/a5044673838-gif/turn-based-tactics-game/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/a5044673838-gif/turn-based-tactics-game/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)

**Tideglass Tactics** is an original turn-based tactics game for the desktop
browser. Five heroes — a knight, an archer, a mage, a cleric and a lancer —
cross a river ford guarded by eight shrine wardens, then fight a second,
harder battle at the Ember Shrine. Every map ends: clear the guard to win,
lose all five heroes and the ford keeps its silence.

## How to play

- Click a hero to select them. **Blue tiles** are movement (the number is the
  movement cost), **red tiles** are attack range, gold/green tiles are ability
  range. The strip across the top is the **turn order**, sorted by speed.
- Click a blue tile to move (a dotted path previews the route; Undo move works
  until you attack), then click an enemy in range to see a **damage preview** —
  damage, hit chance, terrain modifiers, counterattack and lethal markers —
  and click again (or press Enter) to strike.
- Each hero acts once per round: move, then attack, use an ability, or Wait.
  Press **Space** or End Turn and the enemy phase plays out unit by unit.
- Keyboard: arrows/WASD move the cursor, Enter confirms, Tab cycles heroes,
  1 Attack, 2 Ability, 3 Wait, U undo, Esc cancels, H opens help.

### The heroes

| Hero | Class | Move | Range | Ability |
| --- | --- | --- | --- | --- |
| Bram | Knight | 4 | 1 | Shield Wall — guard self and adjacent allies |
| Sella | Archer | 4 | 2–3 | Volley — range 2–4 shot with splash |
| Ivo | Mage | 4 | 1–2 | Ember Nova — blast with splash |
| Mira | Cleric | 4 | 1–2 | Mend — heal an ally for 11 |
| Tamsin | Lancer | 6 | 1 | Charge — +5 damage after moving 3+ tiles |

### The enemy

Brutes soak damage, Stingers dart after the wounded, Hexers curse from the
second rank, and the Warden — 52 HP, range 1–2 — slams every hero standing
beside it. Enemy AI scores every reachable target: kills first, then your
cleric, then the wounded, preferring cover and high ground on the way.

### Terrain

Forest costs 2 to enter and gives cover (−20% to be hit, −2 damage). Hills
cost 2 and grant +15% hit and +1 damage. The river is impassable except at
the bridge, roads are fast and exposed, and the shrine tile gives light
cover. Victory shows rounds, heroes standing and a star rating; Map 2 fields
tougher enemies and veteran heroes.

## Run it

Serve the static files and open them in desktop Chrome (ES modules do not
load from `file://`):

```sh
node serve.ts
# then open http://localhost:8080
```

The game itself makes no network requests and needs no dependencies. Add
`?shot=1` … `?shot=4` to stage the four screenshot boards, or `?map=2` to
jump to the second map.

To produce the hand-in bundle locally (Node 22, no dependencies):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

That copies `game/` and `screenshots/` into `out/` and writes `out/dossier.json`.

## Layout

- `game/index.html` — the page and canvas stage
- `game/src/config.js` — layout, palette, classes, terrain rules, both maps
- `game/src/terrain.js` — tile queries and combat modifiers
- `game/src/units.js` — unit construction and turn order
- `game/src/pathfinding.js` — movement overlay, paths, attack rings
- `game/src/combat.js` — damage previews, strike resolution, splash, healing
- `game/src/ai.js` — enemy target scoring and advance logic
- `game/src/state.js` — game state and the four screenshot setups
- `game/src/render.js` — canvas drawing: board, pieces, panels, screens
- `game/src/input.js` — mouse/keyboard translation
- `game/src/audio.js` — synthesised WebAudio effects, no audio files
- `game/src/main.js` — turn flow, abilities, enemy phase
- `main.ts` — deterministic hand-in program; `vendor/makefun-game.ts` is the
  vendored make.fun library, copied unchanged from the competition kit
- `screenshots/` — four real renders of the game (cover first)

MIT licensed; see `LICENSE`.
