(function (root) {
  const art = root.BirdRush.art;
  const { paint, oval, ink } = art;
  const skinInk = { coral: "#b26753", teal: "#50877e", gold: "#c99c4e", violet: "#8f7797" };
  function portrait(c, avatar, gender) {
    const female = gender.label === "Female";
    c.save();
    c.lineJoin = c.lineCap = "round";
    paint(c, "M-11 -33 Q-12 -44 -6 -49 Q4 -53 12 -45 L13 -38 L16 -34 L12 -33 Q12 -22 4 -22 L4 -17 L-8 -16Z", "#deb18b");
    paint(c, "M-11 -41 Q-4 -48 12 -43 Q10 -40 7 -39 L4 -39 L3 -34 L-2 -31 L-4 -27 L-11 -31Z", gender.hair);
    if (female) paint(c, "M-9 -34 Q-19 -35 -16 -24 Q-14 -20 -17 -18 Q-5 -20 -5 -31Z", gender.hair);
    paint(c, "M-7 -28 L-1 -23 L5 -24 L7 -18 L-3 -15 L-10 -21Z", "#bd8062", null);
    paint(c, "M-12 -21 Q-4 -23 4 -19 Q12 -18 13 -9 L16 12 Q6 16 -16 12 L-17 -8Z", avatar.shirt);
    paint(c, "M-8 -20 L-1 -15 L5 -20 L8 -17 L4 -11 L-12 -16Z", "#c39769");
    paint(c, "M-15 7 Q-4 10 12 7 M0 -13 l2 19 M-13 -6 l4 2", null, "#a4a58a", 0.85);
    paint(
      c,
      "M-14 -42 Q-11 -49 -8 -54 Q-5 -57 2 -54 Q7 -55 8 -48 L10 -44 Q14 -44 19 -42 Q16 -39 1 -40 Q-15 -39 -18 -42Z",
      avatar.stock,
    );
    paint(c, "M-12 -46 Q-2 -44 9 -46 L10 -43 Q0 -41 -13 -43Z", "#584e40", null);
    paint(c, "M-7 -52 q4 -2 8 0 M-14 -42 q11 2 26 0", null, "#d9bd91", 0.9);
    oval(c, 9, -38, 0.9, 0.9, ink);
    c.restore();
  }

  const aliases = {
    normal_bird: "sparrow",
    tough_bird: "falcon",
    golden_bird: "golden",
    hunting: "sparrow",
    farm: "sprout",
    pk: "flags",
    ghost: "letter",
    "hits-20": "reticle",
    "flocks-2": "wing",
    settings: "gear",
    market: "basket",
    coins: "coin",
    practice: "bot",
  };
  function picture(id) {
    const img = document.createElement("img");
    img.className = "field-illustration";
    img.alt = "";
    img.src = "assets/plates/" + (aliases[id] || id) + ".png";
    return img;
  }
  Object.assign(art, { portrait, skinInk, picture });
})(globalThis);
