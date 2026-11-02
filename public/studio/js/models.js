const LibraryModels = (() => {
  const TOTAL = 200000;
  const styles = ["cottage", "dollhouse", "townhouse", "cabin", "studio", "loft"];
  const roofs = ["gable", "flat", "hip"];
  const looks = [
    { title: "Laser cut house bundle", files: ["SVG", "DXF"], words: "laser cut house bundle", photo: 1 },
    { title: "Dollhouse room box", files: ["STL"], words: "dollhouse room box", photo: 2 },
    { title: "Architectural home model", files: ["STL", "3D"], words: "architectural home model", photo: 3 },
    { title: "Fairy house candle holder", files: ["STL"], words: "fairy house candle holder", photo: 4 },
    { title: "Cabin wall kit", files: ["DXF", "SVG"], words: "cabin wall kit", photo: 5 },
    { title: "Townhouse row model", files: ["STL", "3D"], words: "townhouse row model", photo: 6 },
    { title: "Loft cutaway", files: ["STL"], words: "loft cutaway", photo: 7 },
    { title: "Cottage gable house", files: ["SVG", "DXF"], words: "cottage gable house", photo: 8 },
    { title: "Studio shed kit", files: ["DXF"], words: "studio shed kit", photo: 5 },
    { title: "Wooden facade set", files: ["SVG"], words: "wooden facade set", photo: 6 },
    { title: "Miniature room shell", files: ["STL"], words: "miniature room shell", photo: 2 },
    { title: "Hip roof cottage", files: ["SVG", "DXF"], words: "hip roof cottage", photo: 8 }
  ];

  function look(index) {
    return looks[index % looks.length];
  }

  function photo(index) {
    const n = look(index).photo;
    return `img/house-${String(n).padStart(2, "0")}.jpg`;
  }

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

  function at(index) {
    if (index < 0 || index >= TOTAL) return null;
    const style = styles[index % styles.length];
    const card = look(index);
    const floors = style === "townhouse" ? 3 : style === "loft" ? 2 : 1 + (index % 2);
    const hue = (index * 47) % 360;
    return {
      index,
      name: `${card.title} ${index + 1}`,
      title: `${card.title} ${index + 1}`,
      kind: "model",
      files: card.files,
      photo: photo(index),
      style,
      roof: roofs[index % roofs.length],
      floors,
      width: 90 + (index % 50),
      depth: 70 + (index % 36),
      wallH: 32 + (index % 8),
      windows: 2 + (index % 5),
      doors: 1 + (index % 2),
      rooms: 2 + (index % 4),
      hue
    };
  }

  function queryParts(query) {
    let q = String(query || "").trim().toLowerCase();
    q = q.replace(/\b(models?|templates?)\b/g, " ").replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
    const number = (q.match(/(\d+)/) || [])[1] || "";
    const word = q.replace(/\d+/g, " ").replace(/\s+/g, " ").trim();
    return { number, word };
  }

  function hit(index, query) {
    const { number, word } = queryParts(query);
    if (!number && !word) return true;
    const style = styles[index % styles.length];
    const card = look(index);
    const numberOk = !number || String(index + 1).includes(number);
    const wordOk = !word || style.includes(word) || roofs[index % roofs.length].includes(word) || card.words.includes(word) || card.files.some((file) => file.toLowerCase() === word);
    return numberOk && wordOk;
  }

  function count(query) {
    const { number, word } = queryParts(query);
    if (!number && !word) return TOTAL;
    let total = 0;
    for (let i = 0; i < TOTAL; i++) if (hit(i, query)) total += 1;
    return total;
  }

  function indexAt(query, position) {
    const { number, word } = queryParts(query);
    if (!number && !word) return position;
    let seen = 0;
    for (let i = 0; i < TOTAL; i++) {
      if (!hit(i, query)) continue;
      if (seen === position) return i;
      seen += 1;
    }
    return 0;
  }

  function colorsOf(spec) {
    return {
      wall: spec.wallColor || hex(spec.hue || 30, 18, 88),
      roof: spec.roofColor || hex(spec.hue || 30, 28, 42),
      glass: spec.windowColor || hex(((spec.hue || 30) + 200) % 360, 30, 62),
      wood: spec.doorColor || "#6b4a32",
      floor: spec.floorColor || hex(spec.hue || 30, 10, 72)
    };
  }

  function build(spec, hidden, extra) {
    const w = spec.width;
    const d = spec.depth;
    const h = spec.wallH * spec.floors;
    const tone = colorsOf(spec);
    const wall = tone.wall;
    const roof = tone.roof;
    const glass = tone.glass;
    const wood = tone.wood;
    const parts = [
      { id: "floor", kind: "wall", name: "Floor", x: 0, y: 0, z: 0, w, h: 4, d, fill: tone.floor },
      { id: "front", kind: "wall", name: "Front wall", x: 0, y: 4, z: d - 4, w, h, d: 4, fill: wall },
      { id: "back", kind: "wall", name: "Back wall", x: 0, y: 4, z: 0, w, h, d: 4, fill: wall },
      { id: "left", kind: "wall", name: "Left wall", x: 0, y: 4, z: 0, w: 4, h, d, fill: wall },
      { id: "right", kind: "wall", name: "Right wall", x: w - 4, y: 4, z: 0, w: 4, h, d, fill: wall },
      { id: "roof", kind: "roof", name: "Roof", x: -4, y: h + 4, z: -4, w: w + 8, h: spec.roof === "flat" ? 4 : 18, d: d + 8, fill: roof }
    ];
    for (let i = 1; i < spec.rooms; i++) {
      const x = (w / spec.rooms) * i;
      parts.push({ id: `room-${i}`, kind: "room", name: `Room wall ${i}`, x, y: 4, z: 8, w: 3, h: h - 4, d: d - 16, fill: hex(spec.hue, 8, 80) });
    }
    for (let i = 0; i < spec.windows; i++) {
      const x = 14 + ((w - 40) / Math.max(1, spec.windows)) * i;
      const y = 16 + (i % spec.floors) * spec.wallH;
      parts.push({ id: `window-${i}`, kind: "window", name: `Window ${i + 1}`, x, y, z: d - 2, w: 14, h: 16, d: 3, fill: glass });
    }
    for (let i = 0; i < spec.doors; i++) {
      parts.push({ id: `door-${i}`, kind: "door", name: `Door ${i + 1}`, x: 18 + i * 22, y: 4, z: d - 2, w: 14, h: 26, d: 3, fill: wood });
    }
    const all = parts.concat(extra || []);
    return all.filter((part) => part.on !== false && !(hidden && hidden.has(part.id)));
  }

  function project(x, y, z) {
    const c = Math.cos(Math.PI / 6);
    const s = Math.sin(Math.PI / 6);
    return { x: (x - z) * c, y: -y - (x + z) * s };
  }

  function faces(part) {
    const { x, y, z, w, h, d } = part;
    const p = (px, py, pz) => project(px, py, pz);
    return [
      [p(x, y, z + d), p(x + w, y, z + d), p(x + w, y + h, z + d), p(x, y + h, z + d)],
      [p(x + w, y, z), p(x + w, y, z + d), p(x + w, y + h, z + d), p(x + w, y + h, z)],
      [p(x, y + h, z), p(x + w, y + h, z), p(x + w, y + h, z + d), p(x, y + h, z + d)]
    ];
  }

  function paint(canvas, model, maxEdge) {
    const parts = build(model);
    const edge = maxEdge || 480;
    canvas.width = edge;
    canvas.height = Math.round(edge * 0.75);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.fillStyle = "#f6f4f1";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const polys = [];
    parts.forEach((part) => faces(part).forEach((poly) => polys.push({ poly, fill: part.fill, kind: part.kind })));
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    polys.forEach(({ poly }) => poly.forEach((point) => {
      minX = Math.min(minX, point.x);
      minY = Math.min(minY, point.y);
      maxX = Math.max(maxX, point.x);
      maxY = Math.max(maxY, point.y);
    }));
    const scale = Math.min((canvas.width - 28) / Math.max(1, maxX - minX), (canvas.height - 28) / Math.max(1, maxY - minY));
    const ox = 14 - minX * scale + (canvas.width - 28 - (maxX - minX) * scale) / 2;
    const oy = 14 - minY * scale + (canvas.height - 28 - (maxY - minY) * scale) / 2;
    polys.forEach(({ poly, fill }) => {
      ctx.beginPath();
      poly.forEach((point, i) => {
        const px = ox + point.x * scale;
        const py = oy + point.y * scale;
        if (i) ctx.lineTo(px, py);
        else ctx.moveTo(px, py);
      });
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.strokeStyle = "rgba(20,16,12,.28)";
      ctx.stroke();
    });
  }

  function tri(out, a, b, c) {
    const ux = b[0] - a[0];
    const uy = b[1] - a[1];
    const uz = b[2] - a[2];
    const vx = c[0] - a[0];
    const vy = c[1] - a[1];
    const vz = c[2] - a[2];
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    out.push(`  facet normal ${nx} ${ny} ${nz}`);
    out.push("    outer loop");
    [a, b, c].forEach((p) => out.push(`      vertex ${p[0]} ${p[1]} ${p[2]}`));
    out.push("    endloop");
    out.push("  endfacet");
  }

  function stl(parts) {
    const lines = ["solid rgm"];
    parts.forEach((part) => {
      const { x, y, z, w, h, d } = part;
      const v = [
        [x, y, z], [x + w, y, z], [x + w, y, z + d], [x, y, z + d],
        [x, y + h, z], [x + w, y + h, z], [x + w, y + h, z + d], [x, y + h, z + d]
      ];
      [[0, 1, 2], [0, 2, 3], [4, 6, 5], [4, 7, 6], [0, 4, 5], [0, 5, 1], [1, 5, 6], [1, 6, 2], [2, 6, 7], [2, 7, 3], [3, 7, 4], [3, 4, 0]].forEach((face) => tri(lines, v[face[0]], v[face[1]], v[face[2]]));
    });
    lines.push("endsolid rgm");
    return lines.join("\n");
  }

  function svg(parts, spec) {
    const w = spec.width + 40;
    const h = spec.depth + spec.wallH * spec.floors + 80;
    const shapes = parts.map((part) => `<rect x="${part.x + 20}" y="${part.z + 20}" width="${part.w}" height="${part.d}" fill="${part.fill}" stroke="#14110c" stroke-width="0.6"/>`).join("");
    return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${shapes}</svg>`;
  }

  function dxf(parts) {
    const lines = ["0", "SECTION", "2", "ENTITIES"];
    parts.forEach((part) => {
      const pts = [[part.x, part.z], [part.x + part.w, part.z], [part.x + part.w, part.z + part.d], [part.x, part.z + part.d]];
      for (let i = 0; i < 4; i++) {
        const a = pts[i];
        const b = pts[(i + 1) % 4];
        lines.push("0", "LINE", "8", part.kind, "10", String(a[0]), "20", String(a[1]), "11", String(b[0]), "21", String(b[1]));
      }
    });
    lines.push("0", "ENDSEC", "0", "EOF");
    return lines.join("\n");
  }

  function download(name, text, type) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type }));
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  function downloadBlob(name, blob) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  function mount(root, hooks, model) {
    const spec = { ...model };
    const tone = colorsOf(spec);
    spec.wallColor = tone.wall;
    spec.roofColor = tone.roof;
    spec.doorColor = tone.wood;
    spec.windowColor = tone.glass;
    spec.floorColor = tone.floor;
    const hidden = new Set();
    const extra = [];
    let selected = "front";
    let seq = 1;
    const safeName = String(spec.name || "house").replace(/[^\w]+/g, "-");
    root.innerHTML = `<div class="studio house-editor"><header class="cv-top"><button class="btn light small" data-act="back">Back</button><strong data-title></strong><button class="btn light small" data-act="share">Share</button><button class="btn light small" data-act="svg">SVG</button><button class="btn light small" data-act="dxf">DXF</button><button class="btn small" data-act="stl">STL</button></header>
      <div class="studio-body"><aside class="rail"><h3>Edit this house</h3>
        <p class="note">Change the colors, size, windows, and rooms. Share sends this picture.</p>
        <label>Wall color</label><input data-color="wallColor" type="color" value="${spec.wallColor}">
        <label>Roof color</label><input data-color="roofColor" type="color" value="${spec.roofColor}">
        <label>Door color</label><input data-color="doorColor" type="color" value="${spec.doorColor}">
        <label>Window color</label><input data-color="windowColor" type="color" value="${spec.windowColor}">
        <h3 style="margin-top:16px">Parts</h3><div data-parts></div>
        <label>Width</label><input data-dim="width" type="number" min="60" max="220" value="${spec.width}">
        <label>Depth</label><input data-dim="depth" type="number" min="50" max="180" value="${spec.depth}">
        <label>Wall height</label><input data-dim="wallH" type="number" min="24" max="60" value="${spec.wallH}">
        <div class="row" style="margin-top:12px"><button class="btn light small" data-add="window">Window</button><button class="btn light small" data-add="door">Door</button></div>
        <div class="row" style="margin-top:8px"><button class="btn light small" data-add="room">Room</button><button class="btn light small" data-add="wall">Wall</button></div>
        <button class="btn light small" data-act="del" style="margin-top:8px">Delete part</button>
        <p class="note" data-share-note></p>
      </aside><div class="studio-canvas"><canvas data-stage></canvas></div></div></div>`;
    const stage = root.querySelector("[data-stage]");
    const list = root.querySelector("[data-parts]");
    const title = root.querySelector("[data-title]");
    const current = () => build(spec, hidden, extra);
    function drawStage(parts) {
      const edge = stage.parentElement && stage.parentElement.clientWidth > 80 ? stage.parentElement.clientWidth : 960;
      stage.width = Math.min(960, edge);
      stage.height = Math.round(stage.width * 0.72);
      const ctx = stage.getContext("2d");
      ctx.fillStyle = "#f3efe8";
      ctx.fillRect(0, 0, stage.width, stage.height);
      const polys = [];
      parts.forEach((part) => faces(part).forEach((poly) => polys.push({ poly, fill: part.id === selected ? "#d98a2b" : part.fill })));
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      polys.forEach(({ poly }) => poly.forEach((point) => {
        minX = Math.min(minX, point.x);
        minY = Math.min(minY, point.y);
        maxX = Math.max(maxX, point.x);
        maxY = Math.max(maxY, point.y);
      }));
      const scale = Math.min((stage.width - 36) / Math.max(1, maxX - minX), (stage.height - 36) / Math.max(1, maxY - minY));
      const ox = 18 - minX * scale;
      const oy = 18 - minY * scale;
      polys.forEach(({ poly, fill }) => {
        ctx.beginPath();
        poly.forEach((point, i) => {
          const px = ox + point.x * scale;
          const py = oy + point.y * scale;
          if (i) ctx.lineTo(px, py);
          else ctx.moveTo(px, py);
        });
        ctx.closePath();
        ctx.fillStyle = fill;
        ctx.fill();
        ctx.strokeStyle = "rgba(20,16,12,.35)";
        ctx.stroke();
      });
    }
    function draw() {
      const parts = current();
      title.textContent = `${spec.name} · ${spec.style}`;
      list.innerHTML = parts.map((part) => `<button type="button" class="mini ${part.id === selected ? "on" : ""}" data-pick="${part.id}">${part.name}</button>`).join("");
      drawStage(parts);
      list.querySelectorAll("[data-pick]").forEach((button) => button.addEventListener("click", () => {
        selected = button.dataset.pick;
        draw();
      }));
    }
    root.querySelector('[data-act="back"]').onclick = hooks.onBack;
    root.querySelector('[data-act="svg"]').onclick = () => download(`${safeName}.svg`, svg(current(), spec), "image/svg+xml");
    root.querySelector('[data-act="dxf"]').onclick = () => download(`${safeName}.dxf`, dxf(current()), "application/dxf");
    root.querySelector('[data-act="stl"]').onclick = () => download(`${safeName}.stl`, stl(current()), "model/stl");
    root.querySelector('[data-act="share"]').onclick = async () => {
      const note = root.querySelector("[data-share-note]");
      drawStage(current());
      const blob = await new Promise((resolve) => stage.toBlob(resolve, "image/png"));
      if (!blob) return;
      const file = new File([blob], `${safeName}.png`, { type: "image/png" });
      if (navigator.share) {
        try {
          const payload = { title: spec.name, text: spec.name };
          if (!navigator.canShare || navigator.canShare({ files: [file] })) payload.files = [file];
          await navigator.share(payload);
          if (note) note.textContent = "Share opened.";
          return;
        } catch (err) {
          if (err && err.name === "AbortError") return;
        }
      }
      downloadBlob(`${safeName}.png`, blob);
      if (note) note.textContent = "Picture saved on this device. Send that file.";
    };
    root.querySelectorAll("[data-color]").forEach((input) => input.addEventListener("input", () => {
      spec[input.dataset.color] = input.value;
      draw();
    }));
    root.querySelectorAll("[data-dim]").forEach((input) => input.addEventListener("change", () => {
      const key = input.dataset.dim;
      const value = Number(input.value);
      if (!Number.isFinite(value)) return;
      spec[key] = value;
      draw();
    }));
    root.querySelectorAll("[data-add]").forEach((button) => button.addEventListener("click", () => {
      const kind = button.dataset.add;
      const n = seq++;
      const id = `${kind}-add-${n}`;
      const fill = kind === "window" ? spec.windowColor : kind === "door" ? spec.doorColor : kind === "room" ? spec.floorColor : spec.wallColor;
      extra.push({
        id,
        kind,
        name: `Added ${kind} ${n}`,
        x: 20 + extra.length * 8,
        y: kind === "roof" ? spec.wallH : 8,
        z: 10,
        w: kind === "wall" || kind === "room" ? 4 : 16,
        h: kind === "door" ? 26 : kind === "window" ? 16 : spec.wallH,
        d: kind === "wall" || kind === "room" ? spec.depth - 16 : 4,
        fill,
        on: true
      });
      selected = id;
      draw();
    }));
    root.querySelector('[data-act="del"]').onclick = () => {
      const added = extra.findIndex((part) => part.id === selected);
      if (added >= 0) extra.splice(added, 1);
      else hidden.add(selected);
      selected = "front";
      draw();
    };
    draw();
  }

  return { TOTAL, at, count, indexAt, paint, mount };
})();
