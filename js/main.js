(function (root) {
  const BR = root.BirdRush;
  const config = BR.config;
  const storage = BR.storage.defaultStorage;
  const stateApi = BR.stateFactory.createInitialState();
  const { game, pk, farm } = stateApi;
  const audio = BR.createAudioController(game, stateApi.weaponTier);
  const modes = {};
  const canvas = document.getElementById("game");

  const ui = BR.createUi({ config, stateApi, storage, audio, modes });

  const farmView = {
    cropProgress: (crop) => BR.farmModule.cropProgress(crop),
    farmPlotRects: () => BR.farmModule.computeFarmPlotRects(farm.plots),
  };
  modes.renderer = BR.createRenderer(canvas, stateApi, farmView);

  const pkProxy = {
    sendLobbyState: (force) => modes.pk && modes.pk.sendLobbyState(force),
  };

  // Fully tear down whatever mode was running or left over, so no stale state leaks across modes.
  function stopAllModes() {
    cancelAnimationFrame(game.animationId);
    game.animationId = null;
    audio.stopMusic();
    game.running = false;
    game.paused = false;
    game.activeMode = "idle";
    game.ghost = null;
    if (farm.active) modes.farm.save();
    if (farm.active || farm.phase !== "idle") stateApi.resetFarm();
    if (pk.match.active || pk.match.phase !== "idle") stateApi.resetPkMatch(pk.match.players);
    stateApi.resetSharedEffects();
  }

  // Frame-rate independent loop: every update receives dt in seconds, clamped so
  // background tabs / hitches can't teleport birds or fast-forward crops.
  function startLoop() {
    cancelAnimationFrame(game.animationId);
    game.lastFrameTime = performance.now();

    const frame = (now) => {
      if (!game.running) {
        modes.renderer.draw();
        return;
      }
      const dt = Math.min(0.05, Math.max(0, (now - game.lastFrameTime) / 1000));
      game.lastFrameTime = now;

      if (!game.paused) {
        if (!(game.activeMode === "hunting" && game.transition)) ui.advanceChallenge(dt);
        if (game.activeMode === "hunting") modes.hunting.updateHunting(dt);
        else if (game.activeMode === "farm") modes.farm.updateFarm(dt);
        else if (game.activeMode === "pk") modes.pk.updatePkMatch(dt);
      }

      audio.sync();
      modes.renderer.draw();
      if (game.running) game.animationId = requestAnimationFrame(frame);
    };

    game.animationId = requestAnimationFrame(frame);
  }

  modes.hunting = BR.huntingModule.createHuntingMode({
    stateApi, storage, audio, ui, pkApi: pkProxy, stopAllModes, startLoop,
  });
  modes.farm = BR.farmModule.createFarmMode({
    stateApi, storage, audio, ui, huntingApi: modes.hunting, account:()=>modes.account, stopAllModes, startLoop,
  });
  modes.pk = BR.pkModule.createPkMode({
    stateApi, storage, audio, ui, huntingApi: modes.hunting, stopAllModes, startLoop,
  });

  modes.account = BR.account.create({ storage, ui, game, pk, modes });
  modes.cottage = BR.cottage.create({ game, storage, ui, modes, audio });
  modes.friends = BR.friends.create({ modes, ui });
  stateApi.drawCottage = modes.cottage.draw;
  stateApi.invalidateCottage = modes.cottage.invalidate;
  ui.bindEvents();
  storage.setFailureHandler(() => {
    ui.showToast("Saving is unavailable in this browser window.", "");
  });
  storage.loadField();
  ui.restoreSettings();
  ui.initialRender();
  modes.renderer.resizeCanvas();
  const room = BR.pkModule.roomFromSearch(location.search);
  modes.cottage.home();
  if (room) {
    modes.cottage.outings();
    ui.setMode("pk");
    ui.setRoomInputValue(room);
  }
  ui.showTutorialIfNeeded();
  ui.readChallenge(location.search);

  modes.account.restore();
  BR.debug = { stateApi, modes, storage };
})(window);
