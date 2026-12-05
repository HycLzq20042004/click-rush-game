(function (root) {
  function createFlow(context, ui) {
    const { config, stateApi, storage, modes, els, modeButtons, game, pk } = context;
    const DEFAULT_TITLE = "Outings";

    // ---------- Overlay / mode flow ----------
    function updateStartButtonLabel() {
      const mode = game.selectedMode;
      const label = mode === "pk"
        ? pk.botDifficulty && pk.countdownActive
          ? `Cancel Bot (${pk.countdownRemaining || 3}s)`
          : pk.connected
            ? pk.countdownActive
              ? `Starting in ${pk.countdownRemaining || 3}s`
              : pk.ready ? "Waiting Lobby (Ready)" : "Open Waiting Lobby"
            : "Ready for PK"
        : mode === "farm" ? "Enter Farm" : "Start";
      ui.setText(els.startButton, label);
    }

    function setReadyButtonLabel(ready) {
      ui.setText(els.readyPkButton, ready ? "Cancel Ready" : "Ready");
      els.readyPkButton.classList.toggle("is-ready", Boolean(ready));
      updateStartButtonLabel();
    }

    function showSettlement(mode, cards) {
      els.overlay.dataset.result = mode;
      ui.refreshWallet();
      const income = els.overlay.querySelector("[data-round-income]");
      income.hidden = false;
      if (mode === "hunting") {
        const coins = game.flockCoins + game.comboCoins + game.taskRewardCoins + game.stageReward + game.conservation - game.fines;
        income.textContent = (coins >= 0 ? "+" : "") + coins + " coins (" + game.flockCoins + " flock · " +
          game.comboCoins + " combo · " + game.taskRewardCoins + " daily · " + game.stageReward + " first clear · " + game.conservation + " conservation · −" + game.fines + " fines) · Loot worth " +
          storage.bagTotalValue(game.lootEarnedThisRun) + " coins at Market";
      } else if (mode === "pk") {
        const paid = pk.match.earnings;
        income.textContent = "+" + paid + (paid === 1 ? " coin" : " coins") + " from confirmed kills · Loot paid directly";
      } else {
        income.hidden = true;
      }
      const summary = els.overlay.querySelector("[data-result-summary]");
      summary.replaceChildren(...cards.map(([label, value]) =>
        ui.element("div", "", ui.element("span", "", label), ui.element("strong", "", String(value)))));
      const illustration = els.overlay.querySelector("[data-result-art]");
      illustration.replaceChildren(root.BirdRush.art.picture(game.ghost ? "ghost" : mode));
      els.overlay.querySelector("[data-result-menu]").hidden = mode !== "hunting" && !game.ghost;
    }

    function resetOverlayToMenu() {
      delete els.overlay.dataset.result;
      ui.clearChallengeView();
      ui.setText(els.overlayTitle, DEFAULT_TITLE);
      ui.setText(els.overlayText, "");
      els.resultDetails.hidden = true;
      els.resultDetails.open = false;
      els.resultPanel.classList.add("hidden");
      els.pkResultActions.classList.add("hidden");
      els.startButton.classList.remove("hidden");
      els.overlay.scrollTop = 0;
    }

    function defaultStatusFor(mode) {
      if (pk.connected || pk.botDifficulty) return null;
      if (mode === "pk") return "Enter a room code, then both players press Ready.";
      if (mode === "farm") return null;
      return "Enter a room code to play online.";
    }

    function setMode(mode) {
      if (game.running) return;
      if (!["hunting", "pk", "farm"].includes(mode)) return;
      if (mode !== "pk" && (pk.connected || pk.connectTimer !== null || pk.connectionFailed)) modes.pk.leavePkRoom();
      if (mode !== "pk" && (pk.ready || pk.botDifficulty || pk.countdownActive)) {
        modes.pk.cancelPkCountdown("Countdown canceled.", true);
        pk.botDifficulty = null;
        pk.ready = false;
        setReadyButtonLabel(false);
        modes.pk.sendLobbyState(true);
      }
      game.selectedMode = mode;
      document.querySelectorAll("[data-for]").forEach(el => { el.hidden = el.dataset.for !== mode; });
      modeButtons.forEach(button => {
        const selected = button.dataset.mode === mode;
        button.classList.toggle("active", selected);
        button.setAttribute("aria-pressed", String(selected));
      });
      if (!pk.match.active && pk.match.phase !== "idle") stateApi.resetPkMatch(pk.match.players);
      game.viewMode = mode;
      resetOverlayToMenu();
      updateStartButtonLabel();
      const status = defaultStatusFor(mode);
      if (status) ui.setPkStatus(status);
      ui.updateLoadoutDisplay();
      ui.renderPanelsForView();
      ui.updateHud();
      ui.draw();
    }

    function enterPlayView() {
      modes.cottage.playing();
      delete els.overlay.dataset.result;
      ui.closeMenu();
      ui.beginChallengeRun();
      els.overlay.classList.add("hidden");
      els.resultDetails.hidden = true;
      els.resultDetails.open = false;
      els.resultPanel.classList.add("hidden");
      els.pkResultActions.classList.add("hidden");
      els.startButton.classList.remove("hidden");
      ui.updateHud();
      ui.renderPanelsForView();
    }

    function backToMenu() {
      if (!pk.match.active) stateApi.resetPkMatch(pk.match.players);
      game.viewMode = game.selectedMode;
      resetOverlayToMenu();
      updateStartButtonLabel();
      els.overlay.classList.remove("hidden");
      ui.renderPanelsForView();
      ui.updateHud({ refreshTasks: true, refreshLoadout: true });
      ui.renderOpponent();
      modes.cottage.home();
      ui.draw();
    }

    function returnHome() {
      if (pk.connected || pk.botDifficulty || pk.connectTimer !== null) modes.pk.leavePkRoom();
      backToMenu();
    }

    function showPkLobbyWaiting() {
      backToMenu();
      ui.openMenu("online");
      ui.setPkStatus("Back in Waiting Lobby. Swap gear or press Ready for a rematch.");
    }

    function showHuntingResults(rank, reason) {
      const flocks = stateApi.getFlocks();
      const totalShots = game.runHits + game.runMisses;
      const accuracy = totalShots > 0 ? Math.round((game.runHits / totalShots) * 100) : 0;
      const cards = game.ghost
        ? [["You", game.score], [game.ghost.name, game.ghost.score], ["Accuracy", `${accuracy}%`], ["Best combo", `×${game.bestCombo}`]]
        : [["Final score", game.score], ["Flocks", `${game.flocksDefeated} / ${flocks.length}`], ["Accuracy", `${accuracy}%`], ["Best combo", `×${game.bestCombo}`]];
      showSettlement("hunting", cards);
      const lootText = storage.formatLootList(game.lootEarnedThisRun, "No birds collected");
      ui.setText(els.resultPlayer, game.playerName);
      ui.setText(els.resultScore, game.score);
      ui.setText(els.resultBosses, `${game.flocksDefeated} / ${flocks.length}`);
      ui.setText(els.resultCombo, `x${game.bestCombo}`);
      ui.setText(els.resultTime, game.clearTime ? ui.formatTime(game.clearTime) : "Not cleared");
      ui.setText(els.resultDifficulty, stateApi.getDifficulty().label);
      ui.setText(els.resultCoins, String(game.taskRewardCoins + game.flockCoins + game.comboCoins + game.stageReward + game.conservation - game.fines));
      ui.setText(els.resultAccuracy, `${accuracy}%`);
      ui.setText(els.resultLoot, lootText);

      if (!game.ghost && reason !== "quit") context.audio.playResult(reason === "cleared" || (rank === 1 && game.score > 0));
      const rankText = reason === "quit"
        ? "Quit runs are not ranked."
        : rank > 0
          ? `Ranked #${rank} on the Woodland board.`
          : "Not in the top 5 this time.";
      const title = reason === "cleared"
        ? "Bird Rush Cleared"
        : reason === "quit"
          ? "Run Ended"
          : rank === 1 && game.score > 0
            ? "New Top Score"
            : "Time Up";
      const lead = game.clearTime
        ? `${game.playerName} cleared every flock in ${ui.formatTime(game.clearTime)} (${stateApi.getDifficulty().label}).`
        : reason === "quit"
          ? `${game.playerName} ended early on ${stateApi.getDifficulty().label}.`
          : `${game.playerName} finished ${stateApi.getDifficulty().label}.`;

      ui.setText(els.overlayTitle, title);
      ui.setText(els.overlayText, `${lead} ${rankText}${game.stars ? " · " + "★".repeat(game.stars) + " · First clear +" + game.stageReward + " · Conservation Bonus +" + game.conservation : ""}`);
      els.resultDetails.hidden = false;
      els.resultDetails.open = false;
      els.resultPanel.classList.remove("hidden");
      els.pkResultActions.classList.add("hidden");
      els.startButton.classList.remove("hidden");
      ui.setText(els.startButton, "Play Again");
      els.overlay.classList.remove("hidden");
      els.overlay.scrollTop = 0;
      ui.finishChallengeRun();
    }

    function showPkResults() {
      const winner = pk.match.winner;
      const draw = !winner || winner === "Draw";
      const won = winner === (pk.role === "player2" ? "Player 2 Wins" : "Player 1 Wins") ||
        winner === "Opponent Disconnected" || winner === ui.getPlayerName() + " Wins (Opponent Left)";
      if (!game.ghost && !draw) context.audio.playResult(won);
      const stats = pk.match.stats;
      const p1 = pk.match.scores.player1 || 0;
      const p2 = pk.match.scores.player2 || 0;
      const localFirst = pk.role !== "player2";
      const rivalName = game.ghost?.name || ui.safeName(pk.match.players[localFirst ? "player2" : "player1"], "Opponent");
      const shots = game.runHits + game.runMisses;
      showSettlement("pk", [["You", localFirst ? p1 : p2], [rivalName, game.ghost?.score ?? (localFirst ? p2 : p1)],
        ["Accuracy", shots ? Math.round(game.runHits * 100 / shots) + "%" : "—"],
        ["Best combo", "×" + game.bestCombo], ["Coins earned", "+" + pk.match.earnings]]);
      els.resultDetails.hidden = true;
      els.resultDetails.open = false;
      els.resultPanel.classList.add("hidden");
      els.startButton.classList.add("hidden");
      els.pkResultActions.classList.remove("hidden");
      ui.setText(els.restartPkButton, pk.connected || pk.botDifficulty ? "Rematch" : "Back to Lobby");
      ui.setText(els.overlayTitle, draw ? "Draw" : won ? "Victory" : "Defeat");
      ui.setText(
        els.overlayText,
        `${pk.match.finishNote}Normal birds ${stats.normal.player1 + stats.normal.player2}, ` +
          `golden birds ${stats.golden.player1 + stats.golden.player2}, protected birds ${stats.protected.player1 + stats.protected.player2}.`,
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
      returnHome,
      showPkLobbyWaiting,
      showHuntingResults,
      showPkResults,
    };
  }

  root.BirdRush.createFlow = createFlow;
})(globalThis);
