(function (root, factory) {
  const config =
    typeof module !== "undefined" && module.exports
      ? require("./config.js")
      : root.BirdRush.config;
  const exportsObj = factory(config);
  if (typeof module !== "undefined" && module.exports) {
    module.exports = exportsObj;
  }
  root.BirdRush = root.BirdRush || {};
  root.BirdRush.storage = exportsObj;
})(typeof globalThis !== "undefined" ? globalThis : window, function (config) {
  const { storageKeys, marketItems, getMarketItem, getWeapon, dailyRewardCoins } = config;

  function createStorageAdapter(backingStore) {
    const memory = new Map();

    function getNative() {
      if (backingStore) return backingStore;
      try {
        if (typeof localStorage !== "undefined") return localStorage;
      } catch {
        return null;
      }
      return null;
    }

    function getItem(key) {
      const native = getNative();
      if (native) {
        try {
          return native.getItem(key);
        } catch {
          // fall back to in-memory store
        }
      }
      return memory.has(key) ? memory.get(key) : null;
    }

    function setItem(key, value) {
      const stringVal = String(value);
      memory.set(key, stringVal);
      const native = getNative();
      if (native) {
        try {
          native.setItem(key, stringVal);
        } catch {
          // ignore storage quota/security errors
        }
      }
    }

    function removeItem(key) {
      memory.delete(key);
      const native = getNative();
      if (native) {
        try {
          native.removeItem(key);
        } catch {
          // ignore storage errors
        }
      }
    }

    function readJson(key, fallback, validator) {
      try {
        const raw = getItem(key);
        if (!raw) return fallback;
        const parsed = JSON.parse(raw);
        if (validator && !validator(parsed)) return fallback;
        return parsed;
      } catch {
        return fallback;
      }
    }

    function writeJson(key, value) {
      try {
        setItem(key, JSON.stringify(value));
      } catch {
        // ignore serialization errors
      }
    }

    function bestKey(difficulty) {
      return `${storageKeys.best}-${difficulty}`;
    }

    function leaderboardKey(difficulty) {
      return `${storageKeys.leaderboard}-${difficulty}`;
    }

    function sortLeaderboard(entries) {
      return [...entries].sort((a, b) => {
        const aCleared = Number.isFinite(a.clearTime);
        const bCleared = Number.isFinite(b.clearTime);
        if (aCleared && bCleared) {
          return a.clearTime - b.clearTime || (b.score || 0) - (a.score || 0);
        }
        if (aCleared !== bCleared) {
          return aCleared ? -1 : 1;
        }
        return (b.score || 0) - (a.score || 0);
      });
    }

    function getLeaderboard(difficulty) {
      const list = readJson(leaderboardKey(difficulty), [], Array.isArray);
      return list.filter((entry) => entry && typeof entry === "object");
    }

    function saveLeaderboard(difficulty, entries) {
      writeJson(leaderboardKey(difficulty), entries);
    }

    function addLeaderboardEntry(difficulty, entry) {
      const sorted = sortLeaderboard([...getLeaderboard(difficulty), entry]).slice(0, 5);
      saveLeaderboard(difficulty, sorted);
      const idx = sorted.findIndex((item) => item === entry);
      return idx >= 0 ? idx + 1 : 0;
    }

    function getBestScore(difficulty) {
      const scores = getLeaderboard(difficulty)
        .map((entry) => Number(entry.score) || 0)
        .filter(Number.isFinite);
      const rawBest = Number(getItem(bestKey(difficulty)) || 0);
      const storedBest = Number.isFinite(rawBest) ? rawBest : 0;
      return Math.max(storedBest, ...scores, 0);
    }

    function updateBestScoreIfHigher(difficulty, score) {
      const safeScore = Number.isFinite(score) ? Math.max(0, Math.floor(score)) : 0;
      if (safeScore > getBestScore(difficulty)) {
        setItem(bestKey(difficulty), String(safeScore));
      }
    }

    function clearLeaderboard(difficulty) {
      removeItem(leaderboardKey(difficulty));
      removeItem(bestKey(difficulty));
    }

    function getUnlockedAchievements() {
      const ids = readJson(storageKeys.achievements, [], Array.isArray);
      return ids.filter((id) => typeof id === "string");
    }

    function saveUnlockedAchievements(ids) {
      writeJson(storageKeys.achievements, [...new Set(ids)]);
    }

    function getCoins() {
      const parsed = Number(getItem(storageKeys.coins) || 0);
      return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 0;
    }

    function saveCoins(amount) {
      const safe = Number.isFinite(amount) ? Math.max(0, Math.floor(amount)) : 0;
      setItem(storageKeys.coins, String(safe));
      return safe;
    }

    function addCoins(amount) {
      const earned = Number.isFinite(amount) ? Math.max(0, Math.floor(amount)) : 0;
      if (earned === 0) return 0;
      saveCoins(getCoins() + earned);
      return earned;
    }

    function cleanBag(bag) {
      if (!bag || typeof bag !== "object" || Array.isArray(bag)) return {};
      const cleaned = {};
      Object.entries(bag).forEach(([itemId, quantity]) => {
        const qty = Math.max(0, Math.floor(Number(quantity) || 0));
        if (qty > 0) cleaned[itemId] = qty;
      });
      return cleaned;
    }

    function getHuntingBag() {
      return cleanBag(readJson(storageKeys.huntingBag, {}, (val) => val && typeof val === "object" && !Array.isArray(val)));
    }

    function saveHuntingBag(bag) {
      writeJson(storageKeys.huntingBag, cleanBag(bag));
    }

    function addLootToBag(loot) {
      const bag = getHuntingBag();
      Object.entries(loot || {}).forEach(([itemId, quantity]) => {
        const amount = Math.max(0, Math.floor(Number(quantity) || 0));
        if (amount <= 0) return;
        bag[itemId] = (bag[itemId] || 0) + amount;
      });
      saveHuntingBag(bag);
      return bag;
    }

    function bagTotalValue() {
      return Object.entries(getHuntingBag()).reduce((total, [itemId, quantity]) => {
        const item = getMarketItem(itemId);
        return total + (item?.sellable ? item.sellPrice * quantity : 0);
      }, 0);
    }

    function sellBagItem(itemId, amount) {
      const item = getMarketItem(itemId);
      if (!item || !item.sellable) return { sold: 0, coins: 0, item: null };

      const bag = getHuntingBag();
      const quantity = bag[itemId] || 0;
      const sold =
        amount === "all"
          ? quantity
          : Math.min(quantity, Math.max(1, Math.floor(Number(amount) || 1)));
      if (sold <= 0) return { sold: 0, coins: 0, item };

      bag[itemId] = Math.max(0, quantity - sold);
      saveHuntingBag(bag);
      const coins = sold * item.sellPrice;
      addCoins(coins);
      return { sold, coins, item };
    }

    function todayId(date = new Date()) {
      const month = String(date.getMonth() + 1).padStart(2, "0");
      const day = String(date.getDate()).padStart(2, "0");
      return `${date.getFullYear()}-${month}-${day}`;
    }

    function freshDailyState(date = new Date()) {
      return {
        date: todayId(date),
        rewardClaimed: false,
        completedTasks: [],
      };
    }

    function getDailyState(date = new Date()) {
      const today = todayId(date);
      const state = readJson(
        storageKeys.dailyState,
        null,
        (val) => val && typeof val === "object" && !Array.isArray(val),
      );
      if (!state || state.date !== today) return freshDailyState(date);
      return {
        date: state.date,
        rewardClaimed: Boolean(state.rewardClaimed),
        completedTasks: Array.isArray(state.completedTasks)
          ? state.completedTasks.filter((id) => typeof id === "string")
          : [],
      };
    }

    function saveDailyState(state) {
      writeJson(storageKeys.dailyState, state);
    }

    function claimDailyBonus(date = new Date()) {
      const state = getDailyState(date);
      if (state.rewardClaimed) {
        return { claimed: false, coins: 0 };
      }
      state.rewardClaimed = true;
      saveDailyState(state);
      addCoins(dailyRewardCoins);
      return { claimed: true, coins: dailyRewardCoins };
    }

    function getOwnedWeaponIds() {
      const saved = readJson(storageKeys.inventory, [], Array.isArray);
      const valid = saved.filter((id) => typeof id === "string" && getWeapon(id).id === id);
      return [...new Set(["starter-2", ...valid])];
    }

    function saveOwnedWeaponIds(ids) {
      writeJson(storageKeys.inventory, [...new Set(["starter-2", ...ids])]);
    }

    function ownsWeapon(id) {
      return getOwnedWeaponIds().includes(id);
    }

    function purchaseWeapon(id) {
      const weapon = getWeapon(id);
      if (ownsWeapon(weapon.id)) {
        return { status: "owned", weapon };
      }
      const coins = getCoins();
      if (coins < weapon.price) {
        return { status: "insufficient", weapon, shortfall: weapon.price - coins };
      }
      saveCoins(coins - weapon.price);
      saveOwnedWeaponIds([...getOwnedWeaponIds(), weapon.id]);
      return { status: "purchased", weapon };
    }

    function formatLootList(loot, emptyText = "No hunt loot") {
      const entries = Object.entries(loot || {}).filter(([, quantity]) => quantity > 0);
      if (entries.length === 0) return emptyText;
      return entries
        .map(([itemId, quantity]) => `${getMarketItem(itemId)?.name || itemId} x ${quantity}`)
        .join(", ");
    }

    function getVisibleMarketItems(bag = getHuntingBag()) {
      return marketItems.filter((item) => item.sellable || (bag[item.itemId] || 0) > 0);
    }

    function getCustomPkServer() {
      const saved = readJson(
        storageKeys.pkServer,
        null,
        (val) => val && typeof val === "object" && !Array.isArray(val),
      );
      if (!saved || typeof saved.url !== "string" || typeof saved.publishableKey !== "string") {
        return null;
      }
      const url = saved.url.trim();
      const publishableKey = saved.publishableKey.trim();
      if (!/^https:\/\/[^\s]+$/i.test(url) || !publishableKey) return null;
      return { url, publishableKey };
    }

    function saveCustomPkServer(url, publishableKey) {
      const cleanUrl = String(url || "").trim();
      const cleanKey = String(publishableKey || "").trim();
      if (!/^https:\/\/[^\s]+$/i.test(cleanUrl) || !cleanKey) {
        return { ok: false, error: "Enter a valid https:// Supabase URL and Publishable Key." };
      }
      writeJson(storageKeys.pkServer, { url: cleanUrl, publishableKey: cleanKey });
      return { ok: true, url: cleanUrl, publishableKey: cleanKey };
    }

    function clearCustomPkServer() {
      removeItem(storageKeys.pkServer);
    }

    return {
      getItem,
      setItem,
      removeItem,
      sortLeaderboard,
      getLeaderboard,
      saveLeaderboard,
      addLeaderboardEntry,
      getBestScore,
      updateBestScoreIfHigher,
      clearLeaderboard,
      getUnlockedAchievements,
      saveUnlockedAchievements,
      getCoins,
      saveCoins,
      addCoins,
      getHuntingBag,
      saveHuntingBag,
      addLootToBag,
      bagTotalValue,
      sellBagItem,
      todayId,
      getDailyState,
      saveDailyState,
      claimDailyBonus,
      getOwnedWeaponIds,
      saveOwnedWeaponIds,
      ownsWeapon,
      purchaseWeapon,
      formatLootList,
      getVisibleMarketItems,
      getCustomPkServer,
      saveCustomPkServer,
      clearCustomPkServer,
    };
  }

  return {
    createStorageAdapter,
    defaultStorage: createStorageAdapter(),
  };
});
