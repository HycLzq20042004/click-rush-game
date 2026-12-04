(function (root) {
  function createHud(context, ui) {
    const { config, stateApi, storage, els, game, pk, farm } = context;

    // ---------- HUD ----------
    function currentViewMode() {
      return game.activeMode !== "idle" ? game.activeMode : game.viewMode;
    }

    function refreshFarmOptions() {
      const bag = storage.getHuntingBag();
      function options(select, first, entries, selected) {
        select.replaceChildren(new Option(first, ""));
        for (const [id, item, label] of entries) {
          const option = new Option(`${label} (×${bag[item] || 0})`, id);
          option.disabled = !bag[item];
          option.selected = !!bag[item] && id === selected;
          select.add(option);
        }
        return select.value;
      }
      const crops = Object.entries(config.specialCrops);
      game.selectedBuff = options(els.buffSelect, "No buff", crops.map(([id, crop]) =>
        [id, id, crop.name + " · " + crop.effect]), game.selectedBuff);
      const cropEntries = crops.map(([id, crop]) => [id, crop.seed, crop.name]);
      game.selectedCrop = options(els.cropSelect, "Carrot · free", cropEntries, game.selectedCrop) || "carrot";
      if (els.farmActiveCrop) {
        options(els.farmActiveCrop, "Carrot · free", cropEntries, game.selectedCrop);
      }
      if (els.buffNotice) {
        const armed = config.specialCrops[game.selectedBuff];
        els.buffNotice.hidden = !armed || game.selectedMode !== "hunting";
        if (armed) ui.setText(els.buffNotice, `Buff armed: ${armed.name} (${armed.effect})`);
      }
    }

    function refreshWallet() {
      const coins = storage.getCoins();
      ui.setText(els.coinBalance, `${coins} coins`);
      ui.setText(els.menuCoinBalance, `${coins} coins`);
      const next = storage.nextUnownedWeapon();
      els.openShopButton.toggleAttribute("data-notice", !!next && coins >= next.price);
      const mode = els.overlay.dataset.result;
      const hint = els.overlay.querySelector("[data-upgrade-hint]");
      hint.hidden = !["pk", "hunting", "farm"].includes(mode);
      if (!hint.hidden) {
        hint.textContent = !next ? "Weapon collection complete." : coins >= next.price
          ? next.name + " is ready to buy in Gun Shop."
          : (next.price - coins) + " more coins for " + next.name + "." +
            (coins + storage.bagTotalValue() >= next.price ? " Sell loot to afford it now." : "");
      }
      const receipt = els.overlay.querySelector("[data-result-balance]");
      if (receipt) receipt.textContent = coins + " coins";
    }

    function updateLoadoutDisplay() {
      refreshFarmOptions();
      const weapon = stateApi.getEquippedWeapon();
      refreshWallet();
      ui.setText(els.selectedWeaponName, `${weapon.name} | ${weapon.magazine} shells | ${weapon.damage} dmg`);

      ui.setText(
        els.appearanceSummary,
        `${stateApi.getGender().name} | ${stateApi.getAvatar().name} | ${stateApi.getSkin().name}`,
      );
    }

    function updateHud(opts = {}) {
      els.opponentPanel.hidden = !(game.running && (game.activeMode === "pk" || game.ghost));
      const mode = currentViewMode();
      if (els.scoreLabel) ui.setText(els.scoreLabel, mode === "farm" ? "Birds" : "Score");
      if (els.farmActiveCrop) els.farmActiveCrop.hidden = !(game.running && game.activeMode === "farm");
      if (mode === "farm") {
        const inFarm = farm.active || farm.phase === "ended";
        ui.setText(els.score, inFarm ? farm.birdsDefeated : 0);
        ui.setText(els.time, inFarm ? farm.timeLeft : config.farmConfig.FARM_ROUND_TIME);
        ui.setText(els.best, "—");
        ui.setText(els.combo, `x${farm.combo}`);
      } else if (mode === "pk") {
        const inPk = pk.match.active || pk.match.phase === "ended";
        if (!game.ghost) {
          ui.setText(els.score, inPk ? pk.match.scores[pk.role] || 0 : 0);
          ui.setText(els.time, inPk ? pk.match.timeLeft : config.pkConfig.duration);
        }
        ui.setText(els.best, "—");
        ui.setText(els.combo, `x${game.combo}`);
      } else {
        ui.setText(els.score, game.score);
        if (!game.ghost) ui.setText(els.time, game.timeLeft);
        ui.setText(els.best, storage.getBestScore(game.difficulty));
        ui.setText(els.combo, `x${game.combo}`);
      }
      const buff = game.running && (game.shield ? " · Shield" : game.fastReloadLeft > 0 ? " · Quick reload" : "");
      ui.setText(els.powerStatus, stateApi.getPowerStatus() + (buff || ""));
      const canPause = game.running && (game.activeMode === "hunting" || game.activeMode === "farm");
      els.touchTools.hidden = !game.running;
      els.touchTools.classList.toggle("above-plots", game.activeMode === "farm");
      els.touchPause.hidden = !canPause;
      els.touchPause.setAttribute("aria-label", game.paused ? "Resume" : "Pause");
      ui.setText(els.touchPause, game.paused ? "▶" : "Ⅱ");
      if (els.pauseButton) {
        els.pauseButton.disabled = !canPause;
        ui.setText(els.pauseButton, game.paused ? "Resume" : "Pause");
      }
      els.quitButton.disabled = !game.running;
      ui.setText(els.quitButton, game.activeMode === "pk" ? "Leave PK" : "Quit");
      if (opts.refreshTasks) ui.renderTasks();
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

    function panelIllustration(id) {
      if (els.bossIcon.dataset.art === id) return;
      els.bossIcon.replaceChildren(root.BirdRush.art.picture(id));
      els.bossIcon.dataset.art = id;
    }

    function renderFlockPanel() {
      if (currentViewMode() !== "hunting") return;
      const flocks = stateApi.getFlocks();
      const cleared = game.flockIndex >= flocks.length;
      const flock = stateApi.currentFlock();
      const total = Math.max(1, game.flockTotal || stateApi.flockSize());
      const remaining = game.birds.filter(b => b.type !== "bomb").length;
      const progress = cleared ? 100 : ((total - remaining) / total) * 100;

      els.bossIcon.className = `boss-icon ${cleared ? "cleared" : flock.className}`;
      panelIllustration(cleared ? "summit" : flock.className);
      ui.setText(els.bossStage, cleared ? "All clear" : `Flock ${game.flockIndex + 1} / ${flocks.length}`);
      ui.setText(els.bossName, cleared ? "Bird Rush Cleared" : flock.name);
      ui.setText(els.bossSkillText, cleared ? "Pattern: cleared" : flock.skillText);
      ui.setText(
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
      panelIllustration("carrot");
      ui.setText(els.bossStage, "Farm Defense");
      ui.setText(els.bossName, "Carrot Field");
      ui.setText(
        els.bossSkillText,
        `Harvested ${storage.formatLootList(farm.harvest, "0")} | Lost ${farm.lostCrops} | Birds defeated ${farm.birdsDefeated}`,
      );
      ui.setText(els.bossHealthText, `${farm.timeLeft}s | ${stateApi.getEquippedWeapon().name}`);
      els.bossHealthFill.style.width = `${Math.max(0, Math.min(100, ((cfg.FARM_ROUND_TIME - farm.timeLeft) / cfg.FARM_ROUND_TIME) * 100))}%`;
    }

    function updatePkPanel() {
      if (ui.renderGhostScores()) return;
      const players = pk.match.players;
      const own = pk.role || "player1";
      const other = own === "player1" ? "player2" : "player1";
      ui.setText(els.pkPlayerOneName, ui.safeName(players[own], "You"));
      ui.setText(els.pkPlayerTwoName, ui.safeName(players[other], "Opponent"));
      ui.setText(els.pkPlayerOneScore, pk.match.scores[own] || 0);
      ui.setText(els.pkPlayerTwoScore, pk.match.scores[other] || 0);
      ui.setText(els.pkRoleLabel, pk.botDifficulty ? "You are Player 1" : pk.connected ? `You are ${pk.role === "player2" ? "Player 2" : "Player 1 (Host)"}` : "Not joined");
      ui.setText(els.pkFrenzyLabel, pk.match.frenzy ? "Frenzy Time" : "Off");

      if (currentViewMode() !== "pk") return;
      const alive = pk.match.birds.filter((bird) => bird.alive).length;
      const inMatch = pk.match.active || pk.match.phase === "ended";
      els.bossIcon.className = `boss-icon ${pk.match.frenzy ? "cardinal" : "jay"}`;
      panelIllustration(pk.match.frenzy ? "first-rush" : "pk");
      ui.setText(els.bossStage, `Room ${pk.roomCode || "-"}`);
      ui.setText(els.bossName, "Two Player PK");
      ui.setText(
        els.bossSkillText,
        pk.match.frenzy ? "Last 10 seconds: score is doubled" : "Shared birds: first hit claims the score",
      );
      ui.setText(els.bossHealthText, inMatch ? `${alive} shared birds` : pk.connected ? "Lobby" : "Not connected");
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

    function setArtSlot(container, id) {
      if (!container || container.dataset.art === id) return;
      container.replaceChildren(root.BirdRush.art.picture(id));
      container.dataset.art = id;
    }

    function renderLobbyWeaponDrawer() {
      const drawer = els.pkLobbyWeaponDrawer;
      if (!drawer) return;
      const owned = storage.getOwnedWeaponIds();
      drawer.replaceChildren(...owned.map((id) => {
        const weapon = config.getWeapon(id);
        const equipped = game.weaponId === weapon.id;
        const btn = ui.element("button", "pk-gear-option" + (equipped ? " equipped" : ""),
          root.BirdRush.art.picture(weapon.id),
          ui.element("div", "",
            ui.element("strong", "", weapon.name),
            ui.element("small", "", `${weapon.magazine} shells · ${weapon.damage} dmg`)));
        btn.type = "button";
        btn.dataset.lobbyEquip = weapon.id;
        btn.setAttribute("aria-pressed", String(equipped));
        return btn;
      }));
    }

    function renderWaitingLobby() {
      if (!els.pkWaitingLobby) return;
      const inRoom = Boolean(pk.connected);
      els.pkEntryPanel.hidden = inRoom;
      els.pkWaitingLobby.hidden = !inRoom;
      els.pkGhostSection.hidden = inRoom;
      if (els.menuOverlay && !els.menuOverlay.classList.contains("hidden") && els.menuOverlay.dataset.menu === "online") {
        ui.setText(els.menuEyebrow, inRoom ? `Room ${pk.roomCode}` : "Multiplayer");
        ui.setText(els.menuTitle, inRoom ? "PK Waiting Lobby" : "Online PK / Ghost");
      }
      if (!inRoom) {
        els.pkLobbyWeaponDrawer.hidden = true;
        els.lobbyGearButton.setAttribute("aria-expanded", "false");
        return;
      }

      ui.setText(els.pkLobbyRoomCode, `Room ${pk.roomCode}`);
      const isHost = pk.role !== "player2";
      const selfWeapon = stateApi.getEquippedWeapon();
      const gearLocked = Boolean(pk.ready || pk.countdownActive);

      els.pkSelfCard.classList.toggle("ready", Boolean(pk.ready));
      ui.setText(els.pkSelfRole, isHost ? "Player 1 · Host (You)" : "Player 2 (You)");
      ui.setText(els.pkSelfBadge, pk.ready ? "Ready" : "Not Ready");
      els.pkSelfBadge.classList.toggle("is-ready", Boolean(pk.ready));
      ui.setText(els.pkSelfName, ui.getPlayerName());
      setArtSlot(els.pkSelfAvatar, game.avatar);
      setArtSlot(els.pkSelfWeaponArt, selfWeapon.id);
      ui.setText(els.pkSelfWeaponName, selfWeapon.name);
      els.lobbyGearButton.disabled = gearLocked;
      els.lobbyAppearanceButton.disabled = gearLocked;
      els.lobbyGearHint.hidden = !gearLocked;
      if (gearLocked) {
        els.pkLobbyWeaponDrawer.hidden = true;
        els.lobbyGearButton.setAttribute("aria-expanded", "false");
      } else if (!els.pkLobbyWeaponDrawer.hidden) {
        renderLobbyWeaponDrawer();
      }

      ui.setText(els.pkRivalRole, isHost ? "Player 2" : "Player 1 · Host");
      if (!pk.opponent) {
        els.pkRivalCard.classList.add("waiting");
        els.pkRivalCard.classList.remove("ready");
        ui.setText(els.pkRivalBadge, "Waiting");
        els.pkRivalBadge.classList.remove("is-ready");
        ui.setText(els.pkRivalName, "Waiting for opponent...");
        setArtSlot(els.pkRivalAvatar, "pk");
        setArtSlot(els.pkRivalWeaponArt, "reticle");
        ui.setText(els.pkRivalWeaponName, "—");
      } else {
        const rivalReady = Boolean(pk.opponent.ready);
        const rivalAvatar = Object.hasOwn(config.avatarOptions, pk.opponent.avatar) ? pk.opponent.avatar : "classic";
        const rivalWeapon = config.weaponCatalog.find((w) => w.id === pk.opponent.weapon) || config.weaponCatalog[0];
        els.pkRivalCard.classList.remove("waiting");
        els.pkRivalCard.classList.toggle("ready", rivalReady);
        ui.setText(els.pkRivalBadge, rivalReady ? "Ready" : "Not Ready");
        els.pkRivalBadge.classList.toggle("is-ready", rivalReady);
        ui.setText(els.pkRivalName, ui.safeName(pk.opponent.name, "Opponent"));
        setArtSlot(els.pkRivalAvatar, rivalAvatar);
        setArtSlot(els.pkRivalWeaponArt, rivalWeapon.id);
        ui.setText(els.pkRivalWeaponName, rivalWeapon.name);
      }
      els.readyPkButton.classList.toggle("is-ready", Boolean(pk.ready));
    }

    function renderOpponent() {
      renderWaitingLobby();
      els.opponentPanel.hidden = !(game.running && (game.activeMode === "pk" || game.ghost));
      els.pkRecovery.hidden = !pk.connectionFailed;
      if (els.pkLobbyNotice) {
        els.pkLobbyNotice.hidden = !(pk.connected || pk.botDifficulty || pk.countdownActive || pk.connectionFailed);
      }
      if (ui.renderGhostScores()) {
        els.opponentPanel.setAttribute("aria-label", "Ghost opponent");
        els.inviteButton.disabled = true;
        els.inviteFallback.hidden = true;
        return;
      }
      els.opponentPanel.setAttribute("aria-label", pk.botDifficulty ? "Bot opponent" : "Online opponent");
      els.inviteButton.disabled = !pk.connected;
      if (!pk.connected) els.inviteFallback.hidden = true;
      const opponent = pk.botDifficulty ? { name: `Bot (${pk.botDifficulty})`, ready: true } : pk.opponent;
      if (!pk.connected && !pk.botDifficulty) {
        ui.setText(els.opponentTitle, "No opponent connected");
        ui.setText(els.pkOutcome, "Solo mode");
        ui.setText(els.opponentName, "Waiting");
        ui.setText(els.opponentScore, "0");
        ui.setText(els.opponentBosses, "—");
        ui.setText(els.opponentTime, "-");
        updatePkPanel();
        return;
      }

      ui.setText(els.opponentTitle, pk.botDifficulty ? "Bot practice" : `Room ${pk.roomCode}`);
      if (!opponent) {
        ui.setText(els.pkOutcome, "Waiting for opponent");
        ui.setText(els.opponentName, "Waiting");
        ui.setText(els.opponentScore, "0");
        ui.setText(els.opponentBosses, "Waiting");
        ui.setText(els.opponentTime, "-");
        updatePkPanel();
        return;
      }

      const inMatch = pk.match.active || pk.match.phase === "ended";
      const opponentRole = pk.role === "player1" ? "player2" : "player1";
      const activity = pk.botDifficulty
        ? "Bot match"
        : pk.match.active
          ? "In PK"
          : opponent.phase === "playing" && opponent.pkPhase !== "playing" && Number(opponent.totalBosses) > 0
            ? `Hunting ${Number(opponent.bossesDefeated) || 0}/${Number(opponent.totalBosses)}`
            : opponent.ready ? "Ready for PK" : "In lobby";
      ui.setText(els.opponentName, ui.safeName(opponent.name, "Opponent"));
      ui.setText(els.opponentScore, inMatch ? pk.match.scores[opponentRole] || 0 : Number(opponent.score) || 0);
      ui.setText(els.opponentBosses, activity);
      ui.setText(els.opponentTime, pk.match.active ? `${pk.match.timeLeft}s` : opponent.ready ? "Ready" : "Not ready");
      ui.setText(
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

    return {
      refreshFarmOptions,
      refreshWallet,
      updateLoadoutDisplay,
      updateHud,
      showFlockDamage,
      clearFlockDamageText,
      renderFlockPanel,
      renderFarmPanel,
      updatePkPanel,
      renderPanelsForView,
      renderLobbyWeaponDrawer,
      renderWaitingLobby,
      renderOpponent,
    };
  }

  root.BirdRush.createHud = createHud;
})(globalThis);
