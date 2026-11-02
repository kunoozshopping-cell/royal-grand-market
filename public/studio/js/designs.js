const LibraryDesigns = (() => {
  const kinds = {
    shirt: { total: 100000, label: "Shirt", w: 1200, h: 1600, sizeId: "tshirt" },
    card: { total: 50000, label: "Card", w: 1920, h: 1080, sizeId: "card" },
    shoe: { total: 50000, label: "Shoes", w: 2400, h: 1350, sizeId: "card" },
    beauty: { total: 200000, label: "Beauty", w: 2400, h: 1800, sizeId: "card" },
    watch: { total: 50000, label: "Watch", w: 2400, h: 1800, sizeId: "card" },
    digital: { total: 200000, label: "Digital", w: 1400, h: 1800, sizeId: "digital" }
  };
  const lines = {
    shirt: ["HOLD\nFAST", "RISE\nUP", "DAY\nONE", "KEEP\nON", "MOVE\nOUT", "STAND\nTALL", "OPEN\nROAD", "STAY\nKIND", "SOFT\nDAY", "CLEAR\nMIND", "TRUE\nNORTH", "EASY\nGO", "WILD\nHEART", "QUIET\nHOUR", "NEW\nLIGHT", "SLOW\nSUN"],
    card: ["Studio session", "Project talk", "Group plan", "Flower board", "Welcome day", "Corner mart", "Fresh today", "Week list", "Order thanks", "Shop front", "Face mist", "Kind words", "Small gift", "Salon hour", "Daily care"],
    shoe: ["Fresh pair", "City step", "Open walk", "Soft sole", "Night pair", "Day drop", "Clean pair", "Light move", "Trail pair", "Court pair", "Rain pair", "Dawn pair"],
    beauty: ["Rose mist", "Soft cream", "Night oil", "Day balm", "Face wash", "Lip color", "Hair oil", "Body milk", "Lip tint", "Soft perfume", "Milk soap", "Quiet candle", "Warm palette", "Jade roller", "Cloud lotion", "Citrus wash"],
    watch: ["Quiet hours", "Night face", "Gold case", "Slim band", "City time", "Soft dial", "Round glass", "Day hands", "Mesh band", "Pocket time", "Blue dial", "Square face", "Rose case", "Steel link"],
    digital: ["Soft week", "Open day", "Quiet plan", "Little list", "Month light", "Stay kind", "Begin here", "Make room", "Slow Sunday", "Clear page", "Kind hours", "Day notes", "Week map", "Home list", "Gentle start", "Next page"]
  };

  function hex(hue, sat, light) {
    const s = sat / 100;
    const l = light / 100;
    const a = s * Math.min(l, 1 - l);
    const channel = (n) => {
      const k = (n + hue / 30) % 12;
      const value = l - a * Math.max(-1, Math.min(k - 3, Math.min(9 - k, 1)));
      return Math.round(255 * value).toString(16).padStart(2, "0");
    };
    return `#${channel(0)}${channel(8)}${channel(4)}`;
  }

  const plannerLooks = [
    { title: "Beige daily notes", files: ["PDF", "Daily"], keys: "beige daily notes minimalist journal", photo: 1 },
    { title: "Dark gold habit page", files: ["PDF", "Habits"], keys: "dark gold habit luxury", photo: 2 },
    { title: "Pastel weekly journal", files: ["PDF", "Weekly"], keys: "pastel weekly journal schedule", photo: 3 },
    { title: "Botanical week book", files: ["PDF", "Weekly"], keys: "botanical floral bloom boho", photo: 4 },
    { title: "Neon week board", files: ["PDF", "Weekly"], keys: "neon night cyber week", photo: 5 },
    { title: "Meal and movement plan", files: ["PDF", "Meals"], keys: "meal fitness movement", photo: 6 },
    { title: "Quiet budget tracker", files: ["PDF", "Budget"], keys: "budget finance tracker", photo: 7 },
    { title: "Spiral notes journal", files: ["PDF", "Notes"], keys: "spiral notes journal", photo: 8 },
    { title: "Blush ribbon journal", files: ["PDF", "Daily"], keys: "blush ribbon bloom", photo: 9 },
    { title: "Marble focus page", files: ["PDF", "Daily"], keys: "marble focus", photo: 10 },
    { title: "Blue week book", files: ["PDF", "Weekly"], keys: "blue week book", photo: 11 },
    { title: "Olive garden notes", files: ["PDF", "Notes"], keys: "olive garden notes", photo: 12 },
    { title: "Sunset glow journal", files: ["PDF", "Daily"], keys: "sunset glow journal", photo: 13 },
    { title: "Ledger page", files: ["PDF", "Budget"], keys: "ledger budget page", photo: 14 },
    { title: "Lilac quiet notes", files: ["PDF", "Notes"], keys: "lilac quiet notes", photo: 15 },
    { title: "Field journal", files: ["PDF", "Notes"], keys: "field journal kraft", photo: 16 }
  ];

  const cardLooks = [
    { title: "Studio session", keys: "flower floral presentation session" },
    { title: "Project talk", keys: "flower presentation project" },
    { title: "Group plan", keys: "flower group plan" },
    { title: "Flower board", keys: "flower board" },
    { title: "Welcome day", keys: "flower welcome" },
    { title: "Corner mart", keys: "grocery mart shop" },
    { title: "Fresh today", keys: "grocery fresh market" },
    { title: "Week list", keys: "grocery list weekly" },
    { title: "Order thanks", keys: "grocery thanks order" },
    { title: "Shop front", keys: "grocery retail shop" },
    { title: "Face mist", keys: "beauty face care" },
    { title: "Kind words", keys: "beauty testimonial words" },
    { title: "Small gift", keys: "beauty gift giveaway" },
    { title: "Salon hour", keys: "beauty salon" },
    { title: "Daily care", keys: "beauty care daily" }
  ];

  function piece(kind, index, n, extra) {
    return { id: `${kind}${index}-${n}`, opacity: 1, ...extra };
  }

  function at(kind, index) {
    const spec = kinds[kind];
    if (!spec || index < 0 || index >= spec.total) return null;
    const hue = (index * 47) % 360;
    const accent = hex(hue, 62, 42);
    const paper = hex((hue + 36) % 360, 24, 96);
    const ink = hex(hue, 30, 16);
    const light = "#fffdf8";
    const phrase = lines[kind][index % lines[kind].length];
    const { w, h } = spec;
    let bg2 = "";
    let n = 1;
    const shape = (type, x, y, sw, sh, fill) => piece(kind, index, n++, { type, x, y, w: sw, h: sh, fill });
    const word = (text, x, y, sw, sh, extra) => piece(kind, index, n++, {
      type: "text", x, y, w: sw, h: sh, text, size: 64, font: "Georgia", color: ink, align: "center", bold: true, ...extra
    });
    const photoOf = (photos, x, y, sw, sh, slot) => {
      const count = photos.length;
      const pick = ((index * 7 + slot * 3) % count + count) % count;
      const pan = 0.4 + ((index * 5 + slot * 7) % 20) / 100;
      return piece(kind, index, n++, {
        type: "image", x, y, w: sw, h: sh, src: photos[pick],
        panX: pan, panY: 1 - pan, tone: ((index * 13 + slot * 9) % 37) - 18, pick
      });
    };
    let bg = paper;
    let elements = [];
    if (kind === "shirt") {
      const photos = ["img/tee-white.jpg", "img/tee-black.jpg", "img/tee-navy.jpg", "img/tee-sand.jpg", "img/tee-sage.jpg", "img/tee-gray.jpg", "img/tee-wine.jpg", "img/tee-cream.jpg", "img/tee-rust.jpg", "img/tee-sky.jpg", "img/tee-olive.jpg", "img/tee-blush.jpg"];
      const shot = photoOf(photos, 0, 0, w, h, 0);
      const darkShirt = shot.pick === 1 || shot.pick === 2 || shot.pick === 6;
      const print = darkShirt ? "#f6f3ee" : hex(hue, 42, 18);
      bg = "#f4f1ec";
      elements = [
        shot,
        word(phrase, 250, 560, 700, 300, { font: "Impact", size: 72 + (index % 5) * 6, color: print, align: "center" })
      ];
    } else if (kind === "shoe") {
      const poster = index % 8;
      const hot = hex(hue, 72, 48);
      const cream = "#f6f1e8";
      const dark = "#14110f";
      const big = { font: "Impact", align: "left", bold: true };
      const photos = ["img/shoe-white.jpg", "img/shoe-black.jpg", "img/shoe-pair.jpg", "img/shoe-tan.jpg", "img/shoe-navy.jpg", "img/shoe-row.jpg"];
      const shoeAt = (x, y, sw, sh, photo) => photoOf(photos, x, y, sw, sh, photo);
      const offer = (x, y, bw, bh, fill, color) => [
        piece(kind, index, n++, { type: "rect", x, y, w: bw, h: bh, fill, radius: 18 }),
        word("Your offer", x, y, bw, bh, { size: Math.round(bh * 0.42), font: "Impact", color, align: "center" })
      ];
      if (poster === 0) {
        bg = dark;
        elements = [
          word(phrase, 80, 180, 1000, 240, { ...big, size: 108, color: light }),
          word("A fresh pair for the week", 84, 450, 900, 70, { size: 32, bold: false, align: "left", color: "#d9d0c4" }),
          ...offer(84, 580, 480, 110, hot, light),
          shoeAt(1280, 180, 980, 980, 0)
        ];
      } else if (poster === 1) {
        bg = cream;
        elements = [
          shoeAt(80, 160, 1020, 1020, 1),
          word(phrase, 1280, 260, 980, 240, { ...big, size: 100, color: ink }),
          word("Made for everyday walking", 1284, 530, 900, 70, { size: 30, bold: false, align: "left", color: "#6d655c" }),
          ...offer(1284, 680, 480, 110, dark, light)
        ];
      } else if (poster === 2) {
        bg = hot;
        elements = [
          word(phrase, 80, 50, w - 160, 200, { ...big, size: 110, color: light, align: "center" }),
          shoeAt(700, 250, 1000, 800, 2),
          ...offer(900, 1080, 600, 120, dark, light)
        ];
      } else if (poster === 3) {
        bg = cream;
        elements = [
          shape("rect", 0, 0, w * 0.46, h, dark),
          word(phrase, 70, 220, 900, 260, { ...big, size: 96, color: light }),
          ...offer(70, 560, 460, 110, hot, light),
          shoeAt(1240, 160, 1020, 1020, 3)
        ];
      } else if (poster === 4) {
        bg = "#1c1916";
        elements = [
          word(phrase, 80, 70, w - 160, 200, { ...big, size: 100, color: light, align: "center" }),
          shoeAt(160, 280, 980, 780, 0),
          shoeAt(1260, 280, 980, 780, 4),
          ...offer(900, 1100, 600, 120, hot, light)
        ];
      } else if (poster === 5) {
        bg = "#f3efe6";
        elements = [
          word(phrase, 80, 60, w - 160, 160, { ...big, size: 84, color: ink, align: "center" }),
          shoeAt(220, 240, 1960, 720, 5),
          ...offer(900, 980, 600, 120, dark, light)
        ];
      } else if (poster === 6) {
        bg = "#f7f4ef";
        elements = [
          shape("rect", 70, 70, w - 140, h - 140, dark),
          word(phrase, 140, 160, 1000, 280, { ...big, size: 108, color: light }),
          ...offer(140, 520, 480, 110, hot, light),
          shoeAt(1220, 180, 980, 980, 1)
        ];
      } else {
        bg = hex(hue, 28, 92);
        elements = [
          shape("rect", 0, 0, w, 220, dark),
          word(phrase, 80, 40, w - 160, 150, { ...big, size: 84, color: light, align: "center" }),
          shoeAt(760, 250, 900, 780, 4),
          ...offer(860, 1060, 680, 130, hot, light)
        ];
      }
    } else if (kind === "beauty") {
      const photos = ["img/product-bottle.jpg", "img/product-jar.jpg", "img/product-tube.jpg", "img/product-dropper.jpg", "img/product-compact.jpg", "img/product-lip.jpg", "img/product-perfume.jpg", "img/product-soap.jpg", "img/product-candle.jpg", "img/product-palette.jpg", "img/product-roller.jpg"];
      const poster = index % 7;
      const hot = hex(hue, 62, 46);
      bg = "#f6f1ea";
      const offer = (x, y) => [
        piece(kind, index, n++, { type: "rect", x, y, w: 460, h: 100, fill: hot, radius: 18 }),
        word("Your offer", x, y, 460, 100, { size: 40, font: "Impact", color: light, align: "center" })
      ];
      if (poster === 6) {
        elements = [
          photoOf(photos, 0, 0, w * 0.5, h, 0),
          photoOf(photos, w * 0.5, 0, w * 0.5, h, 1),
          word(phrase, 80, 70, 900, 140, { font: "Georgia", size: 72, color: light, align: "left" }),
          ...offer(80, h - 220)
        ];
      } else {
        elements = [
          photoOf(photos, 0, 0, w, h, 0),
          piece(kind, index, n++, { type: "rect", x: 0, y: h * 0.72, w, h: h * 0.28, fill: "rgba(20,16,12,.42)" }),
          word(phrase, 70, h * 0.74, w * 0.55, 120, { font: "Georgia", size: 64, color: light, align: "left" }),
          ...offer(w - 560, h - 180)
        ];
      }
    } else if (kind === "watch") {
      const photos = ["img/watch-gold.jpg", "img/watch-silver.jpg", "img/watch-chrono.jpg", "img/watch-square.jpg", "img/watch-rose.jpg", "img/watch-mesh.jpg", "img/watch-pocket.jpg", "img/watch-blue.jpg"];
      const poster = index % 6;
      const hot = hex(hue, 70, 46);
      bg = "#f4f1ea";
      const offer = (x, y) => [
        piece(kind, index, n++, { type: "rect", x, y, w: 460, h: 100, fill: hot, radius: 18 }),
        word("Your offer", x, y, 460, 100, { size: 40, font: "Impact", color: light, align: "center" })
      ];
      if (poster === 5) {
        elements = [
          photoOf(photos, 0, 0, w * 0.5, h, 0),
          photoOf(photos, w * 0.5, 0, w * 0.5, h, 1),
          piece(kind, index, n++, { type: "rect", x: 40, y: 48, w: 860, h: 150, fill: "rgba(16,14,12,.45)", radius: 16 }),
          word(phrase, 70, 60, 800, 126, { font: "Georgia", size: 60, color: light, align: "left" }),
          ...offer(70, h - 210)
        ];
      } else {
        elements = [
          photoOf(photos, 0, 0, w, h, 0),
          piece(kind, index, n++, { type: "rect", x: 0, y: h * 0.74, w, h: h * 0.26, fill: "rgba(16,14,12,.4)" }),
          word(phrase, 70, h * 0.76, w * 0.52, 120, { font: "Georgia", size: 64, color: light, align: "left" }),
          ...offer(w - 560, h - 170)
        ];
      }
    } else if (kind === "digital") {
      const look = plannerLooks[index % plannerLooks.length];
      const named = [
        { band: "#8a6844", soft: "#f6efe6", wash: "#f3e6d4", ink: "#3b3228", paper: "#fffaf4", line: "#e4d3c0" },
        { band: "#c6a15b", soft: "#14120f", wash: "#2a241c", ink: "#f4e7c8", paper: "#1c1915", line: "#4a4034" },
        { band: "#d4537e", soft: "#fde7f1", wash: "#f8d5e4", ink: "#5a3146", paper: "#fff6fa", line: "#f0c4d4" },
        { band: "#3d6a46", soft: "#e7f0e4", wash: "#dcead4", ink: "#243226", paper: "#f7fbf5", line: "#cfe0c8" },
        { band: "#ff4fa3", soft: "#0d1224", wash: "#1c2442", ink: "#e7f7ff", paper: "#161b30", line: "#31406d" },
        { band: "#2f7d4a", soft: "#e5f3ea", wash: "#d7eddf", ink: "#1d3b2b", paper: "#f3fbf6", line: "#c5e2d0" },
        { band: "#a56b2b", soft: "#f6f0e4", wash: "#f3e6d0", ink: "#3a3124", paper: "#fffaf2", line: "#ead9c0" },
        { band: "#6e5946", soft: "#fbf6ef", wash: "#f3ebe3", ink: "#2c2824", paper: "#ffffff", line: "#e6dbd0" },
        { band: "#c45b78", soft: "#fdeef3", wash: "#f8d5e2", ink: "#4a2434", paper: "#fff7fa", line: "#f0c9d6" },
        { band: "#6d6a74", soft: "#f4f2f6", wash: "#e6e4ea", ink: "#2a2830", paper: "#fbfbfd", line: "#dddbe2" },
        { band: "#2d5f8a", soft: "#e7f1f8", wash: "#d5e6f4", ink: "#1a3148", paper: "#f5f9fc", line: "#c9dced" },
        { band: "#5c6b3a", soft: "#eef2e4", wash: "#e0e8d0", ink: "#2c331c", paper: "#f8faf3", line: "#d5dfc4" },
        { band: "#c45c3a", soft: "#fdeee6", wash: "#f8d9cc", ink: "#4a2618", paper: "#fff8f4", line: "#f0d2c4" },
        { band: "#3e4a3a", soft: "#f3f1ea", wash: "#e7e2d4", ink: "#24281f", paper: "#fbfaf6", line: "#ddd6c6" },
        { band: "#7a5ea8", soft: "#f3eef8", wash: "#e6dcf2", ink: "#342848", paper: "#fbf8fd", line: "#ddd0ea" },
        { band: "#6a533c", soft: "#f3eee6", wash: "#e7ddcf", ink: "#2e261c", paper: "#fbf8f3", line: "#e0d4c4" }
      ];
      const tone = index < 16 ? named[index] : {
        band: hex(hue, 46, 34), soft: hex(hue, 32, 94), wash: hex(hue, 28, 88),
        ink: hex(hue, 30, 16), paper: "#fffdf8", line: hex(hue, 16, 80)
      };
      const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
      const layout = index % 16;
      bg = tone.soft;
      const title = look.title;
      elements = [];
      const panel = (x, y, bw, bh, fill, radius = 0) => {
        const el = shape("rect", x, y, bw, bh, fill);
        el.radius = radius;
        elements.push(el);
      };
      const say = (text, x, y, bw, bh, extra) => elements.push(word(text, x, y, bw, bh, { color: tone.ink, ...extra }));
      const rule = (x, y, bw) => elements.push(piece(kind, index, n++, { type: "line", x, y, w: bw, h: 8, color: tone.line, stroke: 3 }));
      const sheet = () => panel(48, 40, w - 96, h - 80, tone.paper, 28);
      const head = () => {
        panel(48, 40, w - 96, 168, tone.band, 28);
        panel(48, 168, w - 96, 40, tone.band, 0);
        say(title, 88, 78, w - 190, 90, { size: 46, color: tone.paper, align: "left" });
      };
      const sprig = (x, y, s, turn) => {
        elements.push(piece(kind, index, n++, { type: "ellipse", x, y, w: s * 0.36, h: s, fill: tone.band, rotate: turn, opacity: 0.9 }));
        elements.push(piece(kind, index, n++, { type: "ellipse", x: x + s * 0.28, y: y + s * 0.18, w: s * 0.28, h: s * 0.72, fill: tone.wash, rotate: turn + 28, opacity: 0.95 }));
      };
      if (layout === 5) {
        sheet();
        head();
        const meals = ["Breakfast", "Lunch", "Dinner"];
        const left = 250;
        const col = (w - left - 80) / 3;
        meals.forEach((name, i) => say(name, left + i * col, 196, col - 16, 44, { size: 22, color: tone.band }));
        days.forEach((day, i) => {
          const y = 260 + i * 210;
          panel(76, y, 156, 184, tone.band, 16);
          say(day, 76, y + 58, 156, 60, { size: 26, color: tone.paper });
          for (let c = 0; c < 3; c++) panel(left + c * col, y, col - 16, 184, i % 2 ? tone.wash : "#ffffff", 16);
        });
      } else if (layout === 1) {
        sheet();
        head();
        for (let i = 0; i < 8; i++) {
          const y = 250 + i * 185;
          elements.push(shape("ellipse", 96, y, 72, 72, tone.band));
          say(String(i + 1), 96, y + 14, 72, 48, { size: 24, color: tone.paper });
          rule(200, y + 28, w - 320);
          rule(200, y + 78, w - 420);
        }
      } else if (layout === 2) {
        sheet();
        head();
        const col = (w - 120) / 7;
        days.forEach((day, i) => {
          const x = 64 + i * col;
          panel(x, 230, col - 14, h - 310, i % 2 ? tone.wash : "#ffffff", 18);
          panel(x, 230, col - 14, 78, tone.band, 18);
          panel(x, 270, col - 14, 40, tone.band, 0);
          say(day, x, 242, col - 14, 52, { size: 20, color: tone.paper });
          for (let r = 0; r < 6; r++) rule(x + 12, 360 + r * 210, col - 40);
        });
      } else if (layout === 4) {
        sheet();
        head();
        ["Move", "Focus", "Rest", "Plan"].forEach((name, i) => {
          const col = i % 2;
          const row = Math.floor(i / 2);
          const x = 80 + col * 640;
          const y = 250 + row * 740;
          panel(x, y, 600, 700, i % 2 ? tone.wash : "#ffffff", 24);
          panel(x, y, 600, 120, tone.band, 24);
          panel(x, y + 70, 600, 50, tone.band, 0);
          say(name, x, y + 28, 600, 64, { size: 36, color: tone.paper });
          rule(x + 40, y + 240, 500);
          rule(x + 40, y + 360, 500);
          rule(x + 40, y + 480, 420);
        });
      } else if (layout === 3) {
        sheet();
        sprig(8, 70, 160, -24);
        sprig(w - 150, h - 240, 180, 18);
        head();
        ["Water", "Walk", "Read", "Cook", "Rest", "Call"].forEach((name, i) => {
          const y = 250 + i * 240;
          panel(100, y, w - 200, 210, "#ffffff", 22);
          say(name, 140, y + 28, 360, 56, { size: 32, color: tone.band, align: "left" });
          rule(140, y + 120, w - 320);
          rule(140, y + 168, w - 420);
        });
      } else if (layout === 10) {
        sheet();
        head();
        days.forEach((day, i) => {
          const y = 240 + i * 214;
          panel(80, y, 220, 190, tone.band, 18);
          say(day, 80, y + 62, 220, 56, { size: 28, color: tone.paper });
          panel(320, y, w - 420, 190, i % 2 ? tone.wash : "#ffffff", 18);
          rule(360, y + 70, w - 520);
          rule(360, y + 130, w - 620);
        });
      } else if (layout === 13) {
        sheet();
        head();
        panel(80, 240, w - 160, 280, "#ffffff", 20);
        say("Dish", 110, 270, 400, 60, { size: 32, color: tone.band, align: "left" });
        rule(110, 380, w - 280);
        rule(110, 450, w - 360);
        say("Ingredients", 110, 560, 500, 56, { size: 28, color: tone.band, align: "left" });
        for (let i = 0; i < 6; i++) {
          const y = 640 + i * 160;
          panel(96, y + 16, 48, 48, tone.wash, 10);
          rule(170, y + 36, w - 300);
        }
      } else if (layout === 6) {
        sheet();
        head();
        say("Item", 100, 230, 500, 50, { size: 24, color: tone.band, align: "left", bold: false });
        say("Amount", w - 420, 230, 280, 50, { size: 24, color: tone.band, align: "right", bold: false });
        ["Rent", "Food", "Save", "Travel", "Home", "Other"].forEach((name, i) => {
          const y = 310 + i * 220;
          panel(80, y, w - 160, 180, i % 2 ? tone.wash : "#ffffff", 16);
          say(name, 110, y + 50, 420, 70, { size: 32, align: "left" });
          rule(w - 460, y + 100, 300);
        });
      } else if (layout === 9) {
        sheet();
        head();
        ["Focus", "Notes", "Next step", "People"].forEach((name, i) => {
          const y = 240 + i * 370;
          panel(80, y, w - 160, 340, "#ffffff", 20);
          panel(80, y, 18, 340, tone.band, 0);
          say(name, 130, y + 28, w - 260, 60, { size: 32, color: tone.band, align: "left" });
          rule(130, y + 140, w - 280);
          rule(130, y + 210, w - 280);
          rule(130, y + 280, w - 360);
        });
      } else if (layout === 15) {
        sheet();
        sprig(w - 160, 60, 150, 20);
        head();
        ["People", "Places", "Meals", "Notes"].forEach((name, i) => {
          const col = i % 2;
          const row = Math.floor(i / 2);
          const x = 80 + col * 640;
          const y = 250 + row * 720;
          panel(x, y, 600, 680, "#ffffff", 22);
          say(name, x + 28, y + 28, 520, 60, { size: 30, color: tone.band, align: "left" });
          for (let r = 0; r < 5; r++) rule(x + 36, y + 160 + r * 90, 500);
        });
      } else if (layout === 8) {
        sheet();
        head();
        for (let i = 0; i < 9; i++) {
          const y = 250 + i * 165;
          panel(96, y + 20, 56, 56, "#ffffff", 10);
          panel(108, y + 32, 32, 32, tone.wash, 6);
          rule(190, y + 46, w - 320);
        }
      } else if (layout === 12) {
        sheet();
        head();
        for (let i = 0; i < 4; i++) {
          const y = 250 + i * 360;
          elements.push(shape("ellipse", 96, y, 120, 120, tone.band));
          say(String(i + 1), 96, y + 28, 120, 64, { size: 36, color: tone.paper });
          panel(250, y, w - 340, 280, "#ffffff", 20);
          rule(290, y + 90, w - 430);
          rule(290, y + 160, w - 430);
          rule(290, y + 220, w - 500);
        }
      } else if (layout === 14) {
        sheet();
        head();
        ["Morning", "Midday", "Afternoon", "Evening", "Night"].forEach((name, i) => {
          const y = 240 + i * 290;
          panel(80, y, 280, 250, tone.band, 18);
          say(name, 80, y + 90, 280, 60, { size: 28, color: tone.paper });
          panel(390, y, w - 480, 250, "#ffffff", 18);
          rule(430, y + 80, w - 560);
          rule(430, y + 150, w - 560);
        });
      } else if (layout === 0) {
        sheet();
        head();
        ["Morning", "Afternoon", "Evening"].forEach((name, i) => {
          const x = 80 + i * 420;
          panel(x, 250, 390, h - 360, "#ffffff", 22);
          panel(x, 250, 390, 90, tone.band, 22);
          panel(x, 300, 390, 40, tone.band, 0);
          say(name, x, 268, 390, 56, { size: 26, color: tone.paper });
          for (let r = 0; r < 7; r++) rule(x + 28, 400 + r * 170, 330);
        });
      } else if (layout === 11) {
        sheet();
        head();
        for (let i = 0; i < 12; i++) rule(110, 280 + i * 120, w - 220);
      } else {
        sheet();
        head();
        ["Morning", "Afternoon", "Evening"].forEach((name, i) => {
          const y = 240 + i * 500;
          panel(80, y, w - 160, 460, "#ffffff", 22);
          panel(80, y, w - 160, 84, tone.band, 22);
          panel(80, y + 50, w - 160, 40, tone.band, 0);
          say(name, 110, y + 12, 500, 60, { size: 30, color: tone.paper, align: "left" });
          rule(120, y + 180, w - 250);
          rule(120, y + 270, w - 250);
          rule(120, y + 360, w - 320);
        });
      }
    } else if (kind === "card") {
      const look = cardLooks[index % cardLooks.length];
      const style = index % cardLooks.length;
      const petal = hex(hue, 46, 72);
      const leaf = hex((hue + 110) % 360, 38, 36);
      const blush = hex((hue + 330) % 360, 42, 86);
      const sage = hex((hue + 120) % 360, 24, 42);
      const gold = hex(42, 55, 58);
      const bloom = (x, y, s, color) => {
        const parts = [];
        for (let i = 0; i < 6; i++) {
          parts.push(piece(kind, index, n++, { type: "ellipse", x, y: y + s * 0.22, w: s, h: s * 0.34, fill: color, rotate: i * 30 }));
        }
        parts.push(shape("ellipse", x + s * 0.34, y + s * 0.28, s * 0.32, s * 0.32, light));
        return parts;
      };
      const leafShape = (x, y, s, turn) => piece(kind, index, n++, { type: "ellipse", x, y, w: s * 0.42, h: s, fill: leaf, rotate: turn });
      const script = { font: "Georgia", align: "center", bold: true };
      const poster = { font: "Impact", align: "center", bold: true };
      if (style === 0) {
        bg = "#f6f1e7";
        elements = [
          leafShape(40, 80, 280, -28), leafShape(180, 420, 320, 18), leafShape(80, 700, 240, -12),
          ...bloom(260, 140, 220, petal), ...bloom(120, 560, 180, blush),
          word(look.title, 620, 300, 1100, 220, { ...script, size: 92, align: "left", color: ink }),
          word("A quiet start for the group", 624, 540, 900, 70, { size: 32, bold: false, align: "left", color: "#6d655c" })
        ];
      } else if (style === 1) {
        bg = blush;
        elements = [];
        for (let i = 0; i < 14; i++) elements.push(shape("rect", i * 140, 0, 70, h, i % 2 ? "#fff7f4" : blush));
        elements.push(
          shape("rect", 220, 120, w - 440, h - 240, light),
          ...bloom(80, 40, 160, petal), ...bloom(w - 280, h - 280, 170, petal),
          word(look.title, 280, 340, w - 560, 180, { ...script, size: 84, color: ink }),
          word("Notes for the next meeting", 420, 560, w - 840, 60, { size: 28, bold: false, color: "#7a6f68" })
        );
      } else if (style === 2) {
        bg = "#f3eee4";
        elements = [
          shape("rect", 80, 70, w - 160, h - 140, light),
          ...bloom(1180, 160, 240, petal), ...bloom(1460, 520, 200, blush),
          leafShape(1280, 620, 260, 24),
          word(look.title, 160, 300, 900, 180, { ...script, size: 88, align: "left" }),
          word("Plan the work, then share it", 164, 520, 760, 60, { size: 30, bold: false, align: "left", color: "#6d655c" })
        ];
      } else if (style === 3) {
        bg = "#f7f4ee";
        elements = [
          shape("rect", 70, 70, 860, 440, blush),
          shape("rect", 990, 70, 860, 440, "#e7f0e4"),
          shape("rect", 70, 560, 860, 440, "#e7f0e4"),
          shape("rect", 990, 560, 860, 440, blush),
          ...bloom(140, 120, 150, petal), ...bloom(1060, 140, 140, leaf),
          word(look.title, 120, 760, 760, 120, { ...script, size: 64, align: "left" }),
          word("Four notes on one board", 1040, 800, 740, 70, { size: 28, bold: false, align: "left", color: "#5f6b58" })
        ];
      } else if (style === 4) {
        bg = light;
        elements = [
          shape("rect", w * 0.46, 0, w * 0.54, h, sage),
          ...bloom(980, 180, 260, blush), ...bloom(1380, 560, 220, petal),
          leafShape(1100, 700, 280, -20),
          word(look.title, 80, 340, 760, 180, { ...script, size: 84, align: "left", color: ink }),
          word("Come in and begin", 84, 560, 640, 60, { size: 30, bold: false, align: "left", color: "#6d655c" })
        ];
      } else if (style === 5) {
        bg = "#0f6f78";
        elements = [
          shape("rect", 0, 0, 28, h, gold),
          word(look.title, 80, 220, 1100, 220, { ...poster, size: 120, align: "left", color: light }),
          word("Open today  ·  Everything for the kitchen", 88, 470, 900, 70, { ...poster, size: 28, align: "left", color: "#d7f3f1" }),
          shape("bag", 1280, 280, 420, 520, light),
          shape("apple", 1180, 620, 180, 180, "#e25b4a")
        ];
      } else if (style === 6) {
        bg = "#c5362c";
        elements = [
          shape("burst", 1180, 80, 620, 620, "#f2c14e"),
          word("FRESH", 1180, 250, 620, 120, { ...poster, size: 72, color: ink }),
          word(look.title, 90, 240, 1000, 220, { ...poster, size: 110, align: "left", color: light }),
          word("Picked for the counter", 96, 490, 800, 70, { size: 32, bold: false, align: "left", color: "#ffe8df" }),
          shape("basket", 140, 640, 420, 300, "#f4e2c4"),
          shape("apple", 620, 680, 200, 200, "#7fbf4a")
        ];
      } else if (style === 7) {
        bg = "#fffdf8";
        elements = [
          shape("rect", 0, 0, w, 180, "#2f6b4f"),
          word(look.title, 80, 40, 800, 100, { ...poster, size: 72, align: "left", color: light }),
          shape("apple", 1560, 30, 120, 120, "#e25b4a")
        ];
        ["Milk", "Bread", "Fruit", "Greens", "Rice"].forEach((item, row) => {
          elements.push(shape("rect", 120, 260 + row * 140, w - 240, 4, "#e4ddd2"));
          elements.push(word(item, 140, 280 + row * 140, 500, 70, { size: 40, align: "left", color: ink, bold: false }));
        });
      } else if (style === 8) {
        bg = "#f6efe4";
        elements = [
          shape("rect", 140, 100, w - 280, h - 200, light),
          word(look.title, 200, 220, 900, 160, { ...script, size: 84, align: "left" }),
          word("Packed and ready for you", 206, 420, 760, 60, { size: 30, bold: false, align: "left", color: "#6d655c" }),
          shape("bag", 1280, 280, 380, 480, accent),
          shape("star", 1120, 180, 90, 90, gold)
        ];
      } else if (style === 9) {
        bg = "#d7ecf5";
        elements = [
          shape("rect", 360, 520, 1200, 420, "#c9843a"),
          shape("rect", 760, 250, 400, 520, "#f3e2c4"),
          shape("rect", 860, 620, 200, 280, "#6b4632"),
          shape("rect", 420, 180, 1080, 90, "#b23b3b"),
          word(look.title, 420, 188, 1080, 74, { ...poster, size: 48, color: light }),
          word("Step inside", 700, 860, 520, 60, { size: 28, bold: false, color: ink })
        ];
      } else if (style === 10) {
        bg = sage;
        elements = [
          shape("rect", 80, 80, 540, 920, light),
          shape("rect", 690, 80, 540, 920, "#f4efe6"),
          shape("rect", 1300, 80, 540, 920, light),
          shape("bottle", 230, 180, 240, 420, accent),
          shape("bottle", 840, 200, 240, 400, petal),
          shape("bottle", 1450, 180, 240, 420, gold),
          word(look.title, 120, 700, 460, 120, { ...script, size: 48 }),
          word("Soft mist", 730, 720, 460, 80, { size: 32, bold: false }),
          word("Daily bottle", 1340, 720, 460, 80, { size: 32, bold: false })
        ];
      } else if (style === 11) {
        bg = "#e7efe4";
        elements = [
          shape("ellipse", 160, 180, 700, 700, light),
          shape("ellipse", 1060, 180, 700, 700, light),
          word(look.title, 210, 400, 600, 140, { ...script, size: 64 }),
          word("A note from a guest", 1120, 420, 580, 100, { size: 32, bold: false, color: "#5c6758" })
        ];
      } else if (style === 12) {
        bg = "#f8f1e8";
        elements = [
          shape("rect", 80, 80, 820, 920, "#efe2d2"),
          shape("rect", 980, 80, 860, 430, sage),
          shape("rect", 980, 560, 860, 440, blush),
          shape("gift", 280, 220, 420, 420, accent),
          word(look.title, 1040, 180, 740, 140, { ...script, size: 64, color: light }),
          word("A small thank-you", 160, 740, 660, 80, { size: 32, bold: false })
        ];
      } else if (style === 13) {
        bg = "#4a2c24";
        elements = [
          shape("ellipse", -200, -360, 900, 900, gold),
          shape("ellipse", 1400, 500, 800, 800, "#6b3d32"),
          word(look.title, 160, 340, 1200, 200, { ...poster, size: 110, align: "left", color: light }),
          word("Book a quiet hour", 168, 580, 800, 70, { ...poster, size: 32, align: "left", color: gold })
        ];
      } else {
        bg = "#f4f7f2";
        elements = [
          shape("rect", 0, 0, w, 220, sage),
          word(look.title, 80, 50, 900, 120, { ...poster, size: 78, align: "left", color: light }),
          shape("bottle", 160, 340, 280, 520, accent),
          shape("bottle", 560, 400, 240, 460, petal),
          shape("bottle", 920, 340, 280, 520, gold),
          shape("bottle", 1320, 400, 240, 460, sage),
          word("Morning", 160, 900, 280, 50, { size: 26, bold: false }),
          word("Midday", 540, 900, 280, 50, { size: 26, bold: false }),
          word("Evening", 900, 900, 280, 50, { size: 26, bold: false }),
          word("Night", 1300, 900, 280, 50, { size: 26, bold: false })
        ];
      }
    }
    const planner = kind === "digital" ? plannerLooks[index % plannerLooks.length] : null;
    return {
      index,
      name: planner ? `${planner.title} ${index + 1}` : `${spec.label} ${index + 1}`,
      kind: "design",
      category: spec.label,
      w, h,
      sizeId: spec.sizeId,
      bg,
      photo: planner ? `img/plan-${String(planner.photo).padStart(2, "0")}.jpg` : "",
      files: planner ? planner.files : [],
      slides: [{ bg, bg2, elements }]
    };
  }

  function total(kind) {
    return kinds[kind] ? kinds[kind].total : 0;
  }

  function matching(kind, query) {
    const spec = kinds[kind];
    let q = String(query || "").trim().toLowerCase();
    if (!q) return null;
    q = q.replace(/t[\s-]*shirts?/g, "shirt").replace(/\btees?\b/g, "shirt").replace(/\bdesigns?\b/g, " ");
    q = q.replace(/\bshoes\b/g, "shoe").replace(/\bwatches\b/g, "watch").replace(/\bproducts?\b/g, " ").replace(/\bpictures?\b/g, " ").replace(/\bpics?\b/g, " ").replace(/\btemplates?\b/g, " ").replace(/\bplanners?\b/g, " ");
    q = q.replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
    const label = spec.label.toLowerCase();
    if (!q || q === label) return null;
    const number = (q.match(/(\d+)/) || [])[1] || "";
    const word = q.replace(/\d+/g, " ").replace(/\s+/g, " ").trim();
    const aboutThis = !word || word === label || label.startsWith(word);
    if (aboutThis && number) {
      const hits = [];
      for (let i = 0; i < spec.total; i++) if (String(i + 1).includes(number)) hits.push(i);
      return hits;
    }
    if (!aboutThis) {
      if ((kind === "shoe" || kind === "watch" || kind === "beauty") && /\b(offer|discount|sale|poster|product)\b/.test(word)) return null;
      const hits = [];
      if (kind === "digital") {
        plannerLooks.forEach((look, offset) => {
          const blob = `${look.keys} ${look.title}`.toLowerCase();
          if (blob.includes(word)) {
            for (let i = offset; i < spec.total; i += plannerLooks.length) hits.push(i);
          }
        });
        return hits;
      }
      if (kind === "card") {
        cardLooks.forEach((look, offset) => {
          const blob = `${look.keys} ${look.title}`.toLowerCase();
          if (blob.includes(word)) {
            for (let i = offset; i < spec.total; i += cardLooks.length) hits.push(i);
          }
        });
        return hits;
      }
      lines[kind].forEach((line, offset) => {
        if (line.toLowerCase().replace(/\n/g, " ").includes(word)) {
          for (let i = offset; i < spec.total; i += lines[kind].length) hits.push(i);
        }
      });
      return hits;
    }
    return null;
  }

  function slice(kind, query, page, size) {
    const spec = kinds[kind];
    const all = matching(kind, query);
    const count = all ? all.length : spec.total;
    const pages = Math.max(1, Math.ceil(count / size));
    const safePage = Math.min(Math.max(0, page), pages - 1);
    const start = safePage * size;
    const items = [];
    for (let n = 0; n < size && start + n < count; n++) items.push(at(kind, all ? all[start + n] : start + n));
    return { total: count, pages, page: safePage, items };
  }

  let matchKey = "";
  let matchList = null;

  function matched(kind, query) {
    const key = `${kind}\n${query || ""}`;
    if (key === matchKey) return matchList;
    matchKey = key;
    matchList = matching(kind, query || "");
    return matchList;
  }

  function count(kind, query) {
    const spec = kinds[kind];
    const all = matched(kind, query);
    return all ? all.length : spec.total;
  }

  function indexAt(kind, query, position) {
    const all = matched(kind, query);
    if (!all) return position;
    return all[position];
  }

  return { at, slice, total, count, indexAt };
})();
