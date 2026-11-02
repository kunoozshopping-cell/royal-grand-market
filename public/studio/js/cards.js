const LibraryCards = (() => {
  const TOTAL = 50000;
  const W = 1050;
  const H = 600;
  const styles = ["Bar", "Night", "Center", "Split", "Quiet", "Banner", "Corner", "Stack"];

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

  function piece(index, n, extra) {
    return { id: `c${index}-${n}`, opacity: 1, ...extra };
  }

  function text(index, n, x, y, w, h, value, extra) {
    return piece(index, n, {
      type: "text", x, y, w, h, text: value, size: 22, font: "Georgia",
      color: "#221e1a", align: "left", bold: false, ...extra
    });
  }

  function block(index, n, x, y, w, h, fill) {
    return piece(index, n, { type: "rect", x, y, w, h, fill, radius: 0 });
  }

  function mark(index, n, x, y, size) {
    return piece(index, n, { type: "qr", role: "qr", x, y, w: size, h: size, text: "https://yoursite.com" });
  }

  function at(index) {
    if (index < 0 || index >= TOTAL) return null;
    const style = index % styles.length;
    const variant = Math.floor(index / styles.length);
    const hue = (variant * 47) % 360;
    const accent = hex(hue, 58, 38);
    const paper = hex((hue + 28) % 360, 22, 97);
    const night = hex(hue, 32, 14);
    const soft = hex(hue, 24, 92);
    const ink = "#221e1a";
    const muted = "#5c564e";
    const light = "#fffdf8";
    let n = 1;
    const t = (x, y, w, h, value, extra) => text(index, n++, x, y, w, h, value, extra);
    const r = (x, y, w, h, fill) => block(index, n++, x, y, w, h, fill);
    const q = (x, y, size) => mark(index, n++, x, y, size);
    let bg = paper;
    let backBg = accent;
    let front = [];
    let back = [];
    if (style === 0) {
      front = [
        r(0, 0, 18, H, accent),
        t(64, 140, 640, 80, "Your name", { size: 52, bold: true, role: "name" }),
        t(64, 230, 560, 46, "Job title", { size: 24, color: muted, role: "title" }),
        t(64, 380, 520, 36, "0300 000 0000", { size: 20, role: "phone" }),
        t(64, 422, 560, 36, "hello@email.com", { size: 20, role: "email" }),
        t(64, 464, 560, 36, "yoursite.com", { size: 20, color: accent, role: "web" }),
        q(840, 200, 150)
      ];
      back = [
        t(80, 210, 890, 80, "Your name", { size: 44, color: light, align: "center", bold: true, role: "name" }),
        t(120, 320, 810, 70, "City address", { size: 22, color: light, align: "center", role: "address" })
      ];
    } else if (style === 1) {
      bg = night;
      backBg = hex(hue, 28, 10);
      front = [
        r(0, 250, 220, 6, accent),
        t(48, 140, 700, 90, "Your name", { size: 56, color: light, bold: true, role: "name" }),
        t(48, 250, 500, 40, "Job title", { size: 22, color: accent, role: "title" }),
        t(48, 420, 500, 34, "0300 000 0000", { size: 18, color: "#e7e2da", role: "phone" }),
        t(48, 460, 560, 34, "hello@email.com", { size: 18, color: "#e7e2da", role: "email" }),
        q(840, 200, 150)
      ];
      back = [
        t(80, 220, 890, 70, "Your name", { size: 40, color: light, align: "center", role: "name" }),
        t(100, 320, 850, 60, "yoursite.com", { size: 22, color: accent, align: "center", role: "web" })
      ];
    } else if (style === 2) {
      bg = soft;
      backBg = night;
      front = [
        t(80, 150, 890, 90, "Your name", { size: 54, align: "center", bold: true, role: "name" }),
        t(160, 250, 730, 40, "Job title", { size: 22, align: "center", color: muted, role: "title" }),
        r(470, 310, 110, 3, accent),
        t(80, 350, 890, 36, "0300 000 0000", { size: 18, align: "center", role: "phone" }),
        t(80, 394, 890, 36, "hello@email.com", { size: 18, align: "center", role: "email" }),
        t(80, 438, 890, 36, "yoursite.com", { size: 18, align: "center", color: accent, role: "web" })
      ];
      back = [
        t(80, 230, 890, 80, "Your name", { size: 42, color: light, align: "center", role: "name" }),
        t(120, 340, 810, 50, "City address", { size: 20, color: "#d9d3c8", align: "center", role: "address" })
      ];
    } else if (style === 3) {
      bg = light;
      backBg = night;
      front = [
        r(0, 0, 380, H, night),
        t(36, 170, 310, 90, "Your name", { size: 40, color: light, bold: true, role: "name" }),
        t(36, 390, 300, 40, "Job title", { size: 20, color: accent, role: "title" }),
        t(430, 170, 560, 40, "0300 000 0000", { size: 22, role: "phone" }),
        t(430, 230, 560, 40, "hello@email.com", { size: 22, role: "email" }),
        t(430, 290, 560, 40, "yoursite.com", { size: 22, color: accent, role: "web" }),
        t(430, 390, 560, 70, "City address", { size: 20, color: muted, role: "address" })
      ];
      back = [
        t(80, 200, 890, 80, "Your name", { size: 42, color: light, align: "center", role: "name" }),
        q(445, 320, 150)
      ];
    } else if (style === 4) {
      bg = light;
      backBg = soft;
      front = [
        t(70, 140, 760, 90, "Your name", { size: 52, bold: true, role: "name" }),
        t(70, 240, 700, 40, "Job title", { size: 22, color: muted, role: "title" }),
        r(70, 310, 180, 4, accent),
        t(70, 360, 500, 36, "0300 000 0000", { size: 18, role: "phone" }),
        t(70, 404, 560, 36, "hello@email.com", { size: 18, role: "email" }),
        t(70, 448, 500, 36, "yoursite.com", { size: 18, color: accent, role: "web" }),
        q(860, 200, 140)
      ];
      back = [
        t(80, 220, 890, 70, "Your name", { size: 36, align: "center", role: "name" }),
        t(100, 320, 850, 50, "City address", { size: 20, align: "center", color: muted, role: "address" })
      ];
    } else if (style === 5) {
      bg = light;
      backBg = accent;
      front = [
        r(0, 0, W, 168, accent),
        t(48, 48, 760, 80, "Your name", { size: 48, color: light, bold: true, role: "name" }),
        t(48, 220, 620, 40, "Job title", { size: 22, color: muted, role: "title" }),
        t(48, 320, 560, 36, "0300 000 0000", { size: 20, role: "phone" }),
        t(48, 364, 560, 36, "hello@email.com", { size: 20, role: "email" }),
        t(48, 408, 560, 36, "yoursite.com", { size: 20, color: accent, role: "web" }),
        q(840, 250, 150)
      ];
      back = [
        t(80, 200, 890, 80, "Your name", { size: 42, color: light, align: "center", bold: true, role: "name" }),
        t(120, 310, 810, 60, "City address", { size: 22, color: light, align: "center", role: "address" })
      ];
    } else if (style === 6) {
      bg = paper;
      backBg = night;
      front = [
        r(0, 0, 220, 220, accent),
        t(260, 150, 520, 80, "Your name", { size: 48, bold: true, role: "name" }),
        t(260, 240, 480, 40, "Job title", { size: 22, color: muted, role: "title" }),
        t(260, 360, 480, 36, "0300 000 0000", { size: 20, role: "phone" }),
        t(260, 404, 480, 36, "hello@email.com", { size: 20, role: "email" }),
        t(260, 448, 420, 36, "yoursite.com", { size: 20, color: accent, role: "web" }),
        q(820, 360, 150)
      ];
      back = [
        t(80, 180, 890, 80, "Your name", { size: 40, color: light, align: "center", role: "name" }),
        t(120, 280, 810, 50, "City address", { size: 22, color: "#d9d3c8", align: "center", role: "address" }),
        t(120, 350, 810, 40, "yoursite.com", { size: 20, color: accent, align: "center", role: "web" })
      ];
    } else {
      bg = light;
      backBg = soft;
      front = [
        t(70, 70, 760, 90, "Your name", { size: 56, bold: true, role: "name" }),
        t(70, 170, 640, 40, "Job title", { size: 24, color: accent, role: "title" }),
        r(70, 230, W - 140, 2, "#e6e0d6"),
        t(70, 270, 700, 36, "0300 000 0000", { size: 20, role: "phone" }),
        t(70, 320, 700, 36, "hello@email.com", { size: 20, role: "email" }),
        t(70, 370, 700, 36, "yoursite.com", { size: 20, role: "web" }),
        t(70, 450, 700, 40, "City address", { size: 18, color: muted, role: "address" })
      ];
      back = [
        r(80, 80, W - 160, H - 160, light),
        t(120, 200, 810, 80, "Your name", { size: 42, align: "center", bold: true, role: "name" }),
        q(445, 320, 140)
      ];
    }
    const grown = (list) => list.map((el) => ({
      ...el,
      x: el.x * 2,
      y: el.y * 2,
      w: el.w * 2,
      h: el.h * 2,
      size: el.size ? el.size * 2 : el.size
    }));
    return {
      index,
      id: `card-${index}`,
      name: `Card ${index + 1}`,
      style: styles[style],
      category: "Visiting cards",
      kind: "design",
      w: W * 2,
      h: H * 2,
      sizeId: "card",
      bg,
      slides: [{ bg, elements: grown(front) }, { bg: backBg, elements: grown(back) }]
    };
  }

  function matching(query) {
    let q = String(query || "").trim().toLowerCase();
    q = q.replace(/\bvisiting\b/g, " ").replace(/\bcards?\b/g, " ").replace(/\s+/g, " ").trim();
    if (!q) return null;
    const number = (q.match(/(\d+)/) || [])[1] || "";
    const word = q.replace(/\d+/g, " ").replace(/\s+/g, " ").trim();
    const hits = [];
    for (let i = 0; i < TOTAL; i++) {
      const style = styles[i % styles.length].toLowerCase();
      const numOk = !number || String(i + 1).includes(number);
      const wordOk = !word || style.includes(word);
      if (numOk && wordOk) hits.push(i);
    }
    return hits;
  }

  let matchKey = "";
  let matchList = null;

  function matched(query) {
    const key = query || "";
    if (key === matchKey) return matchList;
    matchKey = key;
    matchList = matching(query || "");
    return matchList;
  }

  function count(query) {
    const all = matched(query);
    return all ? all.length : TOTAL;
  }

  function indexAt(query, position) {
    const all = matched(query);
    return all ? all[position] : position;
  }

  function slice(query, page, size) {
    const all = matched(query);
    const total = all ? all.length : TOTAL;
    const pages = Math.max(1, Math.ceil(total / size));
    const safePage = Math.min(Math.max(0, page), pages - 1);
    const start = safePage * size;
    const items = [];
    for (let n = 0; n < size && start + n < total; n++) items.push(at(all ? all[start + n] : start + n));
    return { total, pages, page: safePage, items };
  }

  return { TOTAL, at, slice, count, indexAt };
})();
