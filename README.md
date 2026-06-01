# Bird Rush

A small browser game that runs directly from `index.html` or GitHub Pages.

## Run It

Open `index.html` in a browser, or visit:

https://hyclzq20042004.github.io/click-rush-game/

## Gameplay

- Enter a player name before starting.
- Pick Easy, Normal, or Hard. Each difficulty has its own leaderboard.
- Choose a shotgun skin and gun color before the round starts.
- Earn coins after each run.
- Use the shop to buy weapons with larger magazines or higher damage.
- Use the bag to equip a weapon before starting.
- A hunter stands near the bottom of the stage.
- Each flock is made of moving birds with the current flock's bird style.
- Later flocks have tougher birds that need 2 or 3 damage to knock down.
- Click a bird to fire a bullet from the hunter's shotgun.
- The shotgun has 2 shells and briefly reloads when empty.
- Move the mouse over the stage to aim with the crosshair.
- Hit birds fall out of the sky instead of disappearing instantly.
- Hits also create feathers, muzzle flash, and a small screen shake.
- Clearing a flock shows a short next-flock transition before the next wave arrives.
- Clear every bird in the flock to move to the next bird type.
- Missing a bird breaks the combo and loses points.
- Higher combo streaks increase your score.
- First-time players see a short tutorial.
- Achievements track milestones like first hit, 10 combo, clean flock, and difficulty clears.
- Clearing every flock ends the run early and records the clear time.
- Completed runs rank by clear time. Unfinished runs show final score.
- Sound can be turned on or off.

## Online PK

- Type the same room code on two devices or browser windows.
- Press `Connect` on both sides.
- Press `Ready` on both sides to start a shared countdown.
- Both players can see the opponent's name, score, flock progress, and result.
- If the room code is left empty, the game creates one for you to share.

## Simple Tuning Points

- Game time: edit `duration` in `script.js`.
- Flock size: edit `baseFlock` in `bossRosters`.
- Bird movement: edit `skill` and `skillText` in `bossRosters`.
- Difficulty behavior: edit `difficulties` in `script.js`.
- Gun colors: edit `skinOptions` in `script.js`.
- Shotgun skins: edit `avatarOptions` in `script.js`.
- Page text: edit `index.html`.
