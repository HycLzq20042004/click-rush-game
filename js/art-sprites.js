(function (root) {
  const ink = "#39352d",
    cream = "#fff1cc";
  const paths = new Map();
  // Only fixed illustration outlines are interned. Animated poses transform the context.
  function paint(c, outline, fill, stroke = ink, width = 1.15) {
    if (!paths.has(outline)) paths.set(outline, new Path2D(outline));
    const path = paths.get(outline);
    if (fill) {
      c.fillStyle = fill;
      c.fill(path);
    }
    if (stroke) {
      c.lineWidth = width;
      c.strokeStyle = stroke;
      c.stroke(path);
    }
  }
  function oval(c, x, y, w, h, color, angle = 0) {
    c.fillStyle = color;
    c.beginPath();
    c.ellipse(x, y, w, h, angle, 0, Math.PI * 2);
    c.fill();
  }
  function sparkle(c, x, y, size) {
    c.save();
    c.translate(x, y);
    c.scale(size, size);
    paint(c, "M0 -1 Q.08 -.14 .8 0 Q.12 .1 0 1 Q-.1 .1 -.8 0 Q-.12 -.12 0 -1Z", cream, "#a47739", 0.12);
    c.restore();
  }
  // Back, mantle, flight feathers and breast washes are independent pigment layers.
  const plumage = {
    sparrow: ["#ae7950", "#87583b", "#655249", "#e8cea4"],
    jay: ["#89aab0", "#648693", "#405967", "#e4ddc5"],
    cardinal: ["#cc795c", "#ac5848", "#784b42", "#ecc49c"],
    owl: ["#af9b7a", "#8b7865", "#60564c", "#e6d6af"],
    falcon: ["#95a1a4", "#6d8087", "#475860", "#e0c9a5"],
    eagle: ["#a78963", "#88704f", "#574d43", "#e5c294"],
    kite: ["#bb8967", "#957353", "#66524a", "#e9c7a3"],
    golden: ["#ebc466", "#ce9441", "#a77841", "#f6df9a"],
    protected: ["#f3e9da", "#e7d2c5", "#a79e96", "#f8efdf"],
  };
  function bird(c, kind, flap = 0, flash = 0) {
    const [back, mantle, flight, breast] = plumage[kind] || plumage.sparrow;
    const swift = ["jay", "falcon", "kite"].includes(kind);
    const raptor = ["eagle", "kite", "falcon"].includes(kind);
    const pulse = Math.sin(flap + 0.52 * Math.sin(flap));
    c.save();
    c.lineJoin = c.lineCap = "round";
    c.rotate(-0.07 + 0.045 * pulse);
    if (kind === "protected") {
      oval(c,0,0,29,23,"#cbe9cb63","#b8a45c",1);
      paint(c,"M-24 1Q-16 -4 -7 -5Q1 -6 12 -14Q17 -18 21 -14Q21 -12 17 -11Q10 -10 4 1Q-5 12 -20 5Z","#f3e9da");
      paint(c,"M18 -14Q29 -15 30 -5Q26 -11 19 -11Z","#634948");
      oval(c,17,-14,2,1.6,"#ac5d50");
      c.save(); c.rotate(pulse*.28);
      paint(c,"M0 2Q-10 0 -26 -22L-20 -19L-24 -26Q-10 -22 2 -9Q8 0 0 2Z","#eed7c6");
      paint(c,"M-19 -19L-3 -3M-13 -18L0 -5",null,"#a8998e",.85); c.restore();
      paint(c,"M-12 5l-15 9m16 -10l-10 12",null,"#985a4b",1);
      paint(c,"M8 14Q7 6 20 5Q21 16 8 14Z","#609c74","#305b49",1.1);
      paint(c,"M8 15L17 8",null,cream,.85); c.restore(); return;
    }
    if (kind === "golden") {
      sparkle(c, -33, -1 + 2 * pulse, 3.8);
      sparkle(c, -41, 5, 2);
    }
    c.save();
    c.translate(-10, 1);
    c.rotate(0.09 * pulse);
    paint(
      c,
      swift ? "M3 -2 L-25 -8 L-15 0 L-23 5 Q-9 4 4 3Z" : "M3 -2 Q-5 -4 -19 -5 L-18 -2 L-20 -1 L-17 1 L-17 3 Q-6 5 4 3Z",
      flight,
    );
    paint(c, "M-15 -2 L-3 1 M-13 1 L-4 2", null, back, 0.7);
    c.restore();
    c.save();
    c.translate(1, -3);
    c.rotate(0.28 - pulse * 0.43);
    c.scale(0.85, 0.76);
    paint(c, "M1 4 Q-3 -7 -19 -24 Q-18 -15 -13 -6 L-16 -7 Q-10 4 1 4Z", mantle, ink, 1);
    c.restore();
    const body =
      kind === "owl"
        ? "M-18 1 Q-12 -10 0 -8 Q4 -15 12 -14 Q22 -11 18 0 Q14 13 -1 11 Q-10 10 -18 1Z"
        : "M-19 1 Q-12 -7 -1 -7 Q5 -8 7 -12 Q16 -18 19 -8 Q20 -3 15 2 Q11 8 0 10 Q-11 11 -19 1Z";
    paint(c, body, back);
    paint(c, "M-16 2 Q-7 6 2 3 Q11 0 17 -5 Q16 5 7 8 Q-6 14 -16 2Z", breast, null);
    paint(c, "M-12 5 Q-3 11 5 8 M2 5 l2 1 m2 -3 l2 1 m1 -4 l2 1", null, mantle, 0.7);
    if (kind === "owl") {
      oval(c, 11, -7, 6, 6, cream);
      paint(c, "M5 -10 Q10 -15 17 -9", null, flight, 1.4);
    } else {
      paint(c, "M5 -6 Q9 -12 17 -10 L18 -8 Q12 -9 8 -4Z", cream, null);
      paint(c, "M7 -5 Q11 -9 16 -8", null, flight, 1.15);
    }
    if (kind === "cardinal" || kind === "jay") paint(c, "M6 -10 L3 -18 Q9 -16 13 -12", mantle);
    paint(c, raptor ? "M17 -8 Q25 -9 22 -3 L20 -5 L17 -4Z" : "M17 -8 L24 -6 L17 -4Z", "#c79b60");
    oval(c, 14, -8, 2, 2.2, ink);
    oval(c, 14.5, -8.8, 0.68, 0.68, "#fff9e4");
    c.save();
    c.translate(-1, -2);
    c.rotate(0.12 + 0.4 * pulse);
    c.scale(swift ? 1.19 : 1, (0.74 + 0.32 * pulse) * (raptor ? 1.22 : 1));
    paint(
      c,
      raptor
        ? "M4 3 Q1 -8 -8 -14 L-24 -26 L-19 -16 L-26 -23 L-21 -13 L-26 -18 Q-23 -9 -16 -5 L-19 -7 Q-14 3 -5 6 Q2 7 4 3Z"
        : "M4 3 Q2 -4 -5 -9 Q-14 -14 -24 -21 Q-24 -15 -19 -9 L-22 -12 Q-20 -5 -14 -1 L-17 -3 Q-12 5 -4 6 Q2 7 4 3Z",
      flight,
    );
    paint(c, "M3 2 Q1 -6 -8 -9 L-17 -15 Q-13 -5 -7 -1 Q-3 4 3 2Z", mantle, null);
    paint(c, "M-21 -17 Q-14 -9 -8 -5 M-18 -9 Q-12 -3 -6 -1 M-13 -2 Q-8 3 -4 3", null, back, 0.85);
    paint(c, "M-6 -6 q3 0 4 3 m-7 -1 q2 0 3 2", null, cream, 0.8);
    c.restore();
    if (kind === "golden") sparkle(c, 6, -9, 2.1);

    if (flash > 0) {
      c.globalAlpha *= Math.min(0.86, flash / 6);
      paint(c, body, "#fffae9", null);
    }
    c.restore();
  }

  function feather(c, hue, form = 0) {
    c.save();
    c.rotate(form * 0.19);
    c.scale(1 + form * 0.12, 1);
    paint(c, "M-7 1 Q-6 -4 3 -4 L2 -2 L6 -3 Q7 2 -4 2Z", hue, ink, 0.6);
    paint(c, "M-8 3 Q-3 0 4 -2 M-1 0 l1 -2", null, cream, 0.6);
    c.restore();
  }

  // x = 44 is the muzzle in hunterGunTip's local coordinates for every catalog item.
  function gun(c, weapon, accent = "#ad6650", recoil = 0) {
    const mag = weapon.magazine,
      power = weapon.damage,
      legend = weapon.id === "legend-10";
    const wood = ["#af7851", "#aa805a", "#956e4d", "#b58b5f"][mag % 4];
    c.save();
    c.lineCap = c.lineJoin = "round";
    c.translate(-recoil, 0);
    c.scale((44 + recoil) / 44, 1);
    if (mag === 5 || mag === 8 || legend) {
      paint(c, "M-17 5 Q2 21 24 2 Q8 22 -17 7Z", "#ad8763", ink, 0.75);
    }
    c.save();
    c.scale(mag === 3 ? 0.72 : mag >= 8 ? 1.13 : 1, mag === 6 || power > 1 ? 1.15 : 1);
    paint(c, "M-21 -1 Q-14 -3 -8 -2 L4 -4 L13 -2 L10 2 L-4 3 Q-8 3 -11 7 L-21 9 Q-23 6 -21 -1Z", wood);
    paint(c, "M-19 2 Q-13 -1 -8 0 M-19 5 Q-14 1 -11 2", null, "#714d39", 0.7);
    if (mag >= 6) paint(c, "M-20 0 L-18 -1 L-18 7 L-20 8Z", "#686c60", ink, 0.65);
    if (mag === 9 || legend) paint(c, "M-17 -2 Q-14 -6 -6 -5 L-5 -3Z", "#735e47");
    c.restore();
    paint(c, "M-3 2 Q-2 10 4 5 L6 2", null, ink, 1);
    paint(c, "M3 -4 L43 -3.7 L44 -.3 L4 0Z", "#697678");
    paint(c, "M9 -3 L42 -3", null, "#e7dbb9", 0.7);
    if (power > 1) paint(c, "M6 0 L43 -1 L44 1.5 L6 2.7Z", "#838c88", ink, 0.85);
    if (mag > 3) {
      c.save();
      c.scale(0.55 + mag * 0.06, 1);
      paint(c, "M8 0 L27 -1 L26 2 Q16 5 8 3Z", wood);
      paint(c, "M12 2 L21 1", null, cream, 0.6);
      c.restore();
    }
    if (mag >= 7 || power >= 3) paint(c, "M8 -5 v-2 h-2 v-2 h18 v2 h-3 v2 M9 -8 h12", "#778584", ink, 1);
    if (mag === 6 || mag === 10 || power >= 4)
      paint(c, "M29 -4 L30 -6.5 L32 -6.5 L33 -4 M34 -3.5 v2 M37 -3.5 v2", null, ink, 0.85);
    if (mag === 4 || mag === 8) paint(c, "M9 0 L15 0 L15 3 L10 4Z", "#b39869", ink, 0.7);
    if (legend) paint(c, "M-19 1 l4 -1 -1 3 -3 2Z M29 -4 l3 0 0 3 -3 0Z", "#e6bc65", null);
    paint(c, "M0 -4 L7 -4 L7 1 L0 2Z", accent);
    oval(c, 2, -1, 0.9, 0.9, cream);
    c.restore();
  }

  function crop(c, type, progress, dead, breeze = 0) {
    const berry = type === "shield_berry",
      gold = type === "golden_carrot";
    const grown = progress >= 62,
      ripe = progress >= 85;
    c.save();
    c.rotate(dead ? -0.36 : 0.035 * breeze);
    const scale = 0.48 + (0.52 * progress) / 100;
    c.scale(scale, scale);
    if (grown && !berry) {
      paint(
        c,
        "M-8 -4 Q-10 -10 0 -10 Q9 -10 8 -3 Q7 3 0 13 l-4 4 Q-2 12 -4 8Z",
        dead ? "#a99170" : gold ? "#e5b14d" : "#d67e47",
      );
      paint(c, "M-6 -5 Q-5 -8 1 -8 M-3 1 l3 -1 M2 5 l3 -1", null, cream, 1.1);
    }
    if (progress < 18 && !dead) {
      paint(c, "M0 3 Q1 -3 -1 -6 M-1 -5 Q-11 -3 -12 -11 Q-5 -13 -1 -5Z M-1 -5 Q4 -15 11 -13 Q11 -5 -1 -5Z", "#8da47a");
      paint(c, "M-8 -9 L-1 -5 L8 -11", null, "#d2d5a2", 0.8);
      c.restore();
      return;
    }
    const leaf = dead ? "#ab946b" : "#739068";
    for (let i = -1; i <= 1; i++) {
      c.save();
      c.translate(0, grown && !berry ? -8 : 0);
      c.rotate(i * 0.68 + (dead ? i * 0.45 : 0));
      if (dead) {
        paint(c, "M0 1 Q-4 -10 -10 -8 Q-16 -6 -14 1 Q-12 -4 -9 -3 Q-5 -3 0 1Z", leaf);
        paint(c, "M0 1 Q-8 -10 -13 -4", null, "#806e53", 0.8);
      } else {
        paint(c, "M0 1 Q-8 -7 -4 -16 Q1 -12 2 -8 Q4 -13 5 -15 Q8 -6 0 1Z", leaf);
        paint(c, "M0 1 Q-1 -5 -3 -12", null, "#c5c99a", 0.8);
      }
      c.restore();
    }
    if (berry && grown) {
      for (const [x, y] of [
        [-5, -6],
        [5, -6],
        [0, 0],
      ]) {
        oval(c, x, y, 5.5, 6, ink);
        oval(c, x, y, 4.7, 5.2, dead ? "#94877b" : "#747c9b");
        oval(c, x - 1.5, y - 2, 1.6, 1.1, cream);
      }
    }
    if (ripe && !dead) sparkle(c, 11, -16, 2.5 + 0.7 * breeze);
    c.restore();
  }
  function farmDog(c, dog, time) {
    const sitting = dog.pose === "sit", alert = dog.pose === "alert", running = dog.pose === "chase";
    const stride = Math.sin(time * (running ? 17 : 8));
    c.save();
    c.translate(dog.x, 254);
    c.scale(dog.direction, 1);
    oval(c, 0, 1, 22, 3, "#858262");
    if (running) c.rotate(-.09);
    c.lineCap = c.lineJoin = "round";
    c.translate(0, sitting ? 1 : -Math.abs(stride) * (running ? 2.5 : .8));
    c.save();
    c.translate(-15, sitting ? -8 : -15);
    c.rotate(Math.sin(time * (alert ? 3 : 8)) * (alert ? .08 : .28));
    paint(c, "M2 4 Q-8 6 -17 -4 Q-21 -11 -17 -14 Q-13 -7 -10 -8 Q-6 -2 2 -2Z", "#bc8758");
    paint(c, "M-17 -14 Q-13 -7 -10 -8 L-8 -4 Q-17 -3 -17 -14Z", cream, null);
    c.restore();
    for (const x of [-12, 9]) {
      c.save(); c.translate(x, -6); c.rotate(sitting || alert ? 0 : stride * (x > 0 ? .5 : -.5));
      paint(c, "M-3 -5 L2 -4 L2 4 Q7 4 6 7 L-2 7Z", "#e2c6a0");
      c.restore();
    }
    paint(c, sitting ? "M-18 -1 Q-24 -9 -15 -17 Q-5 -18 6 -26 L14 -19 L12 -8 Q7 -1 -8 0Z"
      : "M-17 -7 Q-23 -21 -10 -22 Q-2 -21 6 -24 L14 -20 L12 -8 Q4 -4 -7 -7Z", "#be895c");
    paint(c, "M-13 -18 Q-2 -21 8 -22 Q5 -15 -4 -14Z", "#946e52", null);
    paint(c, "M4 -23 L14 -29 L20 -20 Q20 -12 10 -8 L6 -10 L7 -14 L3 -16Z", cream);
    c.translate(12, alert ? -27 : -24);
    paint(c, "M-7 1 L-9 -14 L-1 -9 Q3 -12 7 -10 L10 -16 L12 -5 L18 -1 L21 0 Q21 6 12 6 Q5 12 -2 7Z", "#bf8c60");
    paint(c, "M-7 -11 L-3 -6 L-6 -4Z", "#805e4c", null);
    paint(c, "M5 -6 Q10 -7 12 -2 L19 0 L18 5 Q10 8 6 5 L3 7Z", cream, null);
    paint(c, "M-5 -8 Q-9 -9 -10 -3 L-11 5 Q-10 10 -6 8 Q-2 4 -2 -3Z", "#906747");
    paint(c, "M-8 -4 Q-6 -5 -6 -6 M-9 2 l1 -3", null, "#c09a74", .65);
    oval(c, 9, -4, 1.65, 1.8, ink); oval(c, 9.4, -4.6, .55, .55, cream);
    oval(c, 19.8, .2, 2, 1.6, ink);
    paint(c, "M8 5 Q14 7 17 4 M-4 9 Q2 12 7 8", null, "#634b3e", .8);
    paint(c, "M-5 7 Q1 11 7 8 L5 12 L0 16 L-2 11Z", "#698e83");
    c.restore();
  }
  const art = { farmDog, ink, cream, paint, oval, sparkle, bird, feather, gun, crop, plumage };
  root.BirdRush.art = art;
})(globalThis);
