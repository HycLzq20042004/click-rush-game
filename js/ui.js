(function (root) {
  root.BirdRush = root.BirdRush || {};

  const DEFAULT_TITLE = "Bird Rush";
  const DEFAULT_TEXT = "Pick a mode, tune your hunter, and clear every flying flock.";

  function createUi(deps) {
    const { config, stateApi, storage, audio, modes } = deps;
    const { game, pk, farm, dailyTasks } = stateApi;
    const $ = (sel) => document.querySelector(sel);

    const ids = [
      "touchTools", "touchPause", "touchReload", "inviteButton", "inviteFallback",
      "score", "time", "best", "combo", "powerStatus", "overlay", "overlayTitle", "overlayText",
      "startButton", "restartPkButton", "backToMenuButton", "pkResultActions", "restartButton",
      "pauseButton", "quitButton", "leaderboardList", "leaderboardTitle", "clearLeaderboardButton", "playerNameInput",
      "pkRoomInput", "connectPkButton", "leavePkButton", "readyPkButton", "pkStatus", "opponentTitle",
      "pkOutcome", "opponentName", "opponentScore", "opponentBosses", "opponentTime", "pkPlayerOneName",
      "pkPlayerOneScore", "pkPlayerTwoName", "pkPlayerTwoScore", "pkRoleLabel", "pkFrenzyLabel",
      "resultPanel", "resultPlayer", "resultScore", "resultBosses", "resultCombo", "resultTime",
      "resultDifficulty", "resultCoins", "resultAccuracy", "resultLoot", "bossIcon", "bossStage",
      "bossName", "bossSkillText", "bossHealthText", "bossHealthFill", "bossDamageText",
      "achievementList", "achievementToast", "claimDailyButton", "dailyRewardText", "taskList",
      "tutorialOverlay", "tutorialCloseButton", "appearanceSummary", "openAppearanceButton",
      "selectedWeaponName", "coinBalance", "openShopButton", "openBagButton", "openHuntingBagButton",
      "openMarketButton", "openAchievementsButton", "openSettingsButton", "menuOverlay", "menuEyebrow",
      "menuTitle", "menuCloseButton", "menuCoinBalance", "menuContent", "game",
    ];
    const els = {};
    ids.forEach((id) => {
      els[id] = document.getElementById(id);
    });
    const modeButtons = [...document.querySelectorAll("[data-mode]")];
    const difficultyButtons = [...document.querySelectorAll("[data-difficulty]")];
    let lastMenuOpener = null;
    let lastTaskSignature = "";

    function draw() {
      if (modes.renderer) modes.renderer.draw();
    }

    function setText(el, value) {
      const next = String(value);
      if (el && el.textContent !== next) el.textContent = next;
    }

    function getPlayerName() {
      const trimmed = els.playerNameInput.value.trim().slice(0, 14);
      return trimmed || "Player";
    }

    function safeName(value, fallback) {
      const text = String(value || "").trim().slice(0, 14);
      return text || fallback;
    }

    function formatTime(seconds) {
      return `${Number(seconds).toFixed(1)}s`;
    }

    function showToast(title, prefix = "Achievement unlocked") {
      els.achievementToast.textContent = prefix ? `${prefix}: ${title}` : title;
      els.achievementToast.classList.remove("hidden");
      clearTimeout(showToast.timerId);
      showToast.timerId = setTimeout(() => {
        els.achievementToast.classList.add("hidden");
      }, 2600);
    }

    function setPkStatus(message) {
      setText(els.pkStatus, message);
    }

    function getRoomInputValue() {
      return els.pkRoomInput.value;
    }

    function setRoomInputValue(value) {
      els.pkRoomInput.value = value;
    }

    // ---------- HUD ----------
    function currentViewMode() {
      return game.activeMode !== "idle" ? game.activeMode : game.viewMode;
    }

    function updateLoadoutDisplay() {
      const weapon = stateApi.getEquippedWeapon();
      const coins = storage.getCoins();
      setText(els.selectedWeaponName, `${weapon.name} | ${weapon.magazine} shells | ${weapon.damage} dmg`);
      setText(els.coinBalance, `${coins} coins`);
      setText(els.menuCoinBalance, `${coins} coins`);
      setText(
        els.appearanceSummary,
        `${stateApi.getGender().name} | ${stateApi.getAvatar().name} | ${stateApi.getSkin().name}`,
      );
    }

    function updateHud(opts = {}) {
      const mode = currentViewMode();
      if (mode === "farm" && (farm.active || farm.phase === "ended")) {
        setText(els.score, farm.birdsDefeated);
        setText(els.time, farm.timeLeft);
        setText(els.combo, `x${farm.combo}`);
      } else if (mode === "pk" && (pk.match.active || pk.match.phase === "ended")) {
        setText(els.score, pk.match.scores[pk.role] || 0);
        setText(els.time, pk.match.timeLeft);
        setText(els.combo, pk.match.frenzy ? "Frenzy" : "PK");
      } else {
        setText(els.score, game.score);
        setText(els.time, game.timeLeft);
        setText(els.combo, `x${game.combo}`);
      }
      setText(els.powerStatus, stateApi.getPowerStatus());
      const canPause = game.running && (game.activeMode === "hunting" || game.activeMode === "farm");
      els.touchTools.hidden = !game.running;
      els.touchPause.hidden = !canPause;
      els.touchPause.setAttribute("aria-label", game.paused ? "Resume" : "Pause");
      setText(els.touchPause, game.paused ? "▶" : "Ⅱ");
      if (els.pauseButton) {
        els.pauseButton.disabled = !canPause;
        setText(els.pauseButton, game.paused ? "Resume" : "Pause");
      }
      els.quitButton.disabled = !game.running;
      setText(els.quitButton, game.activeMode === "pk" ? "Leave PK" : "Quit");
      if (opts.refreshTasks) renderTasks();
      if (opts.refreshLoadout) updateLoadoutDisplay();
    }

    // ---------- Flock / farm / PK side panel ----------
    function showFlockDamage(text) {
      els.bossDamageText.textContent = text;
      els.bossDamageText.classList.remove("pop");
      els.bossIcon.classList.add("hit");
      els.bossHealthFill.classList.add("hit");
      requestAnimationFrame(() => els.bossDamageText.classList.add("pop"));
      clearTimeout(showFlockDamage.timerId);
      showFlockDamage.timerId = setTimeout(() => {
        els.bossIcon.classList.remove("hit");
        els.bossHealthFill.classList.remove("hit");
      }, 160);
    }

    function clearFlockDamageText() {
      els.bossDamageText.textContent = "";
    }

    function renderFlockPanel() {
      if (currentViewMode() !== "hunting") return;
      const flocks = stateApi.getFlocks();
      const cleared = game.flockIndex >= flocks.length;
      const flock = stateApi.currentFlock();
      const total = Math.max(1, game.flockTotal || stateApi.flockSize());
      const remaining = game.birds.length;
      const progress = cleared ? 100 : ((total - remaining) / total) * 100;

      els.bossIcon.className = `boss-icon ${cleared ? "cleared" : flock.className}`;
      setText(els.bossIcon, cleared ? "KO" : flock.icon);
      setText(els.bossStage, cleared ? "All clear" : `Flock ${game.flockIndex + 1} / ${flocks.length}`);
      setText(els.bossName, cleared ? "Bird Rush Cleared" : flock.name);
      setText(els.bossSkillText, cleared ? "Pattern: cleared" : flock.skillText);
      setText(
        els.bossHealthText,
        cleared
          ? `${game.flocksDefeated} flocks cleared`
          : `${total - remaining} / ${total} birds | ${stateApi.birdMaxHp()} HP`,
      );
      els.bossHealthFill.style.width = `${Math.max(0, Math.min(100, progress))}%`;
    }

    function renderFarmPanel() {
      if (currentViewMode() !== "farm") return;
      const cfg = config.farmConfig;
      els.bossIcon.className = "boss-icon sparrow";
      setText(els.bossIcon, "\u{1F955}");
      setText(els.bossStage, "Farm Defense");
      setText(els.bossName, "Carrot Field");
      setText(
        els.bossSkillText,
        `Harvested ${farm.harvestedCarrot} | Lost ${farm.lostCrops} | Birds defeated ${farm.birdsDefeated}`,
      );
      setText(els.bossHealthText, `${farm.timeLeft}s | ${stateApi.getEquippedWeapon().name}`);
      els.bossHealthFill.style.width = `${Math.max(0, Math.min(100, ((cfg.FARM_ROUND_TIME - farm.timeLeft) / cfg.FARM_ROUND_TIME) * 100))}%`;
    }

    function updatePkPanel() {
      const players = pk.match.players;
      setText(els.pkPlayerOneName, safeName(players.player1, "Player 1"));
      setText(els.pkPlayerTwoName, safeName(players.player2, "Player 2"));
      setText(els.pkPlayerOneScore, pk.match.scores.player1 || 0);
      setText(els.pkPlayerTwoScore, pk.match.scores.player2 || 0);
      setText(els.pkRoleLabel, pk.botDifficulty ? "You are Player 1" : pk.connected ? `You are ${pk.role === "player2" ? "Player 2" : "Player 1 (Host)"}` : "Not joined");
      setText(els.pkFrenzyLabel, pk.match.frenzy ? "Frenzy Time" : "Off");

      if (currentViewMode() !== "pk") return;
      const alive = pk.match.birds.filter((bird) => bird.alive).length;
      const inMatch = pk.match.active || pk.match.phase === "ended";
      els.bossIcon.className = `boss-icon ${pk.match.frenzy ? "cardinal" : "jay"}`;
      setText(els.bossIcon, pk.match.frenzy ? "PK!" : "PK");
      setText(els.bossStage, `Room ${pk.roomCode || "-"}`);
      setText(els.bossName, "Two Player PK");
      setText(
        els.bossSkillText,
        pk.match.frenzy ? "Last 10 seconds: score is doubled" : "Shared birds: first hit claims the score",
      );
      setText(els.bossHealthText, inMatch ? `${alive} shared birds` : pk.connected ? "Lobby" : "Not connected");
      const pct = pk.match.phase === "ended"
        ? 100
        : inMatch
          ? ((pk.match.duration - pk.match.timeLeft) / pk.match.duration) * 100
          : 0;
      els.bossHealthFill.style.width = `${Math.max(0, Math.min(100, pct))}%`;
    }

    function renderPanelsForView() {
      const mode = currentViewMode();
      if (mode === "farm") renderFarmPanel();
      else if (mode === "pk") updatePkPanel();
      else renderFlockPanel();
    }

    function renderOpponent() {
      els.inviteButton.disabled = !pk.connected;
      if (!pk.connected) els.inviteFallback.hidden = true;
      const opponent = pk.botDifficulty ? { name: `Bot (${pk.botDifficulty})`, ready: true } : pk.opponent;
      if (!pk.connected && !pk.botDifficulty) {
        setText(els.opponentTitle, "No opponent connected");
        setText(els.pkOutcome, "Solo mode");
        setText(els.opponentName, "Waiting");
        setText(els.opponentScore, "0");
        setText(els.opponentBosses, "0 / 0");
        setText(els.opponentTime, "-");
        updatePkPanel();
        return;
      }

      setText(els.opponentTitle, pk.botDifficulty ? "Bot practice" : `Room ${pk.roomCode}`);
      if (!opponent) {
        setText(els.pkOutcome, "Waiting for opponent");
        setText(els.opponentName, "Waiting");
        setText(els.opponentScore, "0");
        setText(els.opponentBosses, "0 / 0");
        setText(els.opponentTime, "-");
        updatePkPanel();
        return;
      }

      const inMatch = pk.match.active || pk.match.phase === "ended";
      const opponentRole = pk.role === "player1" ? "player2" : "player1";
      setText(els.opponentName, safeName(opponent.name, "Opponent"));
      setText(els.opponentScore, inMatch ? pk.match.scores[opponentRole] || 0 : Number(opponent.score) || 0);
      setText(els.opponentBosses, `${Number(opponent.bossesDefeated) || 0} / ${Number(opponent.totalBosses) || 0}`);
      setText(els.opponentTime, pk.match.active ? `${pk.match.timeLeft}s` : opponent.ready ? "Ready" : "Not ready");
      setText(
        els.pkOutcome,
        pk.match.phase === "ended"
          ? pk.match.winner || "Finished"
          : pk.match.active
            ? pk.match.frenzy ? "Frenzy!" : "Live PK"
            : pk.ready && opponent.ready
              ? "Both ready"
              : "Lobby",
      );
      updatePkPanel();
    }

    // ---------- Overlay / mode flow ----------
    function updateStartButtonLabel() {
      const mode = game.selectedMode;
      setText(
        els.startButton,
        mode === "pk" ? (pk.ready ? "Cancel Ready" : "Ready for PK") : mode === "farm" ? "Start Farm" : "Start",
      );
    }

    function setReadyButtonLabel(ready) {
      setText(els.readyPkButton, ready ? "Cancel" : "Ready");
      updateStartButtonLabel();
    }

    function resetOverlayToMenu() {
      setText(els.overlayTitle, DEFAULT_TITLE);
      setText(els.overlayText, DEFAULT_TEXT);
      els.resultPanel.classList.add("hidden");
      els.pkResultActions.classList.add("hidden");
      els.startButton.classList.remove("hidden");
      els.overlay.scrollTop = 0;
    }

    function defaultStatusFor(mode) {
      if (pk.connected) return null;
      if (mode === "pk") return "Connect to a room, then both players press Ready.";
      if (mode === "farm") return "Farm Defense: plant carrots, protect crops, then sell harvest in Market.";
      return "Enter the same room code on two devices.";
    }

    function setMode(mode) {
      if (game.running) return;
      if (!["hunting", "pk", "farm"].includes(mode)) return;
      if (mode !== "pk" && (pk.botDifficulty || pk.countdownActive)) {
        modes.pk.cancelPkCountdown("Countdown canceled.", true);
        pk.botDifficulty = null;
        pk.ready = false;
        modes.pk.sendLobbyState(true);
      }
      game.selectedMode = mode;
      modeButtons.forEach((button) => button.classList.toggle("active", button.dataset.mode === mode));
      if (farm.phase === "ended") stateApi.resetFarm();
      if (!pk.match.active && pk.match.phase !== "idle") stateApi.resetPkMatch(pk.match.players);
      game.viewMode = mode;
      resetOverlayToMenu();
      updateStartButtonLabel();
      const status = defaultStatusFor(mode);
      if (status) setPkStatus(status);
      renderPanelsForView();
      updateHud();
      draw();
    }

    function enterPlayView() {
      closeMenu();
      els.overlay.classList.add("hidden");
      els.resultPanel.classList.add("hidden");
      els.pkResultActions.classList.add("hidden");
      els.startButton.classList.remove("hidden");
      updateHud();
      renderPanelsForView();
    }

    function backToMenu() {
      if (!pk.match.active) stateApi.resetPkMatch(pk.match.players);
      if (farm.phase === "ended") stateApi.resetFarm();
      game.viewMode = game.selectedMode;
      resetOverlayToMenu();
      updateStartButtonLabel();
      els.overlay.classList.remove("hidden");
      renderPanelsForView();
      updateHud({ refreshTasks: true, refreshLoadout: true });
      renderOpponent();
      draw();
    }

    function showPkLobbyWaiting() {
      backToMenu();
      setPkStatus("Ready for a rematch. Waiting for opponent...");
    }

    function showHuntingResults(rank, reason) {
      const flocks = stateApi.getFlocks();
      const totalShots = game.runHits + game.runMisses;
      const accuracy = totalShots > 0 ? Math.round((game.runHits / totalShots) * 100) : 0;
      const lootText = storage.formatLootList(game.lootEarnedThisRun, "No birds collected");
      setText(els.resultPlayer, game.playerName);
      setText(els.resultScore, game.score);
      setText(els.resultBosses, `${game.flocksDefeated} / ${flocks.length}`);
      setText(els.resultCombo, `x${game.bestCombo}`);
      setText(els.resultTime, game.clearTime ? formatTime(game.clearTime) : "Not cleared");
      setText(els.resultDifficulty, stateApi.getDifficulty().label);
      setText(els.resultCoins, `+${game.taskRewardCoins}`);
      setText(els.resultAccuracy, `${accuracy}%`);
      setText(els.resultLoot, lootText);

      const rankText = reason === "quit"
        ? "Quit runs are not ranked."
        : rank > 0
          ? `Ranked #${rank} on the ${stateApi.getDifficulty().label} board.`
          : "Not in the top 5 this time.";
      const title = reason === "cleared"
        ? "Bird Rush Cleared"
        : reason === "quit"
          ? "Run Ended"
          : rank === 1 && game.score > 0
            ? "New Top Score"
            : "Time Up";
      const lead = game.clearTime
        ? `${game.playerName}, you cleared every flock in ${formatTime(game.clearTime)}.`
        : reason === "quit"
          ? `${game.playerName}, you quit with ${game.score} points.`
          : `${game.playerName}, final score ${game.score}.`;

      setText(els.overlayTitle, title);
      setText(els.overlayText, `${lead} Loot added to Hunting Bag. ${rankText}`);
      els.resultPanel.classList.remove("hidden");
      els.pkResultActions.classList.add("hidden");
      els.startButton.classList.remove("hidden");
      setText(els.startButton, "Play Again");
      els.overlay.classList.remove("hidden");
      els.overlay.scrollTop = 0;
    }

    function showFarmResults(reason) {
      const totalShots = farm.runHits + farm.runMisses;
      const accuracy = totalShots > 0 ? Math.round((farm.runHits / totalShots) * 100) : 0;
      const totalValue = farm.harvestedCarrot * config.farmConfig.CARROT_SELL_PRICE;
      els.resultPanel.classList.add("hidden");
      els.pkResultActions.classList.remove("hidden");
      els.startButton.classList.add("hidden");
      setText(els.restartPkButton, "Play Again");
      setText(els.overlayTitle, reason === "quit" ? "Farm Run Ended" : "Farm Defense Complete");
      setText(
        els.overlayText,
        `Harvested Carrot x ${farm.harvestedCarrot} (worth ${totalValue} coins in Market). ` +
          `Lost crops ${farm.lostCrops}, birds defeated ${farm.birdsDefeated}, best combo x${farm.bestCombo}, accuracy ${accuracy}%.`,
      );
      els.overlay.classList.remove("hidden");
      els.overlay.scrollTop = 0;
      setPkStatus("Farm harvest was added to Bag. Open Market to sell crops.");
    }

    function showPkResults() {
      const stats = pk.match.stats;
      const p1 = pk.match.scores.player1 || 0;
      const p2 = pk.match.scores.player2 || 0;
      const n1 = safeName(pk.match.players.player1, "Player 1");
      const n2 = safeName(pk.match.players.player2, "Player 2");
      els.resultPanel.classList.add("hidden");
      els.startButton.classList.add("hidden");
      els.pkResultActions.classList.remove("hidden");
      setText(els.restartPkButton, pk.connected || pk.botDifficulty ? "Rematch" : "Back to Lobby");
      setText(els.overlayTitle, pk.match.winner || "Draw");
      setText(
        els.overlayText,
        `${n1}: ${p1} | ${n2}: ${p2}. Normal birds ${stats.normal.player1 + stats.normal.player2}, ` +
          `golden birds ${stats.golden.player1 + stats.golden.player2}, bomb birds ${stats.bomb.player1 + stats.bomb.player2}.`,
      );
      els.overlay.classList.remove("hidden");
      els.overlay.scrollTop = 0;
      updatePkPanel();
    }

    // ---------- Leaderboard / achievements / daily ----------
    function renderLeaderboard() {
      const entries = storage.getLeaderboard(game.difficulty);
      setText(els.leaderboardTitle, `${stateApi.getDifficulty().label} Leaderboard`);
      els.leaderboardList.replaceChildren();

      if (entries.length === 0) {
        const empty = document.createElement("li");
        empty.className = "empty-rank";
        empty.textContent = "No scores yet. Play a round to set the pace.";
        els.leaderboardList.appendChild(empty);
      } else {
        entries.forEach((entry, index) => {
          const item = document.createElement("li");
          const left = document.createElement("span");
          const name = document.createElement("strong");
          name.textContent = safeName(entry.name, "Player");
          const cleared = Number.isFinite(entry.clearTime);
          left.append(`#${index + 1} `, name, ` ${cleared ? `Clear ${formatTime(entry.clearTime)}` : `${Number(entry.score) || 0} pts`}`);
          const right = document.createElement("span");
          right.textContent = String(entry.date || "").slice(0, 32);
          item.append(left, right);
          els.leaderboardList.appendChild(item);
        });
      }
      setText(els.best, storage.getBestScore(game.difficulty));
    }

    function achievementCardsMarkup() {
      const unlocked = new Set(storage.getUnlockedAchievements());
      return config.achievements
        .map((achievement) => {
          const isUnlocked = unlocked.has(achievement.id);
          return `
            <div class="achievement-item ${isUnlocked ? "unlocked" : "locked"}">
              <strong>${isUnlocked ? achievement.title : "Locked"}</strong>
              <span>${achievement.description}</span>
            </div>`;
        })
        .join("");
    }

    function renderAchievements() {
      els.achievementList.innerHTML = achievementCardsMarkup();
    }

    function unlockAchievement(id) {
      const achievement = config.achievements.find((item) => item.id === id);
      if (!achievement) return;
      const unlocked = new Set(storage.getUnlockedAchievements());
      if (unlocked.has(id)) return;
      unlocked.add(id);
      storage.saveUnlockedAchievements([...unlocked]);
      renderAchievements();
      renderCurrentMenu();
      showToast(achievement.title);
    }

    function checkRunAchievements(reason) {
      if (game.runHits >= 20) unlockAchievement("sharpshooter");
      if (game.bestCombo >= 10) unlockAchievement("combo-10");
      if (reason === "cleared" && game.difficulty === "normal") unlockAchievement("normal-clear");
      if (reason === "cleared" && game.difficulty === "hard") unlockAchievement("hard-clear");
    }

    function taskProgress(task) {
      return Math.min(task.target, Math.max(0, task.progress()));
    }

    function renderTasks() {
      const completed = new Set(storage.getDailyState().completedTasks);
      const signature = dailyTasks.map((t) => `${t.id}:${taskProgress(t)}:${completed.has(t.id)}`).join("|");
      if (signature === lastTaskSignature) return;
      lastTaskSignature = signature;
      els.taskList.innerHTML = dailyTasks
        .map((task) => {
          const progress = taskProgress(task);
          const isClaimed = completed.has(task.id);
          const isReady = !isClaimed && progress >= task.target;
          return `
            <div class="task-item ${isClaimed ? "done" : isReady ? "ready" : ""}">
              <div>
                <strong>${task.title}</strong>
                <span>${task.description}</span>
              </div>
              <div class="task-progress">
                <span>${isClaimed ? "Done" : `${progress} / ${task.target}`}</span>
                <small>+${task.reward} coins</small>
              </div>
            </div>`;
        })
        .join("");
    }

    function claimCompletedTasks() {
      const state = storage.getDailyState();
      const completed = new Set(state.completedTasks);
      let earned = 0;
      dailyTasks.forEach((task) => {
        if (completed.has(task.id) || taskProgress(task) < task.target) return;
        completed.add(task.id);
        earned += task.reward;
      });
      if (earned > 0) {
        state.completedTasks = [...completed];
        storage.saveDailyState(state);
        storage.addCoins(earned);
        showToast(`Daily tasks +${earned} coins`, "");
      }
      lastTaskSignature = "";
      renderTasks();
      updateLoadoutDisplay();
      return earned;
    }

    function renderDailyReward() {
      const state = storage.getDailyState();
      els.claimDailyButton.disabled = state.rewardClaimed;
      setText(els.claimDailyButton, state.rewardClaimed ? "Claimed" : `Claim +${config.dailyRewardCoins}`);
      setText(
        els.dailyRewardText,
        state.rewardClaimed
          ? "Daily bonus claimed. New bonus arrives tomorrow."
          : "Claim today's login bonus before starting a run.",
      );
    }

    function claimDailyReward() {
      const result = storage.claimDailyBonus();
      if (!result.claimed) {
        showToast("Daily bonus already claimed", "");
        return;
      }
      renderDailyReward();
      updateLoadoutDisplay();
      showToast(`Daily bonus +${result.coins} coins`, "");
    }

    // ---------- Loadout / appearance / settings ----------
    function equipWeapon(id) {
      if (!storage.ownsWeapon(id)) return;
      const weapon = config.getWeapon(id);
      game.weaponId = weapon.id;
      game.maxAmmo = weapon.magazine;
      game.weaponDamage = weapon.damage;
      game.reloadDuration = weapon.reloadSec;
      if (!game.running) game.ammo = weapon.magazine;
      storage.setItem(config.storageKeys.equippedWeapon, weapon.id);
      updateLoadoutDisplay();
      renderCurrentMenu();
    }

    function buyWeapon(id) {
      const result = storage.purchaseWeapon(id);
      if (result.status === "insufficient") {
        showToast(`Need ${result.shortfall} more coins`, "");
        return;
      }
      equipWeapon(result.weapon.id);
      if (result.status === "purchased") showToast(`Purchased: ${result.weapon.name}`, "");
    }

    function sellItem(itemId, amount) {
      const result = storage.sellBagItem(itemId, amount);
      if (result.sold > 0) {
        showToast(`Sold ${result.sold} ${result.item.name} for ${result.coins} coins`, "");
      }
      updateLoadoutDisplay();
      renderCurrentMenu();
    }

    function setDifficulty(difficulty) {
      if (!config.difficulties[difficulty] || game.running) return;
      game.difficulty = difficulty;
      storage.setItem(config.storageKeys.difficulty, difficulty);
      difficultyButtons.forEach((button) => button.classList.toggle("active", button.dataset.difficulty === difficulty));
      game.timeLeft = stateApi.getDifficulty().duration;
      game.score = 0;
      game.combo = 0;
      if (modes.hunting) modes.hunting.resetFlocksForIdle();
      renderLeaderboard();
      renderPanelsForView();
      updateHud();
      draw();
      if (modes.pk) modes.pk.sendLobbyState(true);
    }

    function setGender(gender) {
      if (!config.genderOptions[gender]) return;
      game.gender = gender;
      storage.setItem(config.storageKeys.gender, gender);
      updateLoadoutDisplay();
      renderCurrentMenu();
      draw();
    }

    function setAvatar(avatar) {
      if (!config.avatarOptions[avatar]) return;
      game.avatar = avatar;
      storage.setItem(config.storageKeys.avatar, avatar);
      updateLoadoutDisplay();
      renderCurrentMenu();
      draw();
    }

    function setSkin(skin) {
      if (!config.skinOptions[skin]) return;
      game.skin = skin;
      storage.setItem(config.storageKeys.skin, skin);
      updateLoadoutDisplay();
      renderCurrentMenu();
      draw();
    }

    function setMusicEnabled(enabled) {
      game.musicEnabled = enabled;
      storage.setItem(config.storageKeys.music, enabled ? "true" : "false");
      if (enabled && game.running) audio.startMusic();
      if (!enabled) audio.stopMusic();
    }

    function setHitSoundEnabled(enabled) {
      game.hitSoundEnabled = enabled;
      storage.setItem(config.storageKeys.hitSound, enabled ? "true" : "false");
    }

    function setBrightness(value) {
      const brightness = Math.min(1.3, Math.max(0.8, Number(value) || 1));
      game.brightness = brightness;
      document.documentElement.style.setProperty("--game-brightness", String(brightness));
      storage.setItem(config.storageKeys.brightness, String(brightness));
      const label = els.menuContent.querySelector("[data-brightness-value]");
      if (label) label.textContent = `${Math.round(brightness * 100)}%`;
    }

    // ---------- Menus ----------
    function weaponCard(weapon) {
      const owned = storage.ownsWeapon(weapon.id);
      const equipped = weapon.id === game.weaponId;
      const action = equipped ? "Equipped" : owned ? "Equip" : `Buy ${weapon.price}`;
      const dataAttr = owned ? `data-equip="${weapon.id}"` : `data-buy="${weapon.id}"`;
      const buttonClass = owned && !equipped ? "" : "ghost-button";
      return `
        <div class="weapon-card ${equipped ? "equipped" : ""}">
          <div>
            <h3>${weapon.name}</h3>
            <p>${weapon.magazine} shells | ${weapon.damage} damage | ${weapon.reloadSec.toFixed(2)}s reload${owned ? " | Owned" : ` | ${weapon.price} coins`}</p>
          </div>
          <button class="${buttonClass}" type="button" ${dataAttr} ${equipped ? "disabled" : ""}>${action}</button>
        </div>`;
    }

    function itemCard(item, quantity, market) {
      const sellable = item.sellable && quantity > 0;
      const actions = market
        ? `
          <div class="item-actions">
            <button type="button" data-sell-one="${item.itemId}" ${sellable ? "" : "disabled"}>Sell One</button>
            <button class="ghost-button" type="button" data-sell-all="${item.itemId}" ${sellable ? "" : "disabled"}>Sell All</button>
          </div>`
        : "";
      return `
        <div class="item-card ${quantity > 0 ? "" : "empty"}">
          <div>
            <h3>${item.name}</h3>
            <p>${item.category} | ${item.type} | ${item.sellable ? `${item.sellPrice} coins each` : "not sellable"}</p>
          </div>
          <div class="item-value">
            <strong>x${quantity}</strong>
            <span>Total ${item.sellPrice * quantity}</span>
          </div>
          ${actions}
        </div>`;
    }

    const menuRenderers = {
      shop() {
        setText(els.menuEyebrow, "Coins");
        setText(els.menuTitle, "Gun Shop");
        els.menuContent.innerHTML = `<p class="helper-dark">Damage helps against tougher flocks (up to 5 HP on Hard). Score is based on damage dealt, so bigger guns never cost you points.</p><div class="weapon-list">${config.weaponCatalog.map(weaponCard).join("")}</div>`;
      },
      bag() {
        setText(els.menuEyebrow, "Inventory");
        setText(els.menuTitle, "Weapon Backpack");
        const owned = storage.getOwnedWeaponIds().map(config.getWeapon);
        els.menuContent.innerHTML = `<div class="weapon-list">${owned.map(weaponCard).join("")}</div>`;
      },
      "hunting-bag"() {
        const bag = storage.getHuntingBag();
        setText(els.menuEyebrow, "Loot");
        setText(els.menuTitle, "Hunting Bag");
        els.menuContent.innerHTML = `
          <div class="bag-summary">
            <strong>Total value: ${storage.bagTotalValue()} coins</strong>
            <button type="button" data-open-market>Go to Market</button>
          </div>
          <div class="item-list">${storage.getVisibleMarketItems(bag).map((item) => itemCard(item, bag[item.itemId] || 0, false)).join("")}</div>`;
      },
      market() {
        const bag = storage.getHuntingBag();
        setText(els.menuEyebrow, "Trading");
        setText(els.menuTitle, "Market");
        els.menuContent.innerHTML = `
          <div class="bag-summary">
            <strong>Sell loot for coins</strong>
            <span>Total bag value: ${storage.bagTotalValue()} coins</span>
          </div>
          <div class="item-list">${storage.getVisibleMarketItems(bag).map((item) => itemCard(item, bag[item.itemId] || 0, true)).join("")}</div>`;
      },
      achievements() {
        setText(els.menuEyebrow, "Progress");
        setText(els.menuTitle, "Achievements");
        els.menuContent.innerHTML = `<div class="achievement-list">${achievementCardsMarkup()}</div>`;
      },
      appearance() {
        const optionButtons = (options, current, dataName) =>
          Object.entries(options)
            .map(([id, option]) => `<button class="choice-button ${id === current ? "active" : ""}" type="button" data-${dataName}="${id}">${option.label}</button>`)
            .join("");
        const skins = Object.entries(config.skinOptions)
          .map(([id, skin]) => `<button class="skin-button ${id === game.skin ? "active" : ""}" type="button" data-skin="${id}" aria-label="${skin.name}"></button>`)
          .join("");
        setText(els.menuEyebrow, "Style");
        setText(els.menuTitle, "Appearance");
        els.menuContent.innerHTML = `
          <div class="settings-list">
            <div class="setting-group"><span class="label">Gender</span><div class="choice-grid two">${optionButtons(config.genderOptions, game.gender, "gender")}</div></div>
            <div class="setting-group"><span class="label">Character Color</span><div class="choice-grid">${optionButtons(config.avatarOptions, game.avatar, "avatar")}</div></div>
            <div class="setting-group"><span class="label">Weapon Color</span><div class="skin-picker menu-skin-picker">${skins}</div></div>
          </div>`;
      },
      settings() {
        const customPk = storage.getCustomPkServer();
        setText(els.menuEyebrow, "Options");
        setText(els.menuTitle, "Settings");
        els.menuContent.innerHTML = `
          <div class="settings-list">
            <label class="setting-row">
              <span><strong>Game Music</strong><small>Soft background music during a run.</small></span>
              <input type="checkbox" data-setting="music" ${game.musicEnabled ? "checked" : ""}>
            </label>
            <label class="setting-row">
              <span><strong>Hit Sounds</strong><small>Shots, hits, misses, and flock clear sounds.</small></span>
              <input type="checkbox" data-setting="hitSound" ${game.hitSoundEnabled ? "checked" : ""}>
            </label>
            <label class="setting-row range-row">
              <span><strong>Brightness</strong><small data-brightness-value>${Math.round(game.brightness * 100)}%</small></span>
              <input type="range" min="80" max="130" value="${Math.round(game.brightness * 100)}" data-brightness>
            </label>
            <div class="setting-group">
              <label>Transfer save<textarea data-save-code rows="3" maxlength="100000" placeholder="Paste a save code"></textarea></label>
              <div class="pk-server-actions">
                <button type="button" data-export-save>Export &amp; copy</button>
                <button type="button" data-import-save>Import save</button>
              </div>
            </div>
            <details class="pk-server-settings" ${customPk ? "open" : ""}>
              <summary>Online PK Server (Advanced)${customPk ? " — Custom" : " — Default"}</summary>
              <p class="helper-dark">Forks or self-hosters can point Online PK to their own Supabase Realtime project.</p>
              <label class="field">
                <span class="label">Supabase URL</span>
                <input type="url" data-pk-url placeholder="https://your-project.supabase.co" autocomplete="off">
              </label>
              <label class="field">
                <span class="label">Publishable Key</span>
                <input type="text" data-pk-key placeholder="sb_publishable_..." autocomplete="off">
              </label>
              <div class="pk-server-actions">
                <button type="button" data-save-pk-server>Save Server</button>
                <button class="ghost-button" type="button" data-reset-pk-server ${customPk ? "" : "disabled"}>Reset Default</button>
              </div>
            </details>
          </div>`;
        if (customPk) {
          const urlInput = els.menuContent.querySelector("[data-pk-url]");
          const keyInput = els.menuContent.querySelector("[data-pk-key]");
          if (urlInput) urlInput.value = customPk.url;
          if (keyInput) keyInput.value = customPk.publishableKey;
        }
      },
    };

    function renderMenu(name) {
      const renderFn = menuRenderers[name];
      if (!renderFn) return;
      renderFn();
      els.menuOverlay.dataset.menu = name;
      updateLoadoutDisplay();
    }

    function renderCurrentMenu() {
      if (els.menuOverlay.classList.contains("hidden")) return;
      renderMenu(els.menuOverlay.dataset.menu);
    }

    function openMenu(name, opener) {
      lastMenuOpener = opener || document.activeElement;
      els.menuOverlay.classList.remove("hidden");
      renderMenu(name);
      els.menuCloseButton.focus();
    }

    function closeMenu() {
      if (els.menuOverlay.classList.contains("hidden")) return;
      els.menuOverlay.classList.add("hidden");
      if (lastMenuOpener && typeof lastMenuOpener.focus === "function") lastMenuOpener.focus();
      lastMenuOpener = null;
    }

    function showTutorialIfNeeded() {
      if (storage.getItem(config.storageKeys.tutorialSeen) === "true") return;
      els.tutorialOverlay.classList.remove("hidden");
      els.tutorialCloseButton.focus();
    }

    function closeTutorial() {
      storage.setItem(config.storageKeys.tutorialSeen, "true");
      els.tutorialOverlay.classList.add("hidden");
    }

    // ---------- Input ----------
    function handleStartButton() {
      if (game.selectedMode === "pk") {
        if (!pk.connected) {
          setPkStatus("Connect to a room before starting Two Player PK.");
          showToast("Enter a room code and press Connect first", "");
          els.pkRoomInput.focus();
          return;
        }
        modes.pk.togglePkReady();
        return;
      }
      if (game.selectedMode === "farm") {
        modes.farm.startFarmDefense();
        return;
      }
      modes.hunting.startHunting();
    }

    function togglePause() {
      if (!game.running) return;
      if (game.activeMode !== "hunting" && game.activeMode !== "farm") return;
      game.paused = !game.paused;
      if (game.paused) {
        audio.stopMusic();
      } else if (game.musicEnabled) {
        audio.startMusic();
      }
      updateHud();
      draw();
    }

    function handleQuit() {
      if (game.activeMode === "hunting") modes.hunting.quitHunting();
      else if (game.activeMode === "farm") modes.farm.quitFarm();
      else if (game.activeMode === "pk") modes.pk.quitPkMatch();
    }

    function handleRestart() {
      if (game.activeMode === "pk" || (!game.running && game.selectedMode === "pk")) {
        showToast("Online PK restarts when both players press Ready", "");
        return;
      }
      if (game.activeMode === "farm" || game.selectedMode === "farm") {
        modes.farm.startFarmDefense();
        return;
      }
      modes.hunting.startHunting();
    }

    function handleCanvasPointerDown(event) {
      if (event.pointerType === "touch") document.body.classList.add("touch-used");
      if (!game.running) return;
      if (event.pointerType === "mouse" && event.button === 2) {
        event.preventDefault();
        if (modes.hunting) modes.hunting.manualReload();
        return;
      }
      if (event.pointerType === "mouse" && event.button !== 0) return;
      if (game.paused) return;
      event.preventDefault();
      const point = modes.renderer.clientToStage(event);
      if (game.activeMode === "farm") modes.farm.clickFarm(point.x, point.y);
      else if (game.activeMode === "pk") modes.pk.clickPkTarget(point.x, point.y);
      else if (game.activeMode === "hunting") modes.hunting.clickHunting(point.x, point.y);
    }

    function handleCanvasPointerMove(event) {
      const point = modes.renderer.clientToStage(event);
      game.crosshair.x = point.x;
      game.crosshair.y = point.y;
      game.crosshair.visible = true;
      if (!game.running) draw();
    }

    async function copyText(value, fallback, message) {
      fallback.value = value;
      try {
        await navigator.clipboard.writeText(value);
        showToast(message, "");
      } catch {
        fallback.hidden = false;
        fallback.focus();
        fallback.select();
        showToast("Select Copy to copy the highlighted text.", "");
      }
    }

    function bindEvents() {
      const controller = new AbortController();
      const on = (target, type, handler) => target.addEventListener(type, handler, { signal: controller.signal });
      on(els.touchReload, "click", () => modes.hunting.manualReload());
      on(els.touchPause, "click", togglePause);
      document.querySelectorAll("[data-bot]").forEach(button =>
        on(button, "click", () => modes.pk.challengeBot(button.dataset.bot)));
      on(els.inviteButton, "click", () => {
        if (!pk.connected) return;
        const url = new URL(location.protocol === "file:" ? "https://hyclzq20042004.github.io/click-rush-game/" : location.href);
        url.search = "";
        url.hash = "";
        url.searchParams.set("room", pk.roomCode);
        copyText(url.href, els.inviteFallback, "Invite link copied");
      });
      on(els.startButton, "click", handleStartButton);
      on(els.restartPkButton, "click", () => {
        if (game.viewMode === "farm") {
          modes.farm.startFarmDefense();
          return;
        }
        if (!pk.connected && !pk.botDifficulty) {
          backToMenu();
          return;
        }
        modes.pk.readyForRematch();
      });
      on(els.backToMenuButton, "click", backToMenu);
      on(els.restartButton, "click", handleRestart);
      if (els.pauseButton) on(els.pauseButton, "click", togglePause);
      on(els.quitButton, "click", handleQuit);

      on(els.game, "pointerdown", handleCanvasPointerDown);
      on(els.game, "pointermove", handleCanvasPointerMove);
      on(els.game, "pointerleave", (event) => {
        if (event.pointerType !== "mouse") return;
        game.crosshair.visible = false;
        draw();
      });
      on(els.game, "contextmenu", (event) => event.preventDefault());

      let observer;
      if (typeof ResizeObserver !== "undefined") {
        observer = new ResizeObserver(() => modes.renderer.resizeCanvas());
        observer.observe(els.game);
      } else {
        on(window, "resize", () => modes.renderer.resizeCanvas());
      }
      on(document, "visibilitychange", () => audio.handleVisibilityChange());

      on(els.clearLeaderboardButton, "click", () => {
        const label = stateApi.getDifficulty().label;
        if (!window.confirm(`Clear the ${label} leaderboard and best score? This cannot be undone.`)) return;
        storage.clearLeaderboard(game.difficulty);
        renderLeaderboard();
      });
      on(els.claimDailyButton, "click", claimDailyReward);
      modeButtons.forEach((button) => on(button, "click", () => setMode(button.dataset.mode)));
      difficultyButtons.forEach((button) => on(button, "click", () => setDifficulty(button.dataset.difficulty)));

      on(els.connectPkButton, "click", () => modes.pk.connectPkRoom());
      on(els.leavePkButton, "click", () => modes.pk.leavePkRoom());
      on(els.readyPkButton, "click", () => modes.pk.togglePkReady());
      on(els.pkRoomInput, "keydown", (event) => {
        if (event.key === "Enter") modes.pk.connectPkRoom();
      });
      on(els.pkRoomInput, "input", () => {
        els.pkRoomInput.value = els.pkRoomInput.value.toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 12);
      });
      on(els.playerNameInput, "change", () => {
        storage.setItem(config.storageKeys.playerName, getPlayerName());
        if (modes.pk) modes.pk.sendLobbyState(true);
      });

      const menuButtons = [
        [els.openAppearanceButton, "appearance"],
        [els.openShopButton, "shop"],
        [els.openBagButton, "bag"],
        [els.openHuntingBagButton, "hunting-bag"],
        [els.openMarketButton, "market"],
        [els.openAchievementsButton, "achievements"],
        [els.openSettingsButton, "settings"],
      ];
      menuButtons.forEach(([button, name]) => on(button, "click", () => openMenu(name, button)));
      on(els.menuCloseButton, "click", closeMenu);
      on(els.menuOverlay, "click", (event) => {
        if (event.target === els.menuOverlay) closeMenu();
      });
      on(els.menuContent, "click", (event) => {
        const target = event.target.closest("button");
        if (!target || target.disabled) return;
        const d = target.dataset;
        if ("exportSave" in d) {
          copyText(storage.exportSave(), els.menuContent.querySelector("[data-save-code]"), "Save code copied");
        } else if ("importSave" in d) {
          if (!window.confirm("Replace your progress with this save?")) return;
          const result = storage.importSave(els.menuContent.querySelector("[data-save-code]").value.trim());
          if (result.ok) {
            restoreSettings();
            initialRender();
            renderCurrentMenu();
          }
          showToast(result.ok ? "Save imported" : result.error, "");
        } else if (d.buy) buyWeapon(d.buy);
        else if (d.equip) equipWeapon(d.equip);
        else if (d.gender) setGender(d.gender);
        else if (d.avatar) setAvatar(d.avatar);
        else if (d.skin) setSkin(d.skin);
        else if (d.sellOne) sellItem(d.sellOne, 1);
        else if (d.sellAll) sellItem(d.sellAll, "all");
        else if ("openMarket" in d) renderMenu("market");
        else if ("savePkServer" in d) {
          const urlVal = els.menuContent.querySelector("[data-pk-url]")?.value || "";
          const keyVal = els.menuContent.querySelector("[data-pk-key]")?.value || "";
          const res = storage.saveCustomPkServer(urlVal, keyVal);
          if (!res.ok) {
            showToast(res.error, "");
            return;
          }
          if (modes.pk) modes.pk.reconfigureServer();
          showToast("Custom PK server saved", "");
          renderCurrentMenu();
        } else if ("resetPkServer" in d) {
          storage.clearCustomPkServer();
          if (modes.pk) modes.pk.reconfigureServer();
          showToast("PK server reset to default", "");
          renderCurrentMenu();
        }
      });
      on(els.menuContent, "change", (event) => {
        if (event.target.matches("[data-setting='music']")) setMusicEnabled(event.target.checked);
        if (event.target.matches("[data-setting='hitSound']")) setHitSoundEnabled(event.target.checked);
      });
      on(els.menuContent, "input", (event) => {
        if (event.target.matches("[data-brightness]")) setBrightness(Number(event.target.value) / 100);
      });
      on(els.tutorialCloseButton, "click", closeTutorial);
      on(els.tutorialOverlay, "click", (event) => {
        if (event.target === els.tutorialOverlay) closeTutorial();
      });
      on(document, "keydown", (event) => {
        if (event.key === "Escape") {
          if (!els.menuOverlay.classList.contains("hidden")) closeMenu();
          else if (!els.tutorialOverlay.classList.contains("hidden")) closeTutorial();
          else if (game.running && game.paused) togglePause();
          return;
        }
        const tag = event.target?.tagName;
        if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
        if (!els.menuOverlay.classList.contains("hidden") || !els.tutorialOverlay.classList.contains("hidden")) return;
        if (event.key === "r" || event.key === "R") {
          if (modes.hunting && modes.hunting.manualReload()) event.preventDefault();
        } else if (event.key === "p" || event.key === "P") {
          if (game.running && (game.activeMode === "hunting" || game.activeMode === "farm")) {
            event.preventDefault();
            togglePause();
          }
        }
      });
      on(window, "beforeunload", () => {
        controller.abort();
        observer?.disconnect();
        clearTimeout(showToast.timerId);
        clearTimeout(showFlockDamage.timerId);
        modes.pk.cancelPkCountdown();
        if (pk.channel) modes.pk.leavePkRoom();
        audio.stopMusic();
      });
    }

    function restoreSettings() {
      const keys = config.storageKeys;
      els.playerNameInput.value = (storage.getItem(keys.playerName) || "").slice(0, 14);
      const savedHit = storage.getItem(keys.hitSound);
      const legacySound = storage.getItem(keys.soundLegacy);
      setMusicEnabled(storage.getItem(keys.music) !== "false");
      setHitSoundEnabled(savedHit === null ? legacySound !== "false" : savedHit !== "false");
      setBrightness(storage.getItem(keys.brightness) || 1);
      setGender(storage.getItem(keys.gender) || "male");
      setAvatar(storage.getItem(keys.avatar) || "classic");
      setSkin(storage.getItem(keys.skin) || "coral");
      const savedWeapon = storage.getItem(keys.equippedWeapon) || "starter-2";
      equipWeapon(storage.ownsWeapon(savedWeapon) ? savedWeapon : "starter-2");
      const savedDifficulty = storage.getItem(keys.difficulty);
      setDifficulty(config.difficulties[savedDifficulty] ? savedDifficulty : "normal");
    }

    function initialRender() {
      renderLeaderboard();
      renderAchievements();
      renderDailyReward();
      setMode(game.selectedMode);
      updateHud({ refreshTasks: true, refreshLoadout: true });
      renderOpponent();
    }

    return {
      els,
      getPlayerName,
      showToast,
      setPkStatus,
      getRoomInputValue,
      setRoomInputValue,
      updateHud,
      showFlockDamage,
      clearFlockDamageText,
      renderFlockPanel,
      renderFarmPanel,
      renderOpponent,
      setReadyButtonLabel,
      setMode,
      enterPlayView,
      backToMenu,
      showPkLobbyWaiting,
      showHuntingResults,
      showFarmResults,
      showPkResults,
      renderLeaderboard,
      unlockAchievement,
      checkRunAchievements,
      claimCompletedTasks,
      bindEvents,
      restoreSettings,
      initialRender,
      showTutorialIfNeeded,
    };
  }

  root.BirdRush.createUi = createUi;
})(typeof globalThis !== "undefined" ? globalThis : window);
