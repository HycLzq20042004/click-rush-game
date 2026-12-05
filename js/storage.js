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

  const difficulties = Object.keys(config.difficulties);
  const record = value => value !== null && typeof value === "object" && !Array.isArray(value);
  const uint = value => Number.isSafeInteger(value) && value >= 0 && value <= 1e12;
  const shortText = (value, max) => typeof value === "string" && value.length <= max;
  const oneOf = options => value => options.includes(value);
  const listOf = options => values => Array.isArray(values) && values.length <= options.length &&
    new Set(values).size === values.length && values.every(oneOf(options));
  const shape = (value, schema) => record(value) && Object.keys(value).length === Object.keys(schema).length &&
    Object.entries(schema).every(([key, check]) => Object.hasOwn(value, key) && check(value[key]));
  const achievementIds = config.achievements.map(a => a.id);
  const taskIds = ["hits-20", "combo-10", "flocks-2"];
  const weaponIds = config.weaponCatalog.map(w => w.id);
  const legacyKeyMap = {
    [storageKeys.audioMuted]: "audio-muted",
    [storageKeys.bgmVolume]: "volume-bgm",
    [storageKeys.sfxVolume]: "volume-sfx",
  };
  const volumeString = v => typeof v === "string" && /^\d{1,3}$/.test(v) && +v >= 0 && +v <= 100;
  const settingsBase = {
    playerName: ["", v => shortText(v, 14)], difficulty: ["normal", oneOf(difficulties)],
    gender: ["male", oneOf(Object.keys(config.genderOptions))], avatar: ["classic", oneOf(Object.keys(config.avatarOptions))],
    skin: ["coral", oneOf(Object.keys(config.skinOptions))], music: ["true", oneOf(["true", "false"])],
    hitSound: ["true", oneOf(["true", "false"])], tutorialSeen: ["false", oneOf(["true", "false"])],
    brightness: ["1", v => typeof v === "string" && /^\d(?:\.\d{1,3})?$/.test(v) && +v >= 0.8 && +v <= 1.3],
    equippedWeapon: ["starter-2", oneOf(weaponIds)],
  };
  const settingsV3 = {
    ...settingsBase,
    screenShake: ["true", oneOf(["true", "false"])],
    audioMuted: ["false", oneOf(["true", "false"])],
    bgmVolume: ["75", volumeString],
    sfxVolume: ["75", volumeString],
  };
  const entrySchema = {
    name: v => shortText(v, 14), score: uint, difficulty: oneOf(["Easy", "Normal", "Hard", ...config.stages.map(stage => stage.label)]),
    bosses: uint, combo: uint, clearTime: v => v === null || (Number.isFinite(v) && v >= 0 && v <= 3600),
    date: v => shortText(v, 64),
  };
  // The three historical boards are retained for imported scores. All new runs use Woodland.
  const huntBoards = [...difficulties, "woodland"];
  const stageSettings = Object.fromEntries(Object.entries(settingsV3).filter(([key]) => key !== "difficulty"));
  const { difficulty: legacyRankLabel, ...rankFields } = entrySchema;
  const stageEntry = { ...rankFields, stage: oneOf(config.stages.map(s => s.id)) };
  function makeSaveSchema(settingsMap, boards = difficulties) {
    return {
      coins: uint, bag: v => record(v) && Object.entries(v).every(([k, n]) => getMarketItem(k) && uint(n)),
      inventory: listOf(weaponIds), achievements: listOf(achievementIds),
      settings: v => shape(v, Object.fromEntries(Object.entries(settingsMap).map(([k, pair]) => [k, pair[1]]))),
      daily: v => shape(v, { date: d => typeof d === "string" && /^\d{4}-\d\d-\d\d$/.test(d),
        rewardClaimed: b => typeof b === "boolean", completedTasks: listOf(taskIds) }),
      boards: v => shape(v, Object.fromEntries(boards.map(d => [d, board => shape(board, {
        best: uint, entries: rows => Array.isArray(rows) && rows.length <= 5 && rows.every(row => shape(row, d === "woodland" ? stageEntry : entrySchema)),
      })]))),
    };
  }
  const saveSchema = makeSaveSchema(settingsBase);

  const careerFields = ["shots", "hits", "bestCombo", "kills", "harvests", "pkWins", "rushes", "seeds"];
  const emptyCareer = () => Object.fromEntries(careerFields.map(key => [key, 0]));
  const validCareer = value => shape(value, Object.fromEntries(careerFields.map(key => [key, uint]))) &&
    value.hits <= value.shots;
  const v2Schema = { ...saveSchema, career: validCareer };
  const currentSchema = { ...makeSaveSchema(settingsV3), career: validCareer, seenBadges: listOf(achievementIds) };

  const furnitureIds = config.furniture.map(f => f.id);
  function validCottage(value) {
    if (!shape(value, { owned: listOf(furnitureIds), layout: Array.isArray }) || value.layout.length > value.owned.length) return false;
    const seen = [];
    for (const entry of value.layout) {
      if (!shape(entry, { id: oneOf(value.owned), x: uint, y: uint }) || seen.some(other => other.id === entry.id) ||
          !config.fitsFurniture(config.furniture.find(f => f.id === entry.id), entry.x, entry.y, seen)) return false;
      seen.push(entry);
    }
    return true;
  }
  function freshField() {
    return { plots: Array.from({ length: config.farmConfig.FARM_PLOT_COUNT }, (_,index) => ({ index,status: "empty" })),
      calmLeft: config.farmConfig.calmSeconds };
  }
  function validPlot(plot) {
    if (shape(plot, { status: oneOf(["empty"]) })) return true;
    if (plot?.index !== undefined) {
      if (!Number.isInteger(plot.index) || plot.index < 0 || plot.index >= 9) return false;
      if (plot.status==="empty") return Object.keys(plot).length===2;
      if (!Object.hasOwn(config.farmCrops,plot.cropId)) return false;
      const variety=config.farmCrops[plot.cropId];
      return !!variety && ["ripe","growing","destroyed"].includes(plot.status) &&
        typeof plot.harvestId==="string" && plot.harvestId.length<=64 && plot.harvestId.length>0 &&
        Number.isSafeInteger(plot.plantedAt) && Number.isSafeInteger(plot.ripeAt) &&
        plot.baseYield===variety.baseYield && plot.maxSteals===Math.floor(plot.baseYield/2) &&
        Number.isInteger(plot.stolenCount) && plot.stolenCount>=0 && plot.stolenCount<=plot.maxSteals &&
        Array.isArray(plot.stolenBy) && plot.stolenBy.length<=plot.maxSteals && plot.stolenBy.every(s=>typeof s==="string" && s.length<=64);
    }
    return shape(plot, { status: oneOf(["growing", "ripe", "destroyed"]),
      cropType: oneOf(Object.keys(config.farmCrops)),
      elapsedSec: n => Number.isFinite(n) && n >= 0 && n <= config.farmCrops[plot.cropType]?.growTime });
  }
  const validField = field => shape(field, {
    plots: plots => Array.isArray(plots) && plots.length === config.farmConfig.FARM_PLOT_COUNT && plots.every((plot,i)=>validPlot(plot) && (plot.index===undefined || plot.index===i)),
    calmLeft: n => Number.isFinite(n) && n >= 0 && n <= config.farmConfig.calmSeconds,
  });
  const freshStages = () => ({ unlockedStage: 1, stageStars: [0,0,0,0,0] });
  const validStages = value => shape(value, {
    unlockedStage: n => Number.isInteger(n) && n >= 1 && n <= config.stages.length,
    stageStars: stars => Array.isArray(stars) && stars.length === config.stages.length &&
      stars.every(n => Number.isInteger(n) && n >= 0 && n <= 3),
  });
  function checksum(data) {
    let hash = 2166136261;
    for (const byte of new TextEncoder().encode(JSON.stringify(data))) hash = Math.imul(hash ^ byte, 16777619);
    return (hash >>> 0).toString(16).padStart(8, "0");
  }

  function createStorageAdapter(backingStore) {
    const memory = new Map();
    const failedWrites = new Set();
    let onStorageFailure = null;
    let failureNotified = false;

    function notifyFailure() {
      if (failureNotified || typeof onStorageFailure !== "function") return;
      failureNotified = true;
      onStorageFailure();
    }

    function setFailureHandler(fn) {
      onStorageFailure = typeof fn === "function" ? fn : null;
      if (failedWrites.size > 0) notifyFailure();
    }

    function hasStorageWarning() {
      return failedWrites.size > 0;
    }

    function getNative() {
      if (backingStore) return backingStore;
      try {
        if (typeof localStorage !== "undefined") return localStorage;
      } catch {
        return null;
      }
      return null;
    }

    function readRaw(key) {
      if (failedWrites.has(key)) return memory.get(key) ?? null;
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

    const progressKeys = new Set(Object.values(storageKeys));
    const isProgress = key => progressKeys.has(key) || key.startsWith(storageKeys.best + "-") || key.startsWith(storageKeys.leaderboard + "-");
    let owner = readRaw("br.active-player") || "", onProgress = null;
    function selectPlayer(id) {
      owner = id;
      setItem("br.active-player", id);
    }
    function scoped(key) { return owner && isProgress(key) ? "br.player." + owner + "." + key : key; }
    function getItem(key) {
      key = scoped(key);
      const value = readRaw(key);
      if (value !== null) return value;
      const legacy = legacyKeyMap[key];
      return legacy ? readRaw(legacy) : null;
    }

    function setItem(key, value) {
      const progress = isProgress(key);
      key = scoped(key);
      const stringVal = String(value);
      const changed = onProgress && progress && readRaw(key) !== stringVal;
      memory.set(key, stringVal);
      const native = getNative();
      if (native) {
        try {
          native.setItem(key, stringVal);
          failedWrites.delete(key);
          const legacy = legacyKeyMap[key];
          if (legacy) {
            memory.delete(legacy);
            try { native.removeItem(legacy); } catch { /* ignore cleanup errors */ }
          }
        } catch {
          failedWrites.add(key);
          notifyFailure();
        }
      }
      if (changed) onProgress();
    }

    function removeItem(key) {
      const progress = isProgress(key);
      key = scoped(key);
      memory.delete(key);
      const legacy = legacyKeyMap[key];
      if (legacy) memory.delete(legacy);
      const native = getNative();
      if (native) {
        try {
          native.removeItem(key);
          failedWrites.delete(key);
          if (legacy) {
            try { native.removeItem(legacy); } catch { /* ignore cleanup errors */ }
          }
        } catch {
          failedWrites.add(key);
          notifyFailure();
        }
      }
      if (progress && onProgress) onProgress();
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

    function allHuntEntries() {
      return sortLeaderboard(huntBoards.flatMap(getLeaderboard)).slice(0,5);
    }
    function addLeaderboardEntry(difficulty, entry) {
      const globalRank = sortLeaderboard([...allHuntEntries(),entry]).slice(0,5).indexOf(entry) + 1;
      const sorted = sortLeaderboard([...getLeaderboard(difficulty), entry]).slice(0, 5);
      saveLeaderboard(difficulty, sorted);
      return globalRank;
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
      return [...new Set(ids.filter((id) => typeof id === "string" && achievementIds.includes(id)))];
    }

    function saveUnlockedAchievements(ids) {
      writeJson(storageKeys.achievements, [...new Set(ids.filter((id) => achievementIds.includes(id)))]);
    }

    function getSeenBadges() {
      const raw = getItem(storageKeys.seenBadges) || "";
      return [...new Set(raw.split(",").filter((id) => achievementIds.includes(id)))];
    }

    function saveSeenBadges(ids) {
      const valid = [...new Set((ids || []).filter((id) => achievementIds.includes(id)))];
      setItem(storageKeys.seenBadges, valid.join(","));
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
        if (getMarketItem(itemId) && uint(qty) && qty > 0) cleaned[itemId] = qty;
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

    function loadField() {
      if (getItem(storageKeys.field) === null) {
        const field = freshField();
        saveField(field);
        addLootToBag({ carrot_seed: config.farmConfig.starterSeeds });
        return field;
      }
      const field=readJson(storageKeys.field, freshField(), validField);
      let migrated=false;
      field.plots=field.plots.map((p,index)=>{
        if (p.index===undefined) {
          migrated=true;
          if (p.status==="empty") return {index,status:"empty"};
          const elapsed=Math.min(1,p.elapsedSec/({carrot:31,golden_carrot:32,shield_berry:26}[p.cropType]));
          const next=config.fieldPlot(index,p.cropType,Date.now()-Math.round(config.farmCrops[p.cropType].growTime*1000*elapsed));
          if(p.status==="ripe") next.ripeAt=Math.min(next.ripeAt,Date.now());
          p={...next,status:p.status};
        }
        if(p.status==="growing" && Date.now()>=p.ripeAt)p.status="ripe";
        return p;
      });
      if(migrated)saveField(field);
      return field;
    }
    function saveField(field) {
      writeJson(storageKeys.field, field);
    }

    function bagTotalValue(bag = getHuntingBag()) {
      return Object.entries(bag).reduce((total, [itemId, quantity]) => {
        const item = getMarketItem(itemId);
        return total + (item?.sellable ? item.sellPrice * quantity : 0);
      }, 0);
    }

    function sellAllLoot() {
      const bag = getHuntingBag();
      const coins = bagTotalValue(bag);
      if (!coins) return 0;
      for (const id of Object.keys(bag)) {
        if (getMarketItem(id).sellable) delete bag[id];
      }
      saveHuntingBag(bag);
      return addCoins(coins);
    }

    function nextUnownedWeapon() {
      const owned = new Set(getOwnedWeaponIds());
      return config.weaponCatalog.find(weapon => !owned.has(weapon.id));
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
          ? [...new Set(state.completedTasks.filter((id) => typeof id === "string" && taskIds.includes(id)))]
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

    function buySeed(itemId) {
      const seed = getMarketItem(itemId);
      if (seed?.type !== "seed") return false;
      const coins = getCoins(), bag = getHuntingBag();
      const count = (bag[itemId] || 0) + 1;
      if (coins < seed.buyPrice || !uint(count)) return false;
      saveCoins(coins - seed.buyPrice);
      bag[itemId] = count;
      saveHuntingBag(bag);
      return true;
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

    function getCareer() {
      const saved = readJson(storageKeys.career, null, validCareer);
      if (saved) return saved;
      const career = emptyCareer();
      for (const difficulty of huntBoards) {
        for (const row of getLeaderboard(difficulty)) {
          if (uint(row.combo)) career.bestCombo = Math.max(career.bestCombo, row.combo);
        }
      }
      return career;
    }

    function recordCareer(delta, unlock) {
      const career = getCareer();
      for (const [key, value] of Object.entries(delta)) {
        if (!careerFields.includes(key) || !uint(value)) continue;
        career[key] = key === "bestCombo" ? Math.max(career[key], value) : Math.min(1e12, career[key] + value);
      }
      if (!validCareer(career)) return;
      writeJson(storageKeys.career, career);
      for (const badge of config.achievements) {
        if (delta[badge.stat] && career[badge.stat] >= badge.goal) unlock(badge.id);
      }
    }

    function consumeItem(id) {
      const bag = getHuntingBag();
      if (!getMarketItem(id) || !(bag[id] > 0)) return false;
      bag[id]--;
      saveHuntingBag(bag);
      return true;
    }

    function cleanBoardEntries(difficulty, rows) {
      const label = config.difficulties[difficulty]?.label || "Normal";
      return (Array.isArray(rows) ? rows : [])
        .filter((row) => row && typeof row === "object" && !Array.isArray(row))
        .slice(0, 5)
        .map((row) => {
          const score = Math.max(0, Math.min(1e12, Math.floor(Number(row.score) || 0)));
          const bosses = Math.max(0, Math.min(1e12, Math.floor(Number(row.bosses) || 0)));
          const combo = Math.max(0, Math.min(1e12, Math.floor(Number(row.combo) || 0)));
          const rawClear = row.clearTime;
          const clearTime = rawClear === null || rawClear === undefined
            ? null
            : Number.isFinite(Number(rawClear)) && Number(rawClear) >= 0 && Number(rawClear) <= 3600
              ? Number(rawClear)
              : null;
          return {
            name: String(row.name || "Player").slice(0, 14),
            score,
            ...(difficulty === "woodland" ? {stage: config.stages[row.stage-1]?.id || 1} : {difficulty: legacyRankLabel(row.difficulty) ? row.difficulty : label}),
            bosses,
            combo,
            clearTime,
            date: String(row.date || "").slice(0, 64),
          };
        });
    }

    function cleanExportSettings(inventory) {
      const result = {};
      for (const [key, [fallback, check]] of Object.entries(stageSettings)) {
        let value = getItem(storageKeys[key]);
        if (value === null || value === undefined) value = fallback;
        if (key === "playerName") value = String(value).slice(0, 14);
        else if (key === "brightness") {
          const num = Number(value);
          value = Number.isFinite(num) ? String(Number(Math.min(1.3, Math.max(0.8, num)).toFixed(3))) : fallback;
        } else if (key === "bgmVolume" || key === "sfxVolume") {
          const num = Number(value);
          value = Number.isFinite(num) ? String(Math.round(Math.min(100, Math.max(0, num)))) : fallback;
        } else if (key === "equippedWeapon") {
          value = inventory.includes(value) ? value : "starter-2";
        } else if (!check(value)) {
          value = fallback;
        }
        result[key] = value;
      }
      return result;
    }

    function cottage() { return readJson(storageKeys.cottage, { owned: [], layout: [] }, validCottage); }
    function buyFurniture(id) {
      const item = config.furniture.find(f => f.id === id), room = cottage();
      if (!item || room.owned.includes(id) || getCoins() < item.price) return false;
      saveCoins(getCoins() - item.price);
      room.owned.push(id);
      writeJson(storageKeys.cottage, room);
      return true;
    }
    function saveLayout(layout) {
      const room = { owned: cottage().owned, layout };
      if (!validCottage(room)) return false;
      writeJson(storageKeys.cottage, room);
      return true;
    }
    function stageProgress() { return readJson(storageKeys.stages, freshStages(), validStages); }
    function completeStage(id, stars) {
      const progress = stageProgress();
      if (!Number.isInteger(id) || id < 1 || id > progress.unlockedStage || !Number.isInteger(stars) || stars < 1 || stars > 3) return 0;
      const reward = progress.stageStars[id-1] ? 0 : config.stages[id-1].firstReward;
      progress.stageStars[id-1] = Math.max(stars, progress.stageStars[id-1]);
      progress.unlockedStage = Math.max(progress.unlockedStage, Math.min(config.stages.length, id+1));
      writeJson(storageKeys.stages, progress);
      return addCoins(reward);
    }
    function exportSave() {
      const inventory = getOwnedWeaponIds();
      const data = {
        stages: stageProgress(), cottage: cottage(), field: loadField(), career: getCareer(), coins: getCoins(), bag: getHuntingBag(), inventory,
        achievements: getUnlockedAchievements(), seenBadges: getSeenBadges(), daily: getDailyState(),
        settings: cleanExportSettings(inventory),
        boards: Object.fromEntries(huntBoards.map(d => [d, {
          best: Math.max(0, Math.min(1e12, Math.floor(getBestScore(d)))),
          entries: cleanBoardEntries(d, getLeaderboard(d)),
        }])),
      };
      const bytes = new TextEncoder().encode(JSON.stringify({ version: 7, checksum: checksum(data), data }));
      return btoa(Array.from(bytes, b => String.fromCharCode(b)).join(""));
    }

    function parseSave(code) {
      try {
        if (typeof code !== "string") throw Error();
        const compact = code.replace(/\s+/g, "");
        if (!compact || compact.length > 100000 || !/^[A-Za-z0-9+/]+={0,2}$/.test(compact)) throw Error();
        const bytes = Uint8Array.from(atob(compact), c => c.charCodeAt(0));
        const envelope = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes), (k, v) => {
          if (["__proto__", "constructor", "prototype"].includes(k)) throw Error();
          return v;
        });
        const schema = envelope?.version === 7 ? { ...currentSchema, ...makeSaveSchema(stageSettings,huntBoards), field:validField, cottage:validCottage, stages:validStages } :
          envelope?.version === 1 ? saveSchema : envelope?.version === 2 ? v2Schema :
          envelope?.version === 3 ? currentSchema : envelope?.version === 4 ? { ...currentSchema, field: validField } :
          { ...currentSchema, field: validField, cottage: validCottage, ...(envelope?.version === 6 ? { stages: validStages } : {}) };
        if (!shape(envelope, { version: oneOf([1, 2, 3, 4, 5, 6, 7]), checksum: v => shortText(v, 8), data: v => shape(v, schema) })) throw Error();
        const data = envelope.data;
        if (checksum(data) !== envelope.checksum || !data.inventory.includes("starter-2") ||
            !data.inventory.includes(data.settings.equippedWeapon)) throw Error();
        return { ok: true, envelope };
      } catch {
        return { ok: false, error: "Invalid save code. Please paste the full code." };
      }
    }

    function importSave(code) {
      const parsed = parseSave(code);
      if (!parsed.ok) return parsed;
      const { data } = parsed.envelope;
      saveCoins(data.coins);
      writeJson(storageKeys.stages, data.stages || freshStages());
      writeJson(storageKeys.cottage, data.cottage || { owned: [], layout: [] });
      saveField(data.field || freshField());
      saveHuntingBag(data.field ? data.bag : { ...data.bag, carrot_seed: data.bag.carrot_seed ?? config.farmConfig.starterSeeds });
      saveOwnedWeaponIds(data.inventory);
      saveUnlockedAchievements(data.achievements);
      saveSeenBadges(data.seenBadges || data.achievements);
      saveDailyState(data.daily);
      for (const [key, value] of Object.entries(data.settings)) setItem(storageKeys[key], value);
      if (!data.boards.woodland) clearLeaderboard("woodland");
      for (const [difficulty, board] of Object.entries(data.boards)) {
        setItem(bestKey(difficulty), board.best);
        saveLeaderboard(difficulty, board.entries);
      }
      if (data.career) writeJson(storageKeys.career, data.career);
      else removeItem(storageKeys.career);
      return { ok: true };
    }

    return {
      cottage, buyFurniture, saveLayout,
      selectPlayer,
      player: () => owner,
      onProgress: callback => { onProgress = callback; },
      loadField,
      saveField,
      getCareer,
      recordCareer,
      consumeItem,
      stageProgress, completeStage, parseSave,
      exportSave,
      importSave,
      setFailureHandler,
      hasStorageWarning,
      getItem,
      setItem,
      removeItem,
      sortLeaderboard,
      getLeaderboard,
      saveLeaderboard,
      allHuntEntries,
      bestHunt: () => Math.max(...huntBoards.map(getBestScore)),
      clearHunt: () => huntBoards.forEach(clearLeaderboard),
      addLeaderboardEntry,
      getBestScore,
      updateBestScoreIfHigher,
      clearLeaderboard,
      getUnlockedAchievements,
      saveUnlockedAchievements,
      getSeenBadges,
      saveSeenBadges,
      getCoins,
      saveCoins,
      addCoins,
      getHuntingBag,
      saveHuntingBag,
      addLootToBag,
      bagTotalValue,
      sellBagItem,
      sellAllLoot,
      nextUnownedWeapon,
      todayId,
      getDailyState,
      saveDailyState,
      claimDailyBonus,
      getOwnedWeaponIds,
      saveOwnedWeaponIds,
      ownsWeapon,
      buySeed,
      purchaseWeapon,
      formatLootList,
      getVisibleMarketItems,
    };
  }

  return {
    createStorageAdapter,
    defaultStorage: createStorageAdapter(),
  };
});
