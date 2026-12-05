(function (root) {
  function createProgress(context, ui) {
    const { config, stateApi, storage, els, game, dailyTasks } = context;

    let lastTaskSignature = "";

    // ---------- Leaderboard / achievements / daily ----------
    function renderLeaderboard() {
      const entries = storage.allHuntEntries();
      ui.setText(els.leaderboardTitle, "Woodland Leaderboard");
      els.leaderboardList.replaceChildren();

      if (entries.length === 0) {
        const empty = document.createElement("li");
        empty.className = "empty-rank";
        empty.textContent = "No scores yet";
        els.leaderboardList.appendChild(empty);
      } else {
        entries.forEach((entry, index) => {
          const item = document.createElement("li");
          const left = document.createElement("span");
          const name = document.createElement("strong");
          name.textContent = ui.safeName(entry.name, "Player");
          left.append("#"+(index+1)+"  ",name);
          item.append(left,ui.element("strong","",String(entry.score || 0)));
          els.leaderboardList.appendChild(item);
        });
      }
      ui.setText(els.best, storage.bestHunt());
    }

    function achievementCards() {
      const unlocked = new Set(storage.getUnlockedAchievements());
      const career = storage.getCareer();
      return config.achievements.map(badge => {
        const earned = unlocked.has(badge.id);
        const progress = badge.stat ? ` · ${Math.min(career[badge.stat], badge.goal)}/${badge.goal}` : "";
        const item = ui.element("button", "achievement-item " + (earned ? "unlocked" : "locked"),
          root.BirdRush.art.picture(badge.id),
          ui.element("strong", "", (earned ? "✓ " : "◇ ") + badge.title),
          ui.element("span", "", badge.description + progress));
        item.type = "button";
        item.setAttribute("aria-label", badge.title + ". " + badge.description);
        return item;
      });
    }

    function renderAchievements() {
      const seen = new Set(storage.getSeenBadges());
      const hasNew = storage.getUnlockedAchievements().some(id => !seen.has(id));
      els.openAchievementsButton.toggleAttribute("data-notice", hasNew);
    }

    function unlockAchievement(id) {
      const achievement = config.achievements.find((item) => item.id === id);
      if (!achievement) return;
      const unlocked = new Set(storage.getUnlockedAchievements());
      if (unlocked.has(id)) return;
      unlocked.add(id);
      storage.saveUnlockedAchievements([...unlocked]);
      renderAchievements();
      ui.renderCurrentMenu();
      context.audio.playSound("achievement");
      ui.showToast(achievement.title);
    }

    function checkRunAchievements(reason) {
      if (game.runHits >= 20) unlockAchievement("sharpshooter");
      if (game.bestCombo >= 10) unlockAchievement("combo-10");
      if (reason === "cleared" && !game.ghost) {
        if (!game.protectedHits) unlockAchievement("easy-clear");
        if (game.stage === 3) unlockAchievement("normal-clear");
        if (game.stage === 5) unlockAchievement("hard-clear");
      }
    }

    function taskProgress(task) {
      return Math.min(task.target, Math.max(0, task.progress()));
    }

    function renderTasks() {
      const completed = new Set(storage.getDailyState().completedTasks);
      const signature = dailyTasks.map((t) => `${t.id}:${taskProgress(t)}:${completed.has(t.id)}`).join("|");
      if (signature === lastTaskSignature) return;
      lastTaskSignature = signature;
      els.taskList.replaceChildren(...dailyTasks.map(task => {
        const progress = taskProgress(task);
        const claimed = completed.has(task.id);
        const ready = !claimed && progress >= task.target;
        const meter=ui.element("progress","");meter.max=task.target;meter.value=progress;
        const reward = ui.element("button", "ghost-button", claimed ? "✓" : ready ? "Claim" : "◉ " + task.reward);
        reward.type = "button";
        reward.disabled = !ready;
        reward.setAttribute("aria-label", task.title + " · " + task.reward + " coins");
        reward.onclick = () => { game.taskRewardCoins += claimCompletedTasks(task.id); };
        return ui.element("div", "task-item " + (claimed ? "done" : ready ? "ready" : ""),
          ui.element("div", "", root.BirdRush.art.picture(task.id), ui.element("strong", "", task.title), meter),
          ui.element("div", "task-progress", ui.element("span", "", claimed ? "Done" : `${progress} / ${task.target}`),
            reward));
      }));
    }

    function claimCompletedTasks(onlyId) {
      const state = storage.getDailyState();
      const completed = new Set(state.completedTasks);
      let earned = 0;
      dailyTasks.forEach((task) => {
        if ((onlyId && task.id !== onlyId) || completed.has(task.id) || taskProgress(task) < task.target) return;
        completed.add(task.id);
        earned += task.reward;
      });
      if (earned > 0) {
        state.completedTasks = [...completed];
        storage.saveDailyState(state);
        storage.addCoins(earned);
        ui.showToast(`Daily tasks +${earned} coins`, "");
      }
      lastTaskSignature = "";
      renderTasks();
      ui.updateLoadoutDisplay();
      return earned;
    }

    function renderDailyReward() {
      const state = storage.getDailyState();
      els.claimDailyButton.disabled = state.rewardClaimed;
      document.querySelector('[data-open="tasks"]').toggleAttribute("data-notice", !state.rewardClaimed);
      ui.setText(els.claimDailyButton, state.rewardClaimed ? "Claimed" : `Claim +${config.dailyRewardCoins}`);
      ui.setText(
        els.dailyRewardText,
        state.rewardClaimed
          ? "Back tomorrow"
          : "",
      );
    }

    function claimDailyReward() {
      const result = storage.claimDailyBonus();
      if (!result.claimed) {
        ui.showToast("Daily bonus already claimed", "");
        return;
      }
      renderDailyReward();
      ui.updateLoadoutDisplay();
      ui.showToast(`Daily bonus +${result.coins} coins`, "");
    }

    return {
      renderLeaderboard,
      achievementCards,
      renderAchievements,
      unlockAchievement,
      checkRunAchievements,
      renderTasks,
      claimCompletedTasks,
      renderDailyReward,
      claimDailyReward,
    };
  }

  root.BirdRush.createProgress = createProgress;
})(globalThis);
