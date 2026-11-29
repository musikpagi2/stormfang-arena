# STORMFANG ARENA — a two-player fighting game

[![make.fun](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/musikpagi2/stormfang-arena/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/musikpagi2/stormfang-arena/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)

An original two-player fighting game for the [make.fun bounty](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200): two fighters on one screen, health bars, a 60-second clock, best-of-3 rounds, and a winner declared at the end of every round. Played with keyboard and mouse in desktop Chrome, from static files only — no network requests, no build step.

## The game in numbers

- **6 fighters** — Kira the Stormfang, Brutus the Stonehide, Zara the Emberfox, Mako the Tideblade, Pip the Bounce, Vex the Nightshade. Each has a distinct silhouette, colour, walk speed, jump height, HP and power, so the match-up changes with the pick.
- **12 moves each** — jab, cross, roundhouse, sweep, uppercut, dash strike, jump kick, crouch kick, fireball, special, super and throw. Every move has its own damage, reach, startup, active and recovery frames: long reach costs recovery, big damage costs startup. Throws beat blocks; blocking beats everything else but still takes 1 chip damage.
- **3 stages** — Sunset Docks, Crystal Cavern, Storm Rooftops — each with its own sky, skyline and detail (cranes, glow-crystals, rain and lightning).
- **Best of 3 rounds**, 60-second timer, round pips, super meter that fills as you hit and get hit. At full meter your fighter glows gold and the super is live.
- **Feel** — hit-stop freezes the fight for a few frames on every clean hit (longer on heavies and supers), screen shake, hit sparks, block sparks, dust particles, slow-mo on the K.O.
- **Modes** — 2 players on one keyboard, or VS CPU (a fair CPU that reads the same inputs you do).
- **Sound** — every sound is synthesized live with WebAudio: punches, blocks, jumps, supers, the K.O. bell and a quiet bass pulse under the fight. No audio files.

## Controls

| | P1 (left) | P2 (right) |
|---|---|---|
| Move | A / D | ← / → |
| Jump | W | ↑ |
| Block / crouch | S | ↓ |
| Jab | F | J |
| Cross | G | K |
| Roundhouse | H | L |
| Uppercut | R | ; |
| Sweep | V | , |
| Dash strike | T | M |
| Fireball | Y | N |
| Special | U | O |
| Super (meter full) | I | P |
| Throw | B | . |
| Crouch kick | C | / |

Enter starts and rematches; Esc returns to the title. Menus are clickable with the mouse; fighter select also answers keys 1–6.

## Play it

Serve `game/` with any static server and open `game/index.html`:

```sh
node serve.ts   # then open http://localhost:8080
```

## How it is built

Plain HTML + CSS + ES modules on one canvas, split into files with one clear job each:

- `game/index.html` — the page
- `game/style.css` — the page around the arena
- `game/src/game.js` — screens, state machine, CPU opponent, screenshot presets
- `game/src/engine.js` — movement, hitboxes, blocking, hit-stop, projectiles, rounds
- `game/src/renderer.js` — stage art, fighter silhouettes, HUD, sparks
- `game/src/fighters.js` — the 6-fighter roster and 3 stages
- `game/src/moves.js` — the 12-move set and frame data
- `game/src/input.js` — keyboard for both players, mouse for menus
- `game/src/audio.js` — synthesized WebAudio sounds and arena music

`main.ts` hands the game in: it copies `game/` and `screenshots/` to `/output` and writes `/output/dossier.json` with `buildDossier` from `vendor/makefun-game.ts`.

## License

MIT — see [LICENSE](LICENSE).
