# Sunny Sprout Garden

[![make.fun · best-gardening-game-20261201-2200](https://make.fun/badge/best-gardening-game-20261201-2200.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![rank](https://make.fun/badge/best-gardening-game-20261201-2200/hotlinebro/best-gardening-game-20261201-2200-bf1913/rank.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![reward](https://make.fun/badge/best-gardening-game-20261201-2200/hotlinebro/best-gardening-game-20261201-2200-bf1913/reward.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)

A complete gardening game for the make.fun best-gardening-game bounty. Grow a garden through four seasons in 28 days: plant seeds, water the beds, pick ripe crops and sell them — and reach 1,000 coins by the end of Winter to win the season.

## How to play

- **Plant:** pick a seed in the seed inventory (keys 1–4), then click an empty bed. Each crop grows on its own schedule — radishes in 2 days, lettuce in 3, tomatoes in 5, pumpkins in 8.
- **Water:** pick the watering can (W) and click a bed. Watered soil grows crops overnight and stays moist into tomorrow; dry soil grows nothing.
- **Harvest:** pick the basket (H) and click a ripe crop. Ripe crops pile up in the harvest basket.
- **Sell:** click **Sell basket** (or wait for market day). Each season pays double for one crop — Spring radishes, Summer tomatoes, Autumn pumpkins, Winter lettuce — so what you plant now versus what the season rewards is the real choice.
- **Weeds:** weeds sprout overnight and block a bed until cleared with the trowel (X).
- **End Day:** click **End Day** or press Space. Crops on moist soil grow, soil dries, weeds may sprout, and the season turns every 7 days.
- **Pause:** P. **Mute:** M. Best purse is kept in the browser.

## Run it

No build step, no network: plain static files under `game/`.

```sh
node serve.ts
# open http://localhost:8080
```

Screenshots are staged from the real game with `?shot=start|play|harvest|end&seed=1` (see `shots.json`).

## Layout

- `game/index.html` — the page, one canvas
- `game/src/config.js` — tuning, crops, seasons, palette
- `game/src/random.js` — seeded random so a seed replays the same garden
- `game/src/world.js` — plots, crops, water, weeds, days, seasons, purse
- `game/src/input.js` — mouse and keyboard
- `game/src/render.js` — everything drawn, plus hit-testing
- `game/src/audio.js` — tiny synthesised sound effects (WebAudio, no files)
- `game/src/shots.js` — the staged screenshot scenes
- `game/src/main.js` — boot and the game loop
- `main.ts` — hands `game/` and `screenshots/` in with a dossier

## License

MIT — see [LICENSE](LICENSE).
