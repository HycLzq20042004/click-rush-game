# Bird Rush

A small browser game that runs directly from `index.html` or GitHub Pages.

## Run It

Open `index.html` in a browser, or visit:

https://hyclzq20042004.github.io/click-rush-game/

## Gameplay

- Enter a player name before starting.
- Pick Easy, Normal, or Hard. Each difficulty has its own leaderboard.
- Open Appearance to choose hunter gender, character color, and weapon color.
- Open Settings to adjust game music, hit sounds, and stage brightness.
- Hunting runs add birds to the Hunting Bag instead of directly converting score into coins.
- Claim a daily coin bonus once per day.
- Complete daily tasks for extra coins after a run.
- Use Gun Shop to buy weapons with larger magazines or higher damage.
- Use Weapon Backpack to equip a weapon before starting.
- Use Hunting Bag to view loot, then sell it in Market for coins.
- Farm Defense lets you plant carrots, protect crops from birds, and sell harvested crops in Market.
- A hunter stands near the bottom of the stage.
- Each flock is made of moving birds with the current flock's bird style.
- Later flocks have tougher birds that need 2 or 3 damage to knock down.
- Click a bird to fire a bullet from the hunter's shotgun.
- The equipped weapon controls magazine size and damage, then briefly reloads when empty.
- Move the mouse over the stage to aim with the crosshair.
- Hit birds fall out of the sky instead of disappearing instantly.
- Hits also create feathers, muzzle flash, and a small screen shake.
- Clearing a flock shows a short next-flock transition before the next wave arrives.
- Clear every bird in the flock to move to the next bird type.
- Use Quit during a run to end early and keep the birds already collected.
- Missing a bird breaks the combo and loses points.
- Higher combo streaks increase your score.
- First-time players see a short tutorial.
- Achievements track milestones like first hit, 10 combo, clean flock, and difficulty clears.
- Clearing every flock ends the run early and records the clear time.
- Completed runs rank by clear time. Unfinished runs show final score.
- The result panel shows hunt loot, daily task reward coins, and shot accuracy.
- The shop includes small-price weapons up to 10 shells and 10 damage.

## Online PK

- Type the same room code on two devices or browser windows.
- Press `Connect` on both sides.
- Press `Ready` on both sides to start a shared countdown.
- Two Player PK starts a 60-second shared-bird match.
- Player 1 hosts the shared bird state and adjudicates hits.
- Both players see the same birds. The first player to finish a bird claims it.
- Normal birds score 1 point, golden birds score 5 points, and bomb birds score -3 points.
- The last 10 seconds are Frenzy Time: birds spawn faster, golden birds are more common, and scores are doubled.
- Both players can see Player 1 score, Player 2 score, role, timer, Frenzy state, and result.
- If the room code is left empty, the game creates one for you to share.

## Farm Defense

- Pick Farm Defense from the main mode selector.
- Each round lasts 60 seconds and starts with five empty plots.
- Click an empty plot to plant a carrot.
- Carrots grow for 30 seconds, have 3 HP, and auto-harvest when mature.
- Birds fly in from the sides and attack planted crops.
- Shoot birds with the currently equipped gun to protect the field.
- Harvested carrots are added to the Hunting Bag as crop items.
- Carrots do not pay coins directly; sell them in Market for coins.

## Simple Tuning Points

- Game time: edit `duration` in `script.js`.
- Daily bonus and task rewards: edit `claimDailyReward` and `dailyTasks` in `script.js`.
- Hunt loot sell prices and future crop prices: edit `marketItems` in `script.js`.
- Farm round time, plot count, carrot growth time, carrot HP, carrot sell price, bird spawn interval, bird speed, and bird damage: edit `farmConfig` in `script.js`.
- PK total time, Frenzy timing, spawn speed, golden/bomb probability, score multiplier, and PK bird HP: edit `pkConfig` in `script.js`.
- Flock size: edit `baseFlock` in `bossRosters`.
- Bird movement: edit `skill` and `skillText` in `bossRosters`.
- Difficulty behavior: edit `difficulties` in `script.js`.
- Weapon colors: edit `skinOptions` in `script.js`.
- Character colors: edit `avatarOptions` in `script.js`.
- Gender options: edit `genderOptions` in `script.js`.
- Settings defaults: edit `musicEnabled`, `hitSoundEnabled`, and `brightness` in `script.js`.
- Page text: edit `index.html`.
