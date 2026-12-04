(function (root) {
  root.BirdRush = root.BirdRush || {};

  function createUi(deps) {
    const { config, stateApi, storage, modes } = deps;
    const { game, pk, farm, dailyTasks } = stateApi;

    const ids = [
      "challengeInvite", "challengeBrief", "acceptChallenge", "challengeResult", "challengeName",
      "shareChallenge", "replayChallenge", "challengeFallback", "ghostStatus",
      "settingsTemplate", "buffSelect", "buffNotice", "cropSelect", "farmActiveCrop", "touchTools", "touchPause", "touchReload", "inviteButton", "inviteFallback",
      "scoreLabel", "score", "time", "best", "combo", "powerStatus", "overlay", "overlayTitle", "overlayText",
      "startButton", "restartPkButton", "backToMenuButton", "pkResultActions", "restartButton",
      "pauseButton", "quitButton", "leaderboardList", "leaderboardTitle", "clearLeaderboardButton", "playerNameInput",
      "pkRoomInput", "pkLobbyNotice", "pkEntryPanel", "pkWaitingLobby", "pkLobbyRoomCode",
      "pkSelfCard", "pkSelfRole", "pkSelfBadge", "pkSelfAvatar", "pkSelfName", "pkSelfWeaponArt", "pkSelfWeaponName",
      "lobbyGearButton", "lobbyAppearanceButton", "lobbyGearHint",
      "pkRivalCard", "pkRivalRole", "pkRivalBadge", "pkRivalAvatar", "pkRivalName", "pkRivalWeaponArt", "pkRivalWeaponName",
      "pkLobbyWeaponDrawer", "pkGhostSection",
      "connectPkButton", "leavePkButton", "readyPkButton", "pkStatus", "opponentPanel", "opponentTitle",
      "pkRecovery", "pkOutcome", "opponentName", "opponentScore", "opponentBosses", "opponentTime", "pkPlayerOneName",
      "pkPlayerOneScore", "pkPlayerTwoName", "pkPlayerTwoScore", "pkRoleLabel", "pkFrenzyLabel",
      "resultDetails", "resultPanel", "resultPlayer", "resultScore", "resultBosses", "resultCombo", "resultTime",
      "resultDifficulty", "resultCoins", "resultAccuracy", "resultLoot", "bossIcon", "bossStage",
      "bossName", "bossSkillText", "bossHealthText", "bossHealthFill", "bossDamageText",
      "achievementToast", "claimDailyButton", "dailyRewardText", "taskList",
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

    function draw() {
      if (modes.renderer) modes.renderer.draw();
    }

    let scoreFrame = 0;
    let scoreTarget = null;
    function setText(el, value) {
      if (el === els.score && Number.isFinite(Number(value))) {
        if (scoreTarget === value) return;
        scoreTarget = value;
        cancelAnimationFrame(scoreFrame);
        if (game.running && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
          const from = Number(el.textContent) || 0, start = performance.now();
          const animate = now => {
            const t = Math.min(1, (now-start)/130);
            el.textContent = String(Math.round(from+(Number(value)-from)*t));
            if (t < 1) scoreFrame = requestAnimationFrame(animate);
          };
          scoreFrame = requestAnimationFrame(animate);
          return;
        }
      }
      if (el === els.combo && el.textContent !== String(value) && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
        el.animate([{transform:"scale(1.12)"},{transform:"scale(1)"}],{duration:140});
      }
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
      if (els.pkLobbyNotice) {
        setText(els.pkLobbyNotice, message);
        els.pkLobbyNotice.hidden = !(pk.connected || pk.botDifficulty || pk.countdownActive || pk.connectionFailed);
      }
    }

    function getRoomInputValue() {
      return els.pkRoomInput.value;
    }

    function setRoomInputValue(value) {
      els.pkRoomInput.value = value;
    }

    function initialRender() {
      document.querySelectorAll("[data-art]").forEach(el => {
        if (!el.querySelector("img")) el.prepend(root.BirdRush.art.picture(el.dataset.art));
      });
      ui.renderLeaderboard();
      ui.renderAchievements();
      ui.renderDailyReward();
      ui.setMode(game.selectedMode);
      ui.updateHud({ refreshTasks: true, refreshLoadout: true });
      ui.renderOpponent();
    }

    const context = { ...deps, game, farm, pk, dailyTasks, els, modeButtons, difficultyButtons };
    function element(tag, className, ...children) {
      const el = document.createElement(tag);
      if (className) el.className = className;
      el.append(...children);
      return el;
    }

    const ui = { element, els, draw, setText, getPlayerName, safeName, formatTime, showToast, setPkStatus,
      getRoomInputValue, setRoomInputValue, initialRender };
    Object.assign(ui, root.BirdRush.createHud(context, ui));
    Object.assign(ui, root.BirdRush.createFlow(context, ui));
    Object.assign(ui, root.BirdRush.createProgress(context, ui));
    Object.assign(ui, root.BirdRush.createMenus(context, ui));
    Object.assign(ui, root.BirdRush.createInput(context, ui));
    Object.assign(ui, root.BirdRush.createChallengeUi(context, ui));
    return ui;
  }

  root.BirdRush.createUi = createUi;
})(globalThis);
