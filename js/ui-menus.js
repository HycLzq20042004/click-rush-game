(function (root) {
  function createMenus(context, ui) {
    const { config, stateApi, storage, audio, modes, els, stageButtons, game, pk } = context;

    let lastMenuOpener = null;
    let pausedByMenu = false;
    let returnToLobby = false;
    const roomRow = document.querySelector("[data-room-row]");
    const roomHome = document.querySelector("[data-room-home]");
    const roomLobby = document.querySelector("[data-room-lobby]");
    const panes = Array.from(els.menuOverlay.querySelectorAll("[data-pane]"));
    function backgroundInert(active) {
      for (const child of els.menuOverlay.parentElement.children) {
        if (child !== els.menuOverlay && child !== els.tutorialOverlay && child !== els.achievementToast) child.inert = active;
      }
    }
    function journal(title, eyebrow) {
      ui.setText(els.menuTitle, title);
      ui.setText(els.menuEyebrow, eyebrow);
      els.menuContent.replaceChildren();
    }

    // ---------- Loadout / appearance / settings ----------
    function equipWeapon(id) {
      if (!storage.ownsWeapon(id)) return;
      if (pk.connected && (pk.ready || pk.countdownActive)) {
        modes.pk?.cancelReadyForGearChange?.();
      }
      const weapon = config.getWeapon(id);
      game.weaponId = weapon.id;
      game.maxAmmo = weapon.magazine;
      game.weaponDamage = weapon.damage;
      game.reloadDuration = weapon.reloadSec;
      if (!game.running) game.ammo = weapon.magazine;
      storage.setItem(config.storageKeys.equippedWeapon, weapon.id);
      ui.updateLoadoutDisplay();
      if (pk.connected) {
        modes.pk?.syncLobbyGear?.();
        ui.renderOpponent();
      }
      renderCurrentMenu();
    }

    function buyWeapon(id) {
      const result = storage.purchaseWeapon(id);
      if (result.status === "insufficient") {
        ui.showToast(`Need ${result.shortfall} more coins`, "");
        return;
      }
      equipWeapon(result.weapon.id);
      if (result.status === "purchased") ui.showToast(`Purchased and equipped: ${result.weapon.name}`, "");
    }

    const coins = [];
    let coinIndex = 0;
    function coinFlight(point) {
      audio.playSound("coin");
      if(matchMedia("(prefers-reduced-motion: reduce)").matches)return;
      let img=coins[coinIndex];
      if(!img){img=root.BirdRush.art.picture("coins"); document.body.append(img);coins[coinIndex]=img;}
      coinIndex=(coinIndex+1)%4;
      const target=els.coinBalance.getBoundingClientRect();
      const from=point?document.querySelector("#game").getBoundingClientRect():els.menuContent.getBoundingClientRect();
      const loc = point ? config.viewport(from.width,from.height).project(point.x,point.y) : {x:from.width/2,y:from.height/2};
      const x=from.left+loc.x,y=from.top+loc.y;
      img.style.cssText="position:fixed;z-index:30;pointer-events:none;width:22px;height:22px;left:0;top:0;opacity:0";
      img.getAnimations().forEach(a=>a.cancel());
      const dx=target.left-x,dy=target.top-y;
      img.animate(Array.from({length:13},(_,i)=>{const t=i/12;return {transform:"translate("+(x+dx*t)+"px,"+(y+dy*t-160*t*(1-t))+"px)",opacity:1-t*.6};}),{duration:440});
      els.coinBalance.animate([{transform:"scale(1)"},{transform:"scale(1.12)"},{transform:"scale(1)"}],{delay:350,duration:180});
    }
    function sellItem(itemId, amount) {
      const result = storage.sellBagItem(itemId, amount);
      if (result.sold > 0) {
        coinFlight();
        ui.showToast(`Sold ${result.sold} ${result.item.name} for ${result.coins} coins`, "");
      }
      ui.updateLoadoutDisplay();
      renderCurrentMenu();
    }

    function refreshStages() {
      const progress = storage.stageProgress();
      for (const button of stageButtons) {
        const id = Number(button.dataset.stage), stage = config.stages[id-1];
        button.disabled = id > progress.unlockedStage;
        const stars = progress.stageStars[id-1];
        button.dataset.marker = button.disabled ? "🔒" : String(id);
        button.textContent = stage.label + (stars ? " " + "★".repeat(stars) : "");
        button.setAttribute("aria-label", "Stage " + id + ", " + stage.label +
          (button.disabled ? ", locked. Clear Stage " + (id-1) : stars ? ", " + stars + " stars" : ", available"));
        button.title = button.disabled ? "Clear Stage " + (id-1) + " to unlock" : stage.waves.length + " waves · $" + stage.fine + " fine";
        button.classList.toggle("active", game.stage === id);
        button.setAttribute("aria-pressed", String(game.stage === id));
      }
    }
    function selectStage(id) {
      if (game.running || id < 1 || id > storage.stageProgress().unlockedStage) return;
      game.stage = id;
      setDifficulty("normal");
    }
    function setDifficulty(difficulty) {
      if (!config.difficulties[difficulty] || game.running) return;
      game.difficulty = difficulty;
      refreshStages();
      game.timeLeft = stateApi.getDifficulty().duration;
      game.score = 0;
      game.combo = 0;
      if (modes.hunting) modes.hunting.resetFlocksForIdle();
      ui.renderLeaderboard();
      ui.renderPanelsForView();
      ui.updateHud();
      ui.draw();
      if (modes.pk) modes.pk.sendLobbyState(true);
    }

    function setGender(gender) {
      if (!config.genderOptions[gender]) return;
      if (pk.connected && (pk.ready || pk.countdownActive)) modes.pk?.cancelReadyForGearChange?.();
      game.gender = gender;
      storage.setItem(config.storageKeys.gender, gender);
      ui.updateLoadoutDisplay();
      if (pk.connected) {
        modes.pk?.syncLobbyGear?.();
        ui.renderOpponent();
      }
      renderCurrentMenu();
      ui.draw();
    }

    function setAvatar(avatar) {
      if (!config.avatarOptions[avatar]) return;
      if (pk.connected && (pk.ready || pk.countdownActive)) modes.pk?.cancelReadyForGearChange?.();
      game.avatar = avatar;
      storage.setItem(config.storageKeys.avatar, avatar);
      ui.updateLoadoutDisplay();
      if (pk.connected) {
        modes.pk?.syncLobbyGear?.();
        ui.renderOpponent();
      }
      renderCurrentMenu();
      ui.draw();
    }

    function setSkin(skin) {
      if (!config.skinOptions[skin]) return;
      if (pk.connected && (pk.ready || pk.countdownActive)) modes.pk?.cancelReadyForGearChange?.();
      game.skin = skin;
      storage.setItem(config.storageKeys.skin, skin);
      ui.updateLoadoutDisplay();
      if (pk.connected) {
        modes.pk?.syncLobbyGear?.();
        ui.renderOpponent();
      }
      renderCurrentMenu();
      ui.draw();
    }

    function updateAudioControls() {
      const panel = els.menuContent.querySelector("[data-sound-mixer]");
      if (!panel) return;
      const mute = panel.querySelector("[data-mixer-mute]");
      mute.textContent = game.muted ? "Unmute all" : "Mute all";
      mute.setAttribute("aria-pressed", String(game.muted));
      for (const slider of panel.querySelectorAll("[data-volume]")) {
        const key = slider.dataset.volume;
        const percent = Math.round(game[key + "Volume"] * 100);
        slider.value = percent;
        slider.setAttribute("aria-valuetext", percent + "%");
        panel.querySelector('[data-level="' + key + '"]').value = percent + "%";
      }
      panel.querySelector("[data-setting=music]").checked = game.musicEnabled;
      panel.querySelector("[data-setting=hitSound]").checked = game.hitSoundEnabled;
      panel.querySelector("[data-preview-hit]").disabled = game.muted || !game.hitSoundEnabled || !game.sfxVolume;
    }

    function setMusicEnabled(enabled) {
      game.musicEnabled = enabled;
      storage.setItem(config.storageKeys.music, enabled ? "true" : "false");
      if (enabled) audio.startMusic();
      if (!enabled) audio.stopMusic();
    }

    function setHitSoundEnabled(enabled) {
      game.hitSoundEnabled = enabled;
      storage.setItem(config.storageKeys.hitSound, enabled ? "true" : "false");
    }

    // ---------- Menus ----------
    function action(label, key, value, disabled = false, className = "") {
      const button = ui.element("button", className, label);
      button.type = "button";
      button.dataset[key] = value;
      button.disabled = disabled;
      return button;
    }

    const maxDamage = Math.max(...config.weaponCatalog.map(w => w.damage));
    const maxAmmo = Math.max(...config.weaponCatalog.map(w => w.magazine));
    const fastestReload = Math.min(...config.weaponCatalog.map(w => w.reloadSec));

    function statBar(label, value, fraction) {
      const meter = ui.element("progress", "");
      meter.max = 1;
      meter.value = fraction;
      meter.setAttribute("aria-label", label + " " + value);
      return ui.element("div", "weapon-stat", ui.element("span", "", label), meter, ui.element("strong", "", value));
    }

    function weaponCard(weapon, shop = false) {
      const { element } = ui;
      const owned = storage.ownsWeapon(weapon.id);
      const equipped = game.weaponId === weapon.id;
      if (shop) {
        const affordable = !owned && storage.getCoins() >= weapon.price;
        const card = element("article", "weapon-card" + (equipped ? " equipped" : ""),
          element("div", "weapon-heading", root.BirdRush.art.picture(weapon.id),
            element("div", "", element("h3", "", weapon.name), element("small", "", weapon.role))),
          element("div", "weapon-stats",
            statBar("Damage", String(weapon.damage), weapon.damage / maxDamage),
            statBar("Ammo", String(weapon.magazine), weapon.magazine / maxAmmo),
            statBar("Reload", weapon.reloadSec.toFixed(2) + " s", fastestReload / weapon.reloadSec)),
          action(equipped ? "Equipped" : owned ? "Equip" : "Buy · " + weapon.price + " coins",
            owned ? "equip" : "buy", weapon.id, equipped || (!owned && !affordable)));
        card.toggleAttribute("data-affordable", affordable);
        return card;
      }
      const specs = `${weapon.magazine} shells | ${weapon.damage} damage | ${weapon.reloadSec.toFixed(2)}s reload`;
      return element("div", "weapon-card" + (equipped ? " equipped" : ""),
        element("div", "", root.BirdRush.art.picture(weapon.id), element("h3", "", weapon.name), element("p", "", specs + (owned ? " | Owned" : ` | ${weapon.price} coins`))),
        action(equipped ? "Equipped" : owned ? "Equip" : `Buy ${weapon.price}`, owned ? "equip" : "buy",
          weapon.id, equipped, owned && !equipped ? "" : "ghost-button"));
    }

    function itemCard(item, quantity, market) {
      const { element } = ui;
      if (market && item.type === "seed") {
        const price = item.buyPrice + (item.buyPrice === 1 ? " coin" : " coins");
        const card = element("div", "item-card", root.BirdRush.art.picture(item.itemId),
          element("div", "", element("h3", "", item.name), element("p", "", quantity + " in bag")),
          action("Buy · " + price, "buySeed", item.itemId, storage.getCoins() < item.buyPrice));
        card.dataset.seedPacket = "";
        return card;
      }
      const summary = item.type === "seed"
        ? "Farm supply · Plant in Farm Defense"
        : item.type === "buff"
          ? `Farm crop / Buff · ${item.sellPrice} coins each`
          : item.type === "bird"
            ? `Hunting loot · ${item.sellPrice} coins each`
            : `Farm crop · ${item.sellPrice} coins each`;
      const valueText = item.sellable ? "Total " + item.sellPrice * quantity : item.buyPrice + " coins each";
      const card = element("div", "item-card" + (quantity ? "" : " empty"),
        element("div", "", root.BirdRush.art.picture(item.itemId), element("h3", "", item.name), element("p", "", summary)),
        element("div", "item-value", element("strong", "", "x" + quantity),
          element("span", "", valueText)));
      if (market) {
        const disabled = !quantity || !item.sellable;
        card.append(element("div", "item-actions", action("Sell One", "sellOne", item.itemId, disabled),
          action("Sell stack", "sellAll", item.itemId, disabled, "ghost-button")));
      }
      return card;
    }

    function inventoryView(market) {
      const { element } = ui;
      const bag = storage.getHuntingBag();
      const value = storage.bagTotalValue(bag);
      const total = "Total value: " + value + " coins";
      ui.setText(els.menuEyebrow, market ? "Trading" : "Loot");
      ui.setText(els.menuTitle, market ? "Market" : "Hunting Bag");
      const summary = element("div", "bag-summary", element("strong", "", total));
      if (market) summary.append(action("Sell All · " + value + " coins", "sellBag", "", value === 0));
      summary.append(market ? action("Gun Shop", "openShop", "") : action("Go to Market", "openMarket", ""));
      const cards = items => element("div", "item-list", ...items.map(item => itemCard(item, bag[item.itemId] || 0, market)));
      if (market) {
        els.menuContent.replaceChildren(summary, element("h3", "", "Seeds"), cards(config.marketItems.filter(item => item.type === "seed")),
          element("h3", "", "Sell your harvest & loot"), cards(config.marketItems.filter(item => item.type !== "seed")));
      } else els.menuContent.replaceChildren(summary, cards(storage.getVisibleMarketItems(bag)));
    }

    const menuRenderers = {
      furniture() { journal("Furniture", "Cottage workshop"); modes.cottage.shop(els.menuContent); },
      friends() { journal("Friends", "Village post"); if (modes.friends) modes.friends.open(els.menuContent); },
      leaderboard() { journal("Leaderboard", "Field records"); },
      tasks() { journal("Daily Tasks", "Field journal"); ui.renderDailyReward(); ui.renderTasks(); },
      online() {
        journal(pk.connected ? "PK Waiting Lobby" : "Online PK / Ghost", pk.connected ? `Room ${pk.roomCode}` : "Multiplayer");
        ui.renderOpponent();
      },
      shop() {
        ui.setText(els.menuEyebrow, "Coins");
        ui.setText(els.menuTitle, "Gun Shop");
        els.menuContent.replaceChildren(ui.element("p", "helper-dark", "Compare your upgrades. A longer Reload bar means a faster reload."),
          ui.element("div", "weapon-list", ...config.weaponCatalog.map(weapon => weaponCard(weapon, true))));
      },
      bag() {
        ui.setText(els.menuEyebrow, "Inventory");
        ui.setText(els.menuTitle, "Weapon Backpack");
        els.menuContent.replaceChildren(ui.element("div", "weapon-list",
          ...storage.getOwnedWeaponIds().map(id => weaponCard(config.getWeapon(id)))));
      },
      "hunting-bag": () => inventoryView(false),
      market: () => inventoryView(true),
      achievements() {
        storage.saveSeenBadges(storage.getUnlockedAchievements());
        ui.renderAchievements();
        ui.setText(els.menuEyebrow, "Lifetime");
        ui.setText(els.menuTitle, "Career & Achievements");
        const stats = storage.getCareer();
        const accuracy = stats.shots ? Math.round(100 * stats.hits / stats.shots) : 0;
        const fields = [["Shots", stats.shots], ["Hits", stats.hits], ["Accuracy", accuracy + "%"],
          ["Best combo", stats.bestCombo], ["Birds down", stats.kills], ["Harvests", stats.harvests], ["PK wins", stats.pkWins]];
        els.menuContent.replaceChildren(ui.element("dl", "career-grid", ...fields.map(([label, value]) =>
          ui.element("div", "", ui.element("dt", "", label), ui.element("dd", "", String(value))))),
          ui.element("div", "achievement-list", ...ui.achievementCards()));
      },
      appearance() {
        function choices(title, catalog, key, classes) {
          const buttons = Object.entries(catalog).map(([id, item]) => {
            const skin = key === "skin";
            const button = action(skin ? "" : item.label, key, id, false,
              (skin ? "skin-button" : "choice-button") + (game[key] === id ? " active" : ""));
            button.prepend(root.BirdRush.art.picture(skin && id === "gold" ? "gold-swatch" : id));
            if (skin) button.setAttribute("aria-label", item.name);
            return button;
          });
          return ui.element("div", "setting-group", ui.element("span", "label", title), ui.element("div", classes, ...buttons));
        }
        ui.setText(els.menuEyebrow, "Style");
        ui.setText(els.menuTitle, "Appearance");
        const items = [];
        if (returnToLobby && pk.connected) {
          items.push(action("← Back to Waiting Lobby", "backToLobby", "", false, "ghost-button"));
        }
        items.push(
          choices("Gender", config.genderOptions, "gender", "choice-grid two"),
          choices("Character Color", config.avatarOptions, "avatar", "choice-grid"),
          choices("Weapon Color", config.skinOptions, "skin", "skin-picker menu-skin-picker"),
        );
        els.menuContent.replaceChildren(ui.element("div", "settings-list", ...items));
      },
      settings() {
        ui.setText(els.menuEyebrow, "Options");
        ui.setText(els.menuTitle, "Settings");
        els.menuContent.replaceChildren(els.settingsTemplate.content.cloneNode(true));
        updateAudioControls();
        els.menuContent.querySelector("[data-setting=screenShake]").checked = game.screenShakeEnabled;
        const importBtn = els.menuContent.querySelector("[data-import-save]");
        if (importBtn) {
          importBtn.disabled = game.running;
          if (game.running) importBtn.title = "Finish or quit the current round before importing a save.";
        }
        if (storage.hasStorageWarning()) {
          els.menuContent.querySelector(".settings-list").prepend(
            ui.element("p", "helper-dark", "Saving is unavailable in this browser window. Copy a save code to keep your progress."),
          );
        }
      },
    };

    function renderMenu(name) {
      const renderFn = menuRenderers[name];
      if (!renderFn) return;
      const changed = els.menuOverlay.dataset.menu !== name;
      const target = name === "online" ? roomLobby : roomHome;
      if (roomRow.parentElement !== target) target.append(roomRow);
      for (const pane of panes) pane.hidden = pane.dataset.pane !== name;
      renderFn();
      if (changed) els.menuContent.parentElement.scrollTop = 0;
      els.menuOverlay.dataset.menu = name;
      ui.updateLoadoutDisplay();
    }

    function renderCurrentMenu() {
      if (els.menuOverlay.classList.contains("hidden")) return;
      renderMenu(els.menuOverlay.dataset.menu);
    }

    function openMenu(name, opener) {
      if (name !== "appearance") returnToLobby = false;
      const opening = els.menuOverlay.classList.contains("hidden");
      if (opening) {
        lastMenuOpener = opener || document.querySelector('.dock [data-open="online"]');
        if (game.running && !game.paused && (game.activeMode === "hunting" || game.activeMode === "farm")) {
          game.paused = true;
          pausedByMenu = true;
          audio.stopMusic();
          ui.updateHud();
          ui.draw();
        }
      }
      if (name === "online" && !game.running && modes.cottage?.scene() === "home") modes.cottage.outings();
      if (name === "online" && game.selectedMode !== "pk") ui.setMode("pk");
      backgroundInert(true);
      els.menuOverlay.classList.remove("hidden");
      renderMenu(name);
      els.menuCloseButton.focus();
    }

    function openLobby() {
      if (els.menuOverlay.classList.contains("hidden") || els.menuOverlay.dataset.menu !== "online") {
        openMenu("online");
      } else {
        renderMenu("online");
      }
    }

    function openLobbyAppearance() {
      if (!pk.connected || pk.ready || pk.countdownActive) return;
      returnToLobby = true;
      renderMenu("appearance");
      els.menuCloseButton.focus();
    }

    function closeMenu() {
      if (els.menuOverlay.classList.contains("hidden")) return;
      if (document.activeElement === els.playerNameInput) {
        game.playerName = ui.getPlayerName();
        storage.setItem(config.storageKeys.playerName, game.playerName);
        if (modes.pk) {
          if (pk.connected) modes.pk.syncLobbyGear();
          else modes.pk.sendLobbyState(true);
        }
      }
      if (returnToLobby && pk.connected && els.menuOverlay.dataset.menu === "appearance") {
        returnToLobby = false;
        renderMenu("online");
        els.menuCloseButton.focus();
        return;
      }
      returnToLobby = false;
      els.menuOverlay.classList.add("hidden");
      roomHome.append(roomRow);
      backgroundInert(false);
      if (pausedByMenu) {
        pausedByMenu = false;
        if (game.running && game.paused && (game.activeMode === "hunting" || game.activeMode === "farm")) {
          game.paused = false;
          if (game.musicEnabled) audio.startMusic();
          ui.updateHud();
          ui.draw();
        }
      }
      if (lastMenuOpener && typeof lastMenuOpener.focus === "function") lastMenuOpener.focus();
      lastMenuOpener = null;
    }

    function showTutorialIfNeeded() {
      if (storage.getItem(config.storageKeys.tutorialSeen) === "true") return;
      backgroundInert(true);
      els.tutorialOverlay.classList.remove("hidden");
      els.tutorialCloseButton.focus();
    }

    function closeTutorial() {
      storage.setItem(config.storageKeys.tutorialSeen, "true");
      els.tutorialOverlay.classList.add("hidden");
      backgroundInert(false);
      if (!els.challengeInvite.hidden) openMenu("online");
      else els.startButton.focus();
    }

    function restoreSettings() {
      const keys = config.storageKeys;
      els.playerNameInput.value = (storage.getItem(keys.playerName) || "").slice(0, 14);
      game.playerName = ui.getPlayerName();
      game.muted = storage.getItem(keys.audioMuted) === "true";
      for (const [prop, storageKey] of [["bgmVolume", keys.bgmVolume], ["sfxVolume", keys.sfxVolume]]) {
        const saved = storage.getItem(storageKey);
        game[prop] = saved == null ? 0.75 : Math.min(1, Math.max(0, Number(saved) / 100)) || 0;
      }
      if (typeof ui.syncMuteButton === "function") ui.syncMuteButton();
      const savedHit = storage.getItem(keys.hitSound);
      const legacySound = storage.getItem(keys.soundLegacy);
      setMusicEnabled(storage.getItem(keys.music) !== "false");
      game.screenShakeEnabled = storage.getItem(keys.screenShake) !== "false";
      setHitSoundEnabled(savedHit === null ? legacySound !== "false" : savedHit !== "false");
      setGender(storage.getItem(keys.gender) || "male");
      setAvatar(storage.getItem(keys.avatar) || "classic");
      setSkin(storage.getItem(keys.skin) || "coral");
      const savedWeapon = storage.getItem(keys.equippedWeapon) || "starter-2";
      equipWeapon(storage.ownsWeapon(savedWeapon) ? savedWeapon : "starter-2");
      selectStage(storage.stageProgress().unlockedStage);
      audio.sync();
    }

    return {
      equipWeapon,
      buyWeapon,
      coinFlight, sellItem,
      selectStage, refreshStages, setDifficulty,
      setGender,
      setAvatar,
      setSkin,
      updateAudioControls,
      setMusicEnabled,
      setHitSoundEnabled,
      renderMenu,
      renderCurrentMenu,
      openMenu,
      openLobby,
      openLobbyAppearance,
      closeMenu,
      showTutorialIfNeeded,
      closeTutorial,
      restoreSettings,
    };
  }

  root.BirdRush.createMenus = createMenus;
})(globalThis);
