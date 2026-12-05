(function (root) {
  function createChallengeUi(context, ui) {
    const { els, game, pk, modes, config, stateApi } = context;
    const protocol = root.BirdRush.challenge;
    let invite = null;
    let recording = null;
    let mode = "";
    let elapsed = 0;
    let completed = null;
    let lastGhostScore = 0;

    function readChallenge(search) {
      try {
        invite = protocol.fromSearch(search);
        if (!invite) return;
        if (location.href.length > 2048) throw new Error("Link too long");
        ui.setText(els.challengeBrief, `${invite.name} challenges you to ${invite.mode} (${invite.difficulty}). Beat ${invite.score} in ${invite.seconds}s. Farm buffs disabled.`);
        els.challengeInvite.hidden = false;
        document.querySelector('.dock [data-open="online"]').setAttribute("data-notice", "");
        if (els.tutorialOverlay.classList.contains("hidden")) ui.openMenu("online");
      } catch {
        invite = null;
        els.challengeInvite.hidden = true;
        ui.showToast("This challenge link is invalid or damaged.", "");
      }
    }

    function clearChallengeView() {
      recording = null;
      completed = null;
      game.ghost = null;
      els.ghostStatus.hidden = true;
      els.challengeResult.hidden = true;
      els.challengeInvite.hidden = !invite;
      els.challengeFallback.hidden = true;
    }

    function startGhost() {
      if (!invite || game.running) return;
      document.querySelector('.dock [data-open="online"]').removeAttribute("data-notice");
      modes.pk.leavePkRoom();
      ui.setMode(invite.mode);
      if (invite.mode === "hunting") {
        ui.setDifficulty(config.difficulties[invite.difficulty] ? invite.difficulty : "normal");
        modes.hunting.startHunting(invite);
      } else {
        modes.pk.startPkMatch({ ghost: invite, duration: invite.seconds,
          players: { player1: ui.getPlayerName(), player2: invite.name } });
      }
    }

    function beginChallengeRun() {
      mode = game.activeMode;
      elapsed = 0;
      completed = null;
      lastGhostScore = 0;
      recording = mode === "hunting" || mode === "pk"
        ? protocol.recorder(mode, mode === "pk" ? "standard" : game.ghost?.difficulty || "stage-" + game.stage) : null;
      els.challengeInvite.hidden = true;
      els.challengeResult.hidden = true;
      els.challengeFallback.hidden = true;
      els.ghostStatus.hidden = !game.ghost;
      renderGhostScores();
    }

    function localScore() {
      return Math.max(0, mode === "pk" ? pk.match.scores[pk.role] || 0 : game.score);
    }

    function renderGhostScores() {
      const ghost = game.ghost;
      if (!ghost) return false;
      const own = completed ? completed.score : localScore();
      const other = completed ? ghost.score : protocol.scoreAt(ghost, elapsed);
      const diff = own - other;
      const gap = diff > 0 ? "Ahead +" + diff : diff < 0 ? "Behind " + diff : "Tied";
      const remaining = completed ? 0 : Math.max(0, Math.ceil(ghost.seconds - elapsed));
      ui.setText(els.time, remaining);
      ui.setText(els.score, own);
      ui.setText(els.pkPlayerOneName, mode === "pk" ? pk.match.players.player1 : game.playerName);
      ui.setText(els.pkPlayerTwoName, ghost.name);
      ui.setText(els.pkPlayerOneScore, own);
      ui.setText(els.pkPlayerTwoScore, other);
      if (els.pkFrenzyPill) {
        const activeRush = mode === "pk" ? Boolean(pk.match.active && pk.match.frenzy) : game.rushLeft > 0;
        els.pkFrenzyPill.hidden = !activeRush;
        if (activeRush) ui.setText(els.pkFrenzyPill, mode === "pk" ? "×2 FRENZY" : "RUSH ×2");
      }
      ui.setText(els.ghostStatus, `Ghost ${other} · ${gap} · ${remaining}s`);
      return true;
    }

    function advanceChallenge(dt) {
      if (!recording) return;
      const limit = game.ghost?.seconds || (mode === "pk" ? pk.match.duration : stateApi.getDifficulty().duration);
      elapsed = recording.tick(Math.min(dt, Math.max(0, limit - elapsed)), localScore());
      if (!game.ghost) return;
      if (mode === "pk") {
        const nextScore = protocol.scoreAt(game.ghost, elapsed);
        pk.match.scores.player2 = nextScore;
        const target = pk.match.birds.find((b) => b.alive && b.type !== "protected" && b.x > 40 && b.x < 680);
        if (nextScore > lastGhostScore) {
          lastGhostScore = nextScore;
          Object.assign(pk.match.rivalAim, {
            x: target ? 720 - target.x : 360 + Math.sin(elapsed * 2.1) * 140,
            y: target ? target.y : 165 + Math.cos(elapsed * 1.7) * 55,
            flash: 0.14,
          });
        } else if (target) {
          pk.match.rivalAim.x = 720 - target.x;
          pk.match.rivalAim.y = target.y;
        }
      }
      renderGhostScores();
      if (mode === "hunting" && elapsed >= limit) modes.hunting.endHunting("challenge");
    }

    function penalizeChallenge(seconds) {
      if (!recording || seconds <= 0) return;
      advanceChallenge(seconds);
    }

    function finishChallengeRun() {
      if (!recording) return;
      try {
        completed = recording.finish(ui.getPlayerName(), localScore());
      } catch {
        els.challengeResult.hidden = true;
        ui.showToast("This result cannot be shared as a challenge.", "");
        return;
      } finally {
        recording = null;
      }
      els.challengeName.value = completed.name;
      els.challengeResult.hidden = false;
      els.challengeResult.open = Boolean(game.ghost);
      els.ghostStatus.hidden = true;
      els.replayChallenge.hidden = !game.ghost;
      ui.setText(els.shareChallenge, game.ghost ? "Send counter-challenge" : "Copy challenge link");
      if (!game.ghost) return;
      const ghost = game.ghost;
      const outcome = completed.score > ghost.score ? "Win" : completed.score < ghost.score ? "Loss" : "Draw";
      if (outcome !== "Draw") context.audio.playResult(outcome === "Win");
      ui.setText(els.overlayTitle, "Ghost challenge · " + outcome);
      ui.setText(els.overlayText, `You ${completed.score} · ${ghost.name} ${ghost.score}`);
      els.pkResultActions.classList.add("hidden");
      els.startButton.classList.add("hidden");
      renderGhostScores();
    }

    function challengeLink() {
      if (!completed) return "";
      const name = protocol.cleanName(els.challengeName.value);
      els.challengeName.value = name;
      return protocol.shareUrl({ ...completed, name }, location, root.BirdRush.config.clientVersion);
    }

    return { readChallenge, clearChallengeView, startGhost, beginChallengeRun, advanceChallenge,
      penalizeChallenge, finishChallengeRun, renderGhostScores, challengeLink };
  }

  root.BirdRush.createChallengeUi = createChallengeUi;
})(globalThis);
