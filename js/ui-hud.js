(function (root) {
  function createHud(context, ui) {
    const { config, stateApi, storage, els, game, pk, farm } = context;

    const timeLabel = document.querySelector("[data-time-label]");
    const timeUnit = document.querySelector("[data-time-unit]");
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
      const tripBuff = document.querySelector("[data-trip-buff] select");
      tripBuff.replaceChildren(...Array.from(els.buffSelect.options, option => option.cloneNode(true)));
      tripBuff.value = game.selectedBuff;
      const available = Object.entries(config.farmCrops).filter(([, crop]) => bag[crop.seed] > 0);
      if (!available.some(([id]) => id === game.selectedCrop)) game.selectedCrop = available[0]?.[0] || "";
      els.farmSeeds.replaceChildren(...available.map(([id, crop]) => {
        const button = ui.element("button", "", crop.name + " ×" + bag[crop.seed]);
        button.type = "button";
        button.dataset.seed = id;
        button.setAttribute("aria-pressed", String(id === game.selectedCrop));
        return button;
      }));
      if (!available.length) ui.setText(els.farmSeeds, "No seeds — buy in Market");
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
      hint.hidden = !["pk", "hunting"].includes(mode);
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
      els.farmTools.hidden = !(game.running && game.activeMode === "farm");
      ui.setText(timeLabel, mode === "farm" ? "Next flock" : "Time");
      timeUnit.hidden = mode === "farm";
      if (mode === "farm") {
        const inFarm = farm.active;
        ui.setText(els.score, inFarm ? farm.birdsDefeated : 0);
        ui.setText(els.time, farm.raid ? "Raid" : inFarm && farm.plots.some(p => p.crop && p.crop.status !== "destroyed") ? Math.ceil(farm.calmLeft) + "s" : "—");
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
        ui.setText(els.best, storage.bestHunt());
        ui.setText(els.combo, `x${game.combo}`);
      }
      const stageLine = document.querySelector("[data-run-stage]");
      document.querySelector("[data-run-home]").hidden = !game.running;
      stageLine.hidden = !game.running || game.activeMode !== "hunting";
      if (!stageLine.hidden) {
        const stage = stateApi.getDifficulty(), wave = "Wave " + (game.flockIndex+1) + "/" + stateApi.getFlocks().length;
        const rush = game.rushLeft>0 ? "Rush ×2 · " + Math.ceil(game.rushLeft) + "s" : "Rush " + Math.round(100*game.rushEnergy/config.huntingConfig.rushThreshold) + "%";
        ui.setText(stageLine, (game.ghost ? "Ghost" : "Stage " + stage.id) + " · " + wave + " · Fines $" + game.fines + " · " + rush);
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
      els.restartButton.hidden = mode === "farm";
      ui.setText(els.quitButton, game.activeMode === "pk" ? "Leave PK" : mode === "farm" ? "Leave Farm" : "Quit");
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
      const remaining = game.birds.filter(b => b.type !== "protected").length;
      const progress = cleared ? 100 : ((total - remaining) / total) * 100;

      els.bossIcon.className = `boss-icon ${cleared ? "cleared" : flock.className}`;
      panelIllustration(cleared ? "summit" : flock.className);
      ui.setText(els.bossStage, cleared ? "All clear" : `Stage ${game.stage} · Wave ${game.flockIndex + 1}/${flocks.length} · Fines $${game.fines}`);
      ui.setText(els.bossName, cleared ? "Stage cleared" : flock.name);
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
      const planted = farm.plots.some(p => p.crop && p.crop.status !== "destroyed");
      const approaching = farm.remaining + farm.birds.filter(b => !b.stray).length;
      ui.setText(els.bossName, farm.raid ? "Large Flock Raid" : cfg.pets[cfg.activePet].name);
      ui.setText(els.bossSkillText, farm.raid ? "Shoot the birds before they land" : "Guard Dog · " +
        (planted ? "Next Flock: " + Math.ceil(farm.calmLeft) + "s" : "Plant crops to grow"));
      ui.setText(els.bossHealthText, farm.raid ? approaching + " raiders" : farm.plots.filter(p => p.crop?.status === "ripe").length + " ripe");
      els.bossHealthFill.style.width = (farm.raid ? approaching / cfg.waveSize : planted ? 1 - farm.calmLeft / cfg.calmSeconds : 0) * 100 + "%";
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
      if (els.pkFrenzyPill) {
        const showFrenzy = Boolean(pk.match.active && pk.match.frenzy);
        els.pkFrenzyPill.hidden = !showFrenzy;
        if (showFrenzy) ui.setText(els.pkFrenzyPill, "×2 FRENZY");
      }

      if (currentViewMode() !== "pk") return;
      const alive = pk.match.birds.filter((bird) => bird.alive && bird.type !== "protected").length;
      const inMatch = pk.match.active || pk.match.phase === "ended";
      els.bossIcon.className = `boss-icon ${pk.match.frenzy ? "cardinal" : "jay"}`;
      panelIllustration(pk.match.frenzy ? "first-rush" : "pk");
      ui.setText(els.bossStage, pk.botDifficulty ? `Bot (${pk.botDifficulty})` : `Room ${pk.roomCode || "-"}`);
      ui.setText(els.bossName, "Two Player PK");
      ui.setText(
        els.bossSkillText,
        pk.match.frenzy ? "Last 10 seconds: score is doubled" : "Shared flock · race to outscore your opponent",
      );
      ui.setText(
        els.bossHealthText,
        inMatch ? `Flock ${pk.match.wave || 1} · ${alive} left` : pk.connected ? "Waiting Lobby" : "Not joined",
      );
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
      if (!els.pkWaitingLobby || game.running) return;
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
      const isPlayerOne = pk.role !== "player2";
      const selfWeapon = stateApi.getEquippedWeapon();
      const gearLocked = Boolean(pk.ready || pk.countdownActive);

      els.pkSelfCard.classList.toggle("ready", Boolean(pk.ready));
      ui.setText(els.pkSelfRole, isPlayerOne ? "Player 1 (You)" : "Player 2 (You)");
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

      ui.setText(els.pkRivalRole, isPlayerOne ? "Player 2" : "Player 1");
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
