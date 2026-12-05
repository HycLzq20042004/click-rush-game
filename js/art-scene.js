(function (root) {
  const { paint, oval, ink } = root.BirdRush.art;
  const W = 720,
    H = 480;
  function rng(seed) {
    return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  }
  function line(c, x, y, endX, endY, color, width) {
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(endX, endY);
    c.strokeStyle = color;
    c.lineWidth = width;
    c.stroke();
  }
  function tree(c, x, y, height, pigment) {
    c.save();
    c.translate(x, y);
    c.scale(height / 36, height / 36);
    paint(
      c,
      "M0 -36 Q0 -28 5 -23 L2 -24 Q5 -18 9 -15 L4 -16 Q6 -10 12 -7 L6 -8 L11 -3 Q2 1 -10 -3 L-5 -9 L-10 -8 Q-7 -12 -4 -17 L-8 -15 L-3 -24 L-5 -22Z",
      pigment,
      null,
    );
    paint(c, "M0 -27 L1 1 M-5 -8 l5 3 m-4 -11 l4 3", null, "#516963", 0.5);
    c.restore();
  }
  function willow(c, x, y, size) {
    c.save();
    c.translate(x, y);
    c.scale(size, size);
    oval(c, 3, 1, 16, 2.1, "rgba(88,99,77,.16)");
    paint(c, "M-1 1 Q1 -12 -3 -20 L0 -22 L3 -15 L7 -22 L8 -20 L4 -11 L3 1Z", "#817d64", null);
    paint(
      c,
      "M-19 -14 Q-22 -22 -16 -27 Q-18 -34 -10 -36 Q-7 -43 0 -40 Q7 -44 12 -36 Q20 -36 19 -27 Q24 -22 20 -15 L18 -18 L17 -11 L13 -14 L11 -10 L8 -14 Q1 -10 -3 -15 L-6 -12 L-9 -17 L-13 -12 L-14 -16Z",
      "#829579",
      "#748970",
      0.8,
    );
    paint(
      c,
      "M-17 -26 Q-13 -36 -7 -34 Q-3 -40 4 -38 Q10 -38 11 -33 Q2 -35 1 -28 Q-2 -32 -6 -27 Q-10 -30 -17 -23Z",
      "#a2ae88",
      null,
    );
    paint(
      c,
      "M-14 -23 q1 5 -1 7 M-8 -20 l-1 5 M-3 -24 q1 5 -1 9 M4 -25 q1 4 -1 8 M10 -22 l-1 7 M15 -22 l-1 6",
      null,
      "#6e836d",
      0.8,
    );
    c.restore();
  }
  function cabin(c, x, y, size) {
    c.save();
    c.translate(x, y);
    c.scale(size, size);
    paint(c, "M-23 -10 L-9 -20 L7 -10 V5 L-23 2Z", "#e4cfaa", "#6f7261", 0.9);
    paint(c, "M7 -10 L31 -13 V1 L7 5Z", "#c3b697", "#727366", 0.8);
    paint(c, "M-26 -9 L-10 -23 L15 -25 L34 -13 L7 -10 L-9 -20Z", "#a46d55", "#70665a", 1);
    paint(c, "M-14 3 V-6 H-8 V4 M13 -7 h4 v5 h-4Z M22 -8 h4 v5 h-4Z", "#69756a", null);
    paint(c, "M-4 -20 L15 -22 M0 -17 L22 -19", null, "#d4a885", 0.9);
    c.restore();
  }
  function mill(c) {
    c.save();
    c.translate(564, 318);
    paint(c, "M-10 0 L-5 -35 L3 -38 L12 1Z", "#e1d1b2", "#646d60", 1);
    paint(c, "M-8 -35 L-1 -44 L7 -36Z", "#a5765d", "#676757", 1);
    paint(c, "M-3 0 v-8 q3 -4 5 0 v8Z", "#737a69", null);
    c.translate(-1, -33);
    for (let i = 0; i < 4; i++) {
      c.rotate(Math.PI / 2);
      paint(c, "M0 0 L-17 -20 L-13 -23 L-3 -8Z", "#e7dbc3", "#737766", 0.85);
      paint(c, "M-14 -19 l3 -2 M-10 -15 l2 -2", null, "#878b76", 0.65);
    }
    c.restore();
  }
  function fence(c, rand, left, right, y, slope) {
    const rise = (right - left) * slope;
    for (const dy of [4, 12]) {
      line(c, left, y + dy, right, y + dy + rise, "#6e715b", 3.1);
      line(c, left, y + dy - 0.9, right, y + dy + rise - 1, "#c2ae85", 1);
    }
    for (let x = left; x <= right; x += 30 + rand() * 8) {
      const top = y + (x - left) * slope - 4 - rand() * 2,
        slant = rand() * 2 - 1;
      line(c, x, top, x + slant, top + 24, "#605f4d", 4.1);
      line(c, x - 0.8, top, x + slant - 0.8, top + 19, "#bca782", 1.3);
    }
  }
  function landscape(c, farm, stage) {
    const rand = rng(farm ? 418 : 825);
    const sky = c.createLinearGradient(0, 0, 80, 360);
    sky.addColorStop(0, stage?.sky || "#aac8c8");
    sky.addColorStop(0.56, "#d6ded0");
    sky.addColorStop(1, stage?.horizon || "#f7e4be");
    c.fillStyle = sky;
    c.fillRect(0, 0, W, H);
    oval(c, 559, 96, 26, 26, "rgba(252,234,185,.38)");
    oval(c, 559, 96, 22, 22, "#f7e5ba");
    // Thin dry-brush marks break up the long sky washes.
    for (let i = 0; i < 108; i++) {
      const x = rand() * W,
        y = rand() * 258;
      line(c, x, y, x + 4 + rand() * 29, y - 0.4, "rgba(255,247,214,.27)", 0.55);
    }
    paint(
      c,
      "M-2 260 Q36 246 73 222 L106 194 Q113 190 129 207 L151 218 L190 188 L215 171 L228 173 L254 197 L280 204 L314 226 L351 209 L389 218 L445 190 L480 176 L492 179 L519 204 L553 216 L603 189 L632 178 L655 188 L686 212 L722 201 V480 H-2Z",
      "#b0c4bd",
      "#96b1ae",
      1,
    );
    paint(
      c,
      "M142 226 L214 173 L188 210 L181 212 L169 227Z M406 226 L481 178 L463 205 L446 215Z M571 216 L631 180 L617 202Z",
      "#cbd3c4",
      null,
    );
    paint(
      c,
      "M-2 265 Q65 230 119 245 T242 232 Q289 208 339 223 T427 229 Q491 206 539 221 T639 225 Q684 211 722 219 V480 H-2Z",
      "#9aafa1",
      null,
    );
    for (let i = 0; i < 160; i++) {
      const x = rand() * W,
        y = 258 + 9 * Math.sin(x / 73) + 4 * Math.sin(x / 19);
      tree(c, x, y, 6 + rand() * 12, "#819b8e");
    }
    paint(
      c,
      "M-2 252 Q71 240 137 260 T278 268 Q351 245 425 252 T573 265 Q634 245 722 248 V480 H-2Z",
      "#97ab91",
      "#879d89",
      0.7,
    );
    paint(
      c,
      "M100 222 l8 -8 7 4 8 10 M189 212 l10 -13 6 -2 M223 182 l8 15 12 10 M473 193 l8 -12 5 8 M619 197 l10 -11",
      null,
      "rgba(124,151,146,.48)",
      0.7,
    );
    // A silver ribbon of water narrows towards the far shore.
    paint(
      c,
      "M-2 271 Q102 256 185 271 Q277 289 363 268 Q428 254 524 266 Q471 267 435 277 Q345 308 248 297 Q137 280 74 293 L-2 307Z",
      "#b8c9b5",
      null,
    );
    for (let i = 0; i < 55; i++) {
      const x = rand() * 420,
        y = 275 + rand() * 7 + 6 * Math.sin(x / 98);
      line(c, x, y, x + 3 + rand() * 14, y, "#d5ddc4", 0.7);
    }
    paint(
      c,
      "M-2 318 Q101 275 192 299 Q288 318 390 291 Q480 267 561 279 Q637 293 722 252 V480 H-2Z",
      "#acb491",
      "#89987c",
      0.85,
    );
    for (let i = 0; i < 80; i++) {
      const x = rand() * W,
        y = 306 + 11 * Math.sin(x / 45);
      tree(c, x, y, 8 + rand() * 18, rand() > 0.5 ? "#81977e" : "#8da288");
    }
    paint(
      c,
      "M-2 300 Q64 290 135 312 Q233 341 340 319 Q446 299 511 305 T722 288 V480 H-2Z",
      farm ? "#b2b789" : "#bcb88d",
      "#859576",
      1,
    );
    for (const [x, y, n] of [
      [76, 306, 0.7],
      [98, 305, 0.43],
      [445, 302, 0.48],
      [641, 308, 0.69],
      [660, 306, 0.48],
    ])
      willow(c, x, y, n);
    if (farm) {
      cabin(c, 511, 316, 0.64);
      mill(c);
      cabin(c, 606, 313, 0.36);
    } else {
      cabin(c, 478, 306, 0.52);
      cabin(c, 510, 303, 0.32);
    }
    paint(
      c,
      "M-2 338 Q68 325 140 348 Q232 371 345 343 Q448 317 530 327 Q649 347 722 310 V480 H-2Z",
      farm ? "#a0af7b" : "#aab187",
      "#859473",
      0.8,
    );
    paint(
      c,
      "M96 480 Q132 419 291 380 Q391 353 455 342 Q478 336 461 330 Q509 334 471 345 Q412 361 333 380 Q183 430 183 480Z",
      farm ? "#c1ab7f" : "#cdbb92",
      null,
    );
    // Contour ploughing wraps around the hill and tapers towards the village.
    c.save();
    c.translate(farm ? 12 : 449, farm ? 332 : 340);
    c.scale(farm ? 0.77 : 0.66, 0.6);
    for (let i = 0; i < 7; i++) {
      c.save();
      c.translate(i * 4, i * 3.4);
      c.scale(1 - i * 0.07, 1);
      paint(c, "M0 0 Q25 -12 59 -11 Q92 -11 114 -18", null, "rgba(116,126,92,.58)", 1.1);
      c.restore();
    }
    c.restore();
    for (let i = 0; i < 270; i++) {
      const x = rand() * W,
        y = 351 + rand() * 129;
      const len = 2 + rand() * 10;
      line(c, x, y, x + len, y - 0.8, rand() > 0.5 ? "#bbc196" : "#959f7c", 0.65);
    }
    if (farm) {
      fence(c, rand, -5, 270, 361, -0.025);
      fence(c, rand, 467, 727, 350, 0.026);
    } else {
      fence(c, rand, -6, 169, 393, -0.12);
      fence(c, rand, 519, 728, 367, 0.13);
    }
    // Banks frame the stage. Keep its center and the farm beds open.
    for (const side of [0, 1]) {
      c.save();
      if (side) {
        c.translate(W, 0);
        c.scale(-1, 1);
      }
      for (let i = 0; i < 13; i++) {
        const x = rand() * 65 - 14,
          y = 342 + rand() * 9;
        tree(c, x, y, 17 + (60 - x) * 0.6 + rand() * 21, rand() > 0.5 ? "#748d78" : "#668273");
      }
      c.restore();
    }
    for (const [x, y, scale] of [
      [-4, 385, 0.94],
      [41, 362, 0.47],
      [689, 365, 0.62],
      [718, 372, 0.96],
    ])
      willow(c, x, y, scale);
    // Meadow herbs have a branching stem, seed heads and a lighter leaf face.
    for (let i = 0; i < 33; i++) {
      const x = rand() * W,
        y = 450 + rand() * 32;
      if (farm && x > 58 && x < 660) continue;
      c.save();
      c.translate(x, y);
      const size = 0.4 + rand() * 0.6;
      c.scale(size, size);
      c.rotate(rand() * 0.5 - 0.25);
      paint(c, "M0 2 Q2 -7 -3 -16 M0 -3 Q-5 -5 -7 -9 M0 -7 Q4 -9 5 -13", null, "#758168", 1);
      paint(c, "M0 -3 Q-6 -3 -7 -9 Q-3 -8 0 -3Z M1 -7 Q1 -12 6 -14 Q6 -10 1 -7Z", "#90a080", null);
      oval(c, -3, -16, 2.4, 1.5, i % 3 ? "#e0c695" : "#cb9a78");
      c.restore();
    }
    // Pigment blooms and paper grain use a private seed, never the game's RNG.
    for (let i = 0; i < 340; i++) {
      const x = rand() * W,
        y = rand() * H,
        r = 2 + rand() * 14;
      oval(c, x, y, r, r * 0.34, i % 2 ? "rgba(255,245,209,.035)" : "rgba(73,82,65,.022)", -0.12);
    }
    for (let i = 0; i < 15000; i++) {
      c.fillStyle = i % 3 ? "rgba(255,247,223,.21)" : "rgba(80,67,53,.09)";
      c.fillRect(rand() * W, rand() * H, 0.35 + rand() * 0.95, 0.45);
    }
    for (let i = 0; i < 96; i++) {
      const x = rand() * W,
        y = H - rand() * 13,
        h = 3 + rand() * 14;
      line(c, x, y, x - 3, y - h, "#7a8968", 0.9);
      if (i % 5 === 0) oval(c, x - 3, y - h, 2, 1.2, "#ecddb3", -0.5);
    }
  }
  function cloud(c) {
    paint(
      c,
      "M4 37 Q6 30 18 30 Q19 23 31 24 Q33 12 45 16 Q53 2 65 7 Q74 3 83 16 Q92 13 98 23 Q113 20 118 30 Q134 29 145 36 Q110 40 81 37 Q49 42 4 37Z",
      "rgba(254,246,220,.82)",
      "#bbc7ba",
      0.8,
    );
    paint(
      c,
      "M18 36 Q33 29 48 31 Q60 22 76 28 Q91 23 103 31 Q122 30 138 36 Q104 39 86 36 Q55 41 18 36Z",
      "#d7d9c7",
      null,
    );
    paint(
      c,
      "M29 26 q4 -9 12 -8 M52 15 q7 -10 15 -6 M84 19 q8 -2 14 6 M17 41 q30 2 43 -1 M80 41 l32 -1",
      null,
      "#b8c3b6",
      0.72,
    );
  }
  function rushWash(c) {
    const wash = c.createRadialGradient(360, 220, 85, 360, 220, 416);
    wash.addColorStop(0, "rgba(254,209,131,0)");
    wash.addColorStop(0.7, "rgba(235,167,94,.14)");
    wash.addColorStop(1, "rgba(178,88,61,.45)");
    c.fillStyle = wash;
    c.fillRect(0, 0, W, H);
    const rand = rng(91);
    for (let i = 0; i < 48; i++) {
      const x = i % 2 ? rand() * W : i % 4 ? W : 0,
        y = i % 2 ? (i % 4 === 1 ? 0 : H) : rand() * H;
      const t = 0.03 + rand() * 0.09;
      line(c, x, y, x + (360 - x) * t, y + (230 - y) * t, "rgba(164,91,55,.5)", 0.7 + rand());
    }
  }
  function createScenery(canvas) {
    let cachedWidth = 0,
      cachedHeight = 0;
    const layers = new Map();
    function layer(name, w, h, draw) {
      if (!layers.has(name)) {
        const surface = document.createElement("canvas");
        surface.width = Math.max(1, Math.round((w * canvas.width) / W));
        surface.height = Math.max(1, Math.round((h * canvas.height) / H));
        surface.addEventListener("contextrestored", () => {
          if (layers.get(name) === surface) layers.delete(name);
        }, { once: true });
        const c = surface.getContext("2d");
        c.scale(surface.width / w, surface.height / h);
        c.lineJoin = c.lineCap = "round";
        draw(c);
        layers.set(name, surface);
      }
      return layers.get(name);
    }
    return function draw(c, farm, time, rush, stage, bounds) {
      if (canvas.width !== cachedWidth || canvas.height !== cachedHeight) {
        layers.clear();
        cachedWidth = canvas.width;
        cachedHeight = canvas.height;
      }
      // One continuous landscape covers the viewport. Actors and beds keep their input coordinates.
      const cover = Math.max(bounds.width / W, bounds.height / H);
      c.drawImage(
        layer(farm ? "farm" : "meadow" + (stage?.id || ""), W, H, (ctx) => {
          // Rasterize the visible crop at the backing canvas resolution, including on tall phones.
          const scale = Math.max(canvas.width / W, canvas.height / H);
          ctx.setTransform(scale, 0, 0, scale, (canvas.width-W*scale)/2, (canvas.height-H*scale)/2);
          ctx.save();
          if (farm) ctx.scale(1, .74);
          landscape(ctx, farm, stage);
          if (stage?.mist) for (let i=0;i<4;i++) {
            ctx.fillStyle="#eef2e74d"; ctx.beginPath();
            ctx.ellipse(120+i*175,222+i%2*16,158,8+i,0,0,Math.PI*2);ctx.fill();
          }
          ctx.restore();
          if (farm) {
            paint(ctx, "M-3 255 Q110 242 210 249 T396 246 Q590 235 723 253 V481 H-3Z", "#abb387", "#818967", 1);
            paint(ctx, "M-2 284 Q160 248 316 256 Q540 244 722 268 L722 285 Q490 259 285 274 Q123 268 -2 300Z", "#c8ba92", null);
            const grass = rng(1043);
            for (let i = 0; i < 580; i++) {
              const x = grass() * W, y = 256 + grass() * 224;
              line(ctx, x, y, x + 2 + grass() * 4, y - 2, i % 2 ? "#909e77" : "#bec39c", .8);
            }
            for (let x = -15; x < W; x += 74) {
              line(ctx, x, 245, x + 74, 244, "#806f53", 2.3);
              line(ctx, x, 250, x + 74, 249, "#9d8462", 1.8);
              line(ctx, x, 254, x + 1, 240, "#76694d", 3.2);
            }
          }
        }),
        bounds.left, bounds.top, bounds.width, bounds.height,
      );
      c.save();
      c.translate(W / 2, H / 2);
      c.scale(cover, cover);
      c.translate(-W / 2, -H / 2);
      const clouds = layer("cloud", 150, 44, cloud);
      for (const [x, y, scale] of [
        [74, 75, 1],
        [295, 110, 0.66],
        [517, 57, 0.82],
      ]) {
        c.drawImage(clouds, ((x + time * 1.35 + 150) % 900) - 150, y, 150 * scale, 44 * scale);
      }
      for (const [x, y] of [
        [19, 456],
        [49, 467],
        [671, 456],
        [707, 451],
      ]) {
        c.save();
        c.translate(x, y);
        c.rotate(0.07 * Math.sin(time * 1.4 + x));
        paint(c, "M0 17 Q-1 0 -9 -10 M0 14 Q3 -1 8 -6 M-1 7 Q-6 -1 -11 0", null, "#667c60", 1.2);
        c.restore();
      }
      c.restore();
      if (farm) {
        const beds = layer("beds", W, H, ctx => {
          const plots = Array(root.BirdRush.config.farmConfig.FARM_PLOT_COUNT).fill(null);
          for (const bed of root.BirdRush.farmModule.computeFarmPlotRects(plots)) drawBed(ctx, bed);
        });
        c.drawImage(beds, 0, 0, W, H);
      }
      if (rush > .005) { c.save(); c.globalAlpha=Number(rush)*(.94+.06*Math.cos(time*3)); c.drawImage(layer("rush",W,H,rushWash),bounds.left,bounds.top,bounds.width,bounds.height); c.restore(); }
    };
  }
  function drawBed(c, { x, y, width, height }) {
    const rand = rng(83 + x + y);
    c.save();
    c.translate(x, y);
    c.fillStyle = "#817556";
    c.beginPath();
    c.roundRect(1, 3, width, height, 7);
    c.fill();
    c.fillStyle = "#a7805d";
    c.strokeStyle = "#685741";
    c.lineWidth = 1.5;
    c.beginPath();
    c.roundRect(0, 0, width, height - 1, 6);
    c.fill(); c.stroke();
    for (let i = 0; i < 4; i++) {
      const row = 11 + i * 12;
      c.fillStyle = i % 2 ? "#937257" : "#99785b";
      c.beginPath();
      c.moveTo(6, row + 4);
      c.bezierCurveTo(38, row - 4, 90, row + 3, width - 6, row - 4);
      c.quadraticCurveTo(width - 22, row + 4, 6, row + 6);
      c.fill();
      line(c, 8, row + 6, width - 9, row + 1, "#bd9a72", .9);
    }
    for (let i = 0; i < 32; i++) {
      const px = 7 + rand() * (width - 15), py = 5 + rand() * (height - 12);
      line(c, px, py, px + 2, py - .7, "#84694e", .7);
    }
    c.restore();
  }
  function plot(c, { x, y, width, height, plot }, progress, time, threatened, visitorLabel) {
    const crop = plot.crop;
    c.save();
    c.translate(x, y);
    if (threatened) {
      c.strokeStyle = "#ad593d";
      c.lineWidth = 2.8 + Math.sin(time * 6) * .7;
      c.setLineDash([7, 4]);
      c.strokeRect(3, 3, width - 6, height - 7);
      c.setLineDash([]);
      paint(c, "M8 18 L14 6 L20 18Z", "#f7d393");
      paint(c, "M14 10v4 M14 16v.4", null, ink, 1.3);
    }
    if (crop) {
      const dead = crop.status === "destroyed";
      for (const offset of [-36, 0, 36]) {
        c.save();
        c.translate(width / 2 + offset, 32 + (offset ? 2 : -2));
        root.BirdRush.art.crop(c, crop.cropType, progress, dead, Math.sin(time * 2 + offset));
        c.restore();
      }
      const label = dead ? "Clear" : visitorLabel || root.BirdRush.config.plotLabel(crop) || progress + "%";
      c.fillStyle = dead ? "#efd8bf" : "#f5eccf";
      c.fillRect(width / 2 - 51, height - 17, 102, 13);
      c.fillStyle = "#463e31";
      c.font = "bold 11px Georgia, serif";
      c.textAlign = "center";
      c.fillText(label, width / 2, height - 7);
    }
    c.restore();
  }

  Object.assign(root.BirdRush.art, { createScenery, plot, line });
})(globalThis);
