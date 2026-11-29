<p align="center">
  <img src="assets/icon-512.png" alt="Bird Rush Icon" width="112" height="112">
</p>

# Bird Rush (`click-rush-game`)

A zero-build HTML5 Canvas browser game featuring three playable modes (**Hunting**, **Farm Defense**, and **Online Two-Player PK**), weapon progression, loot & market trading, daily tasks, achievements, and customizable hunter appearance.

- **Play online (GitHub Pages):** https://hyclzq20042004.github.io/click-rush-game/
- **Run locally:** double-click `index.html` directly in any modern browser, or run `npm start` for a local HTTP server.

## Game Modes

| Mode | Goal | Core Mechanics |
| :--- | :--- | :--- |
| **Hunting** | Clear every flying bird flock before time runs out | 3 difficulties (`Easy` / `Normal` / `Hard`) with separate top-5 leaderboards (ranked by clear time, then score). Tougher flocks have up to 5 HP, plus rare Golden Birds worth extra loot. |
| **Farm Defense** | Plant carrots and protect them from swooping birds for 60s | 5 plots, 30s carrot growth, 3 HP per crop. Click empty or lost plots to plant/replant; birds flying over plots take click priority so you can always defend crops. Harvested carrots go to your Hunting Bag. |
| **Two Player PK** | Outscore your opponent in a 60s shared-sky match | Enter the same room code on two devices, connect, and ready up. Standardized 4-shell PK loadout for fairness. Normal `+1`, Golden `+5`, Bomb `-3`; final 10 seconds trigger **Frenzy Time (`2x`)**. |

## Economy & Progression

- **Hunting Bag & Market:** Defeated birds (Normal, Tough, Golden) and harvested Carrots are stored in your Hunting Bag and sold in the Market for coins.
- **Gun Shop & Weapon Backpack:** Spend coins on guns with larger magazines, higher damage (up to 5 damage to counter 4–5 HP Hard flocks), and faster reload speeds.
- **Daily Bonus & Tasks:** Claim a daily coin bonus and complete per-run Hunting tasks for extra coins.
- **Achievements, Appearance & Settings:** Track 6 milestones, customize hunter gender / outfit / weapon accent color, and toggle music, hit sounds, or stage brightness.

## Project Structure

Classic script modules under `js/` keep the codebase modular while preserving zero-build `file://` double-click compatibility and Node.js testability:

```text
├── index.html             # Page layout, modals, HUD, pinned Supabase CDN (with SRI)
├── style.css              # Responsive theme, layout, and modal styles
├── js/
│   ├── config.js          # Logical stage (720x480), difficulties, rosters, weapons, market
│   ├── storage.js         # Safe localStorage adapter (with in-memory fallback) & economy/leaderboard
│   ├── audio.js           # Web Audio synthesizer & visibility-aware background music
│   ├── state.js           # Central state machine, dt physics, and shared visual effects
│   ├── renderer.js        # Fixed 720x480 Canvas renderer (aiming barrel, un-mirrored labels)
│   ├── modes/
│   │   ├── hunting.js     # Flock wave progression, golden birds, scoring, quit settlement
│   │   ├── farm.js        # Pause-safe crop growth, bird retargeting, click priority
│   │   └── pk.js          # Supabase Realtime Presence, 2-player cap, host-authoritative hits
│   ├── ui.js              # Safe DOM rendering (XSS-safe leaderboard), menus, modals, input
│   └── main.js            # Game loop (deltaTime) and initialization bootstrap
└── tests/
    └── core.test.js       # Node.js built-in unit test suite (`node:test`)
```

## Development & Testing

Requires Node.js 18+ (no `npm install` needed):

```bash
npm run check   # Syntax-check all JS files
npm test        # Run core logic unit tests
npm start       # Optional local HTTP server on http://localhost:8080
```

## Self-Hosting Online PK (For Forks)

Online PK uses Supabase Realtime Broadcast & Presence. If you fork this repository, point Online PK to your own Supabase project by setting `window.BIRD_RUSH_CONFIG` before `js/config.js` loads in `index.html`:

```html
<script>
  window.BIRD_RUSH_CONFIG = {
    supabaseUrl: "https://your-project.supabase.co",
    supabasePublishableKey: "your-publishable-key",
  };
</script>
```

Offline play (Hunting and Farm Defense) works completely without Supabase or internet access.

## Tuning Points

All gameplay constants live in [`js/config.js`](js/config.js):

- **Hunting timers, bird sizes, speed & golden chance:** `difficulties`
- **Flock counts, HP & movement patterns:** `flockRosters`
- **Weapons (magazine, damage, reload time, price):** `weaponCatalog`
- **Farm duration, plot count, carrot growth, HP & sell price (single source of truth):** `farmConfig`
- **PK duration, Frenzy window, spawn rate, standardized magazine & bird probabilities:** `pkConfig`

## License

MIT License — see [LICENSE](LICENSE).
