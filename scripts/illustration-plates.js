// Artwork masters for exporting the small, offline menu illustrations.
(function (root) {
  const art = root.BirdRush.art;
  const { paint, oval, bird, feather, crop, gun, portrait, skinInk, ink, cream } = art;
  const { weaponCatalog, avatarOptions, genderOptions } = root.BirdRush.config;
  const badges = {
    "golden-kill": "golden",
    "golden-harvest": "golden_carrot",
    "berry-harvest": "shield_berry",
    "easy-clear": "sprout",
    "first-rush": "sun",
    "seed-finder": "gold_seed",
    "first-harvest": "carrot",
    "harvest-10": "basket",
    "birds-50": "eagle",
    "pk-win": "flags",
    "first-shot": "target",
    "combo-10": "comet",
    "perfect-flock": "wing",
    sharpshooter: "reticle",
    "normal-clear": "peak",
    "hard-clear": "summit",
  };
  const marks = {
    target: [
      "M-14 0 a14 14 0 1 0 28 0 a14 14 0 1 0 -28 0Z M-8 0 a8 8 0 1 0 16 0 a8 8 0 1 0 -16 0Z M-2 0 a2 2 0 1 0 4 0 a2 2 0 1 0 -4 0Z",
      "#cb9479",
    ],
    reticle: ["M-11 0 a11 11 0 1 0 22 0 a11 11 0 1 0 -22 0Z M0 -19 v13 M19 0 H6 M0 19 V6 M-19 0 h13", null],
    flags: ["M-13 16 L8 -16 M-6 -14 L13 16 M7 -15 l9 5 -7 5 -7 -2Z M-6 -14 l-11 6 6 5 10 -4Z", "#ae7761"],
    basket: [
      "M-15 -2 Q-2 2 15 -2 L11 12 Q1 16 -11 11Z M-10 -2 Q-6 -22 4 -11 L9 -1 M-11 4 l23 1 M-5 0 l2 12 M4 1 l-1 12",
      "#bd9868",
    ],
    sprout: ["M0 14 Q1 -3 -4 -9 M-1 3 Q-15 4 -17 -10 Q-4 -10 0 1 M0 -2 Q4 -15 16 -16 Q16 -4 0 -2Z", "#89a37e"],
    sun: [
      "M-9 0 a9 9 0 1 0 18 0 a9 9 0 1 0 -18 0Z M0 -17 v4 M12 -12 l-3 3 M17 0 h-4 M12 12 l-3 -3 M0 17 v-4 M-12 12 l3 -3 M-17 0 h4 M-12 -12 l3 3",
      "#d2a459",
    ],
    comet: ["M-17 9 L2 -8 L3 -3 L12 -14 L10 -6 L17 -9 Q15 0 4 4 L0 3 L-15 12Z", "#cf9862"],
    peak: ["M-19 12 L-4 -13 L1 -7 L6 -13 L20 12Z M-10 -3 l6 -10 5 6 -4 4 -2 -2Z", "#99aaa4"],
    summit: ["M-19 12 L1 -13 L20 12Z M-7 -3 l8 -10 7 9 -5 -2 -3 4 -2 -4Z M1 -13 v-9 l10 3 -10 4", "#a7b2ac"],
    bag: [
      "M-12 -6 Q-12 -12 -5 -12 Q0 -21 7 -12 Q13 -11 13 -5 L15 12 Q2 17 -14 12Z M-12 -4 Q1 3 13 -4 M-6 3 h12 v6 h-12Z",
      "#aa8661",
    ],
    gear: [
      "M-4 -15 H4 L5 -11 L10 -12 L14 -6 L11 -3 L15 0 L14 6 L9 7 L8 12 L2 15 L-1 11 L-7 14 L-12 10 L-10 6 L-16 3 L-15 -4 L-10 -5 L-11 -10 L-6 -12Z M-5 0 a5 5 0 1 0 10 0 a5 5 0 1 0 -10 0Z",
      "#9eaaa0",
    ],
    bot: ["M-13 -9 Q0 -13 13 -9 L14 8 Q3 14 -13 8Z M0 -10 v-6 m-3 0 h6 M-6 4 h12 M-8 -3 h3 M4 -3 h3", "#9eb1a5"],
    letter: ["M-16 -10 L16 -10 L16 11 L-16 11Z M-15 -9 L0 2 L15 -9 M-15 10 L-5 1 M15 10 L5 1", "#d9bb91"],
    coin: ["M-13 0 a13 13 0 1 0 26 0 a13 13 0 1 0 -26 0Z M0 -8 l3 5 5 3 -5 2 -3 6 -2 -6 -6 -2 6 -3Z", "#d8b362"],
  };
  function motif(c, id) {
    if (art.plumage[id]) {
      c.translate(2.5, 3);
      c.scale(0.55, 0.55);
      bird(c, id, 0.8);
      return;
    }
    if (["carrot", "golden_carrot", "shield_berry"].includes(id)) {
      c.translate(0, 2);
      crop(c, id, 100, false);
      return;
    }
    if (["carrot_seed", "gold_seed", "berry_seed"].includes(id)) {
      paint(c, "M-11 -12 L9 -14 L14 13 L-9 16Z", "#d8c49a");
      paint(c, "M-10 -8 L10 -11 M-8 11 L12 8", null, "#9d886d", 1);
      oval(c, -1, 1, 3.4, 6, id === "gold_seed" ? "#bf934b" : id === "carrot_seed" ? "#bc7648" : "#81849c", 0.6);
      paint(c, "M-2 4 q0 -4 3 -6", null, cream, 0.9);
      return;
    }
    if (id === "wing") {
      c.scale(2, 2);
      feather(c, "#c7b18b", 1);
      return;
    }
    const [path, fill] = marks[id];
    paint(c, path, fill, ink, 1.45);
  }
  const cache = new Map();
  function illustration(id) {
    if (!cache.has(id)) {
      const weapon = weaponCatalog.find((item) => item.id === id);
      const canvas = document.createElement("canvas");
      canvas.width = weapon ? 224 : 128;
      canvas.height = 128;
      const c = canvas.getContext("2d");
      c.translate(canvas.width / 2, 64);
      c.scale(2.65, 2.65);
      c.lineJoin = c.lineCap = "round";
      if (weapon) {
        c.rotate(-0.15);
        c.translate(-10, 0);
        gun(c, weapon);
      } else if (avatarOptions[id] || genderOptions[id]) {
        c.translate(0, 14);
        c.scale(0.59, 0.59);
        portrait(c, avatarOptions[id] || avatarOptions.classic, genderOptions[id] || genderOptions.male);
      } else if (skinInk[id] || id === "gold-swatch") {
        c.rotate(-0.18);
        c.scale(1.65, 1.65);
        feather(c, id === "gold-swatch" ? skinInk.gold : skinInk[id], 1);
      } else if (badges[id]) {
        paint(c, "M-11 8 l-4 14 7 -3 4 4 4 -13 M2 10 l4 13 4 -5 7 2 -6 -14", "#aa765e");
        paint(c, "M0 -20 L14 -15 L19 -2 L15 11 L1 17 L-14 12 L-19 -1 L-15 -15Z", "#e2c895");
        paint(c, "M0 -17 L12 -13 L16 -2 L13 9 L1 14 L-12 10 L-16 -1 L-13 -13Z", cream, "#ae9368", 0.85);
        c.scale(0.76, 0.76);
        motif(c, badges[id]);
      } else motif(c, id);
      const pixels = c.getImageData(0, 0, canvas.width, canvas.height).data;
      for (let x = 0; x < canvas.width; x++) {
        if (pixels[x * 4 + 3] || pixels[((canvas.height - 1) * canvas.width + x) * 4 + 3])
          throw Error("Clipped plate: " + id);
      }
      for (let y = 0; y < canvas.height; y++) {
        if (pixels[y * canvas.width * 4 + 3] || pixels[((y + 1) * canvas.width - 1) * 4 + 3])
          throw Error("Clipped plate: " + id);
      }
      cache.set(id, canvas.toDataURL());
    }
    return cache.get(id);
  }
  const ids = [
    ...weaponCatalog.map((w) => w.id),
    ...Object.keys(avatarOptions),
    ...Object.keys(genderOptions),
    ...Object.keys(skinInk).map((id) => (id === "gold" ? "gold-swatch" : id)),
    ...Object.keys(badges),
    ...Object.keys(art.plumage),
    ...Object.keys(marks),
    "carrot",
    "golden_carrot",
    "shield_berry",
    "gold_seed",
    "berry_seed",
    "carrot_seed",
    "wing",
  ];
  root.BirdRush.plates = { ids, illustration };
})(globalThis);
