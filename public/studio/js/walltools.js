const LibraryWallTools = (() => {
  function mount(root, hooks, mode, template) {
    const spec = LibraryWall.modes[mode] || LibraryWall.modes.svg;
    document.title = `${spec.topic} — Library`;
    const meta = document.querySelector('meta[name="description"]') || document.head.appendChild(document.createElement("meta"));
    meta.name = "description";
    meta.content = spec.copy;
    const starters = LibraryWall.all.filter((item) => item.tool === mode || (mode === "svg" && item.group === "cut") || (mode === "trace" && item.group === "cut")).slice(0, 8);
    root.innerHTML = `<div class="wall-app">
      <div class="wall-bar">
        <button class="btn light small" type="button" data-wall-back>Back</button>
        <div><h1>${spec.title}</h1><p class="note">${spec.copy}</p></div>
      </div>
      <div class="wall-work">
        <aside class="wall-side"><h2>Templates</h2><div data-starters></div><p class="note">Original samples.</p></aside>
        <div class="wall-stage" data-stage></div>
        <aside class="wall-side" data-settings><h2>Settings</h2></aside>
      </div>
      <p class="note" data-help></p>
      <p class="note" data-status></p>
    </div>`;
    root.querySelector("[data-wall-back]").onclick = () => hooks.onBack();
    const stage = root.querySelector("[data-stage]");
    const settings = root.querySelector("[data-settings]");
    const status = root.querySelector("[data-status]");
    const help = root.querySelector("[data-help]");
    const starterBox = root.querySelector("[data-starters]");
    const say = (text) => { status.textContent = text; };
    starterBox.innerHTML = starters.map((item) => `<button class="mini" type="button" data-starter="${item.id}">${item.title}</button>`).join("") || `<p class="note">Start from a blank board.</p>`;
    const api = editors[mode] || editors.svg;
    const session = api(stage, settings, help, say, template || starters[0] || null);
    starterBox.querySelectorAll("[data-starter]").forEach((btn) => btn.addEventListener("click", () => {
      const tpl = LibraryWall.find(btn.dataset.starter);
      if (tpl && session.load) session.load(tpl);
    }));
  }

  function download(filename, blob) {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = filename;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1500);
  }

  function pngBlob(canvas) {
    return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob), "image/png"));
  }

  function field(label, html) {
    return `<label>${label}</label>${html}`;
  }

  const editors = {
    svg(stage, settings, help, say, template) {
      help.textContent = "Add a shape or text. Drag it to move. Use the settings to recolor, resize, and rotate. Undo and redo are on this panel. Preview hides the selection. Export saves SVG and PNG.";
      let items = [];
      let selected = -1;
      let past = [];
      let future = [];
      let bg = "#f7f4ee";
      let preview = false;
      const board = document.createElement("canvas");
      board.className = "wall-board";
      stage.appendChild(board);
      settings.innerHTML = `
        ${field("Background", `<input data-bg type="color" value="${bg}" />`)}
        <div class="wall-actions">
          <button class="btn light small" type="button" data-add="rect">Rectangle</button>
          <button class="btn light small" type="button" data-add="ellipse">Ellipse</button>
          <button class="btn light small" type="button" data-add="text">Text</button>
          <button class="btn light small" type="button" data-add="animal">Animal</button>
          <button class="btn light small wall-trash" type="button" data-del-top>Delete</button>
        </div>
        <div data-props></div>
        <div class="wall-actions">
          <button class="btn light small" type="button" data-undo>Undo</button>
          <button class="btn light small" type="button" data-redo>Redo</button>
          <button class="btn light small" type="button" data-preview>Preview</button>
          <button class="btn small" type="button" data-svg>Export SVG</button>
          <button class="btn small" type="button" data-png>Export PNG</button>
        </div>`;
      const props = settings.querySelector("[data-props]");
      function snap() { return JSON.stringify({ items, bg }); }
      function remember() { past.push(snap()); future = []; if (past.length > 40) past.shift(); }
      function restore(raw) { const data = JSON.parse(raw); items = data.items; bg = data.bg; selected = Math.min(selected, items.length - 1); draw(); }
      function add(type) {
        remember();
        const item = { type, x: 180, y: 140, w: 280, h: 180, fill: "#8b3dff", stroke: "#1c140f", strokeWidth: 4, rotate: 0, text: "Your line", font: "Georgia" };
        if (type === "animal") { item.w = 320; item.h = 260; item.fill = "#c45b8a"; }
        items.push(item);
        selected = items.length - 1;
        draw();
      }
      function draw() {
        const w = 960;
        const h = 540;
        board.width = w;
        board.height = h;
        const ctx = board.getContext("2d");
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);
        items.forEach((item, index) => paintItem(ctx, item, !preview && index === selected));
        props.innerHTML = selected < 0 ? `<p class="note">Nothing is selected.</p>` : propFields(items[selected]);
        bindProps();
        say(preview ? "Preview. Export when this looks right." : `${items.length} element${items.length === 1 ? "" : "s"}.`);
      }
      function propFields(item) {
        return `${field("Fill", `<input data-k="fill" type="color" value="${item.fill}" />`)}
          ${field("Stroke", `<input data-k="stroke" type="color" value="${item.stroke}" />`)}
          ${field("Stroke width", `<input data-k="strokeWidth" type="number" min="0" max="40" value="${item.strokeWidth}" />`)}
          ${field("Rotate", `<input data-k="rotate" type="number" min="-180" max="180" value="${item.rotate}" />`)}
          ${field("Width", `<input data-k="w" type="number" min="20" max="900" value="${Math.round(item.w)}" />`)}
          ${field("Height", `<input data-k="h" type="number" min="20" max="500" value="${Math.round(item.h)}" />`)}
          ${item.type === "text" ? field("Text", `<input data-k="text" type="text" value="${item.text.replace(/"/g, "&quot;")}" />`) : ""}
          <button class="btn light small" type="button" data-del>Delete</button>`;
      }
      function bindProps() {
        props.querySelectorAll("[data-k]").forEach((input) => input.addEventListener("change", () => {
          if (selected < 0) return;
          remember();
          const key = input.dataset.k;
          items[selected][key] = input.type === "number" ? Number(input.value) : input.value;
          draw();
        }));
        const del = props.querySelector("[data-del]");
        if (del) del.onclick = () => { remember(); items.splice(selected, 1); selected = -1; draw(); };
      }
      settings.querySelector("[data-bg]").oninput = (event) => { remember(); bg = event.target.value; draw(); };
      settings.querySelectorAll("[data-add]").forEach((btn) => btn.addEventListener("click", () => add(btn.dataset.add)));
      settings.querySelector("[data-del-top]").onclick = () => { if (selected < 0) return; remember(); items.splice(selected, 1); selected = -1; draw(); };
      settings.querySelector("[data-undo]").onclick = () => { if (!past.length) return; future.push(snap()); restore(past.pop()); };
      settings.querySelector("[data-redo]").onclick = () => { if (!future.length) return; past.push(snap()); restore(future.pop()); };
      settings.querySelector("[data-preview]").onclick = () => { preview = !preview; draw(); };
      settings.querySelector("[data-svg]").onclick = () => download("design.svg", new Blob([toSvg(items, bg, 960, 540)], { type: "image/svg+xml" }));
      settings.querySelector("[data-png]").onclick = async () => download("design.png", await pngBlob(board));
      let drag = null;
      board.addEventListener("pointerdown", (event) => {
        const rect = board.getBoundingClientRect();
        const x = (event.clientX - rect.left) * (board.width / rect.width);
        const y = (event.clientY - rect.top) * (board.height / rect.height);
        selected = hit(items, x, y);
        if (selected >= 0) drag = { x, y, ox: items[selected].x, oy: items[selected].y, remembered: false };
        draw();
      });
      board.addEventListener("pointermove", (event) => {
        if (!drag || selected < 0) return;
        const rect = board.getBoundingClientRect();
        const x = (event.clientX - rect.left) * (board.width / rect.width);
        const y = (event.clientY - rect.top) * (board.height / rect.height);
        if (!drag.remembered) { remember(); drag.remembered = true; }
        items[selected].x = drag.ox + (x - drag.x);
        items[selected].y = drag.oy + (y - drag.y);
        draw();
      });
      board.addEventListener("pointerup", () => { drag = null; });
      if (template) loadTemplate(template);
      else add("rect");
      function loadTemplate(tpl) {
        items = [{ type: "animal", x: 300, y: 120, w: 360, h: 280, fill: LibraryWall.hex(tpl.hue, 60, 48), stroke: "#1c140f", strokeWidth: 6, rotate: 0, text: tpl.line || "Your line", font: "Georgia" }];
        selected = 0;
        draw();
      }
      return { load: loadTemplate };
    },

    layered(stage, settings, help, say, template) {
      help.textContent = "Each row is one layer. Duplicate, reorder, recolor, or delete it. Spacing offsets the stack. Cut lines are the dashed outline. Export saves every layer as SVG plus one preview PNG.";
      let layers = [
        { name: "Back", color: "#6b3a78", shape: "cat" },
        { name: "Middle", color: "#e7f6f4", shape: "cat" },
        { name: "Front", color: "#7d2ae8", shape: "cat" }
      ];
      let gap = 18;
      const board = document.createElement("canvas");
      board.className = "wall-board";
      stage.appendChild(board);
      function render() {
        settings.innerHTML = `<h2>Settings</h2>
          ${field("Layer spacing", `<input data-gap type="number" min="0" max="60" value="${gap}" />`)}
          ${layers.map((layer, i) => `<div class="wall-layer"><b>${layer.name}</b>
            <input data-color="${i}" type="color" value="${layer.color}" />
            <select data-shape="${i}"><option ${layer.shape === "cat" ? "selected" : ""}>cat</option><option ${layer.shape === "dog" ? "selected" : ""}>dog</option><option ${layer.shape === "bird" ? "selected" : ""}>bird</option></select>
            <button class="text-btn" data-up="${i}">Up</button>
            <button class="text-btn" data-dup="${i}">Duplicate</button>
            <button class="text-btn wall-trash" data-del="${i}">Delete</button>
          </div>`).join("")}
          <div class="wall-actions">
            <button class="btn light small" type="button" data-add>Add layer</button>
            <button class="btn small" type="button" data-layers>Export layer SVGs</button>
            <button class="btn small" type="button" data-png>Export preview PNG</button>
          </div>
          <p class="note">Dashed lines are cut guides, not a machine setting.</p>`;
        settings.querySelector("[data-gap]").onchange = (event) => { gap = Number(event.target.value); draw(); render(); };
        settings.querySelectorAll("[data-color]").forEach((input) => input.oninput = () => { layers[+input.dataset.color].color = input.value; draw(); });
        settings.querySelectorAll("[data-shape]").forEach((input) => input.onchange = () => { layers[+input.dataset.shape].shape = input.value; draw(); });
        settings.querySelector("[data-add]").onclick = () => { layers.push({ name: `Layer ${layers.length + 1}`, color: "#d98b3a", shape: "cat" }); draw(); render(); };
        settings.querySelectorAll("[data-del]").forEach((btn) => btn.addEventListener("click", () => { layers.splice(+btn.dataset.del, 1); draw(); render(); }));
        settings.querySelectorAll("[data-dup]").forEach((btn) => btn.addEventListener("click", () => { layers.splice(+btn.dataset.dup, 0, { ...layers[+btn.dataset.dup], name: layers[+btn.dataset.dup].name + " copy" }); draw(); render(); }));
        settings.querySelectorAll("[data-up]").forEach((btn) => btn.addEventListener("click", () => {
          const i = +btn.dataset.up;
          if (!i) return;
          const [row] = layers.splice(i, 1);
          layers.splice(i - 1, 0, row);
          draw(); render();
        }));
        settings.querySelector("[data-png]").onclick = async () => download("layered-preview.png", await pngBlob(board));
        settings.querySelector("[data-layers]").onclick = () => {
          layers.forEach((layer, i) => {
            const svg = `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 220"><path d="${LibraryWall.animalPath(layer.shape)}" fill="${layer.color}" stroke="#1c140f" stroke-width="2" stroke-dasharray="4 3"/></svg>`;
            download(`layer-${i + 1}.svg`, new Blob([svg], { type: "image/svg+xml" }));
          });
          say(`${layers.length} layer files started.`);
        };
        draw();
      }
      function draw() {
        board.width = 960;
        board.height = 540;
        const ctx = board.getContext("2d");
        ctx.fillStyle = "#efe8dc";
        ctx.fillRect(0, 0, 960, 540);
        layers.forEach((layer, i) => {
          ctx.save();
          ctx.shadowColor = "rgba(20,16,12,.25)";
          ctx.shadowOffsetY = 12;
          ctx.translate(280 + i * gap, 80 + i * (gap * 0.4));
          ctx.scale(2, 2);
          ctx.fillStyle = layer.color;
          ctx.fill(new Path2D(LibraryWall.animalPath(layer.shape)));
          ctx.shadowColor = "transparent";
          ctx.strokeStyle = "#1c140f";
          ctx.lineWidth = 2;
          ctx.setLineDash([4, 3]);
          ctx.stroke(new Path2D(LibraryWall.animalPath(layer.shape)));
          ctx.restore();
        });
        say(`${layers.length} layers. Spacing ${gap}.`);
      }
      function load(tpl) {
        const shape = LibraryWall.motif(tpl.subcategory);
        layers = [0, 1, 2].map((i) => ({ name: `Layer ${i + 1}`, color: LibraryWall.hex((tpl.hue + i * 30) % 360, 55, 42 + i * 12), shape }));
        render();
      }
      if (template) load(template); else render();
      return { load };
    },

    neon(stage, settings, help, say, template) {
      help.textContent = "Select a layer, then drag it on the wall. Delete removes the selected text, glow, or picture. Glow color, intensity, and stroke sit in the toolbar. The glow is a picture effect, not a light fixture.";
      let seq = 1;
      const make = (kind, extra) => ({ id: seq++, kind, name: kind === "image" ? "Picture" : kind === "glow" ? "Glow" : "Text", x: 220, y: 200, w: 520, h: 140, text: "HELLO", glow: "#3ef0c8", strength: kind === "text" ? 0 : 24, stroke: 10, image: null, href: "", ...extra });
      let layers = [make("glow", { text: template && template.line ? template.line : "HELLO", glow: template ? LibraryWall.hex(template.hue, 80, 60) : "#3ef0c8" })];
      let selected = 0;
      const board = document.createElement("canvas");
      board.className = "wall-board";
      stage.appendChild(board);
      settings.innerHTML = `<div class="wall-dock">
        <p class="wall-kicker">Layers</p>
        <div data-layers></div>
        <div class="wall-actions">
          <button class="btn light small" type="button" data-add="text">Text</button>
          <button class="btn light small" type="button" data-add="glow">Glow</button>
          <button class="btn light small wall-trash" type="button" data-del>Delete</button>
        </div>
        <p class="wall-kicker">Position</p>
        <div class="wall-nudge">
          <button class="btn light small" type="button" data-nudge="0,-16">Up</button>
          <button class="btn light small" type="button" data-nudge="0,16">Down</button>
          <button class="btn light small" type="button" data-nudge="-16,0">Left</button>
          <button class="btn light small" type="button" data-nudge="16,0">Right</button>
        </div>
        <div data-props></div>
        <label class="wall-upload">Upload picture<input data-file type="file" accept="image/*" /></label>
        <div class="wall-actions">
          <button class="btn small" type="button" data-png>Export PNG</button>
          <button class="btn small" type="button" data-svg>Export SVG</button>
        </div>
        <p class="note">Visual glow only. Not LED hardware and not a manufacturing file.</p>
      </div>`;
      const list = settings.querySelector("[data-layers]");
      const props = settings.querySelector("[data-props]");
      function current() { return selected >= 0 ? layers[selected] : null; }
      function paint() {
        board.width = 960;
        board.height = 540;
        const ctx = board.getContext("2d");
        ctx.fillStyle = "#d7d1c8";
        ctx.fillRect(0, 0, 960, 540);
        ctx.fillStyle = "#1c2128";
        ctx.fillRect(120, 36, 720, 450);
        ctx.strokeStyle = "#3a342c";
        ctx.lineWidth = 14;
        ctx.strokeRect(120, 36, 720, 450);
        layers.forEach((item, index) => {
          ctx.save();
          if (item.kind === "image" && item.image) ctx.drawImage(item.image, item.x, item.y, item.w, item.h);
          else {
            const size = Math.max(28, Math.min(92, item.h * 0.62));
            ctx.font = `700 ${size}px Georgia`;
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            const cx = item.x + item.w / 2;
            const cy = item.y + item.h / 2;
            if (item.strength > 0) {
              ctx.shadowColor = item.glow;
              ctx.shadowBlur = item.strength;
              ctx.strokeStyle = item.glow;
              ctx.lineWidth = item.stroke;
              ctx.strokeText(item.text || " ", cx, cy);
              ctx.shadowBlur = Math.min(8, item.strength);
            }
            ctx.fillStyle = item.kind === "glow" ? "#f7fff9" : "#f4efe6";
            ctx.fillText(item.text || " ", cx, cy);
          }
          ctx.restore();
          if (index === selected) {
            ctx.strokeStyle = "#f4efe6";
            ctx.lineWidth = 2;
            ctx.setLineDash([6, 4]);
            ctx.strokeRect(item.x, item.y, item.w, item.h);
            ctx.setLineDash([]);
          }
        });
        const item = current();
        say(item ? `${item.name} selected. Drag it, or use Up and Down.` : "Select a layer.");
      }
      function syncLayers() {
        list.innerHTML = layers.map((item, index) => `<div class="wall-layer-row${index === selected ? " on" : ""}" data-pick="${index}"><span>${item.name}</span><button class="wall-trash" type="button" data-row-del="${index}">Delete</button></div>`).join("") || `<p class="note">No layers.</p>`;
        list.querySelectorAll("[data-pick]").forEach((row) => row.addEventListener("click", (event) => {
          if (event.target.closest("[data-row-del]")) return;
          selected = +row.dataset.pick;
          syncLayers();
          syncProps();
          paint();
        }));
        list.querySelectorAll("[data-row-del]").forEach((btn) => btn.addEventListener("click", () => remove(+btn.dataset.rowDel)));
      }
      function syncProps() {
        const item = current();
        if (!item || item.kind === "image") {
          props.innerHTML = item ? `${field("Width", `<input data-k="w" type="number" min="40" max="800" value="${Math.round(item.w)}" />`)}${field("Height", `<input data-k="h" type="number" min="40" max="500" value="${Math.round(item.h)}" />`)}` : `<p class="note">Nothing is selected.</p>`;
        } else {
          props.innerHTML = `${field("Text", `<input data-k="text" type="text" value="${String(item.text).replace(/"/g, "&quot;")}" />`)}
            ${field("Glow color", `<input data-k="glow" type="color" value="${item.glow}" />`)}
            ${field("Intensity", `<input data-k="strength" type="number" min="0" max="60" value="${item.strength}" />`)}
            ${field("Stroke width", `<input data-k="stroke" type="number" min="1" max="28" value="${item.stroke}" />`)}`;
        }
        props.querySelectorAll("[data-k]").forEach((input) => input.addEventListener("input", () => {
          const row = current();
          if (!row) return;
          const key = input.dataset.k;
          row[key] = input.type === "number" ? Number(input.value) : input.value;
          if (key === "strength" && row.strength > 0 && row.kind === "text") {
            row.kind = "glow";
            row.name = "Glow";
            syncLayers();
          }
          paint();
        }));
      }
      function remove(index) {
        if (index < 0 || index >= layers.length) { say("Select a layer to delete."); return; }
        layers.splice(index, 1);
        selected = Math.min(selected, layers.length - 1);
        syncLayers();
        syncProps();
        paint();
      }
      function move(dx, dy) {
        const item = current();
        if (!item) { say("Select a layer to move."); return; }
        item.x = Math.round(item.x + dx);
        item.y = Math.round(item.y + dy);
        paint();
      }
      settings.querySelectorAll("[data-add]").forEach((btn) => btn.addEventListener("click", () => {
        const kind = btn.dataset.add;
        layers.push(make(kind, { x: 240 + layers.length * 12, y: 180 + layers.length * 16, text: kind === "glow" ? "GLOW" : "Your line" }));
        selected = layers.length - 1;
        syncLayers();
        syncProps();
        paint();
      }));
      settings.querySelector("[data-del]").onclick = () => remove(selected);
      settings.querySelectorAll("[data-nudge]").forEach((btn) => btn.addEventListener("click", () => {
        const [dx, dy] = btn.dataset.nudge.split(",").map(Number);
        move(dx, dy);
      }));
      settings.querySelector("[data-file]").onchange = (event) => {
        const file = event.target.files && event.target.files[0];
        if (!file) return;
        const img = new Image();
        img.onload = () => {
          const shot = document.createElement("canvas");
          shot.width = img.width;
          shot.height = img.height;
          shot.getContext("2d").drawImage(img, 0, 0);
          layers.push(make("image", { name: "Picture", x: 300, y: 120, w: 280, h: 200, image: img, href: shot.toDataURL("image/png") }));
          selected = layers.length - 1;
          syncLayers();
          syncProps();
          paint();
          say("Picture added. Drag it, or delete the layer.");
        };
        img.src = URL.createObjectURL(file);
      };
      settings.querySelector("[data-png]").onclick = async () => download("neon-preview.png", await pngBlob(board));
      settings.querySelector("[data-svg]").onclick = () => {
        const body = layers.map((item) => {
          if (item.kind === "image" && item.href) return `<image href="${item.href}" x="${item.x}" y="${item.y}" width="${item.w}" height="${item.h}"/>`;
          const blur = Math.max(0, item.strength / 6).toFixed(1);
          const cx = item.x + item.w / 2;
          const cy = item.y + item.h / 2;
          const filter = item.strength > 0 ? ` filter="url(#g${item.id})"` : "";
          const defs = item.strength > 0 ? `<defs><filter id="g${item.id}"><feGaussianBlur stdDeviation="${blur}"/></filter></defs>` : "";
          return `${defs}<text x="${cx}" y="${cy}" text-anchor="middle" font-family="Georgia" font-size="${Math.max(28, Math.min(92, item.h * 0.62))}" fill="${item.kind === "glow" ? "#f7fff9" : "#f4efe6"}" stroke="${item.glow}" stroke-width="${item.stroke}"${filter}>${escapeXml(item.text)}</text>`;
        }).join("\n  ");
        const svg = `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="960" height="540" viewBox="0 0 960 540">\n  <rect width="960" height="540" fill="#d7d1c8"/>\n  <rect x="120" y="36" width="720" height="450" fill="#1c2128" stroke="#3a342c" stroke-width="14"/>\n  ${body}\n</svg>`;
        download("neon-sign.svg", new Blob([svg], { type: "image/svg+xml" }));
        say("SVG exported. The filter is a visual glow, not a light fixture.");
      };
      let drag = null;
      board.addEventListener("pointerdown", (event) => {
        const rect = board.getBoundingClientRect();
        const x = (event.clientX - rect.left) * (board.width / rect.width);
        const y = (event.clientY - rect.top) * (board.height / rect.height);
        const hitIndex = hit(layers, x, y);
        if (hitIndex < 0) return;
        selected = hitIndex;
        drag = { x, y, ox: layers[selected].x, oy: layers[selected].y };
        board.setPointerCapture(event.pointerId);
        syncLayers();
        syncProps();
        paint();
      });
      board.addEventListener("pointermove", (event) => {
        if (!drag || selected < 0) return;
        const rect = board.getBoundingClientRect();
        const x = (event.clientX - rect.left) * (board.width / rect.width);
        const y = (event.clientY - rect.top) * (board.height / rect.height);
        layers[selected].x = drag.ox + (x - drag.x);
        layers[selected].y = drag.oy + (y - drag.y);
        paint();
      });
      board.addEventListener("pointerup", () => { drag = null; });
      function load(tpl) {
        layers = [make("glow", { text: tpl.line || "HELLO", glow: LibraryWall.hex(tpl.hue, 80, 60) })];
        selected = 0;
        syncLayers();
        syncProps();
        paint();
      }
      syncLayers();
      syncProps();
      if (template) load(template); else paint();
      return { load };
    },

    animal(stage, settings, help, say, template) {
      help.textContent = "Pick an original animal, a style, and colors. Swirl and ornamental marks stay as vector shapes. Export SVG or PNG.";
      let shape = "cat";
      let style = "ornamental";
      let fill = "#7d2ae8";
      let accent = "#3ef0c8";
      let line = "MIRA";
      const board = document.createElement("canvas");
      board.className = "wall-board";
      stage.appendChild(board);
      settings.innerHTML = `<h2>Settings</h2>
        ${field("Animal", `<select data-shape><option>cat</option><option>dog</option><option>bird</option></select>`)}
        ${field("Style", `<select data-style><option>ornamental</option><option>psychedelic</option><option>swirl</option><option>plain</option></select>`)}
        ${field("Body color", `<input data-fill type="color" value="${fill}" />`)}
        ${field("Pattern color", `<input data-accent type="color" value="${accent}" />`)}
        ${field("Text", `<input data-line type="text" value="${line}" />`)}
        <div class="wall-actions"><button class="btn small" type="button" data-svg>Export SVG</button><button class="btn small" type="button" data-png>Export PNG</button></div>`;
      function draw() {
        board.width = 960;
        board.height = 540;
        const ctx = board.getContext("2d");
        ctx.fillStyle = "#f6f1e8";
        ctx.fillRect(0, 0, 960, 540);
        if (style === "psychedelic" || style === "swirl") {
          for (let i = 0; i < 7; i++) {
            ctx.beginPath();
            ctx.arc(480, 270, 40 + i * 28, i * 0.4, i * 0.4 + 1.4);
            ctx.strokeStyle = i % 2 ? accent : fill;
            ctx.lineWidth = 10;
            ctx.stroke();
          }
        }
        ctx.save();
        ctx.translate(300, 110);
        ctx.scale(1.8, 1.8);
        ctx.fillStyle = fill;
        ctx.fill(new Path2D(LibraryWall.animalPath(shape)));
        ctx.restore();
        if (style === "ornamental") {
          ctx.strokeStyle = accent;
          ctx.lineWidth = 3;
          for (let i = 0; i < 5; i++) {
            ctx.beginPath();
            ctx.arc(180 + i * 28, 120 + i * 18, 16, 0, Math.PI * 2);
            ctx.stroke();
          }
        }
        ctx.fillStyle = "#241c16";
        ctx.font = "700 42px Georgia";
        ctx.fillText(line, 80, 80);
        say(`${shape}, ${style}. Vector export keeps the animal path.`);
      }
      settings.querySelector("[data-shape]").onchange = (event) => { shape = event.target.value; draw(); };
      settings.querySelector("[data-style]").onchange = (event) => { style = event.target.value; draw(); };
      settings.querySelector("[data-fill]").oninput = (event) => { fill = event.target.value; draw(); };
      settings.querySelector("[data-accent]").oninput = (event) => { accent = event.target.value; draw(); };
      settings.querySelector("[data-line]").oninput = (event) => { line = event.target.value; draw(); };
      settings.querySelector("[data-png]").onclick = async () => download("animal.png", await pngBlob(board));
      settings.querySelector("[data-svg]").onclick = () => {
        const svg = `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="960" height="540" viewBox="0 0 960 540">\n  <rect width="960" height="540" fill="#f6f1e8"/>\n  <text x="80" y="80" font-family="Georgia" font-size="42">${escapeXml(line)}</text>\n  <g transform="translate(300 110) scale(1.8)"><path d="${LibraryWall.animalPath(shape)}" fill="${fill}"/></g>\n</svg>`;
        download("animal.svg", new Blob([svg], { type: "image/svg+xml" }));
      };
      function load(tpl) { shape = LibraryWall.motif(tpl.subcategory); fill = LibraryWall.hex(tpl.hue, 62, 46); draw(); }
      if (template) load(template); else draw();
      return { load };
    },

    trace(stage, settings, help, say) {
      help.textContent = "Choose an image from this device. Detail and colors change a rough trace. Photographs and busy pictures become simple blocks, not a perfect cutting SVG.";
      let colors = 4;
      let detail = 72;
      let lastSvg = "";
      const board = document.createElement("canvas");
      board.className = "wall-board";
      stage.appendChild(board);
      settings.innerHTML = `<h2>Settings</h2>
        ${field("Image", `<input data-file type="file" accept="image/*" />`)}
        ${field("Colors", `<input data-colors type="number" min="2" max="8" value="4" />`)}
        ${field("Detail", `<input data-detail type="number" min="32" max="120" value="72" />`)}
        <button class="btn small" type="button" data-svg disabled>Export SVG</button>
        <p class="note">If the picture is a photo, expect broad shapes. This tool does not promise a cutting-ready file.</p>`;
      const button = settings.querySelector("[data-svg]");
      button.onclick = () => { if (lastSvg) download("trace.svg", new Blob([lastSvg], { type: "image/svg+xml" })); };
      settings.querySelector("[data-colors]").onchange = (event) => { colors = Number(event.target.value); };
      settings.querySelector("[data-detail]").onchange = (event) => { detail = Number(event.target.value); };
      settings.querySelector("[data-file]").onchange = (event) => {
        const file = event.target.files && event.target.files[0];
        if (!file) { say("Choose an image from this device."); return; }
        say("Reading the image…");
        const img = new Image();
        img.onload = () => { lastSvg = traceImage(board, img, colors, detail); button.disabled = !lastSvg; say(lastSvg ? "Preview ready. Photographs stay approximate." : "Could not build an SVG from that image."); };
        img.onerror = () => say("That image could not be read.");
        img.src = URL.createObjectURL(file);
      };
      board.width = 960;
      board.height = 540;
      board.getContext("2d").fillStyle = "#f4f5f7";
      board.getContext("2d").fillRect(0, 0, 960, 540);
      say("No image yet.");
      return { load() { say("Choose an image from this device to trace."); } };
    },

    laser(stage, settings, help, say, template) {
      help.textContent = "Set the page size and units, then read the checks. Open paths and overlapping boxes are warnings. Export SVG or a basic DXF and test it before any cutting. This file is not guaranteed for every machine.";
      let unit = "mm";
      let width = 300;
      let height = 200;
      let shape = "cat";
      const board = document.createElement("canvas");
      board.className = "wall-board";
      stage.appendChild(board);
      function report() {
        const closed = LibraryWall.animalPath(shape).trim().endsWith("Z");
        const notes = [];
        if (!width || !height) notes.push("Missing dimensions.");
        if (!closed) notes.push("The animal path is open.");
        if (width < 20 || height < 20) notes.push("The page is very small.");
        notes.push("One filled shape is on this page. Overlap check: no second path.");
        return notes;
      }
      function draw() {
        board.width = 960;
        board.height = 540;
        const ctx = board.getContext("2d");
        ctx.fillStyle = "#fff";
        ctx.fillRect(0, 0, 960, 540);
        ctx.strokeStyle = "#c9c3ba";
        ctx.strokeRect(80, 40, 800, 460);
        ctx.save();
        ctx.translate(300, 120);
        ctx.scale(1.7, 1.7);
        ctx.strokeStyle = "#c4322a";
        ctx.lineWidth = 3;
        ctx.stroke(new Path2D(LibraryWall.animalPath(shape)));
        ctx.restore();
        say(report().join(" "));
      }
      settings.innerHTML = `<h2>Settings</h2>
        ${field("Units", `<select data-unit><option>mm</option><option>in</option></select>`)}
        ${field("Width", `<input data-w type="number" min="1" value="300" />`)}
        ${field("Height", `<input data-h type="number" min="1" value="200" />`)}
        ${field("Shape", `<select data-shape><option>cat</option><option>dog</option><option>bird</option></select>`)}
        <div class="wall-actions"><button class="btn small" type="button" data-svg>Export SVG</button><button class="btn small" type="button" data-dxf>Export DXF</button></div>
        <p class="note">Test the export on your own machine. Compatibility is not guaranteed.</p>`;
      settings.querySelector("[data-unit]").onchange = (event) => { unit = event.target.value; say(report().join(" ") + ` Units: ${unit}.`); };
      settings.querySelector("[data-w]").onchange = (event) => { width = Number(event.target.value); draw(); };
      settings.querySelector("[data-h]").onchange = (event) => { height = Number(event.target.value); draw(); };
      settings.querySelector("[data-shape]").onchange = (event) => { shape = event.target.value; draw(); };
      settings.querySelector("[data-svg]").onclick = () => {
        const svg = `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${width}${unit}" height="${height}${unit}" viewBox="0 0 ${width} ${height}">\n  <path d="${LibraryWall.animalPath(shape)}" fill="none" stroke="#111" stroke-width="0.4" transform="translate(${width * 0.2} ${height * 0.15}) scale(${width / 400})"/>\n</svg>`;
        download("cut-design.svg", new Blob([svg], { type: "image/svg+xml" }));
      };
      settings.querySelector("[data-dxf]").onclick = () => {
        download("cut-design.dxf", new Blob([basicDxf(LibraryWall.animalPath(shape))], { type: "application/dxf" }));
        say("Basic DXF saved. Open it in your software and check the scale before cutting.");
      };
      function load(tpl) { shape = LibraryWall.motif(tpl.subcategory); settings.querySelector("[data-shape]").value = shape; draw(); }
      if (template) load(template); else draw();
      return { load };
    },

    print(stage, settings, help, say, template) {
      help.textContent = "Pick a print size, edit the words and colors, then export a PNG at 150 dots per inch or a PDF of that same picture.";
      const sizes = { "Square 12 in": [1800, 1800], "8 × 10 in": [1200, 1500], "11 × 14 in": [1650, 2100], "A4": [1240, 1754] };
      let sizeName = "8 × 10 in";
      let text = "Stay kind";
      let bg = "#f7efe4";
      let ink = "#2a211c";
      let font = "Georgia";
      const board = document.createElement("canvas");
      board.className = "wall-board";
      stage.appendChild(board);
      settings.innerHTML = `<h2>Settings</h2>
        ${field("Size", `<select data-size>${Object.keys(sizes).map((name) => `<option ${name === sizeName ? "selected" : ""}>${name}</option>`).join("")}</select>`)}
        ${field("Text", `<input data-text type="text" value="${text}" />`)}
        ${field("Font", `<select data-font><option>Georgia</option><option>Impact</option><option>Arial</option></select>`)}
        ${field("Ink", `<input data-ink type="color" value="${ink}" />`)}
        ${field("Background", `<input data-bg type="color" value="${bg}" />`)}
        <div class="wall-actions"><button class="btn small" type="button" data-png>Export PNG</button><button class="btn small" type="button" data-pdf>Export PDF</button></div>`;
      function draw() {
        const [w, h] = sizes[sizeName];
        const preview = document.createElement("canvas");
        preview.width = w;
        preview.height = h;
        const ctx = preview.getContext("2d");
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = ink;
        ctx.font = `700 ${Math.round(w * 0.08)}px ${font}`;
        ctx.fillText(text || " ", w * 0.1, h * 0.42);
        ctx.save();
        ctx.translate(w * 0.12, h * 0.5);
        ctx.scale(w / 700, w / 700);
        ctx.fill(new Path2D(LibraryWall.animalPath("cat")));
        ctx.restore();
        board.width = 540;
        board.height = Math.round(540 * (h / w));
        board.getContext("2d").drawImage(preview, 0, 0, board.width, board.height);
        board._full = preview;
        say(`${sizeName} at 150 dpi. Preview is smaller; the export uses the full size.`);
      }
      settings.querySelector("[data-size]").onchange = (event) => { sizeName = event.target.value; draw(); };
      settings.querySelector("[data-text]").oninput = (event) => { text = event.target.value; draw(); };
      settings.querySelector("[data-font]").onchange = (event) => { font = event.target.value; draw(); };
      settings.querySelector("[data-ink]").oninput = (event) => { ink = event.target.value; draw(); };
      settings.querySelector("[data-bg]").oninput = (event) => { bg = event.target.value; draw(); };
      settings.querySelector("[data-png]").onclick = async () => download("wall-print.png", await pngBlob(board._full));
      settings.querySelector("[data-pdf]").onclick = () => {
        const url = board._full.toDataURL("image/jpeg", 0.92);
        download("wall-print.pdf", pdfFromJpeg(url, board._full.width, board._full.height));
      };
      function load(tpl) { text = tpl.line || tpl.subcategory; ink = LibraryWall.hex(tpl.hue, 40, 18); draw(); }
      if (template) load(template); else draw();
      return { load };
    },

    string(stage, settings, help, say) {
      help.textContent = "Upload a picture, then set pins and threads. The preview is experimental. Numbered steps cover the start of the path. Export a PNG and a text sheet, then check the pattern before you build it.";
      let pins = 80;
      let threads = 180;
      let thread = "#1c140f";
      let sequence = [];
      const board = document.createElement("canvas");
      board.className = "wall-board";
      stage.appendChild(board);
      settings.innerHTML = `<h2>Settings</h2>
        ${field("Image", `<input data-file type="file" accept="image/*" />`)}
        ${field("Canvas", `<select data-shape><option>Circle</option></select>`)}
        ${field("Pins", `<input data-pins type="number" min="40" max="160" value="80" />`)}
        ${field("Threads", `<input data-threads type="number" min="40" max="400" value="180" />`)}
        ${field("Thread color", `<input data-color type="color" value="#1c140f" />`)}
        <button class="btn small" type="button" data-run>Generate</button>
        <div class="wall-actions"><button class="btn light small" type="button" data-png disabled>Export preview</button><button class="btn light small" type="button" data-sheet disabled>Export instructions</button></div>
        <p class="note">Experimental until you validate the pattern. Numbered steps show the first connections only.</p>
        <ol data-steps></ol>`;
      let image = null;
      const pngBtn = settings.querySelector("[data-png]");
      const sheetBtn = settings.querySelector("[data-sheet]");
      settings.querySelector("[data-file]").onchange = (event) => {
        const file = event.target.files && event.target.files[0];
        if (!file) return;
        const img = new Image();
        img.onload = () => { image = img; say("Image ready. Press Generate."); };
        img.src = URL.createObjectURL(file);
      };
      settings.querySelector("[data-pins]").onchange = (event) => { pins = Number(event.target.value); };
      settings.querySelector("[data-threads]").onchange = (event) => { threads = Number(event.target.value); };
      settings.querySelector("[data-color]").oninput = (event) => { thread = event.target.value; };
      settings.querySelector("[data-run]").onclick = () => {
        if (!image) { say("Choose an image from this device first."); return; }
        say("Generating an experimental path…");
        sequence = buildString(board, image, pins, threads, thread);
        const steps = settings.querySelector("[data-steps]");
        steps.innerHTML = sequence.slice(0, 24).map((pin, i) => `<li>Pin ${pin}</li>`).join("");
        pngBtn.disabled = false;
        sheetBtn.disabled = false;
        say("Experimental preview. The list shows the first 24 pin numbers.");
      };
      pngBtn.onclick = async () => download("string-preview.png", await pngBlob(board));
      sheetBtn.onclick = () => {
        const text = ["Experimental string art", `Pins: ${pins}`, `Threads: ${threads}`, "Pin sequence:", sequence.join(" ")].join("\n");
        download("string-instructions.txt", new Blob([text], { type: "text/plain" }));
      };
      board.width = 720;
      board.height = 720;
      board.getContext("2d").fillStyle = "#f4f1ea";
      board.getContext("2d").fillRect(0, 0, 720, 720);
      say("No image yet.");
      return { load() { say("Choose an image, then press Generate."); } };
    }
  };

  function paintItem(ctx, item, on) {
    ctx.save();
    const cx = item.x + item.w / 2;
    const cy = item.y + item.h / 2;
    ctx.translate(cx, cy);
    ctx.rotate((item.rotate || 0) * Math.PI / 180);
    ctx.translate(-cx, -cy);
    ctx.fillStyle = item.fill;
    ctx.strokeStyle = item.stroke;
    ctx.lineWidth = item.strokeWidth || 0;
    if (item.type === "ellipse") {
      ctx.beginPath();
      ctx.ellipse(cx, cy, item.w / 2, item.h / 2, 0, 0, Math.PI * 2);
      ctx.fill();
      if (item.strokeWidth) ctx.stroke();
    } else if (item.type === "text") {
      ctx.fillStyle = item.fill;
      ctx.font = `700 42px ${item.font || "Georgia"}`;
      ctx.fillText(item.text || "", item.x, item.y + 48);
    } else if (item.type === "animal") {
      ctx.translate(item.x, item.y);
      ctx.scale(item.w / 220, item.h / 220);
      ctx.fill(new Path2D(LibraryWall.animalPath("cat")));
      if (item.strokeWidth) ctx.stroke(new Path2D(LibraryWall.animalPath("cat")));
    } else {
      ctx.fillRect(item.x, item.y, item.w, item.h);
      if (item.strokeWidth) ctx.strokeRect(item.x, item.y, item.w, item.h);
    }
    ctx.restore();
    if (on) {
      ctx.strokeStyle = "#8b3dff";
      ctx.lineWidth = 2;
      ctx.strokeRect(item.x - 4, item.y - 4, item.w + 8, item.h + 8);
    }
  }

  function hit(items, x, y) {
    for (let i = items.length - 1; i >= 0; i--) {
      const item = items[i];
      if (x >= item.x && y >= item.y && x <= item.x + item.w && y <= item.y + item.h) return i;
    }
    return -1;
  }

  function toSvg(items, bg, w, h) {
    const body = items.map((item) => {
      const rot = item.rotate ? ` transform="rotate(${item.rotate} ${item.x + item.w / 2} ${item.y + item.h / 2})"` : "";
      if (item.type === "ellipse") return `<ellipse cx="${item.x + item.w / 2}" cy="${item.y + item.h / 2}" rx="${item.w / 2}" ry="${item.h / 2}" fill="${item.fill}" stroke="${item.stroke}" stroke-width="${item.strokeWidth}"${rot}/>`;
      if (item.type === "text") return `<text x="${item.x}" y="${item.y + 48}" font-family="${item.font}" font-size="42" fill="${item.fill}"${rot}>${escapeXml(item.text)}</text>`;
      if (item.type === "animal") return `<g${rot}><g transform="translate(${item.x} ${item.y}) scale(${item.w / 220} ${item.h / 220})"><path d="${LibraryWall.animalPath("cat")}" fill="${item.fill}" stroke="${item.stroke}" stroke-width="${item.strokeWidth}"/></g></g>`;
      return `<rect x="${item.x}" y="${item.y}" width="${item.w}" height="${item.h}" fill="${item.fill}" stroke="${item.stroke}" stroke-width="${item.strokeWidth}"${rot}/>`;
    }).join("\n  ");
    return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">\n  <rect width="${w}" height="${h}" fill="${bg}"/>\n  ${body}\n</svg>\n`;
  }

  function traceImage(board, img, colors, detail) {
    const small = document.createElement("canvas");
    small.width = detail;
    small.height = Math.max(8, Math.round(detail * (img.height / img.width)));
    const sctx = small.getContext("2d");
    sctx.drawImage(img, 0, 0, small.width, small.height);
    const data = sctx.getImageData(0, 0, small.width, small.height);
    const step = Math.max(1, Math.round(256 / colors));
    const rects = [];
    for (let y = 0; y < small.height; y++) {
      let run = null;
      for (let x = 0; x <= small.width; x++) {
        const i = (y * small.width + Math.min(x, small.width - 1)) * 4;
        const color = x === small.width ? "" : `rgb(${data.data[i] - data.data[i] % step},${data.data[i + 1] - data.data[i + 1] % step},${data.data[i + 2] - data.data[i + 2] % step})`;
        if (!run) run = { x, color };
        else if (color !== run.color) {
          if (run.color !== "rgb(0,0,0)") rects.push({ ...run, w: x - run.x, y });
          run = { x, color };
        }
      }
    }
    const scaleX = 960 / small.width;
    const scaleY = 540 / small.height;
    const svg = `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="960" height="540" viewBox="0 0 960 540">\n${rects.map((rect) => `<rect x="${(rect.x * scaleX).toFixed(1)}" y="${(rect.y * scaleY).toFixed(1)}" width="${(rect.w * scaleX).toFixed(1)}" height="${scaleY.toFixed(1)}" fill="${rect.color}"/>`).join("\n")}\n</svg>`;
    const ctx = board.getContext("2d");
    board.width = 960;
    board.height = 540;
    const painted = new Image();
    painted.onload = () => ctx.drawImage(painted, 0, 0);
    painted.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
    return svg;
  }

  function buildString(board, img, pins, threads, color) {
    const sample = document.createElement("canvas");
    sample.width = 160;
    sample.height = 160;
    const sctx = sample.getContext("2d");
    sctx.drawImage(img, 0, 0, 160, 160);
    const pixels = sctx.getImageData(0, 0, 160, 160).data;
    const dark = new Float32Array(160 * 160);
    for (let i = 0; i < dark.length; i++) dark[i] = 255 - (pixels[i * 4] + pixels[i * 4 + 1] + pixels[i * 4 + 2]) / 3;
    const points = [];
    for (let i = 0; i < pins; i++) {
      const angle = (i / pins) * Math.PI * 2 - Math.PI / 2;
      points.push([80 + Math.cos(angle) * 74, 80 + Math.sin(angle) * 74]);
    }
    const sequence = [0];
    let current = 0;
    for (let n = 0; n < threads; n++) {
      let best = 0;
      let bestScore = -1;
      for (let pin = 0; pin < pins; pin++) {
        if (pin === current) continue;
        const score = lineScore(dark, points[current], points[pin]);
        if (score > bestScore) { bestScore = score; best = pin; }
      }
      fadeLine(dark, points[current], points[best]);
      sequence.push(best);
      current = best;
    }
    const ctx = board.getContext("2d");
    board.width = 720;
    board.height = 720;
    ctx.fillStyle = "#f4f1ea";
    ctx.fillRect(0, 0, 720, 720);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.beginPath();
    sequence.forEach((pin, index) => {
      const [x, y] = points[pin];
      const px = 80 + (x - 80) * 4.2;
      const py = 80 + (y - 80) * 4.2;
      if (index) ctx.lineTo(px, py);
      else ctx.moveTo(px, py);
    });
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(360, 360, 310, 0, Math.PI * 2);
    ctx.lineWidth = 3;
    ctx.stroke();
    return sequence;
  }

  function lineScore(dark, a, b) {
    let total = 0;
    const steps = 24;
    for (let i = 0; i <= steps; i++) {
      const x = Math.round(a[0] + (b[0] - a[0]) * (i / steps));
      const y = Math.round(a[1] + (b[1] - a[1]) * (i / steps));
      if (x >= 0 && y >= 0 && x < 160 && y < 160) total += dark[y * 160 + x];
    }
    return total;
  }

  function fadeLine(dark, a, b) {
    const steps = 24;
    for (let i = 0; i <= steps; i++) {
      const x = Math.round(a[0] + (b[0] - a[0]) * (i / steps));
      const y = Math.round(a[1] + (b[1] - a[1]) * (i / steps));
      if (x >= 0 && y >= 0 && x < 160 && y < 160) dark[y * 160 + x] = Math.max(0, dark[y * 160 + x] - 48);
    }
  }

  function basicDxf(path) {
    const nums = path.match(/-?\d+(\.\d+)?/g) || [];
    const pairs = [];
    for (let i = 0; i + 1 < nums.length; i += 2) pairs.push([Number(nums[i]), Number(nums[i + 1])]);
    const body = pairs.map(([x, y]) => `0\nVERTEX\n8\n0\n10\n${x}\n20\n${y}\n30\n0`).join("\n");
    return `0\nSECTION\n2\nENTITIES\n0\nPOLYLINE\n8\n0\n66\n1\n70\n1\n${body}\n0\nSEQEND\n0\nENDSEC\n0\nEOF\n`;
  }

  function pdfFromJpeg(dataUrl, pxW, pxH) {
    const bin = Uint8Array.from(atob(dataUrl.split(",")[1]), (ch) => ch.charCodeAt(0));
    const w = (pxW / 150) * 72;
    const h = (pxH / 150) * 72;
    const content = `q\n${w.toFixed(2)} 0 0 ${h.toFixed(2)} 0 0 cm\n/Im0 Do\nQ`;
    const header = "%PDF-1.3\n";
    const parts = [];
    const push = (text) => parts.push(new TextEncoder().encode(text));
    const offsets = [];
    let length = header.length;
    push(header);
    const bodies = [
      "<< /Type /Catalog /Pages 2 0 R >>",
      "<< /Type /Pages /Count 1 /Kids [3 0 R] >>",
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w.toFixed(2)} ${h.toFixed(2)}] /Contents 4 0 R /Resources << /XObject << /Im0 5 0 R >> >> >>`,
      `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
      null
    ];
    bodies.forEach((body, index) => {
      offsets.push(length);
      if (index < 4) {
        const chunk = `${index + 1} 0 obj\n${body}\nendobj\n`;
        push(chunk);
        length += chunk.length;
      } else {
        const lead = `${index + 1} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${pxW} /Height ${pxH} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${bin.length} >>\nstream\n`;
        const tail = "\nendstream\nendobj\n";
        push(lead);
        parts.push(bin);
        push(tail);
        length += lead.length + bin.length + tail.length;
      }
    });
    let xref = `xref\n0 ${bodies.length + 1}\n0000000000 65535 f \n`;
    offsets.forEach((offset) => { xref += `${String(offset).padStart(10, "0")} 00000 n \n`; });
    xref += `trailer << /Size ${bodies.length + 1} /Root 1 0 R >>\nstartxref\n${length}\n%%EOF`;
    push(xref);
    return new Blob(parts, { type: "application/pdf" });
  }

  function escapeXml(value) {
    return String(value || "").replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]));
  }

  return { mount };
})();
