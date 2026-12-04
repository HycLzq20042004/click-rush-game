(function (root) {
  function createInput(context, ui) {
    const { config, stateApi, storage, audio, modes, els, modeButtons, difficultyButtons, game, pk, farm } = context;

    // ---------- Input ----------
    function handleStartButton() {
      if (game.selectedMode === "pk") {
        if (pk.botDifficulty) {
          if (pk.countdownActive) modes.pk.leavePkRoom("Bot match canceled.");
          else modes.pk.challengeBot(pk.botDifficulty);
          return;
        }
        if (!pk.connected) {
          ui.setPkStatus("Connect to a room before starting Two Player PK.");
          ui.showToast("Enter a room code and press Join / Create first", "");
          ui.openMenu("online", els.startButton);
          els.pkRoomInput.focus();
          return;
        }
        ui.openMenu("online", els.startButton);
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
      ui.updateHud();
      ui.draw();
    }

    function handleQuit() {
      if (game.activeMode === "hunting") modes.hunting.quitHunting();
      else if (game.activeMode === "farm") modes.farm.quitFarm();
      else if (game.activeMode === "pk") modes.pk.quitPkMatch();
    }

    function handleRestart() {
      if (game.ghost) {
        const ghost = game.ghost;
        if (game.activeMode === "pk") {
          modes.pk.startPkMatch({ ghost, duration: ghost.seconds,
            players: { player1: ui.getPlayerName(), player2: ghost.name } });
        } else {
          modes.hunting.startHunting(ghost);
        }
        return;
      }
      if (pk.botDifficulty) {
        modes.pk.challengeBot(pk.botDifficulty);
        return;
      }
      if (game.activeMode === "pk" || (!game.running && game.selectedMode === "pk")) {
        ui.showToast("Online PK restarts when both players press Ready", "");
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
      if (!game.running) ui.draw();
    }

    async function copyText(value, fallback, message) {
      fallback.value = value;
      try {
        await navigator.clipboard.writeText(value);
        ui.showToast(message, "");
      } catch {
        fallback.hidden = false;
        fallback.focus();
        fallback.select();
        ui.showToast("Select Copy to copy the highlighted text.", "");
      }
    }

    function bindEvents() {
      const controller = new AbortController();
      const on = (target, type, handler) => target.addEventListener(type, handler, { signal: controller.signal });
      on(document, "pointerdown", audio.unlock);
      on(document, "keydown", audio.unlock);
      on(document, "click", event => {
        audio.unlock();
        if (event.target.closest("button") && !event.target.closest("[data-preview-hit]")) audio.playSound("paper");
        audio.sync();
      });
      const mute = document.querySelector("[data-mute]");
      game.muted = storage.getItem(config.storageKeys.audioMuted) === "true";
      const syncMute = () => {
        mute.textContent = game.muted ? "♩" : "♪";
        mute.setAttribute("aria-label", game.muted ? "Unmute audio" : "Mute audio");
        mute.setAttribute("aria-pressed", String(game.muted));
      };
      ui.syncMuteButton = syncMute;
      syncMute();
      function toggleMute() {
        game.muted = !game.muted;
        storage.setItem(config.storageKeys.audioMuted, String(game.muted));
        syncMute();
        ui.updateAudioControls();
      }
      on(mute, "click", toggleMute);
      for (const [key, storageKey] of [["bgm", config.storageKeys.bgmVolume], ["sfx", config.storageKeys.sfxVolume]]) {
        const saved = storage.getItem(storageKey);
        game[key + "Volume"] = saved == null ? .75 : Math.min(1, Math.max(0, Number(saved)/100)) || 0;
      }
      on(els.menuContent, "input", event => {
        const key = event.target.dataset.volume;
        if (key !== "bgm" && key !== "sfx") return;
        game[key + "Volume"] = Number(event.target.value)/100;
        const label = els.menuContent.querySelector('[data-level="' + key + '"]');
        label.value = event.target.value + "%";
        event.target.setAttribute("aria-valuetext", label.value);
        if (key === "sfx") els.menuContent.querySelector("[data-preview-hit]").disabled =
          game.muted || !game.hitSoundEnabled || !game.sfxVolume;
        audio.sync();
      });
      on(els.acceptChallenge, "click", ui.startGhost);
      on(els.replayChallenge, "click", ui.startGhost);
      on(els.shareChallenge, "click", () => {
        const link = ui.challengeLink();
        if (link) copyText(link, els.challengeFallback, "Challenge link copied");
      });
      on(els.buffSelect, "change", () => {
        game.selectedBuff = els.buffSelect.value;
        ui.updateLoadoutDisplay();
      });
      on(els.cropSelect, "change", () => {
        game.selectedCrop = els.cropSelect.value || "carrot";
        if (els.farmActiveCrop) els.farmActiveCrop.value = els.cropSelect.value;
      });
      on(els.farmActiveCrop, "change", () => {
        game.selectedCrop = els.farmActiveCrop.value || "carrot";
        if (els.cropSelect) els.cropSelect.value = els.farmActiveCrop.value;
      });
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
        url.searchParams.set("v", config.clientVersion);
        copyText(url.href, els.inviteFallback, "Invite link copied");
      });
      on(els.startButton, "click", handleStartButton);
      on(els.restartPkButton, "click", () => {
        if (game.viewMode === "farm") {
          modes.farm.startFarmDefense();
          return;
        }
        if (!pk.connected && !pk.botDifficulty) {
          ui.backToMenu();
          return;
        }
        modes.pk.readyForRematch();
      });
      for (const button of els.overlay.querySelectorAll("[data-result-store]")) {
        on(button, "click", () => ui.openMenu(button.dataset.resultStore, button));
      }
      on(els.overlay.querySelector("[data-result-menu]"), "click", ui.backToMenu);
      on(els.backToMenuButton, "click", ui.backToMenu);
      on(els.restartButton, "click", handleRestart);
      if (els.pauseButton) on(els.pauseButton, "click", togglePause);
      on(els.quitButton, "click", handleQuit);

      on(els.game, "pointerdown", handleCanvasPointerDown);
      on(els.game, "pointermove", handleCanvasPointerMove);
      on(els.game, "pointerleave", (event) => {
        if (event.pointerType !== "mouse") return;
        game.crosshair.visible = false;
        ui.draw();
      });
      on(els.game, "contextmenu", (event) => event.preventDefault());

      on(els.game, "contextrestored", () => modes.renderer.restoreContext());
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
        ui.renderLeaderboard();
      });
      on(els.claimDailyButton, "click", ui.claimDailyReward);
      modeButtons.forEach((button) => on(button, "click", () => ui.setMode(button.dataset.mode)));
      difficultyButtons.forEach((button) => on(button, "click", () => ui.setDifficulty(button.dataset.difficulty)));

      function joinRoom() {
        if (!els.pkRoomInput.value.trim()) {
          const bytes = crypto.getRandomValues(new Uint8Array(4));
          els.pkRoomInput.value = Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("").toUpperCase();
        }
        ui.openMenu("online", els.connectPkButton);
        modes.pk.connectPkRoom();
      }
      on(els.connectPkButton, "click", joinRoom);
      on(els.pkRecovery.querySelector("[data-retry-pk]"), "click", () => modes.pk.connectPkRoom());
      on(els.pkRecovery.querySelector("[data-practice-pk]"), "click", () => modes.pk.challengeBot("easy"));
      const configurePk = els.pkRecovery.querySelector("[data-configure-pk]");
      on(configurePk, "click", () => {
        ui.openMenu("settings", configurePk);
        els.menuContent.querySelector(".pk-server-settings").open = true;
        els.menuContent.querySelector("[data-pk-url]").focus();
      });
      on(els.leavePkButton, "click", () => modes.pk.leavePkRoom());
      on(els.readyPkButton, "click", () => modes.pk.togglePkReady());
      on(els.lobbyGearButton, "click", () => {
        if (!pk.connected || pk.ready || pk.countdownActive) return;
        const willOpen = els.pkLobbyWeaponDrawer.hidden;
        els.pkLobbyWeaponDrawer.hidden = !willOpen;
        els.lobbyGearButton.setAttribute("aria-expanded", String(willOpen));
        if (willOpen) ui.renderLobbyWeaponDrawer();
      });
      on(els.lobbyAppearanceButton, "click", () => ui.openLobbyAppearance());
      on(els.pkLobbyWeaponDrawer, "click", (event) => {
        const btn = event.target.closest("[data-lobby-equip]");
        if (!btn || btn.disabled) return;
        ui.equipWeapon(btn.dataset.lobbyEquip);
      });
      on(els.pkRoomInput, "keydown", (event) => {
        if (event.key === "Enter") joinRoom();
      });
      on(els.pkRoomInput, "input", () => {
        els.pkRoomInput.value = els.pkRoomInput.value.toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 12);
      });
      on(els.playerNameInput, "change", () => {
        game.playerName = ui.getPlayerName();
        storage.setItem(config.storageKeys.playerName, game.playerName);
        if (modes.pk) {
          if (pk.connected) modes.pk.syncLobbyGear();
          else modes.pk.sendLobbyState(true);
        }
      });

      const menuButtons = [els.openShopButton, els.openBagButton, els.openHuntingBagButton,
        els.openMarketButton, els.openAchievementsButton, els.openSettingsButton, els.openAppearanceButton,
        ...document.querySelectorAll("[data-open]:not([id])")];
      menuButtons.forEach(button => {
        on(button, "click", () => ui.openMenu(button.dataset.open, button));
      });
      on(els.menuCloseButton, "click", ui.closeMenu);
      on(els.menuOverlay, "click", (event) => {
        if (event.target === els.menuOverlay) ui.closeMenu();
      });
      on(els.menuContent, "click", (event) => {
        const target = event.target.closest("button");
        if (!target || target.disabled) return;
        const d = target.dataset;
        if ("previewHit" in d) {
          audio.playSound("hit");
        } else if ("mixerMute" in d) {
          toggleMute();
        } else if ("exportSave" in d) {
          copyText(storage.exportSave(), els.menuContent.querySelector("[data-save-code]"), "Save code copied");
        } else if ("importSave" in d) {
          if (game.running) {
            ui.showToast("Finish or quit the current round before importing a save.", "");
            return;
          }
          const rawCode = els.menuContent.querySelector("[data-save-code]").value;
          const check = storage.parseSave(rawCode);
          if (!check.ok) {
            ui.showToast(check.error, "");
            return;
          }
          if (!window.confirm("Replace your progress with this save?")) return;
          const result = storage.importSave(rawCode);
          if (result.ok) {
            ui.restoreSettings();
            ui.initialRender();
            ui.renderCurrentMenu();
          }
          ui.showToast(result.ok ? "Save imported" : result.error, "");
        } else if (d.buySeed) {
          if (storage.buySeed(d.buySeed)) ui.showToast(config.getMarketItem(d.buySeed).name + " added to Hunting Bag", "");
          ui.updateLoadoutDisplay();
          ui.renderMenu("market");
        } else if (d.buy) ui.buyWeapon(d.buy);
        else if (d.equip) ui.equipWeapon(d.equip);
        else if ("backToLobby" in d) ui.closeMenu();
        else if (d.gender) ui.setGender(d.gender);
        else if (d.avatar) ui.setAvatar(d.avatar);
        else if (d.skin) ui.setSkin(d.skin);
        else if ("sellBag" in d) {
          const proceeds = storage.sellAllLoot();
          if (proceeds) {
            ui.coinFlight();
            ui.showToast("Sold all marketable loot for " + proceeds + " coins", "");
          }
          ui.renderMenu("market");
        } else if (d.sellOne) ui.sellItem(d.sellOne, 1);
        else if (d.sellAll) ui.sellItem(d.sellAll, "all");
        else if ("openShop" in d) ui.renderMenu("shop");
        else if ("openMarket" in d) ui.renderMenu("market");
        else if ("savePkServer" in d) {
          const urlVal = els.menuContent.querySelector("[data-pk-url]")?.value || "";
          const keyVal = els.menuContent.querySelector("[data-pk-key]")?.value || "";
          const res = storage.saveCustomPkServer(urlVal, keyVal);
          if (!res.ok) {
            ui.showToast(res.error, "");
            return;
          }
          if (modes.pk) modes.pk.reconfigureServer();
          ui.showToast("Custom PK server saved", "");
          ui.renderCurrentMenu();
        } else if ("resetPkServer" in d) {
          storage.clearCustomPkServer();
          if (modes.pk) modes.pk.reconfigureServer();
          ui.showToast("PK server reset to default", "");
          ui.renderCurrentMenu();
        }
      });
      on(els.menuContent, "change", (event) => {
        if (event.target.matches("[data-setting='music']")) ui.setMusicEnabled(event.target.checked);
        if (event.target.matches("[data-setting='hitSound']")) ui.setHitSoundEnabled(event.target.checked);
        if (event.target.closest("[data-sound-mixer]")) {
          ui.updateAudioControls();
          audio.sync();
          const channel = event.target.dataset.volume;
          if (channel === "bgm" || channel === "sfx") {
            storage.setItem(config.storageKeys[channel + "Volume"], event.target.value);
          }
          if (channel === "sfx") audio.playSound("hit");
        }
        if (event.target.matches("[data-setting='screenShake']")) {
          game.screenShakeEnabled = event.target.checked;
          storage.setItem(config.storageKeys.screenShake, event.target.checked);
        }
      });
      on(els.menuContent, "input", (event) => {
        if (event.target.matches("[data-brightness]")) ui.setBrightness(Number(event.target.value) / 100);
      });
      on(els.tutorialCloseButton, "click", ui.closeTutorial);
      on(els.tutorialOverlay, "click", (event) => {
        if (event.target === els.tutorialOverlay) ui.closeTutorial();
      });
      on(document, "keydown", (event) => {
        if (event.key === "Tab") {
          const dialog = [els.menuOverlay, els.tutorialOverlay].find(el => !el.classList.contains("hidden"));
          if (dialog) {
            const controls = Array.from(dialog.querySelectorAll("button:not(:disabled), input:not(:disabled), select, textarea, summary"))
              .filter(el => el.getClientRects().length);
            const first = controls[0], last = controls.at(-1);
            if (event.shiftKey && document.activeElement === first || !event.shiftKey && document.activeElement === last) {
              event.preventDefault();
              (event.shiftKey ? last : first).focus();
            }
          }
        }
        if (event.key === "Escape") {
          if (!els.menuOverlay.classList.contains("hidden")) ui.closeMenu();
          else if (!els.tutorialOverlay.classList.contains("hidden")) ui.closeTutorial();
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
      on(window, "storage", (event) => {
        if (event.key !== null && !event.key.startsWith("bird-rush-") && !event.key.startsWith("click-rush-") &&
            event.key !== "audio-muted" && !event.key.startsWith("volume-")) return;
        if (game.running || pk.connected) {
          ui.refreshWallet();
          ui.renderAchievements();
          ui.renderDailyReward();
          return;
        }
        ui.restoreSettings();
        ui.renderLeaderboard();
        ui.renderAchievements();
        ui.renderDailyReward();
        ui.renderTasks();
        ui.updateLoadoutDisplay();
        ui.renderCurrentMenu();
      });
      on(window, "beforeunload", () => {
        controller.abort();
        observer?.disconnect();
        clearTimeout(ui.showToast.timerId);
        clearTimeout(ui.showFlockDamage.timerId);
        modes.pk.cancelPkCountdown();
        if (pk.channel || pk.connectTimer !== null) modes.pk.leavePkRoom();
        audio.dispose();
      });
    }

    return {
      bindEvents,
    };
  }

  root.BirdRush.createInput = createInput;
})(globalThis);
