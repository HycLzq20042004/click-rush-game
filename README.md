<p align="center">
  <img src="assets/icon-512.png" alt="Bird Rush Icon" width="112" height="112">
</p>

<h1 align="center">Bird Rush v3.2.0-preview.1 (<code>click-rush-game</code>)</h1>

<p align="center">
  <a href="https://hyclzq20042004.github.io/click-rush-game/"><img src="https://img.shields.io/badge/Play-GitHub%20Pages-0f9f9a?style=flat-square" alt="Play on GitHub Pages"></a>
  <a href="https://github.com/HycLzq20042004/click-rush-game/actions/workflows/ci.yml"><img src="https://github.com/HycLzq20042004/click-rush-game/actions/workflows/ci.yml/badge.svg" alt="CI Status"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-e23d52?style=flat-square" alt="MIT License"></a>
</p>

A zero-build HTML5 Canvas browser game featuring three playable modes (**Hunting**, **Farm Defense**, and **Online Two-Player PK**), weapon progression, loot & market trading, daily tasks, achievements, and customizable hunter appearance.

- **Play online (GitHub Pages):** https://hyclzq20042004.github.io/click-rush-game/
- **Run locally:** double-click `index.html` directly in any modern browser, or run `npm start` for a local HTTP server.

## New in v3.0.0

Sign in with a username and password to carry your progress across devices. Decorate My Cottage with 14 pieces of furniture, then choose a destination on the Outings map. Add friends by name or code, visit their cottages and farms, and use the Farm Log to see who picked a crop while you were away.

## Farm visits and harvests

Carrots grow in 10 minutes and yield four portions. Golden carrots take 30 minutes and shield berries take 60 minutes, both yielding five. Crops grow while the game is closed. Flocks attack only during farm play. Defending a whole wave brings each growing crop two minutes closer to harvest. In Friends, choose **Visit Farm** to pick one portion from a ripe crop. Each friend can pick once per planting, and the owner keeps at least half. **Farm Log** lists the ten latest visits involving a harvest. Signed-in players collect their harvest online so the final amount includes the latest visits.

## My Cottage

Start at home and open the door or choose **Go Out** to visit the woods, arena, or farm. Buy furniture with coins in **Furniture**, choose **Decorate**, and tap or drag a piece onto its wall or floor grid. **Save Layout** keeps the arrangement. Guests can play offline. Signing in unlocks cloud saves, friend codes and visits. Bring guest progress into a new account using the account menu. **Friends** lets you send requests, visit a friend’s cottage and copy an arena invite.

## Game Modes

| Mode | Goal | Core Mechanics |
| :--- | :--- | :--- |
| **Hunting** | Clear every flying bird flock before time runs out | Five successive stages share a Woodland leaderboard. Finish every wave before time expires to unlock the next stage. Tougher flocks have up to 5 HP, plus rare Golden Birds worth extra loot. |
| **Farm Defense** | Tend nine permanent beds and guard each harvest | Buy seeds at the Market. The farm dog scares off strays. Shoot the large flock before it lands. One landing destroys a crop. |
| **Two Player PK** | Outscore your opponent in a 60s shared-sky match | Enter the same room code on two devices, connect, and ready up. Standardized 4-shell PK loadout for fairness. Normal `+1`, Golden `+5`, Protected `-3`; final 10 seconds trigger **Frenzy Time (`2x`)**. |

## Screenshots

| Hunting | Farm Defense | Ghost PK scoreboard |
| --- | --- | --- |
| ![Hunting crosshair and hit feedback](assets/screenshots/hunting.jpg) | ![Carrots growing under attack](assets/screenshots/farm.jpg) | ![Ghost race against Robin with both scores](assets/screenshots/pk.jpg) |

## Controls

| Action | Input |
| :--- | :--- |
| **Aim & Shoot / Plant** | Mouse / Touch (`pointerdown`) |
| **Manual Reload** | `R`, right-click on canvas, or the touch reload button ↻ |
| **Pause / Resume (Solo)** | `P` key or `Pause` button or floating Ⅱ touch control (Hunting & Farm Defense) |
| **Close Dialogs / Resume** | `Esc` key, or tap Close / Resume |
| **Aim without firing** | Move the mouse over the stage |
| **Restart / Quit** | Click or tap the controls below the stage |
| **PK lobby** | Enter a room code, press Enter or Join / Create, then Ready |
| **Menus and setup** | Click, tap, or Tab to a control and press Enter / Space |

Room invitations prefill the room code in PK mode. Connecting opens the **PK Waiting Lobby**, where both players can swap owned weapons and appearance live before pressing Ready; choosing Rematch returns both players to the same Waiting Lobby. Easy Bot and Hard Bot use the same 60-second match offline.

Settings → Transfer save copies a code for progress, settings (including audio mixer and screen shake), daily rewards, and leaderboards. Paste it on another device and confirm Import.

## Economy & Progression

The main screen keeps the floating HUD and tool dock over a full-viewport landscape. Open a dock tool for its paper dialog. Escape, the close button, or the backdrop returns to the field. During a round the dock becomes the restart, pause and quit controls.

- **Hunting Bag & Market:** Defeated birds (Normal, Tough, Golden) and harvested Carrots are stored in your Hunting Bag and sold in the Market for coins.
- **Gun Shop & Weapon Backpack:** Spend coins on guns with larger magazines, higher damage (up to 5 damage to counter 4–5 HP late-stage flocks), and faster reload speeds.
- **Daily Bonus & Tasks:** Claim a daily coin bonus and complete per-run Hunting tasks for extra coins.
- **Achievements, Appearance & Settings:** Track 16 achievements and lifetime accuracy, combo, harvests, and PK wins, customize hunter gender / outfit / weapon accent color, and adjust audio volume, screen shake, or save transfers.

## Play against a friend or a Bot

- **Live PK** uses Supabase Realtime Presence and Broadcast. Two players connect to the same room code to enter the **PK Waiting Lobby**, preview and swap weapons live, lock in with **Ready**, and launch after a synchronized countdown. The game uses a public project key and requires no user accounts or database tables. If the nine-second connection deadline expires, retry, switch to Bot practice or open the custom server settings.
- **Ghost challenges** work without a server. Finish a hunt or a PK match, choose a nickname and select **Copy challenge link**. The recipient races the recorded score under the original mode and route, sees the live gap and can replay or send a counter-challenge. Farm buffs are disabled during a Ghost race. Challenge points have a floor of zero. Scores are sampled every four seconds and at the finish. Links include a checksum for accidental damage; anyone can author a friendly challenge. From a local file, sharing generates a Pages link. To play an already received challenge offline, append its `?challenge=…` query to your local `index.html`.
- **Bot practice** runs entirely on the device, with Easy and Hard opponents, a countdown, scoring and rematches.

Online PK downloads its SHA-384-pinned SDK on first use (up to 30 seconds). Opening the WebSocket, joining the channel and confirming presence each have a nine-second deadline.

The [Supabase keepalive workflow](.github/workflows/supabase-keepalive.yml) checks the default project's Auth health endpoint on days 1, 6, 11, 16, 21, 26 and 31 at 03:00 UTC and supports manual runs. Each run makes one read-only GET with the public key and a ten-second timeout. Run `node scripts/supabase-keepalive.cjs` locally to see the HTTP status or connection error. A health check cannot restore a paused project or repair missing DNS.

## Rush and farm supplies

Each hit adds 12 energy. Nine quick hits fill the 100-point Rush meter. After two seconds without a hit, energy begins to decay. A miss costs 40 energy. Rush lasts six seconds of play time and grants unlimited shells, double points, and shorter waits between flocks. Avoid the birds marked with a fuse and a warning symbol. Shooting one breaks the combo. Turn off Screen Shake in Settings to keep the camera still on this device. The system’s reduced-motion preference also suppresses shake.

Golden kills have a 50% seed-drop chance. Every tenth combo hit also has a 35% chance when the golden-kill roll does not apply. Choose **Enter Farm**, then select a seed from the field toolbar. Your first field comes with three carrot seeds. Further carrot seeds cost 1 coin each, and rare seeds cost 5. Tap an empty bed to plant, a ripe bed to harvest, or a broken stem to clear it. Crops and the raid countdown pause while you are away and travel with your save code.

The guard dog scares off strays and calls out the final ten seconds before a raid. With a living crop in the field, 25 seconds of calm lead into a flock of 15 birds arriving in three groups. A marked bed gives you time to intercept a dive. Shoot down the entire flock for 8 coins and a 35% chance of a rare seed.

| Crop | Grow time | One-round effect in Hunting or Bot PK |
| --- | ---: | --- |
| Golden Carrot | 32 s | Double reload speed for the first 15 s |
| Shield Berry | 26 s | Keep your combo through one missed shot |

Select a harvested crop in **Backpack** before starting a run to consume it. Human PK always uses its standard loadout. Open **Career & Achievements** to inspect lifetime totals and badges. Older saves retain their leaderboard combo records. Other lifetime counters begin with the first tracked event.

## Project Structure

Classic script modules under `js/` keep the codebase modular while preserving zero-build `file://` double-click compatibility and Node.js testability:

```text
├── index.html               # Page layout, modals, HUD, favicons, pinned Supabase CDN (SRI)
├── style.css                # Responsive theme, layout, and modal styles
├── config.example.js        # Optional template for self-hosting Supabase Online PK
├── assets/                  # Illustrated plates, screenshots and multi-size app icons
├── js/
│   ├── config.js            # Logical stage (720x480), stage route, rosters, weapons, market
│   ├── challenge.js         # Portable Ghost challenge protocol and score sampling
│   ├── storage.js           # Safe localStorage adapter (in-memory fallback) & economy/leaderboard
│   ├── audio.js             # Web Audio synthesizer & pause/visibility-aware background music
│   ├── state.js             # Central state machine, dt physics, floating popups, shared effects
│   ├── art-*.js             # Pen-and-wash sprites, cached landscapes and catalog art
│   ├── renderer.js          # Fixed 720x480 Canvas renderer (aiming barrel, un-mirrored labels)
│   ├── modes/
│   │   ├── hunting.js       # Flock wave progression, golden birds, scoring, manual reload
│   │   ├── farm.js          # Pause-safe crop growth, bird retargeting, click priority
│   │   └── pk.js            # Supabase Realtime Presence, 2-player cap, host-authoritative hits
│   ├── ui.js                # Shared DOM references and UI composition
│   ├── ui-hud.js            # HUD, scoreboards, farm loadout options
│   ├── ui-flow.js           # Lobby, mode transitions and results
│   ├── ui-progress.js       # Leaderboards, daily tasks and achievements
│   ├── ui-menus.js          # Shops, settings, career and inventory views
│   ├── ui-input.js          # Pointer, keyboard, touch and dialog events
│   ├── ui-challenge.js      # Challenge invites, races, score comparison and replies
│   └── main.js              # Frame-rate independent loop (deltaTime) and bootstrap
└── tests/
    ├── core.test.js         # Core storage, economy, physics, and PK helper unit tests
    ├── modes.test.js        # Hunting, Farm, PK host adjudication, and DOM/CSS integrity tests
    ├── challenge.test.cjs   # Ghost protocol, fairness, interpolation and keepalive
    └── browser.test.cjs     # Browser regressions including offline and two-player play
```

## Development & Testing

Development requires Node.js 18+. Install browser-test dependencies with `npm ci`. On Windows the scripts reuse installed Chrome. On other machines run `npx playwright install chromium` once.

```bash
npm run check   # Validate runtime scripts, HTML references, local links and safety
npm test        # Run unit & integration tests (node:test)
npm run test:e2e # Browser regression on HTTP, file URLs, touch, saves, Rush and PK
npm run screenshots # Refresh the three README images
npm start       # Optional local HTTP server on http://localhost:8080
```

For a public village smoke test, set `BIRD_USER_A`, `BIRD_PASS_A`, `BIRD_USER_B`, and `BIRD_PASS_B` for two dedicated test players and run `npm run test:live-village`. To register a new test player on that run, also set `BIRD_CREATE_A=1` or `BIRD_CREATE_B=1`. The test buys and places a rug, reads it back on the second device, and exercises friendship and visiting. The regular browser suite runs its two-player village independently of this service.

## Self-Hosting Online PK (For Forks)

Online PK uses Supabase Realtime Broadcast & Presence. Forks can point it at their own Supabase project by copying [`config.example.js`](config.example.js) to `config.local.js` (git-ignored) and loading it before `js/config.js`, or setting `window.BIRD_RUSH_CONFIG` inline.

Accounts additionally use the project’s Auth service and three tables. The client reads public profile details from `profiles`, the signed-in player’s versioned progress from `player_saves`, and the two participants’ requests from `friendships`. With row-level policies in place, authenticated players need table permissions for select, insert and update, plus delete on `friendships` to decline a request. Guests use the device save.

Offline play (**Hunting** and **Farm Defense**) works completely without Supabase or internet access.

## Tuning Points

All gameplay constants live in [`js/config.js`](js/config.js):

- **Hunting timers, bird sizes, speed & golden chance:** `stages`
- **Shot shake, Rush energy and duration, and rare seed drop chances:** `huntingConfig`
- **Flock counts, HP & movement patterns:** `flockRosters`
- **Weapons (magazine, damage, reload time, price):** `weaponCatalog`
- **Farm beds, growth, raid cadence, defense rewards & guard dog (single source of truth):** `farmConfig`
- **PK duration, Frenzy window, spawn rate, standardized magazine & bird probabilities:** `pkConfig`

## License

MIT License — see [LICENSE](LICENSE).

### Coins and equipment

Clear a hunting flock for 3 coins. Finishing a run pays 2 more coins per 8 best combo, up to 10. Sell collected birds individually or together at the Market. Each farm harvest deposits 1 coin and stores the crop. Special seeds cost 5 coins each at the Market; grow the crop to sell it or equip it as a single-run buff. In PK, each confirmed normal bird pays 1 coin and each golden bird pays 8. Protected birds and the opponent’s kills pay nothing. The result screen links directly to the Market and Gun Shop. Purchased weapons apply to Hunting and Farm Defense; human PK uses the same magazine, damage and reload rules for both players.

### Woodland stages

| Stage | Waves | Protected bird fine | First clear | Conservation Bonus |
|---|---:|---:|---:|---:|
| Morning Meadow | 3 | 20 | 12 | 6 |
| Whispering Woods | 4 | 30 | 20 | 9 |
| Misty Marsh | 5 | 40 | 30 | 12 |
| Sunset Ridge | 6 | 50 | 45 | 15 |
| Sky Sanctuary | 7 | 60 | 70 | 20 |

Watch for the ivory ibis with a green leaf and gold halo. Disturbing it breaks your combo and costs coins up to your wallet balance. Earn one star for finishing, another for leaving every ibis unharmed and another for at least 75% accuracy. Your best stars are kept on replays. A clean clear earns the conservation reward on every visit.
