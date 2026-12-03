(function (root) {
  function createFlow(context, ui) {
    const { config, stateApi, storage, modes, els, modeButtons, game, pk, farm } = context;
    const DEFAULT_TITLE = "Bird Rush";
    const DEFAULT_TEXT = "Pick a mode, tune your hunter, and clear every flying flock.";


    // ---------- Overlay / mode flow ----------
    function updateStartButtonLabel() {
      const mode = game.selectedMode;
      ui.setText(
        els.startButton,
        mode === "pk" ? (pk.ready ? "Cancel Ready" : "Ready for PK") : mode === "farm" ? "Start Farm" : "Start",
      );
    }

    function setReadyButtonLabel(ready) {
      ui.setText(els.readyPkButton, ready ? "Cancel" : "Ready");
      updateStartButtonLabel();
    }

    function resetOverlayToMenu() {
      ui.clearChallengeView();
      ui.setText(els.overlayTitle, DEFAULT_TITLE);
      ui.setText(els.overlayText, DEFAULT_TEXT);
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
      if (mode !== "pk" && (pk.connectTimer !== null || pk.connectionFailed)) modes.pk.leavePkRoom();
      if (mode !== "pk" && (pk.botDifficulty || pk.countdownActive)) {
        modes.pk.cancelPkCountdown("Countdown canceled.", true);
        pk.botDifficulty = null;
        pk.ready = false;
        modes.pk.sendLobbyState(true);
      }
      game.selectedMode = mode;
      document.querySelectorAll("[data-for]").forEach(el => { el.hidden = el.dataset.for !== mode; });
      modeButtons.forEach((button) => button.classList.toggle("active", button.dataset.mode === mode));
      if (farm.phase === "ended") stateApi.resetFarm();
      if (!pk.match.active && pk.match.phase !== "idle") stateApi.resetPkMatch(pk.match.players);
      game.viewMode = mode;
      resetOverlayToMenu();
      updateStartButtonLabel();
      const status = defaultStatusFor(mode);
      if (status) ui.setPkStatus(status);
      ui.renderPanelsForView();
      ui.updateHud();
      ui.draw();
    }

    function enterPlayView() {
      ui.closeMenu();
      ui.beginChallengeRun();
      els.overlay.classList.add("hidden");
      els.resultPanel.classList.add("hidden");
      els.pkResultActions.classList.add("hidden");
      els.startButton.classList.remove("hidden");
      ui.updateHud();
      ui.renderPanelsForView();
    }

    function backToMenu() {
      if (!pk.match.active) stateApi.resetPkMatch(pk.match.players);
      if (farm.phase === "ended") stateApi.resetFarm();
      game.viewMode = game.selectedMode;
      resetOverlayToMenu();
      updateStartButtonLabel();
      els.overlay.classList.remove("hidden");
      ui.renderPanelsForView();
      ui.updateHud({ refreshTasks: true, refreshLoadout: true });
      ui.renderOpponent();
      ui.draw();
    }

    function showPkLobbyWaiting() {
      backToMenu();
      ui.setPkStatus("Ready for a rematch. Waiting for opponent...");
    }

    function showHuntingResults(rank, reason) {
      const flocks = stateApi.getFlocks();
      const totalShots = game.runHits + game.runMisses;
      const accuracy = totalShots > 0 ? Math.round((game.runHits / totalShots) * 100) : 0;
      const lootText = storage.formatLootList(game.lootEarnedThisRun, "No birds collected");
      ui.setText(els.resultPlayer, game.playerName);
      ui.setText(els.resultScore, game.score);
      ui.setText(els.resultBosses, `${game.flocksDefeated} / ${flocks.length}`);
      ui.setText(els.resultCombo, `x${game.bestCombo}`);
      ui.setText(els.resultTime, game.clearTime ? ui.formatTime(game.clearTime) : "Not cleared");
      ui.setText(els.resultDifficulty, stateApi.getDifficulty().label);
      ui.setText(els.resultCoins, `+${game.taskRewardCoins}`);
      ui.setText(els.resultAccuracy, `${accuracy}%`);
      ui.setText(els.resultLoot, lootText);

      if (!game.ghost && reason !== "quit") context.audio.playResult(reason === "cleared" || (rank === 1 && game.score > 0));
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
        ? `${game.playerName}, you cleared every flock in ${ui.formatTime(game.clearTime)}.`
        : reason === "quit"
          ? `${game.playerName}, you quit with ${game.score} points.`
          : `${game.playerName}, final score ${game.score}.`;

      ui.setText(els.overlayTitle, title);
      ui.setText(els.overlayText, `${lead} Loot added to Hunting Bag. ${rankText}`);
      els.resultPanel.classList.remove("hidden");
      els.pkResultActions.classList.add("hidden");
      els.startButton.classList.remove("hidden");
      ui.setText(els.startButton, "Play Again");
      els.overlay.classList.remove("hidden");
      els.overlay.scrollTop = 0;
      ui.finishChallengeRun();
    }

    function showFarmResults(reason) {
      const totalShots = farm.runHits + farm.runMisses;
      const accuracy = totalShots > 0 ? Math.round((farm.runHits / totalShots) * 100) : 0;
      if (reason !== "quit") context.audio.playResult(Object.values(farm.harvest).some(count => count > 0));
      const harvest = storage.formatLootList(farm.harvest, "No crops");
      els.resultPanel.classList.add("hidden");
      els.pkResultActions.classList.remove("hidden");
      els.startButton.classList.add("hidden");
      ui.setText(els.restartPkButton, "Play Again");
      ui.setText(els.overlayTitle, reason === "quit" ? "Farm Run Ended" : "Farm Defense Complete");
      ui.setText(
        els.overlayText,
        `Harvested: ${harvest}. ` +
          `Lost crops ${farm.lostCrops}, birds defeated ${farm.birdsDefeated}, best combo x${farm.bestCombo}, accuracy ${accuracy}%.`,
      );
      els.overlay.classList.remove("hidden");
      els.overlay.scrollTop = 0;
      ui.setPkStatus("Farm harvest was added to Bag. Open Market to sell crops.");
    }

    function showPkResults() {
      if (!game.ghost && pk.match.winner && pk.match.winner !== "Draw") {
        const ownWin = pk.role === "player1" ? "Player 1 Wins" : "Player 2 Wins";
        context.audio.playResult(pk.match.winner === ownWin || pk.match.winner === "Opponent Disconnected" ||
          pk.match.winner === ui.getPlayerName() + " Wins (Opponent Left)");
      }
      const stats = pk.match.stats;
      const p1 = pk.match.scores.player1 || 0;
      const p2 = pk.match.scores.player2 || 0;
      const n1 = ui.safeName(pk.match.players.player1, "Player 1");
      const n2 = ui.safeName(pk.match.players.player2, "Player 2");
      els.resultPanel.classList.add("hidden");
      els.startButton.classList.add("hidden");
      els.pkResultActions.classList.remove("hidden");
      ui.setText(els.restartPkButton, pk.connected || pk.botDifficulty ? "Rematch" : "Back to Lobby");
      ui.setText(els.overlayTitle, pk.match.winner || "Draw");
      ui.setText(
        els.overlayText,
        `${n1}: ${p1} | ${n2}: ${p2}. Normal birds ${stats.normal.player1 + stats.normal.player2}, ` +
          `golden birds ${stats.golden.player1 + stats.golden.player2}, bomb birds ${stats.bomb.player1 + stats.bomb.player2}.`,
      );
      els.overlay.classList.remove("hidden");
      els.overlay.scrollTop = 0;
      ui.updatePkPanel();
      ui.finishChallengeRun();
    }

    return {
      setReadyButtonLabel,
      setMode,
      enterPlayView,
      backToMenu,
      showPkLobbyWaiting,
      showHuntingResults,
      showFarmResults,
      showPkResults,
    };
  }

  root.BirdRush.createFlow = createFlow;
})(globalThis);
