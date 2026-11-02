const LibraryWall = (() => {
  const groups = [
    { id: "layered", title: "3D Layered Wall Art", tool: "layered", subs: ["Layered Animal Art", "Layered Cat Art", "Layered Dog Art", "Layered Mandala", "Geometric Wall Art", "Shadow Box Art", "Layered Paper Art", "Decorative Layered SVG"] },
    { id: "neon", title: "Neon & LED Wall Art", tool: "neon", subs: ["Neon Cat Art", "Neon Animal Art", "Glowing Wall Art", "Neon Name Signs", "Neon Text Signs", "LED Light Box Designs", "RGB Wall Art"] },
    { id: "psych", title: "Psychedelic & Ornamental Art", tool: "animal", subs: ["Psychedelic Animals", "Ornamental Cat Art", "Swirl Art", "Zentangle Art", "Abstract Animal Art", "Decorative Vector Art", "Fantasy Wall Art"] },
    { id: "cut", title: "SVG & Cutting Designs", tool: "laser", subs: ["Layered SVG Files", "Laser Cutting Designs", "Cricut Designs", "Silhouette Designs", "DXF Designs", "CNC Design Files", "Papercut Templates", "Engraving Designs"] },
    { id: "print", title: "Printable Wall Art", tool: "print", subs: ["Cat Wall Art", "Animal Posters", "Nursery Art", "Kids Room Decor", "Abstract Prints", "Colorful Digital Prints", "Printable Home Decor", "Quote Art"] },
    { id: "string", title: "String Art", tool: "string", subs: ["Photo to String Art", "Portrait String Art", "Family String Art", "Couple String Art", "Pet String Art", "Animal String Art", "Logo String Art", "Name String Art", "Heart String Art", "Flower String Art", "Mandala String Art", "Geometric String Art", "Printable String Art Patterns"] }
  ];

  const modes = {
    svg: { title: "SVG Design Editor", topic: "Free SVG Design Editor", copy: "Add text and shapes, then export SVG and PNG. Free on this device." },
    layered: { title: "Layered Wall Art Maker", topic: "Free Layered SVG Design Maker", copy: "Stack original shapes into layers, then export each layer and a preview." },
    neon: { title: "Neon & Glow Effect Editor", topic: "Free Neon Wall Art Editor", copy: "A picture glow for signs and animals. This is not an LED kit or a wiring guide." },
    animal: { title: "Animal & Cat Design Maker", topic: "Free 3D Cat Wall Art Maker", copy: "Original cat, dog, and animal shapes with ornamental and swirl styles." },
    trace: { title: "Image to SVG", topic: "Free SVG Design Editor", copy: "A basic trace from a photo on this device. Complex photos will not become a perfect cutting file." },
    laser: { title: "Laser Cut Design Preparation", topic: "Free Laser Cut Animal Designs", copy: "Check size, units, and open paths, then export SVG or a basic DXF. Test the file on your machine." },
    print: { title: "Printable Wall Art Maker", topic: "Free Printable Cat Wall Art", copy: "Edit posters for common print sizes and export a high-resolution PNG or PDF." },
    string: { title: "String Art Generator", topic: "Free String Art Generator", copy: "Turn a picture into an experimental thread path. Check the pattern before you build it." }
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

  function slug(value) {
    return String(value).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
  }

  const quotes = ["Stay kind", "Begin here", "Soft light", "Make room", "Little joy", "Come in"];
  const names = ["NOOR", "ARIA", "LEO", "MIRA", "SAMI", "NIA"];

  const catalog = [];
  const all = [];
  groups.forEach((group) => {
    group.subs.forEach((sub, subIndex) => {
      catalog.push({ group: group.id, title: group.title, sub, tool: group.tool });
      const personal = group.id === "string";
      all.push({
        id: `${group.id}-${slug(sub)}-1`,
        title: `${sub} 1`,
        category: group.title,
        subcategory: sub,
        group: group.id,
        tool: group.tool,
        tags: [group.title, sub, group.id, personal ? "personal" : "commercial"],
        license: personal ? "Original sample. Personal use. Experimental pattern." : "Original sample. Commercial use allowed.",
        commercial: !personal,
        exports: group.id === "string" ? ["PNG", "Instructions"] : ["PNG", "SVG"],
        features: ["Colors", "Preview", "Export", group.id === "print" ? "Text" : "Layers"],
        hue: (subIndex * 28 + 47) % 360,
        variant: 1,
        room: subIndex % 6,
        line: group.id === "print" && /quote/i.test(sub) ? quotes[0] : names[subIndex % names.length]
      });
    });
  });

  const TOTAL = 100000;
  const rooms = ["img/room-living.jpg", "img/room-bed.jpg", "img/room-hall.jpg", "img/room-nursery.jpg", "img/room-dining.jpg", "img/room-studio.jpg"];
  const arts = Array.from({ length: 30 }, (_, n) => `img/art-${String(n + 1).padStart(2, "0")}.jpg`);

  function piece(index) {
    const slot = catalog[index % catalog.length];
    const personal = slot.group === "string";
    return {
      id: `w-${index}`,
      title: `Wall ${index + 1}`,
      category: slot.title,
      subcategory: slot.sub,
      group: slot.group,
      tool: slot.tool,
      tags: [slot.title, slot.sub, slot.group, personal ? "personal" : "commercial"],
      license: personal ? "Original sample. Personal use. Experimental pattern." : "Original sample. Commercial use allowed.",
      commercial: !personal,
      exports: personal ? ["PNG", "Instructions"] : ["PNG", "SVG"],
      features: ["Colors", "Preview", "Export", slot.group === "print" ? "Text" : "Layers"],
      hue: (index * 17) % 360,
      variant: (index % 8) + 1,
      art: index % arts.length,
      room: (index * 5 + Math.floor(index / arts.length)) % rooms.length,
      line: /quote|name|text/i.test(slot.sub) ? quotes[index % quotes.length] : names[index % names.length]
    };
  }

  function favorites() {
    try { return JSON.parse(localStorage.getItem("library-wall-favs") || "[]"); }
    catch (err) { return []; }
  }

  function toggleFav(id) {
    const list = favorites();
    const next = list.includes(id) ? list.filter((item) => item !== id) : list.concat(id);
    localStorage.setItem("library-wall-favs", JSON.stringify(next));
    return next;
  }

  function find(id) {
    const hit = String(id || "").match(/^w-(\d+)$/);
    if (hit) {
      const index = Number(hit[1]);
      if (index >= 0 && index < TOTAL) return piece(index);
    }
    return all.find((item) => item.id === id) || null;
  }

  let listKey = "";
  let listHits = null;

  function matches(index, opts, favs) {
    const slot = catalog[index % catalog.length];
    if (opts.group && opts.group !== "all" && slot.group !== opts.group) return false;
    if (opts.sub && opts.sub !== "all" && slot.sub !== opts.sub) return false;
    if (opts.use === "commercial" && slot.group === "string") return false;
    if (opts.use === "personal" && slot.group !== "string") return false;
    if (opts.fav && !favs.has(`w-${index}`)) return false;
    const q = String(opts.query || "").trim().toLowerCase();
    if (!q) return true;
    const digits = q.match(/\d+/);
    const words = q.replace(/\d+/g, " ").replace(/\b(wall|art|designs?|pictures?)\b/g, " ").replace(/\s+/g, " ").trim();
    const label = `${slot.sub} ${slot.title}`.toLowerCase();
    const numberOk = digits ? String(index + 1).includes(digits[0]) : false;
    const wordOk = words ? label.includes(words) : false;
    if (digits && words) return numberOk && wordOk;
    if (digits) return numberOk;
    return wordOk;
  }

  function hitsFor(opts) {
    const safe = opts || {};
    const favs = safe.fav ? new Set(favorites()) : null;
    const key = [safe.group || "all", safe.sub || "all", safe.query || "", safe.use || "all", safe.fav ? "1" : "0", favs ? [...favs].join(",") : ""].join("\n");
    if (key === listKey) return listHits;
    listKey = key;
    const open = !safe.group || safe.group === "all";
    const noSub = !safe.sub || safe.sub === "all";
    const noUse = !safe.use || safe.use === "all";
    const noQuery = !String(safe.query || "").trim();
    if (open && noSub && noUse && noQuery && !safe.fav) {
      listHits = null;
      return null;
    }
    const hits = [];
    for (let i = 0; i < TOTAL; i++) if (matches(i, safe, favs || new Set())) hits.push(i);
    listHits = hits;
    return hits;
  }

  function count(opts) {
    const hits = hitsFor(opts);
    return hits ? hits.length : TOTAL;
  }

  function indexAt(opts, position) {
    const hits = hitsFor(opts);
    return hits ? hits[position] : position;
  }

  function search(opts) {
    const q = String(opts.query || "").trim().toLowerCase();
    const favs = favorites();
    return all.filter((item) => {
      if (opts.group && opts.group !== "all" && item.group !== opts.group) return false;
      if (opts.sub && opts.sub !== "all" && item.subcategory !== opts.sub) return false;
      if (opts.use === "commercial" && !item.commercial) return false;
      if (opts.use === "personal" && item.commercial) return false;
      if (opts.fav && !favs.includes(item.id)) return false;
      if (opts.tag && opts.tag !== "all" && !item.tags.some((tag) => tag.toLowerCase() === opts.tag.toLowerCase())) return false;
      if (!q) return true;
      return `${item.title} ${item.category} ${item.subcategory} ${item.tags.join(" ")} ${item.license}`.toLowerCase().includes(q);
    });
  }

  function animalPath(kind) {
    if (kind === "dog") return "M36 118 C34 78 62 58 86 62 C96 40 128 38 142 64 C168 60 186 86 176 112 C184 140 160 158 136 150 L128 176 L112 150 C78 162 42 150 36 118 Z";
    if (kind === "bird") return "M28 112 C48 70 96 58 132 78 C160 48 196 62 188 96 C210 104 196 136 164 132 C150 160 112 158 96 136 C60 150 24 140 28 112 Z";
    return "M70 46 L92 18 L108 46 C132 40 168 62 164 96 C186 112 176 150 146 152 L136 184 L118 152 C78 160 42 140 46 104 C28 86 40 54 70 46 Z";
  }

  const roomCache = new Map();

  function loadRoom(src) {
    if (roomCache.has(src)) return roomCache.get(src);
    const pending = new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
    roomCache.set(src, pending);
    return pending;
  }

  function cover(ctx, img, x, y, w, h, panX, panY) {
    const ratio = img.width / img.height;
    const box = w / h;
    const px = panX == null ? 0.5 : panX;
    const py = panY == null ? 0.5 : panY;
    let dw = w;
    let dh = h;
    let dx = x;
    let dy = y;
    if (ratio > box) {
      dh = h;
      dw = dh * ratio;
      dx = x - (dw - w) * px;
    } else {
      dw = w;
      dh = dw / ratio;
      dy = y - (dh - h) * py;
    }
    ctx.drawImage(img, dx, dy, dw, dh);
  }

  function drawArt(ctx, tpl) {
    const hue = tpl.hue || 20;
    const paper = hex(hue, 18, 96);
    const ink = hex(hue, 35, 16);
    const a = hex(hue, 62, 48);
    const b = hex((hue + 40) % 360, 70, 62);
    const c = hex((hue + 180) % 360, 55, 46);
    if (tpl.group === "layered" || tpl.group === "cut") drawLayers(ctx, tpl, a, b, c, ink, paper);
    else if (tpl.group === "neon") drawNeon(ctx, tpl, a, b, c);
    else if (tpl.group === "psych") drawPsych(ctx, tpl, a, b, c, ink);
    else if (tpl.group === "print") drawPrint(ctx, tpl, a, b, ink, paper);
    else drawString(ctx, tpl, a, ink);
  }

  async function paint(canvas, tpl, maxEdge) {
    const w = 2400;
    const h = 1800;
    const scale = maxEdge ? Math.min(1, maxEdge / w) : 1;
    canvas.width = Math.max(1, Math.round(w * scale));
    canvas.height = Math.max(1, Math.round(h * scale));
    const ctx = canvas.getContext("2d");
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.fillStyle = "#f3efe8";
    ctx.fillRect(0, 0, w, h);
    const img = await loadRoom(rooms[(tpl.room || 0) % rooms.length]);
    if (img) cover(ctx, img, 0, 0, w, h, 0.5, 0.46);
    const fx = 780;
    const fy = 70;
    const fw = 840;
    const fh = 1060;
    const art = await loadRoom(arts[(tpl.art || 0) % arts.length]);
    ctx.save();
    ctx.shadowColor = "rgba(20,16,12,.28)";
    ctx.shadowBlur = 30;
    ctx.shadowOffsetY = 18;
    ctx.fillStyle = "#241c16";
    ctx.fillRect(fx - 16, fy - 16, fw + 32, fh + 32);
    ctx.restore();
    ctx.fillStyle = "#f6f1e8";
    ctx.fillRect(fx, fy, fw, fh);
    ctx.save();
    ctx.beginPath();
    ctx.rect(fx + 28, fy + 28, fw - 56, fh - 56);
    ctx.clip();
    if (art) cover(ctx, art, fx + 28, fy + 28, fw - 56, fh - 56, 0.5, 0.5);
    else {
      ctx.translate(fx + 28, fy + 28);
      ctx.scale((fw - 56) / 1920, (fh - 56) / 1080);
      drawArt(ctx, tpl);
    }
    ctx.restore();
  }

  function drawAnimal(ctx, kind, x, y, size, fill) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size / 220, size / 220);
    const path = new Path2D(animalPath(kind));
    ctx.fillStyle = fill;
    ctx.fill(path);
    ctx.restore();
  }

  function motif(sub, variant) {
    if (/dog/i.test(sub)) return "dog";
    if (/bird/i.test(sub)) return "bird";
    if (/mandala|geometric/i.test(sub)) return "mandala";
    return ["cat", "dog", "bird"][(variant || 0) % 3];
  }

  function drawLayers(ctx, tpl, a, b, c, ink, paper) {
    const kind = motif(tpl.subcategory, tpl.variant);
    const colors = [c, b, a, ink];
    if (/mandala|geometric/i.test(tpl.subcategory)) {
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.arc(960, 500, 280 - i * 48, 0, Math.PI * 2);
        ctx.strokeStyle = colors[i];
        ctx.lineWidth = 18;
        ctx.stroke();
      }
      return;
    }
    colors.forEach((color, i) => {
      ctx.save();
      ctx.shadowColor = "rgba(20,16,12,.3)";
      ctx.shadowOffsetX = 8;
      ctx.shadowOffsetY = 14;
      ctx.translate(430 + i * 48, 40 + i * 28);
      ctx.scale(5.4 - i * 0.25, 5.4 - i * 0.25);
      ctx.fillStyle = color;
      const path = new Path2D(animalPath(kind));
      ctx.fill(path);
      ctx.shadowColor = "transparent";
      ctx.strokeStyle = ink;
      ctx.lineWidth = tpl.group === "cut" ? 1.6 : 2.4;
      if (tpl.group === "cut") ctx.setLineDash([4, 2]);
      ctx.stroke(path);
      ctx.setLineDash([]);
      ctx.restore();
    });
  }

  function drawNeon(ctx, tpl, a, b) {
    ctx.fillStyle = "#10141c";
    ctx.fillRect(0, 0, 1920, 1080);
    ctx.save();
    ctx.shadowColor = a;
    ctx.shadowBlur = 28;
    ctx.strokeStyle = a;
    ctx.fillStyle = b;
    ctx.lineWidth = 14;
    ctx.font = "700 140px Georgia";
    ctx.textAlign = "center";
    if (/name|text|rgb|light box/i.test(tpl.subcategory)) {
      ctx.strokeText(tpl.line, 960, 560);
      ctx.shadowBlur = 8;
      ctx.fillText(tpl.line, 960, 560);
    } else {
      ctx.translate(760, 250);
      ctx.scale(2.4, 2.4);
      ctx.stroke(new Path2D(animalPath(motif(tpl.subcategory, tpl.variant))));
    }
    ctx.restore();
    ctx.textAlign = "left";
  }

  function drawPsych(ctx, tpl, a, b, c, ink) {
    for (let i = 0; i < 8; i++) {
      ctx.beginPath();
      ctx.arc(960, 520, 80 + i * 46, i, i + 1.6);
      ctx.strokeStyle = i % 2 ? a : b;
      ctx.lineWidth = 16;
      ctx.stroke();
    }
    drawAnimal(ctx, motif(tpl.subcategory, tpl.variant), 760, 280, 420, c);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 8;
    ctx.stroke(new Path2D());
  }

  function drawPrint(ctx, tpl, a, b, ink, paper) {
    ctx.fillStyle = /nursery|kids/i.test(tpl.subcategory) ? "#f7efe4" : paper;
    ctx.fillRect(0, 0, 1920, 1080);
    ctx.fillStyle = a;
    ctx.fillRect(0, 0, 28, 1080);
    if (/quote/i.test(tpl.subcategory)) {
      ctx.fillStyle = ink;
      ctx.font = "700 120px Georgia";
      ctx.fillText(tpl.line, 120, 520);
    } else if (/abstract|colorful/i.test(tpl.subcategory)) {
      ctx.fillStyle = a;
      ctx.fillRect(140, 140, 700, 760);
      ctx.fillStyle = b;
      ctx.beginPath();
      ctx.arc(1280, 520, 280, 0, Math.PI * 2);
      ctx.fill();
    } else {
      drawAnimal(ctx, motif(tpl.subcategory, tpl.variant), 180, 180, 700, a);
      ctx.fillStyle = ink;
      ctx.font = "700 84px Georgia";
      ctx.fillText(/home/i.test(tpl.subcategory) ? "Home" : "Wall print", 1040, 480);
    }
  }

  function drawString(ctx, tpl, a, ink) {
    ctx.fillStyle = "#f4f1ea";
    ctx.fillRect(0, 0, 1920, 1080);
    const cx = 960;
    const cy = 520;
    const r = 360;
    const pins = 72;
    ctx.strokeStyle = a;
    ctx.lineWidth = 1.2;
    ctx.globalAlpha = 0.85;
    for (let i = 0; i < pins; i++) {
      const t1 = (i / pins) * Math.PI * 2;
      const jump = /heart|couple|family/i.test(tpl.subcategory) ? 29 : 18 + (tpl.variant % 5);
      const t2 = ((i * jump) % pins) / pins * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(t1) * r, cy + Math.sin(t1) * r);
      ctx.lineTo(cx + Math.cos(t2) * r, cy + Math.sin(t2) * r);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 4;
    ctx.stroke();
  }

  function svg(tpl) {
    const kind = motif(tpl.subcategory, tpl.variant);
    const fill = hex(tpl.hue || 20, 60, 46);
    return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080" viewBox="0 0 1920 1080">\n  <rect width="1920" height="1080" fill="#f7f4ee"/>\n  <g transform="translate(700 220) scale(2.2)">\n    <path d="${animalPath(kind)}" fill="${fill}"/>\n  </g>\n  <text x="64" y="1020" font-family="Georgia" font-size="28" fill="#241c16">${escapeXml(tpl.title)}</text>\n</svg>\n`;
  }

  function escapeXml(value) {
    return String(value).replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]));
  }

  return { groups, all, modes, paint, svg, favorites, toggleFav, find, search, count, indexAt, animalPath, motif, hex, total: TOTAL };
})();
