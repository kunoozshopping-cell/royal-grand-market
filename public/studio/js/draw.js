const LibraryDraw = (() => {
  const images = new Map();

  function loadImage(src) {
    if (!src) return Promise.resolve(null);
    if (images.has(src)) return images.get(src);
    const pending = new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
    images.set(src, pending);
    return pending;
  }

  function fontOf(el) {
    const weight = el.bold ? "700" : "500";
    return `${weight} ${el.size || 32}px ${el.font || "Georgia"}`;
  }

  function wrap(ctx, value, max) {
    const text = String(value || "").replace(/\r/g, "");
    const paragraphs = text.split("\n");
    const lines = [];
    paragraphs.forEach((para) => {
      const words = para.split(" ");
      let line = "";
      words.forEach((word) => {
        const trial = line ? `${line} ${word}` : word;
        if (ctx.measureText(trial).width > max && line) {
          lines.push(line);
          line = word;
        } else line = trial;
      });
      lines.push(line);
    });
    return lines.length ? lines : [""];
  }

  function roundRect(ctx, x, y, w, h, r) {
    const radius = Math.max(0, Math.min(r || 0, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  function paintFill(ctx, el, fallback) {
    const base = el.fill || fallback;
    if (!el.fill2) return base;
    const gradient = ctx.createLinearGradient(el.x, el.y, el.x + el.w, el.y + el.h);
    gradient.addColorStop(0, base);
    gradient.addColorStop(1, el.fill2);
    return gradient;
  }

  function paintStroke(ctx, el) {
    if (!el.strokeWidth) return;
    ctx.shadowColor = "transparent";
    ctx.lineWidth = el.strokeWidth;
    ctx.strokeStyle = el.strokeColor || "#0d1216";
    ctx.stroke();
  }

  function polygon(ctx, el, sides, inset) {
    const cx = el.x + el.w / 2;
    const cy = el.y + el.h / 2;
    const rx = Math.abs(el.w) / 2 * (inset || 1);
    const ry = Math.abs(el.h) / 2 * (inset || 1);
    for (let i = 0; i < sides; i++) {
      const angle = -Math.PI / 2 + (i * 2 * Math.PI) / sides;
      const px = cx + Math.cos(angle) * rx;
      const py = cy + Math.sin(angle) * ry;
      if (i) ctx.lineTo(px, py);
      else ctx.moveTo(px, py);
    }
    ctx.closePath();
  }

  function traceShape(ctx, el) {
    const x = el.x;
    const y = el.y;
    const w = el.w;
    const h = el.h;
    const cx = x + w / 2;
    const cy = y + h / 2;
    ctx.beginPath();
    if (el.type === "round" || el.type === "pill" || el.type === "frame" || el.type === "speech") {
      const radius = el.type === "pill" ? Math.min(Math.abs(w), Math.abs(h)) / 2 : el.type === "round" ? 36 : 18;
      roundRect(ctx, x, y + (el.type === "speech" ? 0 : 0), w, el.type === "speech" ? h * 0.75 : h, radius);
      if (el.type === "speech") {
        ctx.moveTo(x + w * 0.22, y + h * 0.72);
        ctx.lineTo(x + w * 0.18, y + h);
        ctx.lineTo(x + w * 0.42, y + h * 0.72);
        ctx.closePath();
      }
      if (el.type === "frame") {
        ctx.lineWidth = el.strokeWidth || 12;
        ctx.strokeStyle = el.strokeColor || el.fill || "#0d1216";
        ctx.stroke();
      }
      return true;
    }
    if (el.type === "diamond") {
      ctx.moveTo(cx, y); ctx.lineTo(x + w, cy); ctx.lineTo(cx, y + h); ctx.lineTo(x, cy); ctx.closePath();
      return true;
    }
    if (el.type === "pentagon") { polygon(ctx, el, 5); return true; }
    if (el.type === "hexagon") { polygon(ctx, el, 6); return true; }
    if (el.type === "octagon") { polygon(ctx, el, 8); return true; }
    if (el.type === "burst") {
      const outer = Math.min(Math.abs(w), Math.abs(h)) / 2;
      for (let i = 0; i < 24; i++) {
        const radius = i % 2 ? outer * 0.62 : outer;
        const angle = -Math.PI / 2 + (i * Math.PI) / 12;
        const px = cx + Math.cos(angle) * radius;
        const py = cy + Math.sin(angle) * radius;
        if (i) ctx.lineTo(px, py);
        else ctx.moveTo(px, py);
      }
      ctx.closePath();
      return true;
    }
    if (el.type === "arrow") {
      ctx.moveTo(x, y + h * 0.28);
      ctx.lineTo(x + w * 0.62, y + h * 0.28);
      ctx.lineTo(x + w * 0.62, y);
      ctx.lineTo(x + w, cy);
      ctx.lineTo(x + w * 0.62, y + h);
      ctx.lineTo(x + w * 0.62, y + h * 0.72);
      ctx.lineTo(x, y + h * 0.72);
      ctx.closePath();
      return true;
    }
    if (el.type === "chevron") {
      ctx.moveTo(x, y);
      ctx.lineTo(x + w * 0.72, cy);
      ctx.lineTo(x, y + h);
      ctx.lineTo(x + w * 0.28, y + h);
      ctx.lineTo(x + w, cy);
      ctx.lineTo(x + w * 0.28, y);
      ctx.closePath();
      return true;
    }
    if (el.type === "pointer") {
      ctx.moveTo(x, y); ctx.lineTo(x + w, cy); ctx.lineTo(x, y + h); ctx.closePath();
      return true;
    }
    if (el.type === "ring") {
      ctx.ellipse(cx, cy, Math.abs(w) / 2, Math.abs(h) / 2, 0, 0, Math.PI * 2);
      ctx.moveTo(cx + Math.abs(w) * 0.28, cy);
      ctx.ellipse(cx, cy, Math.abs(w) * 0.28, Math.abs(h) * 0.28, 0, 0, Math.PI * 2, true);
      return true;
    }
    if (el.type === "plus" || el.type === "cross") {
      const t = Math.min(Math.abs(w), Math.abs(h)) * 0.28;
      const angle = el.type === "cross" ? Math.PI / 4 : 0;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angle);
      ctx.rect(-t / 2, -h / 2, t, h);
      ctx.rect(-w / 2, -t / 2, w, t);
      ctx.restore();
      return true;
    }
    if (el.type === "check") {
      ctx.moveTo(x + w * 0.16, y + h * 0.52);
      ctx.lineTo(x + w * 0.4, y + h * 0.78);
      ctx.lineTo(x + w * 0.86, y + h * 0.22);
      return true;
    }
    if (el.type === "lightning") {
      ctx.moveTo(x + w * 0.55, y);
      ctx.lineTo(x + w * 0.18, y + h * 0.48);
      ctx.lineTo(x + w * 0.48, y + h * 0.48);
      ctx.lineTo(x + w * 0.32, y + h);
      ctx.lineTo(x + w * 0.86, y + h * 0.4);
      ctx.lineTo(x + w * 0.54, y + h * 0.4);
      ctx.closePath();
      return true;
    }
    if (el.type === "moon") {
      ctx.ellipse(cx - w * 0.05, cy, Math.abs(w) * 0.42, Math.abs(h) * 0.46, 0, 0, Math.PI * 2);
      ctx.moveTo(cx + w * 0.2, cy);
      ctx.ellipse(cx + w * 0.12, cy - h * 0.02, Math.abs(w) * 0.34, Math.abs(h) * 0.38, 0, 0, Math.PI * 2, true);
      return true;
    }
    if (el.type === "cloud") {
      ctx.ellipse(x + w * 0.32, y + h * 0.58, w * 0.22, h * 0.22, 0, 0, Math.PI * 2);
      ctx.ellipse(x + w * 0.52, y + h * 0.42, w * 0.26, h * 0.26, 0, 0, Math.PI * 2);
      ctx.ellipse(x + w * 0.72, y + h * 0.58, w * 0.2, h * 0.2, 0, 0, Math.PI * 2);
      ctx.rect(x + w * 0.22, y + h * 0.52, w * 0.56, h * 0.28);
      return true;
    }
    if (el.type === "flower") {
      for (let i = 0; i < 6; i++) {
        const angle = (i * Math.PI) / 3;
        ctx.moveTo(cx + Math.cos(angle) * w * 0.28 + w * 0.16, cy + Math.sin(angle) * h * 0.28);
        ctx.ellipse(cx + Math.cos(angle) * w * 0.22, cy + Math.sin(angle) * h * 0.22, w * 0.16, h * 0.16, angle, 0, Math.PI * 2);
      }
      ctx.moveTo(cx + w * 0.12, cy);
      ctx.ellipse(cx, cy, w * 0.12, h * 0.12, 0, 0, Math.PI * 2);
      return true;
    }
    if (el.type === "sun") {
      ctx.moveTo(cx + w * 0.22, cy);
      ctx.ellipse(cx, cy, w * 0.22, h * 0.22, 0, 0, Math.PI * 2);
      for (let i = 0; i < 12; i++) {
        const angle = (i * Math.PI) / 6;
        ctx.moveTo(cx + Math.cos(angle) * w * 0.3, cy + Math.sin(angle) * h * 0.3);
        ctx.lineTo(cx + Math.cos(angle) * w * 0.46, cy + Math.sin(angle) * h * 0.46);
      }
      return true;
    }
    if (el.type === "shield") {
      ctx.moveTo(x + w * 0.1, y + h * 0.08);
      ctx.lineTo(x + w * 0.9, y + h * 0.08);
      ctx.lineTo(x + w * 0.9, y + h * 0.48);
      ctx.quadraticCurveTo(x + w * 0.9, y + h * 0.82, cx, y + h);
      ctx.quadraticCurveTo(x + w * 0.1, y + h * 0.82, x + w * 0.1, y + h * 0.48);
      ctx.closePath();
      return true;
    }
    if (el.type === "blob") {
      ctx.moveTo(x + w * 0.3, y + h * 0.12);
      ctx.bezierCurveTo(x + w * 0.7, y - h * 0.05, x + w * 1.05, y + h * 0.35, x + w * 0.86, y + h * 0.68);
      ctx.bezierCurveTo(x + w * 0.7, y + h * 1.05, x + w * 0.25, y + h * 0.95, x + w * 0.12, y + h * 0.62);
      ctx.bezierCurveTo(x - w * 0.08, y + h * 0.3, x + w * 0.05, y + h * 0.18, x + w * 0.3, y + h * 0.12);
      return true;
    }
    if (el.type === "ribbon") {
      ctx.moveTo(x, cy);
      ctx.lineTo(x + w * 0.12, y);
      ctx.lineTo(x + w * 0.88, y);
      ctx.lineTo(x + w, cy);
      ctx.lineTo(x + w * 0.88, y + h);
      ctx.lineTo(x + w * 0.12, y + h);
      ctx.closePath();
      return true;
    }
    if (el.type === "bookmark") {
      ctx.moveTo(x, y);
      ctx.lineTo(x + w, y);
      ctx.lineTo(x + w, y + h);
      ctx.lineTo(cx, y + h * 0.78);
      ctx.lineTo(x, y + h);
      ctx.closePath();
      return true;
    }
    if (el.type === "dash") {
      ctx.moveTo(x, cy);
      ctx.lineTo(x + w, cy);
      return true;
    }
    if (el.type === "badge") {
      ctx.ellipse(cx, cy, Math.abs(w) / 2, Math.abs(h) / 2, 0, 0, Math.PI * 2);
      return true;
    }
    if (el.type === "semi") {
      ctx.ellipse(cx, cy, Math.abs(w) / 2, Math.abs(h) / 2, 0, Math.PI, 0);
      ctx.closePath();
      return true;
    }
    if (el.type === "arch") {
      ctx.moveTo(x, y + h);
      ctx.lineTo(x, y + h * 0.46);
      ctx.arc(cx, y + h * 0.46, Math.abs(w) / 2, Math.PI, 0);
      ctx.lineTo(x + w, y + h);
      ctx.closePath();
      return true;
    }
    if (el.type === "drop") {
      ctx.moveTo(cx, y);
      ctx.bezierCurveTo(x + w * 0.78, y + h * 0.22, x + w * 0.86, y + h * 0.62, cx, y + h);
      ctx.bezierCurveTo(x + w * 0.14, y + h * 0.62, x + w * 0.22, y + h * 0.22, cx, y);
      ctx.closePath();
      return true;
    }
    if (el.type === "leaf") {
      ctx.moveTo(x + w * 0.08, y + h * 0.92);
      ctx.bezierCurveTo(x + w * 0.05, y + h * 0.2, x + w * 0.62, y, x + w * 0.96, y + h * 0.12);
      ctx.bezierCurveTo(x + w * 0.55, y + h * 0.42, x + w * 0.28, y + h * 0.7, x + w * 0.08, y + h * 0.92);
      ctx.closePath();
      return true;
    }
    if (el.type === "slant") {
      ctx.moveTo(x + w * 0.24, y);
      ctx.lineTo(x + w, y);
      ctx.lineTo(x + w * 0.76, y + h);
      ctx.lineTo(x, y + h);
      ctx.closePath();
      return true;
    }
    if (el.type === "trap") {
      ctx.moveTo(x + w * 0.18, y);
      ctx.lineTo(x + w * 0.82, y);
      ctx.lineTo(x + w, y + h);
      ctx.lineTo(x, y + h);
      ctx.closePath();
      return true;
    }
    if (el.type === "wave") {
      ctx.moveTo(x, cy);
      ctx.bezierCurveTo(x + w * 0.18, y, x + w * 0.32, y + h, x + w * 0.5, cy);
      ctx.bezierCurveTo(x + w * 0.68, y, x + w * 0.82, y + h, x + w, cy);
      return true;
    }
    if (el.type === "ticket") {
      const bite = Math.min(Math.abs(w), Math.abs(h)) * 0.14;
      roundRect(ctx, x, y, w, h, 14);
      ctx.moveTo(x, cy);
      ctx.arc(x, cy, bite, Math.PI / 2, -Math.PI / 2, true);
      ctx.closePath();
      ctx.moveTo(x + w, cy);
      ctx.arc(x + w, cy, bite, -Math.PI / 2, Math.PI / 2, true);
      ctx.closePath();
      return true;
    }
    if (el.type === "pin") {
      ctx.moveTo(cx, y + h);
      ctx.bezierCurveTo(x + w * 0.08, y + h * 0.62, x + w * 0.08, y + h * 0.28, cx, y + h * 0.08);
      ctx.bezierCurveTo(x + w * 0.92, y + h * 0.28, x + w * 0.92, y + h * 0.62, cx, y + h);
      ctx.closePath();
      return true;
    }
    if (el.type === "house") {
      ctx.moveTo(x + w * 0.08, y + h * 0.46);
      ctx.lineTo(cx, y + h * 0.08);
      ctx.lineTo(x + w * 0.92, y + h * 0.46);
      ctx.lineTo(x + w * 0.92, y + h);
      ctx.lineTo(x + w * 0.08, y + h);
      ctx.closePath();
      return true;
    }
    if (el.type === "mail") {
      ctx.moveTo(x, y + h * 0.28);
      ctx.lineTo(cx, y + h * 0.62);
      ctx.lineTo(x + w, y + h * 0.28);
      ctx.lineTo(x + w, y + h);
      ctx.lineTo(x, y + h);
      ctx.closePath();
      return true;
    }
    if (el.type === "phone") {
      ctx.moveTo(x + w * 0.28, y + h * 0.06);
      ctx.quadraticCurveTo(x + w * 0.02, y + h * 0.18, x + w * 0.14, cy);
      ctx.quadraticCurveTo(x + w * 0.28, y + h * 0.82, cx, y + h * 0.9);
      ctx.quadraticCurveTo(x + w * 0.78, y + h, x + w * 0.92, y + h * 0.7);
      ctx.quadraticCurveTo(x + w, y + h * 0.52, x + w * 0.74, y + h * 0.48);
      ctx.quadraticCurveTo(x + w * 0.58, y + h * 0.44, x + w * 0.56, y + h * 0.58);
      ctx.quadraticCurveTo(cx, y + h * 0.72, x + w * 0.36, y + h * 0.55);
      ctx.quadraticCurveTo(x + w * 0.24, y + h * 0.4, x + w * 0.4, y + h * 0.26);
      ctx.quadraticCurveTo(x + w * 0.56, y + h * 0.12, x + w * 0.42, y + h * 0.06);
      ctx.closePath();
      return true;
    }
    if (el.type === "flag") {
      ctx.rect(x + w * 0.12, y, w * 0.1, h);
      ctx.moveTo(x + w * 0.22, y + h * 0.12);
      ctx.lineTo(x + w * 0.92, y + h * 0.36);
      ctx.lineTo(x + w * 0.22, y + h * 0.6);
      ctx.closePath();
      return true;
    }
    if (el.type === "tag") {
      ctx.moveTo(x, cy);
      ctx.lineTo(x + w * 0.28, y);
      ctx.lineTo(x + w, y);
      ctx.lineTo(x + w, y + h);
      ctx.lineTo(x + w * 0.28, y + h);
      ctx.closePath();
      ctx.moveTo(x + w * 0.4, cy);
      ctx.ellipse(x + w * 0.4, cy, Math.abs(w) * 0.07, Math.abs(h) * 0.12, 0, 0, Math.PI * 2, true);
      return true;
    }
    if (el.type === "crown") {
      ctx.moveTo(x, y + h * 0.7);
      ctx.lineTo(x + w * 0.08, y + h * 0.28);
      ctx.lineTo(x + w * 0.28, y + h * 0.52);
      ctx.lineTo(cx, y + h * 0.1);
      ctx.lineTo(x + w * 0.72, y + h * 0.52);
      ctx.lineTo(x + w * 0.92, y + h * 0.28);
      ctx.lineTo(x + w, y + h * 0.7);
      ctx.lineTo(x + w, y + h);
      ctx.lineTo(x, y + h);
      ctx.closePath();
      return true;
    }
    if (el.type === "gear") {
      const teeth = 8;
      const outer = Math.min(Math.abs(w), Math.abs(h)) / 2;
      const valley = outer * 0.7;
      for (let i = 0; i < teeth; i++) {
        const base = -Math.PI / 2 + (i * 2 * Math.PI) / teeth;
        const span = (2 * Math.PI) / teeth;
        [[base + span * 0.08, outer], [base + span * 0.42, outer], [base + span * 0.58, valley], [base + span * 0.92, valley]].forEach(([angle, radius], index) => {
          const px = cx + Math.cos(angle) * radius;
          const py = cy + Math.sin(angle) * radius;
          if (i === 0 && index === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
      }
      ctx.closePath();
      ctx.moveTo(cx + outer * 0.32, cy);
      ctx.ellipse(cx, cy, outer * 0.32, outer * 0.32, 0, 0, Math.PI * 2, true);
      return true;
    }
    if (el.type === "spark") {
      const outer = Math.min(Math.abs(w), Math.abs(h)) / 2;
      for (let i = 0; i < 8; i++) {
        const radius = i % 2 ? outer * 0.22 : outer;
        const angle = -Math.PI / 2 + (i * Math.PI) / 4;
        const px = cx + Math.cos(angle) * radius;
        const py = cy + Math.sin(angle) * radius;
        if (i) ctx.lineTo(px, py);
        else ctx.moveTo(px, py);
      }
      ctx.closePath();
      return true;
    }
    if (el.type === "quote") {
      ctx.moveTo(x + w * 0.08, y + h * 0.38);
      ctx.bezierCurveTo(x + w * 0.08, y + h * 0.05, x + w * 0.4, y, x + w * 0.4, y + h * 0.3);
      ctx.bezierCurveTo(x + w * 0.4, y + h * 0.52, x + w * 0.22, y + h * 0.48, x + w * 0.16, y + h * 0.7);
      ctx.bezierCurveTo(x + w * 0.08, y + h * 0.95, x, y + h * 0.68, x + w * 0.08, y + h * 0.38);
      ctx.moveTo(x + w * 0.52, y + h * 0.38);
      ctx.bezierCurveTo(x + w * 0.52, y + h * 0.05, x + w * 0.84, y, x + w * 0.84, y + h * 0.3);
      ctx.bezierCurveTo(x + w * 0.84, y + h * 0.52, x + w * 0.66, y + h * 0.48, x + w * 0.6, y + h * 0.7);
      ctx.bezierCurveTo(x + w * 0.52, y + h * 0.95, x + w * 0.44, y + h * 0.68, x + w * 0.52, y + h * 0.38);
      return true;
    }
    if (el.type === "dots") {
      const r = Math.min(Math.abs(w), Math.abs(h)) * 0.16;
      [0.2, 0.5, 0.8].forEach((spot) => {
        ctx.moveTo(x + w * spot + r, cy);
        ctx.ellipse(x + w * spot, cy, r, r, 0, 0, Math.PI * 2);
      });
      return true;
    }
    if (markShape(ctx, el)) return true;
    return false;
  }

  function markBox(ctx, el, x0, y0, x1, y1) {
    ctx.rect(el.x + el.w * x0, el.y + el.h * y0, el.w * (x1 - x0), el.h * (y1 - y0));
  }

  function markDot(ctx, el, px, py, rx, ry, reverse) {
    const ax = el.x + el.w * px;
    const ay = el.y + el.h * py;
    ctx.moveTo(ax + Math.abs(el.w) * rx, ay);
    ctx.ellipse(ax, ay, Math.abs(el.w) * rx, Math.abs(el.h) * ry, 0, 0, Math.PI * 2, Boolean(reverse));
  }

  function markPoly(ctx, el, points) {
    points.forEach(([px, py], index) => {
      const ax = el.x + el.w * px;
      const ay = el.y + el.h * py;
      if (index) ctx.lineTo(ax, ay);
      else ctx.moveTo(ax, ay);
    });
    ctx.closePath();
  }

  function markShape(ctx, el) {
    const kind = el.type;
    if (["smile", "film", "phoneframe", "tablet", "laptop", "tv", "billboard", "wallframe", "form", "schedule", "gantt", "bars", "linechart", "pie"].includes(kind)) {
      markBox(ctx, el, 0, 0, 1, 1);
      return true;
    }
    if (kind === "calendar") {
      markBox(ctx, el, 0.12, 0.22, 0.88, 0.92);
      markBox(ctx, el, 0.24, 0.08, 0.34, 0.3);
      markBox(ctx, el, 0.66, 0.08, 0.76, 0.3);
      return true;
    }
    if (kind === "clock") {
      markDot(ctx, el, 0.5, 0.5, 0.42, 0.42);
      markPoly(ctx, el, [[0.46, 0.2], [0.54, 0.2], [0.54, 0.48], [0.76, 0.64], [0.68, 0.74], [0.46, 0.54]]);
      return true;
    }
    if (kind === "doc") {
      markPoly(ctx, el, [[0.2, 0.08], [0.62, 0.08], [0.84, 0.3], [0.84, 0.92], [0.2, 0.92]]);
      return true;
    }
    if (kind === "folder") {
      markPoly(ctx, el, [[0.08, 0.32], [0.34, 0.32], [0.44, 0.16], [0.68, 0.16], [0.68, 0.32], [0.92, 0.32], [0.92, 0.86], [0.08, 0.86]]);
      return true;
    }
    if (kind === "bag") {
      markPoly(ctx, el, [[0.2, 0.34], [0.8, 0.34], [0.72, 0.92], [0.28, 0.92]]);
      ctx.moveTo(el.x + el.w * 0.34, el.y + el.h * 0.36);
      ctx.bezierCurveTo(el.x + el.w * 0.34, el.y + el.h * 0.08, el.x + el.w * 0.66, el.y + el.h * 0.08, el.x + el.w * 0.66, el.y + el.h * 0.36);
      ctx.lineTo(el.x + el.w * 0.56, el.y + el.h * 0.36);
      ctx.bezierCurveTo(el.x + el.w * 0.56, el.y + el.h * 0.2, el.x + el.w * 0.44, el.y + el.h * 0.2, el.x + el.w * 0.44, el.y + el.h * 0.36);
      ctx.closePath();
      return true;
    }
    if (kind === "gift") {
      markBox(ctx, el, 0.14, 0.42, 0.86, 0.92);
      markDot(ctx, el, 0.36, 0.32, 0.16, 0.14);
      markDot(ctx, el, 0.64, 0.32, 0.16, 0.14);
      markBox(ctx, el, 0.44, 0.24, 0.56, 0.42);
      return true;
    }
    if (kind === "camera") {
      markBox(ctx, el, 0.08, 0.3, 0.92, 0.86);
      markBox(ctx, el, 0.16, 0.16, 0.42, 0.32);
      markDot(ctx, el, 0.5, 0.58, 0.18, 0.18, true);
      return true;
    }
    if (kind === "cart") {
      markPoly(ctx, el, [[0.12, 0.22], [0.28, 0.22], [0.4, 0.62], [0.78, 0.62], [0.88, 0.3], [0.34, 0.3], [0.3, 0.18], [0.12, 0.18]]);
      markDot(ctx, el, 0.42, 0.8, 0.08, 0.08);
      markDot(ctx, el, 0.72, 0.8, 0.08, 0.08);
      return true;
    }
    if (kind === "user") {
      markDot(ctx, el, 0.5, 0.3, 0.18, 0.18);
      markPoly(ctx, el, [[0.16, 0.92], [0.22, 0.62], [0.78, 0.62], [0.84, 0.92]]);
      return true;
    }
    if (kind === "play") {
      markDot(ctx, el, 0.5, 0.5, 0.46, 0.46);
      markPoly(ctx, el, [[0.4, 0.3], [0.4, 0.7], [0.72, 0.5]]);
      return true;
    }
    if (kind === "music") {
      markBox(ctx, el, 0.62, 0.16, 0.74, 0.62);
      markBox(ctx, el, 0.28, 0.38, 0.74, 0.5);
      markDot(ctx, el, 0.36, 0.72, 0.16, 0.12);
      markDot(ctx, el, 0.68, 0.66, 0.16, 0.12);
      return true;
    }
    if (kind === "book") {
      markPoly(ctx, el, [[0.08, 0.18], [0.48, 0.28], [0.48, 0.9], [0.08, 0.8]]);
      markPoly(ctx, el, [[0.92, 0.18], [0.52, 0.28], [0.52, 0.9], [0.92, 0.8]]);
      return true;
    }
    if (kind === "cup") {
      markPoly(ctx, el, [[0.18, 0.22], [0.62, 0.22], [0.56, 0.78], [0.24, 0.78]]);
      ctx.moveTo(el.x + el.w * 0.62, el.y + el.h * 0.32);
      ctx.bezierCurveTo(el.x + el.w * 0.92, el.y + el.h * 0.32, el.x + el.w * 0.92, el.y + el.h * 0.66, el.x + el.w * 0.6, el.y + el.h * 0.66);
      ctx.lineTo(el.x + el.w * 0.6, el.y + el.h * 0.54);
      ctx.bezierCurveTo(el.x + el.w * 0.78, el.y + el.h * 0.54, el.x + el.w * 0.78, el.y + el.h * 0.42, el.x + el.w * 0.62, el.y + el.h * 0.42);
      ctx.closePath();
      return true;
    }
    if (kind === "balloon") {
      markDot(ctx, el, 0.5, 0.36, 0.28, 0.32);
      markPoly(ctx, el, [[0.44, 0.64], [0.56, 0.64], [0.52, 0.74], [0.48, 0.74]]);
      markBox(ctx, el, 0.47, 0.74, 0.53, 0.96);
      return true;
    }
    if (kind === "lock") {
      markBox(ctx, el, 0.22, 0.42, 0.78, 0.9);
      ctx.moveTo(el.x + el.w * 0.32, el.y + el.h * 0.44);
      ctx.bezierCurveTo(el.x + el.w * 0.32, el.y + el.h * 0.12, el.x + el.w * 0.68, el.y + el.h * 0.12, el.x + el.w * 0.68, el.y + el.h * 0.44);
      ctx.lineTo(el.x + el.w * 0.56, el.y + el.h * 0.44);
      ctx.bezierCurveTo(el.x + el.w * 0.56, el.y + el.h * 0.28, el.x + el.w * 0.44, el.y + el.h * 0.28, el.x + el.w * 0.44, el.y + el.h * 0.44);
      ctx.closePath();
      return true;
    }
    if (kind === "key") {
      markDot(ctx, el, 0.32, 0.32, 0.2, 0.2);
      markDot(ctx, el, 0.32, 0.32, 0.08, 0.08, true);
      markBox(ctx, el, 0.48, 0.26, 0.9, 0.38);
      markBox(ctx, el, 0.74, 0.38, 0.84, 0.54);
      markBox(ctx, el, 0.6, 0.38, 0.7, 0.5);
      return true;
    }
    if (kind === "polaroid") {
      markBox(ctx, el, 0.1, 0.06, 0.9, 0.94);
      markBox(ctx, el, 0.2, 0.16, 0.8, 0.62);
      return true;
    }
    if (kind === "seal") {
      const cx = el.x + el.w / 2;
      const cy = el.y + el.h / 2;
      const outer = Math.min(Math.abs(el.w), Math.abs(el.h)) / 2;
      for (let i = 0; i < 32; i++) {
        const radius = i % 2 ? outer * 0.86 : outer;
        const angle = -Math.PI / 2 + (i * Math.PI) / 16;
        const px = cx + Math.cos(angle) * radius;
        const py = cy + Math.sin(angle) * radius;
        if (i) ctx.lineTo(px, py);
        else ctx.moveTo(px, py);
      }
      ctx.closePath();
      return true;
    }
    if (kind === "checkbox") {
      markBox(ctx, el, 0.16, 0.16, 0.84, 0.84);
      markBox(ctx, el, 0.3, 0.3, 0.7, 0.7);
      return true;
    }
    if (kind === "grid") {
      [[0.08, 0.12], [0.38, 0.12], [0.68, 0.12], [0.08, 0.54], [0.38, 0.54], [0.68, 0.54]].forEach(([px, py]) => markBox(ctx, el, px, py, px + 0.24, py + 0.32));
      return true;
    }
    if (kind === "picture") {
      markBox(ctx, el, 0.08, 0.12, 0.92, 0.22);
      markBox(ctx, el, 0.08, 0.78, 0.92, 0.88);
      markBox(ctx, el, 0.08, 0.22, 0.18, 0.78);
      markBox(ctx, el, 0.82, 0.22, 0.92, 0.78);
      markPoly(ctx, el, [[0.24, 0.7], [0.42, 0.46], [0.54, 0.6], [0.66, 0.4], [0.78, 0.7]]);
      markDot(ctx, el, 0.32, 0.36, 0.06, 0.06);
      return true;
    }
    if (kind === "pen") {
      markPoly(ctx, el, [[0.16, 0.78], [0.28, 0.92], [0.4, 0.82], [0.86, 0.2], [0.74, 0.08], [0.58, 0.18]]);
      return true;
    }
    return false;
  }

  function paintRich(ctx, el) {
    const rich = ["smile", "film", "phoneframe", "tablet", "laptop", "tv", "billboard", "wallframe", "form", "schedule", "gantt", "bars", "linechart", "pie"];
    if (!rich.includes(el.type)) return false;
    const x = el.x;
    const y = el.y;
    const w = el.w;
    const h = el.h;
    const fill = el.fill || "#1d645d";
    const ink = el.color || "#0d1216";
    const paper = "#f7f4ee";
    ctx.fillStyle = fill;
    if (el.type === "smile") {
      ctx.beginPath();
      ctx.ellipse(x + w / 2, y + h / 2, Math.abs(w) / 2, Math.abs(h) / 2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = ink;
      ctx.beginPath();
      ctx.ellipse(x + w * 0.36, y + h * 0.4, w * 0.06, h * 0.08, 0, 0, Math.PI * 2);
      ctx.ellipse(x + w * 0.64, y + h * 0.4, w * 0.06, h * 0.08, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = Math.max(4, w * 0.06);
      ctx.beginPath();
      ctx.arc(x + w / 2, y + h * 0.52, Math.min(w, h) * 0.22, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
      return true;
    }
    if (el.type === "film") {
      ctx.fillRect(x, y + h * 0.18, w, h * 0.64);
      ctx.fillStyle = paper;
      for (let i = 0; i < 5; i++) {
        ctx.fillRect(x + w * (0.08 + i * 0.18), y + h * 0.28, w * 0.12, h * 0.44);
        ctx.fillRect(x + w * (0.1 + i * 0.18), y + h * 0.04, w * 0.08, h * 0.1);
        ctx.fillRect(x + w * (0.1 + i * 0.18), y + h * 0.86, w * 0.08, h * 0.1);
      }
      return true;
    }
    if (el.type === "phoneframe" || el.type === "tablet") {
      roundRect(ctx, x, y, w, h, el.type === "tablet" ? 18 : 28);
      ctx.fill();
      ctx.fillStyle = paper;
      roundRect(ctx, x + w * 0.08, y + h * 0.1, w * 0.84, h * 0.74, 8);
      ctx.fill();
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.ellipse(x + w / 2, y + h * 0.9, w * 0.06, h * 0.025, 0, 0, Math.PI * 2);
      ctx.fill();
      return true;
    }
    if (el.type === "laptop") {
      ctx.fillRect(x + w * 0.12, y, w * 0.76, h * 0.68);
      ctx.fillStyle = paper;
      ctx.fillRect(x + w * 0.16, y + h * 0.06, w * 0.68, h * 0.56);
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.moveTo(x, y + h * 0.72);
      ctx.lineTo(x + w, y + h * 0.72);
      ctx.lineTo(x + w * 0.86, y + h);
      ctx.lineTo(x + w * 0.14, y + h);
      ctx.closePath();
      ctx.fill();
      return true;
    }
    if (el.type === "tv") {
      ctx.fillRect(x, y, w, h * 0.72);
      ctx.fillStyle = paper;
      ctx.fillRect(x + w * 0.05, y + h * 0.06, w * 0.9, h * 0.6);
      ctx.fillStyle = fill;
      ctx.fillRect(x + w * 0.42, y + h * 0.72, w * 0.16, h * 0.12);
      ctx.fillRect(x + w * 0.28, y + h * 0.84, w * 0.44, h * 0.08);
      return true;
    }
    if (el.type === "billboard") {
      ctx.fillRect(x + w * 0.12, y + h * 0.62, w * 0.08, h * 0.38);
      ctx.fillRect(x + w * 0.8, y + h * 0.62, w * 0.08, h * 0.38);
      ctx.fillRect(x, y, w, h * 0.58);
      ctx.fillStyle = paper;
      ctx.fillRect(x + w * 0.06, y + h * 0.08, w * 0.88, h * 0.42);
      return true;
    }
    if (el.type === "wallframe") {
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = paper;
      ctx.fillRect(x + w * 0.12, y + h * 0.1, w * 0.76, h * 0.8);
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.moveTo(x + w * 0.22, y + h * 0.72);
      ctx.lineTo(x + w * 0.42, y + h * 0.42);
      ctx.lineTo(x + w * 0.58, y + h * 0.58);
      ctx.lineTo(x + w * 0.78, y + h * 0.32);
      ctx.lineTo(x + w * 0.78, y + h * 0.72);
      ctx.closePath();
      ctx.fill();
      return true;
    }
    if (el.type === "form") {
      roundRect(ctx, x, y, w, h, 16);
      ctx.fill();
      ctx.fillStyle = paper;
      ctx.fillRect(x + w * 0.1, y + h * 0.16, w * 0.8, h * 0.08);
      ctx.fillRect(x + w * 0.1, y + h * 0.32, w * 0.8, h * 0.1);
      ctx.fillRect(x + w * 0.1, y + h * 0.48, w * 0.8, h * 0.1);
      ctx.fillRect(x + w * 0.1, y + h * 0.64, w * 0.8, h * 0.1);
      ctx.fillStyle = ink;
      ctx.fillRect(x + w * 0.1, y + h * 0.82, w * 0.36, h * 0.1);
      return true;
    }
    if (el.type === "schedule") {
      ctx.fillRect(x, y, w, h * 0.18);
      ctx.fillStyle = paper;
      for (let i = 0; i < 4; i++) ctx.fillRect(x, y + h * (0.24 + i * 0.18), w, h * 0.12);
      ctx.fillStyle = fill;
      for (let i = 0; i < 4; i++) ctx.fillRect(x + w * 0.06, y + h * (0.27 + i * 0.18), w * (0.28 + (i % 3) * 0.16), h * 0.06);
      return true;
    }
    if (el.type === "gantt") {
      ctx.fillStyle = paper;
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = fill;
      [[0.16, 0.55], [0.28, 0.4], [0.42, 0.48]].forEach(([top, width], index) => {
        ctx.globalAlpha = (el.opacity == null ? 1 : el.opacity) * (1 - index * 0.15);
        ctx.fillRect(x + w * (0.08 + index * 0.12), y + h * top, w * width, h * 0.14);
      });
      ctx.globalAlpha = el.opacity == null ? 1 : el.opacity;
      return true;
    }
    if (el.type === "bars") {
      ctx.fillStyle = paper;
      ctx.fillRect(x, y, w, h);
      [0.72, 0.4, 0.58, 0.28].forEach((top, index) => {
        ctx.fillStyle = index % 2 ? fill : ink;
        ctx.fillRect(x + w * (0.12 + index * 0.22), y + h * top, w * 0.14, y + h * 0.88 - (y + h * top));
      });
      return true;
    }
    if (el.type === "linechart") {
      ctx.fillStyle = paper;
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = fill;
      ctx.lineWidth = Math.max(4, w * 0.015);
      ctx.beginPath();
      [[0.1, 0.72], [0.3, 0.48], [0.5, 0.6], [0.7, 0.3], [0.9, 0.4]].forEach(([px, py], index) => {
        const ax = x + w * px;
        const ay = y + h * py;
        if (index) ctx.lineTo(ax, ay);
        else ctx.moveTo(ax, ay);
      });
      ctx.stroke();
      ctx.fillStyle = fill;
      [[0.1, 0.72], [0.3, 0.48], [0.5, 0.6], [0.7, 0.3], [0.9, 0.4]].forEach(([px, py]) => {
        ctx.beginPath();
        ctx.arc(x + w * px, y + h * py, Math.min(w, h) * 0.035, 0, Math.PI * 2);
        ctx.fill();
      });
      return true;
    }
    if (el.type === "pie") {
      ctx.beginPath();
      ctx.moveTo(x + w / 2, y + h / 2);
      ctx.arc(x + w / 2, y + h / 2, Math.min(Math.abs(w), Math.abs(h)) / 2, -0.2, Math.PI * 1.15);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = ink;
      ctx.beginPath();
      ctx.moveTo(x + w / 2, y + h / 2);
      ctx.arc(x + w / 2, y + h / 2, Math.min(Math.abs(w), Math.abs(h)) / 2, Math.PI * 1.15, Math.PI * 1.8);
      ctx.closePath();
      ctx.fill();
      return true;
    }
    return false;
  }

  function paintElement(ctx, el, imageMap) {
    ctx.save();
    ctx.globalAlpha = el.opacity == null ? 1 : el.opacity;
    const cx = el.x + el.w / 2;
    const cy = el.y + el.h / 2;
    ctx.translate(cx, cy);
    ctx.rotate(((el.rotate || 0) * Math.PI) / 180);
    if (el.flipX || el.flipY) ctx.scale(el.flipX ? -1 : 1, el.flipY ? -1 : 1);
    ctx.translate(-cx, -cy);
    if (el.crop) {
      ctx.beginPath();
      ctx.rect(el.x + el.w * el.crop, el.y + el.h * el.crop, el.w * (1 - el.crop * 2), el.h * (1 - el.crop * 2));
      ctx.clip();
    }
    if (el.shadow) {
      ctx.shadowColor = "rgba(13,18,22,.28)";
      ctx.shadowBlur = 18;
      ctx.shadowOffsetY = 10;
    }
    if (paintRich(ctx, el)) {
      ctx.restore();
      return;
    }
    if (el.type === "rect" || el.type === "slot") {
      roundRect(ctx, el.x, el.y, el.w, el.h, el.radius || 0);
      ctx.fillStyle = paintFill(ctx, el, "#efe7da");
      ctx.fill();
      paintStroke(ctx, el);
      if (el.type === "slot" && !el.src) {
        ctx.strokeStyle = "#8a8174";
        ctx.setLineDash([8, 8]);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = "#4a433b";
        ctx.font = "500 22px Outfit, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(el.label || "Add photo", el.x + el.w / 2, el.y + el.h / 2);
      }
    } else if (el.type === "ellipse") {
      ctx.beginPath();
      ctx.ellipse(el.x + el.w / 2, el.y + el.h / 2, Math.abs(el.w / 2), Math.abs(el.h / 2), 0, 0, Math.PI * 2);
      ctx.fillStyle = paintFill(ctx, el, "#c24b2a");
      ctx.fill();
      paintStroke(ctx, el);
    } else if (el.type === "triangle") {
      ctx.beginPath();
      ctx.moveTo(el.x + el.w / 2, el.y);
      ctx.lineTo(el.x + el.w, el.y + el.h);
      ctx.lineTo(el.x, el.y + el.h);
      ctx.closePath();
      ctx.fillStyle = paintFill(ctx, el, "#1d645d");
      ctx.fill();
      paintStroke(ctx, el);
    } else if (el.type === "star") {
      const cx = el.x + el.w / 2;
      const cy = el.y + el.h / 2;
      const outer = Math.min(Math.abs(el.w), Math.abs(el.h)) / 2;
      const inner = outer * 0.46;
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const radius = i % 2 ? inner : outer;
        const angle = -Math.PI / 2 + i * Math.PI / 5;
        const px = cx + Math.cos(angle) * radius;
        const py = cy + Math.sin(angle) * radius;
        if (i) ctx.lineTo(px, py);
        else ctx.moveTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = paintFill(ctx, el, "#f5a524");
      ctx.fill();
      paintStroke(ctx, el);
    } else if (el.type === "heart") {
      const x = el.x;
      const y = el.y;
      const w = el.w;
      const h = el.h;
      ctx.beginPath();
      ctx.moveTo(x + w / 2, y + h * 0.86);
      ctx.bezierCurveTo(x - w * 0.05, y + h * 0.45, x + w * 0.18, y + h * 0.05, x + w / 2, y + h * 0.32);
      ctx.bezierCurveTo(x + w * 0.82, y + h * 0.05, x + w * 1.05, y + h * 0.45, x + w / 2, y + h * 0.86);
      ctx.fillStyle = paintFill(ctx, el, "#e11d48");
      ctx.fill();
      paintStroke(ctx, el);
    } else if (traceShape(ctx, el)) {
      ctx.fillStyle = paintFill(ctx, el, "#1d645d");
      if (["ring", "moon", "tag", "gear", "ticket", "camera", "play", "key", "polaroid", "checkbox", "clock", "bag", "cup", "lock"].includes(el.type)) ctx.fill("evenodd");
      else if (!["check", "dash", "frame", "wave"].includes(el.type)) ctx.fill();
      if (["check", "dash", "sun", "wave"].includes(el.type)) {
        ctx.strokeStyle = el.color || el.fill || "#0d1216";
        ctx.lineWidth = el.strokeWidth || Math.max(6, Math.min(Math.abs(el.w), Math.abs(el.h)) * 0.08);
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        if (el.type === "dash") ctx.setLineDash([14, 10]);
        ctx.stroke();
        ctx.setLineDash([]);
      } else paintStroke(ctx, el);
      if (el.type === "badge") {
        ctx.shadowColor = "transparent";
        ctx.fillStyle = el.color || "#ffffff";
        ctx.font = `700 ${Math.round(Math.min(Math.abs(el.w), Math.abs(el.h)) * 0.22)}px Arial`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(el.text || "NEW", el.x + el.w / 2, el.y + el.h / 2);
      }
    } else if (el.type === "qr") {
      const off = document.createElement("canvas");
      LibraryQR.draw(off, el.text || "https://studio.local");
      ctx.drawImage(off, el.x, el.y, el.w, el.h);
    } else if (el.type === "line") {
      ctx.strokeStyle = el.color || "#221e1a";
      ctx.lineWidth = el.stroke || 4;
      ctx.beginPath();
      ctx.moveTo(el.x, el.y + el.h / 2);
      ctx.lineTo(el.x + el.w, el.y + el.h / 2);
      ctx.stroke();
    } else if (el.type === "text") {
      ctx.fillStyle = el.color || "#221e1a";
      ctx.font = fontOf(el);
      ctx.textBaseline = "top";
      const lines = wrap(ctx, el.text, el.w);
      const lineH = (el.size || 32) * 1.2;
      const block = lines.length * lineH;
      let y = el.y + Math.max(0, (el.h - block) / 2);
      lines.forEach((line) => {
        let x = el.x;
        if (el.align === "center") {
          x = el.x + el.w / 2;
          ctx.textAlign = "center";
        } else if (el.align === "right") {
          x = el.x + el.w;
          ctx.textAlign = "right";
        } else ctx.textAlign = "left";
        ctx.fillText(line, x, y);
        y += lineH;
      });
    } else if ((el.type === "image" || el.type === "slot") && el.src) {
      const img = imageMap.get(el.src);
      if (img) {
        roundRect(ctx, el.x, el.y, el.w, el.h, el.radius || 0);
        ctx.save();
        ctx.clip();
        ctx.drawImage(img, el.x, el.y, el.w, el.h);
        ctx.restore();
      }
    }
    ctx.restore();
  }

  async function warm(design) {
    const slide = design.slides[design.slide || 0];
    const srcs = (slide.elements || []).map((el) => el.src).filter(Boolean);
    const loaded = await Promise.all(srcs.map(async (src) => [src, await loadImage(src)]));
    return new Map(loaded.filter((pair) => pair[1]));
  }

  async function paint(canvas, design, maxEdge) {
    const slide = design.slides[design.slide || 0] || design.slides[0];
    const fullW = design.w || 1;
    const fullH = design.h || 1;
    let scale = 1;
    if (maxEdge && Math.max(fullW, fullH) > maxEdge) scale = maxEdge / Math.max(fullW, fullH);
    canvas.width = Math.max(1, Math.round(fullW * scale));
    canvas.height = Math.max(1, Math.round(fullH * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    if (design.clear) ctx.clearRect(0, 0, fullW, fullH);
    else {
      if (slide.bg2) {
        const gradient = ctx.createLinearGradient(0, 0, fullW, fullH);
        gradient.addColorStop(0, slide.bg || "#ffffff");
        gradient.addColorStop(1, slide.bg2);
        ctx.fillStyle = gradient;
      } else ctx.fillStyle = slide.bg || design.bg || "#fff";
      ctx.fillRect(0, 0, fullW, fullH);
      paintPattern(ctx, fullW, fullH, slide.pattern);
    }
    const imageMap = await warm(design);
    (slide.elements || []).forEach((el) => paintElement(ctx, el, imageMap));
  }

  function paintPattern(ctx, width, height, kind) {
    if (!kind) return;
    ctx.save();
    if (kind === "dots") {
      ctx.fillStyle = "rgba(13,18,22,.16)";
      for (let y = 18; y < height; y += 28) {
        for (let x = 18; x < width; x += 28) {
          ctx.beginPath();
          ctx.arc(x, y, 2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (kind === "lines") {
      ctx.strokeStyle = "rgba(13,18,22,.12)";
      ctx.lineWidth = 1;
      for (let y = 0; y < height; y += 28) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }
    } else if (kind === "paper") {
      for (let i = 0; i < 900; i++) {
        const x = (i * 97) % width;
        const y = (i * 57) % height;
        ctx.fillStyle = i % 3 ? "rgba(160,140,110,.07)" : "rgba(255,255,255,.2)";
        ctx.fillRect(x, y, 4, 2);
      }
    }
    ctx.restore();
  }

  function hit(el, x, y) {
    const cx = el.x + el.w / 2;
    const cy = el.y + el.h / 2;
    const angle = -((el.rotate || 0) * Math.PI) / 180;
    const dx = x - cx;
    const dy = y - cy;
    const lx = cx + dx * Math.cos(angle) - dy * Math.sin(angle);
    const ly = cy + dx * Math.sin(angle) + dy * Math.cos(angle);
    return lx >= el.x && ly >= top && lx <= el.x + el.w && ly <= bottom;
  }

  return { paint, hit, loadImage, fontOf };
})();
