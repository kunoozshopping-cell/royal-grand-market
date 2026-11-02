const LibraryEditor = (() => {
  function uid() {
    return Math.random().toString(36).slice(2, 9);
  }

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function blank(size, name) {
    return {
      id: uid(),
      name: name || size.name,
      kind: "design",
      category: size.name,
      sizeId: size.id,
      w: size.w,
      h: size.h,
      bg: "#fffdf8",
      slide: 0,
      slides: [{ bg: "#fffdf8", elements: [] }],
      updated: Date.now()
    };
  }

  function fromTemplate(tpl) {
    const copy = clone(tpl);
    copy.id = uid();
    copy.slide = 0;
    copy.updated = Date.now();
    copy.kind = "design";
    return copy;
  }

  function mount(root, design, hooks) {
    const history = [];
    let future = [];
    let selected = null;
    let picked = [];
    let clip = null;
    let zoom = 1;
    let guides = { xs: [], ys: [] };
    let tab = design.sizeId === "card" ? "card" : "text";
    let phoneRail = false;
    let catalogPage = 0;
    let catalogCat = "";
    let catalogSub = "";
    let catalogPages = 1;
    let drag = null;
    const stagePad = 48;

    function slide() {
      return design.slides[design.slide];
    }

    function pushHistory() {
      history.push(JSON.stringify(design));
      if (history.length > 40) history.shift();
      future = [];
    }

    function undo() {
      if (!history.length) return;
      future.push(JSON.stringify(design));
      const prev = JSON.parse(history.pop());
      Object.assign(design, prev);
      design.slides = prev.slides;
      selected = null;
      paintAll();
      hooks.onChange(design);
    }

    function redo() {
      if (!future.length) return;
      history.push(JSON.stringify(design));
      const next = JSON.parse(future.pop());
      Object.assign(design, next);
      design.slides = next.slides;
      selected = null;
      paintAll();
      hooks.onChange(design);
    }

    function shell() {
      const planner = design.sizeId === "digital";
      root.innerHTML = `
        <div class="editor${planner ? " planner-mode" : ""}">
          <div class="ed-top">
            <button class="home-dot" data-act="back" title="Home"></button>
            <input id="design-name" type="text" value="${escapeHtml(design.name)}" placeholder="${planner ? "Planner name" : "Design name"}" />
            <button class="btn light small" data-act="undo">Undo</button>
            <button class="btn light small" data-act="redo">Redo</button>
            <button class="btn light small" data-act="zoom-out">−</button>
            <button class="btn light small" id="zoom-label" data-act="zoom-reset">Fit</button>
            <button class="btn light small" data-act="zoom-in">+</button>
            ${planner ? "" : `<button class="btn light small" data-act="present">Present</button>
            <select id="size-picker">${LibraryData.sizes.filter((s) => s.kind === "design").map((s) => `<option value="${s.id}" ${s.id === design.sizeId ? "selected" : ""}>${s.name}</option>`).join("")}</select>
            <button class="btn light small" data-act="grid">Grid</button>
            <button class="btn light small" data-act="safe">Safe</button>
            <button class="btn light small" data-act="custom">Custom size</button>`}
            <span class="grow"></span>
            <div class="ed-actions">
              <button class="btn small" data-act="share">Share</button>
              <button class="btn light small" data-act="save">Save</button>
              <button class="btn small" data-act="pdf">Export PDF</button>
              <button class="btn light small" data-act="jpg">JPG</button>
              <button class="btn light small" data-act="png">PNG</button>
            </div>
          </div>
          <div class="ed-body">
            <nav class="dock" id="dock"></nav>
            <aside class="rail"><button type="button" class="rail-close" data-act="close-rail">Done</button><div id="rail-body"></div></aside>
            <div class="ed-main">
              <div class="float-bar" id="float-bar" hidden>
                <button type="button" data-float="replace">Replace</button>
                <button type="button" data-float="bg">BG</button>
                <button type="button" data-float="crop">Crop</button>
                <button type="button" data-float="flip-h">Flip</button>
                <button type="button" data-float="flip-v">Flip V</button>
                <button type="button" data-float="rot">Rotate</button>
                <button type="button" data-float="anim">Animate</button>
                <button type="button" data-float="forward">Forward</button>
                <button type="button" data-float="backward">Backward</button>
                <button type="button" data-float="front">Front</button>
                <button type="button" data-float="back">Back</button>
                <button type="button" data-float="align">Align</button>
                <button type="button" data-float="lock">Lock</button>
                <button type="button" data-float="dup">Duplicate</button>
                <button type="button" data-float="del">Delete</button>
                <label class="float-op">Opacity <input data-float="opacity" type="range" min="10" max="100" value="100" /></label>
              </div>
              <div class="stage" id="stage"><div class="board-wrap" id="wrap"><canvas id="design-canvas"></canvas><canvas id="overlay-canvas" class="hit"></canvas></div></div>
              <div class="slide-bar" id="slides"></div>
            </div>
            <aside class="props" id="props"></aside>
          </div>
        </div>`;
      root.querySelector("#design-name").addEventListener("input", (e) => {
        design.name = e.target.value;
        hooks.onChange(design);
      });
      root.querySelectorAll("[data-act]").forEach((btn) => btn.addEventListener("click", () => run(btn.dataset.act)));
      root.querySelectorAll("[data-float]").forEach((btn) => btn.addEventListener("click", (event) => {
        event.stopPropagation();
        if (btn.dataset.float === "opacity") return;
        floatAct(btn.dataset.float);
      }));
      const fade = root.querySelector("[data-float='opacity']");
      fade.addEventListener("pointerdown", (event) => event.stopPropagation());
      fade.addEventListener("input", () => {
        const el = current();
        if (!el) return;
        el.opacity = Number(fade.value) / 100;
        paintAll(false);
      });
      const sizePicker = root.querySelector("#size-picker");
      if (sizePicker) sizePicker.addEventListener("change", (e) => resizeTo(e.target.value));
      const overlay = root.querySelector("#overlay-canvas");
      overlay.addEventListener("pointerdown", onDown);
      overlay.addEventListener("pointermove", onMove);
      overlay.addEventListener("pointerup", onUp);
      overlay.addEventListener("dblclick", onDbl);
      window.addEventListener("keydown", onKey);
    }

    function run(act) {
      if (act === "back") {
        destroy();
        hooks.onBack();
      } else if (act === "undo") undo();
      else if (act === "redo") redo();
      else if (act === "zoom-in") { zoom = Math.min(2.5, zoom + 0.15); paintAll(false); }
      else if (act === "zoom-out") { zoom = Math.max(0.4, zoom - 0.15); paintAll(false); }
      else if (act === "zoom-reset") { zoom = 1; paintAll(false); }
      else if (act === "present") present();
      else if (act === "save") hooks.onSave(design);
      else if (act === "pdf") downloadPdf();
      else if (act === "share") shareFile();
      else if (act === "png") download("png");
      else if (act === "jpg") download("jpg");
      else if (act === "grid") { design.grid = !design.grid; paintAll(false); }
      else if (act === "safe") { design.guide = !guideOn(); paintAll(false); }
      else if (act === "custom") customSize();
      else if (act === "close-rail") {
        phoneRail = false;
        syncPhone();
      }
    }

    function phoneLayout() {
      return window.matchMedia("(max-width: 800px)").matches;
    }

    function syncPhone() {
      const editor = root.querySelector(".editor");
      if (editor) editor.classList.toggle("rail-open", phoneLayout() && phoneRail);
    }

    function resizeTo(sizeId) {
      const size = LibraryData.sizes.find((s) => s.id === sizeId);
      if (!size || size.kind !== "design") return;
      pushHistory();
      const sx = size.w / design.w;
      const sy = size.h / design.h;
      design.w = size.w;
      design.h = size.h;
      design.sizeId = size.id;
      design.slides.forEach((page) => {
        page.elements.forEach((el) => {
          el.x *= sx; el.y *= sy; el.w *= sx; el.h *= sy;
          if (el.size) el.size = Math.max(10, Math.round(el.size * Math.min(sx, sy)));
        });
      });
      paintAll();
      hooks.onChange(design);
    }

    function renderRail() {
      const brand = hooks.brand();
      const dock = root.querySelector("#dock");
      const items = design.sizeId === "digital"
        ? [["text", "Text"], ["elements", "Shapes"], ["uploads", "Photos"], ["brand", "Colors"]]
        : [["templates", "Templates"], ["elements", "Elements"], ["text", "Text"], ["card", "Card"], ["uploads", "Uploads"], ["file", "File"], ["brand", "Brand"]];
      dock.innerHTML = items.map(([id, label]) => `<button class="${tab === id ? "on" : ""}" data-tab="${id}"><span class="dock-ico ico-${id}"></span>${label}</button>`).join("");
      dock.querySelectorAll("[data-tab]").forEach((btn) => btn.addEventListener("click", () => {
        if (phoneLayout() && phoneRail && tab === btn.dataset.tab) {
          phoneRail = false;
          syncPhone();
          btn.classList.remove("on");
          return;
        }
        tab = btn.dataset.tab;
        if (phoneLayout()) phoneRail = true;
        renderRail();
      }));
      syncPhone();
      const body = root.querySelector("#rail-body");
      body.dataset.edit = "";
      if (tab === "elements") {
        const groups = [
          ["Shapes", [["rect", "Rectangle"], ["round", "Rounded"], ["ellipse", "Circle"], ["pill", "Pill"], ["triangle", "Triangle"], ["diamond", "Diamond"], ["pentagon", "Pentagon"], ["hexagon", "Hexagon"], ["octagon", "Octagon"], ["slant", "Slant"], ["trap", "Trapezoid"], ["semi", "Semicircle"], ["arch", "Arch"], ["drop", "Drop"], ["leaf", "Leaf"], ["star", "Star"], ["burst", "Burst"], ["spark", "Spark"], ["heart", "Heart"], ["shield", "Shield"], ["blob", "Blob"], ["ticket", "Ticket"]]],
          ["Arrows", [["arrow", "Arrow"], ["chevron", "Chevron"], ["pointer", "Pointer"]]],
          ["Marks", [["ring", "Ring"], ["plus", "Plus"], ["cross", "Cross"], ["check", "Check"], ["lightning", "Bolt"], ["moon", "Moon"], ["cloud", "Cloud"], ["flower", "Flower"], ["sun", "Sun"], ["badge", "Badge"], ["dots", "Dots"], ["wave", "Wave"], ["quote", "Quote"]]],
          ["Icons", [["pin", "Pin"], ["house", "House"], ["mail", "Mail"], ["phone", "Phone"], ["flag", "Flag"], ["tag", "Tag"], ["crown", "Crown"], ["gear", "Gear"], ["qr", "QR"]]],
          ["Digital", [["calendar", "Calendar"], ["clock", "Clock"], ["doc", "Page"], ["folder", "Folder"], ["book", "Book"], ["pen", "Pen"], ["checkbox", "Checkbox"], ["grid", "Grid"], ["picture", "Picture"], ["polaroid", "Polaroid"], ["seal", "Seal"], ["smile", "Smile"], ["film", "Film"]]],
          ["Devices", [["phoneframe", "Phone"], ["tablet", "Tablet"], ["laptop", "Laptop"], ["tv", "TV"], ["billboard", "Billboard"], ["wallframe", "Wall frame"]]],
          ["Charts", [["bars", "Bar chart"], ["linechart", "Line chart"], ["pie", "Pie"], ["form", "Form"], ["schedule", "Schedule"], ["gantt", "Gantt"]]],
          ["Shop", [["bag", "Bag"], ["cart", "Cart"], ["gift", "Gift"], ["lock", "Lock"], ["key", "Key"], ["camera", "Camera"], ["user", "Person"], ["play", "Play"], ["music", "Music"], ["cup", "Cup"], ["balloon", "Balloon"]]],
          ["Frames", [["line", "Line"], ["dash", "Dashed"], ["speech", "Speech"], ["ribbon", "Ribbon"], ["bookmark", "Bookmark"], ["frame", "Frame"], ["slot", "Photo"]]]
        ];
        const bits = hooks.bits ? hooks.bits() : [];
        body.innerHTML = `<h3>Elements</h3><p class="note">${LibraryCatalog.TOTAL.toLocaleString()} original assets. Search a name, or pick a category. Photos you add stay on this device.</p><input id="el-find" type="text" placeholder="Search elements" /><div id="cat-chips"></div><div id="sub-chips"></div><div id="el-saved"></div><div id="el-catalog"></div><div id="el-list"></div>`;
        const drawChips = () => {
          const cats = LibraryCatalog.categories();
          body.querySelector("#cat-chips").innerHTML = `<button type="button" class="${catalogCat ? "" : "on"}" data-cat-id="">All</button>${cats.map((cat) => `<button type="button" class="${catalogCat === cat.id ? "on" : ""}" data-cat-id="${cat.id}">${cat.name}</button>`).join("")}`;
          const current = cats.find((cat) => cat.id === catalogCat);
          body.querySelector("#sub-chips").innerHTML = current ? `<button type="button" class="${catalogSub ? "" : "on"}" data-sub="">All</button>${current.subs.map((name) => `<button type="button" class="${catalogSub === name ? "on" : ""}" data-sub="${escapeHtml(name)}">${escapeHtml(name)}</button>`).join("")}` : "";
          body.querySelectorAll("[data-cat-id]").forEach((btn) => btn.addEventListener("click", () => {
            catalogCat = btn.dataset.catId;
            catalogSub = "";
            catalogPage = 0;
            drawChips();
            drawCatalog(body.querySelector("#el-find").value);
          }));
          body.querySelectorAll("[data-sub]").forEach((btn) => btn.addEventListener("click", () => {
            catalogSub = btn.dataset.sub;
            catalogPage = 0;
            drawChips();
            drawCatalog(body.querySelector("#el-find").value);
          }));
        };
        const drawCatalog = (query) => {
          const pack = LibraryCatalog.slice(query, catalogPage, 24, catalogCat, catalogSub);
          catalogPage = pack.page;
          catalogPages = pack.pages;
          const box = body.querySelector("#el-catalog");
          box.innerHTML = `<div class="el-label">Library · ${pack.total.toLocaleString()}</div>
            <div class="el-grid">${pack.items.map((item) => `<button class="mini cat-btn" data-cat="${item.index}"><span class="swatch" style="background:${item.fill}"></span>${escapeHtml(item.name)}</button>`).join("")}</div>
            <div class="cat-nav"><button class="btn light small" id="cat-prev" type="button">Prev</button><span>${pack.page + 1} / ${pack.pages.toLocaleString()}</span><button class="btn light small" id="cat-next" type="button">Next</button></div>`;
          box.querySelectorAll("[data-cat]").forEach((btn) => btn.addEventListener("click", () => addCatalog(Number(btn.dataset.cat))));
          box.querySelector("#cat-prev").addEventListener("click", () => {
            catalogPage = Math.max(0, catalogPage - 1);
            drawCatalog(body.querySelector("#el-find").value);
          });
          box.querySelector("#cat-next").addEventListener("click", () => {
            catalogPage += 1;
            drawCatalog(body.querySelector("#el-find").value);
          });
        };
        const drawElements = (query) => {
          const q = query.trim().toLowerCase();
          const saved = bits.filter((bit) => !q || `${bit.label || ""} ${bit.type}`.toLowerCase().includes(q));
          body.querySelector("#el-saved").innerHTML = saved.length ? `<div class="el-label">Saved</div><div class="el-grid">${saved.map((bit) => `<button class="mini" data-bit="${bit.bitId}">${escapeHtml(bit.label || bit.type)}</button>`).join("")}</div>` : "";
          body.querySelector("#el-list").innerHTML = groups.map(([title, items]) => {
            const shown = items.filter(([, label]) => !q || label.toLowerCase().includes(q) || title.toLowerCase().includes(q));
            if (!shown.length) return "";
            return `<div class="el-label">${title}</div><div class="el-grid">${shown.map(([type, label]) => `<button class="mini" data-add="${type}">${label}</button>`).join("")}</div>`;
          }).join("");
          body.querySelectorAll("[data-add]").forEach((btn) => btn.addEventListener("click", () => add(btn.dataset.add)));
          body.querySelectorAll("[data-bit]").forEach((btn) => btn.addEventListener("click", () => placeBit(btn.dataset.bit)));
          drawCatalog(query);
        };
        body.querySelector("#el-find").addEventListener("input", (event) => {
          catalogPage = 0;
          drawElements(event.target.value);
        });
        drawElements("");
        drawChips();
        const rail = root.querySelector(".rail");
        rail.onscroll = () => {
          if (tab !== "elements" || catalogPage >= catalogPages - 1) return;
          if (rail.scrollTop + rail.clientHeight < rail.scrollHeight - 36) return;
          catalogPage += 1;
          drawCatalog(body.querySelector("#el-find").value);
        };
      } else if (tab === "card") {
        const cards = LibraryData.templates.filter((tpl) => tpl.category === "Visiting cards");
        const fields = [["name", "Name"], ["title", "Job title"], ["phone", "Phone"], ["email", "Email"], ["web", "Website"], ["address", "Address"], ["qr", "QR link"]];
        body.innerHTML = `<h3>Visiting card</h3>
          <p class="note">Page 1 is the front. Page 2 is the back. These boxes update every matching line.</p>
          <div class="el-grid">${cards.map((tpl) => `<button class="mini" data-card="${tpl.id}">${tpl.name}</button>`).join("")}</div>
          ${fields.map(([role, label]) => `<label>${label}</label><input data-role="${role}" type="text" value="${escapeHtml(readRole(role))}" />`).join("")}
          <button class="btn small" id="make-vcard" style="margin-top:14px">Download contact file</button>`;
        body.querySelectorAll("[data-card]").forEach((btn) => btn.addEventListener("click", () => useCard(btn.dataset.card)));
        body.querySelectorAll("[data-role]").forEach((input) => {
          input.addEventListener("focus", () => { if (!input.dataset.ready) { pushHistory(); input.dataset.ready = "1"; } });
          input.addEventListener("input", () => setRole(input.dataset.role, input.value));
        });
        body.querySelector("#make-vcard").addEventListener("click", downloadVcard);
      } else if (tab === "file") {
        body.innerHTML = `<h3>Digital file</h3>
          <p class="note">PNG keeps a transparent background when you choose Transparent PNG. SVG is a vector layout. PDF opens the print dialog. Motion saves a short WebM.</p>
          <label>Project folder</label>
          <select id="file-folder">${["Cards", "Social", "Print", "Other"].map((name) => `<option ${LibraryData.folderFor(design) === name ? "selected" : ""}>${name}</option>`).join("")}</select>
          <div class="file-actions">
            <button class="btn small" data-file="share">Share file</button>
            <button class="btn light small" data-file="png">Download PNG</button>
            <button class="btn light small" data-file="clear">Transparent PNG</button>
            <button class="btn light small" data-file="jpg">Download JPG</button>
            <button class="btn light small" data-file="svg">Download SVG</button>
            <button class="btn light small" data-file="pdf">Print / PDF</button>
            <button class="btn light small" data-file="motion">Motion WebM</button>
            <button class="btn light small" data-file="vcard">Contact file (.vcf)</button>
            <button class="btn light small" data-file="json">Download design file</button>
            <button class="btn light small" data-file="template">Save as my template</button>
            <label class="btn light small file-pick">Open a design file<input id="open-design" type="file" accept="application/json,.json" hidden /></label>
          </div>`;
        body.querySelectorAll("[data-file]").forEach((btn) => btn.addEventListener("click", () => runFile(btn.dataset.file)));
        body.querySelector("#open-design").addEventListener("change", (event) => importDesign(event.target.files[0]));
        body.querySelector("#file-folder").addEventListener("change", (event) => {
          design.folder = event.target.value;
          hooks.onChange(design);
        });
      } else if (tab === "text") {
        body.innerHTML = `
          <h3>Text</h3>
          <p class="note">Click a word, box, or line. Drag it on the page. Its color opens on the left. No box covers the design.</p>
          <label>Page color</label>
          <input class="color-input" id="planner-page-color" type="color" value="${toHex(slide().bg)}" />
          ${design.sizeId === "digital" ? `<label>Page width</label>
          <input id="planner-w" type="number" min="600" max="2400" value="${design.w}" />
          <label>Page height</label>
          <input id="planner-h" type="number" min="800" max="4000" value="${design.h}" />
          <button class="btn light small" type="button" id="planner-size">Apply size</button>` : ""}
          <button class="text-preset heading" data-text="heading">Add a heading</button>
          <button class="text-preset sub" data-text="sub">Add a subheading</button>
          <button class="text-preset body" data-text="body">Add a little bit of body text</button>
          <button class="text-preset body" data-text="note">Add a sticky note</button>
          <button class="text-preset body" data-text="line">Add a line</button>`;
        body.querySelectorAll("[data-text]").forEach((btn) => btn.addEventListener("click", () => addText(btn.dataset.text)));
        const pageColor = body.querySelector("#planner-page-color");
        if (pageColor) pageColor.addEventListener("input", (event) => {
          const page = slide();
          page.bg = event.target.value;
          design.bg = event.target.value;
          paintAll(false);
        });
        const sizeBtn = body.querySelector("#planner-size");
        if (sizeBtn) sizeBtn.addEventListener("click", () => {
          applyPlannerSize(body.querySelector("#planner-w").value, body.querySelector("#planner-h").value);
        });
      } else if (tab === "templates") {
        body.innerHTML = `<h3>Templates</h3><input id="tpl-find" type="text" placeholder="Search templates" /><div class="tpl-mini"></div>`;
        const drawList = (query) => {
          const q = query.trim().toLowerCase();
          const list = LibraryData.templates.filter((tpl) => !q || `${tpl.name} ${tpl.category}`.toLowerCase().includes(q));
          const grid = body.querySelector(".tpl-mini");
          grid.innerHTML = list.map((tpl) => `<button data-tpl="${tpl.id}"><canvas data-thumb="${tpl.id}"></canvas><span>${tpl.name}</span></button>`).join("");
          grid.querySelectorAll("[data-thumb]").forEach(async (canvas) => {
            const tpl = LibraryData.templates.find((item) => item.id === canvas.dataset.thumb);
            if (tpl) await LibraryDraw.paint(canvas, { ...tpl, slide: 0 });
          });
          grid.querySelectorAll("[data-tpl]").forEach((btn) => btn.addEventListener("click", () => applyTemplate(btn.dataset.tpl)));
        };
        body.querySelector("#tpl-find").addEventListener("input", (event) => drawList(event.target.value));
        drawList("");
      } else if (tab === "brand") {
        body.innerHTML = `
          <h3>Colors</h3>
          <div class="swatches">${brand.colors.map((color) => `<button class="swatch" data-color="${color}" style="background:${color}"></button>`).join("")}</div>
          <label>Add color</label>
          <input type="color" id="brand-color" value="${brand.colors[0]}" />
          <label>Wordmark</label>
          <input id="brand-word" type="text" value="${escapeHtml(brand.word)}" />
          <button class="btn small" id="save-brand" style="margin-top:10px">Save kit</button>`;
        body.querySelectorAll("[data-color]").forEach((btn) => btn.addEventListener("click", () => applyColor(btn.dataset.color)));
        body.querySelector("#save-brand").addEventListener("click", () => {
          brand.colors[0] = body.querySelector("#brand-color").value;
          brand.word = body.querySelector("#brand-word").value;
          hooks.saveBrand(brand);
        });
      } else {
        body.innerHTML = `<h3>Upload</h3><input type="file" id="upload" accept="image/*" /><p class="note">Photos stay in this browser with the design.</p>`;
        body.querySelector("#upload").addEventListener("change", async (e) => {
          const file = e.target.files[0];
          if (!file) return;
          const src = await readFile(file);
          addImage(src);
        });
      }
    }

    function applyColor(color) {
      const el = current();
      if (!el) return;
      pushHistory();
      if (el.type === "text" || el.type === "line") el.color = color;
      else el.fill = color;
      paintAll();
    }

    function current() {
      return slide().elements.find((el) => el.id === selected);
    }

    function applyTemplate(id) {
      const tpl = LibraryData.templates.find((item) => item.id === id);
      if (!tpl) return;
      pushHistory();
      design.w = tpl.w;
      design.h = tpl.h;
      design.sizeId = tpl.sizeId;
      design.name = tpl.name;
      design.bg = tpl.slides[0].bg;
      if (tpl.slides.length > 1) {
        design.slides = clone(tpl.slides);
        design.slide = 0;
      } else {
        design.slides[design.slide] = clone(tpl.slides[0]);
      }
      const picker = root.querySelector("#size-picker");
      if (picker) picker.value = tpl.sizeId;
      const name = root.querySelector("#design-name");
      if (name) name.value = tpl.name;
      selected = null;
      paintAll();
    }

    function readRole(role) {
      for (const page of design.slides) {
        const el = page.elements.find((item) => item.role === role);
        if (el) return el.text || "";
      }
      return "";
    }

    function setRole(role, value) {
      let found = false;
      design.slides.forEach((page) => page.elements.forEach((el) => {
        if (el.role === role) {
          el.text = value;
          found = true;
        }
      }));
      if (!found && role === "qr") {
        slide().elements.push({ id: uid(), type: "qr", role: "qr", text: value || "https://studio.local", x: 820, y: 180, w: 160, h: 160, opacity: 1 });
      } else if (!found) {
        const index = slide().elements.length;
        slide().elements.push({
          id: uid(), type: "text", role, text: value, x: 64, y: 80 + index * 46,
          w: 640, h: 48, size: role === "name" ? 48 : 22, font: "Georgia",
          color: "#221e1a", align: "left", opacity: 1, bold: role === "name"
        });
      }
      paintAll(false);
    }

    function useCard(id) {
      applyTemplate(id);
      tab = "card";
      renderRail();
    }

    function note(message) {
      if (hooks.toast) hooks.toast(message);
    }

    function downloadVcard() {
      const line = (key, value) => value ? `${key}:${String(value).replace(/\n/g, " ")}` : "";
      const body = [
        "BEGIN:VCARD",
        "VERSION:3.0",
        line("FN", readRole("name")),
        line("TITLE", readRole("title")),
        line("TEL", readRole("phone")),
        line("EMAIL", readRole("email")),
        line("URL", readRole("web")),
        line("ADR", readRole("address")),
        "END:VCARD"
      ].filter(Boolean).join("\r\n");
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([body], { type: "text/vcard" }));
      a.download = `${(readRole("name") || design.name || "card").replace(/[^\w.-]+/g, "-")}.vcf`;
      a.click();
      note("Contact file downloaded");
    }

    function saveAsTemplate() {
      const tpl = clone(design);
      tpl.id = "mine-" + Date.now().toString(36);
      tpl.category = "My templates";
      tpl.kind = "design";
      tpl.slide = 0;
      try {
        LibraryData.remember(tpl);
        note("Saved in My templates");
        if (tab === "templates") renderRail();
      } catch (err) {
        note("This design is too large to store as a template");
      }
    }

    function runFile(kind) {
      if (kind === "share") shareFile();
      else if (kind === "png" || kind === "jpg") download(kind);
      else if (kind === "clear") downloadClear();
      else if (kind === "svg") downloadSvg();
      else if (kind === "motion") downloadMotion();
      else if (kind === "pdf") downloadPdf();
      else if (kind === "vcard") downloadVcard();
      else if (kind === "json") downloadDesign();
      else if (kind === "template") saveAsTemplate();
    }

    function downloadDesign() {
      const copy = clone(design);
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([JSON.stringify(copy)], { type: "application/json" }));
      a.download = `${(design.name || "design").replace(/[^\w.-]+/g, "-")}.library.json`;
      a.click();
      note("Design file downloaded");
    }

    function importDesign(file) {
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const next = JSON.parse(reader.result);
          if (!next.slides || !next.w || !next.h) throw new Error("bad");
          pushHistory();
          Object.keys(design).forEach((key) => delete design[key]);
          Object.assign(design, next);
          design.slide = 0;
          selected = null;
          const name = root.querySelector("#design-name");
          if (name) name.value = design.name || "Untitled";
          paintAll();
          note("Design file opened");
        } catch (err) {
          note("That file is not a Library design");
        }
      };
      reader.readAsText(file);
    }

    function addText(preset) {
      if (preset === "line") {
        add("line");
        return;
      }
      if (preset === "note") {
        pushHistory();
        const group = "note-" + Date.now().toString(36);
        const paper = { id: uid(), type: "rect", x: 90, y: 120, w: 420, h: 320, fill: "#ffe56a", radius: 10, opacity: 1, group, shadow: true };
        const label = { id: uid(), type: "text", x: 114, y: 156, w: 372, h: 240, text: "Sticky note", size: 32, font: "Georgia", color: "#3a3124", align: "left", bold: false, opacity: 1, group };
        slide().elements.push(paper, label);
        selected = label.id;
        picked = [paper.id];
        paintAll();
        return;
      }
      const presets = {
        heading: { text: "Add a heading", size: 64, w: 640, h: 100, bold: true },
        sub: { text: "Add a subheading", size: 32, w: 520, h: 70, bold: false },
        body: { text: "Add a little bit of body text", size: 20, w: 480, h: 80, bold: false }
      };
      pushHistory();
      const el = {
        id: uid(), type: "text", x: 72, y: 72, opacity: 1, font: "Arial", align: "left", color: "#0d1216", ...presets[preset]
      };
      slide().elements.push(el);
      selected = el.id;
      paintAll();
    }

    function add(type) {
      if (type === "slide") {
        pushHistory();
        design.slides.push({ bg: slide().bg, elements: [] });
        design.slide = design.slides.length - 1;
        selected = null;
        paintAll();
        return;
      }
      pushHistory();
      const n = slide().elements.length;
      const el = {
        id: uid(), type, x: 70 + (n % 4) * 48, y: 70 + (n % 5) * 40, w: 280, h: 120, opacity: 1, radius: 12,
        fill: "#1d645d", color: "#221e1a", size: 42, font: "Georgia", align: "left",
        text: type === "text" ? "Edit me" : "", bold: false, stroke: 6
      };
      if (type === "text") { el.w = 420; el.h = 90; }
      if (type === "line" || type === "dash" || type === "wave" || type === "dots") { el.h = type === "dots" ? 70 : 48; el.w = 360; }
      if (["star", "heart", "diamond", "pentagon", "hexagon", "octagon", "burst", "spark", "shield", "ring", "plus", "cross", "check", "moon", "cloud", "flower", "sun", "badge", "blob", "drop", "leaf", "pin", "house", "mail", "phone", "flag", "crown", "gear", "quote", "qr", "calendar", "clock", "doc", "folder", "book", "pen", "checkbox", "seal", "bag", "cart", "gift", "lock", "key", "camera", "user", "play", "music", "cup", "balloon"].includes(type)) {
        el.w = 170; el.h = 170;
      }
      if (type === "grid" || type === "bars" || type === "linechart" || type === "gantt") { el.w = 280; el.h = 180; }
      if (type === "picture" || type === "polaroid") { el.w = 220; el.h = 260; }
      const sized = { phoneframe: [180, 320], tablet: [280, 200], laptop: [320, 220], tv: [320, 200], billboard: [340, 200], wallframe: [240, 300], form: [280, 320], schedule: [300, 220], film: [280, 160], pie: [180, 180], smile: [170, 170] };
      if (sized[type]) { el.w = sized[type][0]; el.h = sized[type][1]; }
      if (type === "star" || type === "sun" || type === "burst" || type === "spark" || type === "crown") el.fill = "#f5a524";
      if (type === "heart" || type === "pin") el.fill = "#e11d48";
      if (type === "leaf") el.fill = "#16a34a";
      if (type === "qr") { el.w = 180; el.h = 180; el.text = "https://studio.local"; }
      if (type === "badge") { el.fill = "#8b3dff"; el.color = "#ffffff"; el.text = "NEW"; }
      if (["arrow", "chevron", "pointer", "ribbon", "speech", "ticket", "tag", "slant", "trap"].includes(type)) { el.w = 300; el.h = type === "speech" ? 180 : 120; }
      if (type === "tag") el.fill = "#8b3dff";
      if (type === "bookmark") { el.w = 110; el.h = 180; el.fill = "#8b3dff"; }
      if (type === "frame") { el.w = 300; el.h = 220; el.fill = "rgba(0,0,0,0)"; el.strokeWidth = 12; el.strokeColor = "#0d1216"; }
      if (type === "check") { el.fill = "#16a34a"; el.color = "#16a34a"; }
      if (type === "slot") { el.fill = "#efe7da"; el.w = 320; el.h = 240; el.label = "Add photo"; }
      slide().elements.push(el);
      selected = el.id;
      paintAll();
    }

    function addCatalog(index) {
      const item = LibraryCatalog.at(index);
      if (!item) return;
      add(item.type);
      const el = current();
      if (!el) return;
      el.w = item.w;
      el.h = item.h;
      el.fill = item.fill;
      el.color = item.fill;
      if (item.type === "badge") {
        el.color = "#ffffff";
        el.text = "NEW";
      }
      if (item.type === "frame") {
        el.fill = "rgba(0,0,0,0)";
        el.strokeColor = item.fill;
        el.strokeWidth = 12;
      }
      if (item.type === "qr") el.text = "https://studio.local";
      paintAll();
    }

    function placeBit(id) {
      const bit = (hooks.bits ? hooks.bits() : []).find((item) => item.bitId === id);
      if (!bit) return;
      pushHistory();
      const el = clone(bit);
      el.id = uid();
      delete el.bitId;
      delete el.label;
      delete el.group;
      const n = slide().elements.length;
      el.x = 70 + (n % 4) * 48;
      el.y = 70 + (n % 5) * 40;
      slide().elements.push(el);
      selected = el.id;
      picked = [];
      paintAll();
    }

    function chosenIds() {
      return [...new Set([selected, ...picked].filter(Boolean))];
    }

    function groupSelection() {
      const ids = chosenIds();
      if (ids.length < 2) {
        note("Shift-click a second object, then Group");
        return;
      }
      pushHistory();
      const gid = uid();
      slide().elements.forEach((el) => {
        if (ids.includes(el.id)) el.group = gid;
      });
      picked = ids.filter((id) => id !== selected);
      note("Grouped");
      paintAll();
    }

    function ungroupSelection() {
      const el = current();
      if (!el || !el.group) return;
      pushHistory();
      const gid = el.group;
      slide().elements.forEach((item) => {
        if (item.group === gid) delete item.group;
      });
      picked = [];
      paintAll();
    }

    function spaceSelection(axis) {
      const ids = chosenIds();
      let items = slide().elements.filter((el) => ids.includes(el.id) && !el.locked);
      if (items.length < 3) items = slide().elements.filter((el) => !el.locked);
      if (items.length < 3) {
        note("Use three objects to space them");
        return;
      }
      pushHistory();
      const key = axis === "x" ? "x" : "y";
      const size = axis === "x" ? "w" : "h";
      items.sort((a, b) => a[key] - b[key]);
      const first = items[0][key];
      const last = items[items.length - 1];
      const gap = (last[key] + last[size] - first - items.reduce((sum, el) => sum + el[size], 0)) / (items.length - 1);
      let cursor = first;
      items.forEach((el) => {
        el[key] = cursor;
        cursor += el[size] + gap;
      });
      paintAll();
    }

    function saveCurrentBit() {
      const el = current();
      if (!el || !hooks.saveBit) return;
      const copy = clone(el);
      delete copy.id;
      delete copy.group;
      copy.label = copy.text ? String(copy.text).split("\n")[0].slice(0, 18) : copy.type;
      hooks.saveBit(copy);
      if (tab === "elements") renderRail();
    }

    function guideOn() {
      if (design.guide === false) return false;
      if (design.guide === true) return true;
      return ["card", "flyer", "poster", "invitation", "thankyou", "resume", "brochure", "label", "certificate"].includes(design.sizeId);
    }

    function addImage(src) {
      pushHistory();
      const slot = slide().elements.find((el) => el.id === selected && (el.type === "slot" || el.type === "image"));
      if (slot) {
        slot.type = "image";
        slot.src = src;
      } else {
        slide().elements.push({ id: uid(), type: "image", x: 60, y: 60, w: 360, h: 260, src, opacity: 1, radius: 0 });
        selected = slide().elements.at(-1).id;
      }
      paintAll();
    }

    function fillPlannerRail(el) {
      const body = root.querySelector("#rail-body");
      if (!body) return;
      if (!el) {
        if (body.dataset.edit) renderRail();
        return;
      }
      if (body.dataset.edit === el.id) return;
      body.dataset.edit = el.id;
      const fonts = ["Georgia", "Palatino Linotype", "Segoe UI", "Verdana", "Impact", "Courier New", "Trebuchet MS"];
      body.innerHTML = `
        <h3>Edit</h3>
        <p class="note">Drag it on the page, or move it up and down here.</p>
        ${el.type === "text" ? `<label>Words</label><textarea id="left-text">${escapeHtml(el.text || "")}</textarea>
          <label>Color</label><input class="color-input" id="left-color" type="color" value="${toHex(el.color)}" />
          <label>Font</label><select id="left-font">${fonts.map((font) => `<option ${el.font === font ? "selected" : ""}>${font}</option>`).join("")}</select>
          <div class="field-inline"><span>Size</span><input id="left-size" type="range" min="12" max="120" value="${el.size || 24}"></div>` : `<label>Color</label><input class="color-input" id="left-fill" type="color" value="${toHex(el.fill || el.color || "#1d645d")}" />`}
        <div class="row" style="margin-top:12px">
          <button class="btn light small" type="button" id="left-up">Move up</button>
          <button class="btn light small" type="button" id="left-down">Move down</button>
        </div>
        <div class="row" style="margin-top:12px">
          <button class="btn light small" type="button" id="left-del">Delete</button>
          <button class="btn light small" type="button" id="left-done">Done</button>
        </div>`;
      const listen = (sel, event, fn) => {
        const node = body.querySelector(sel);
        if (node) node.addEventListener(event, fn);
      };
      listen("#left-text", "input", (event) => { el.text = event.target.value; paintAll(false); });
      listen("#left-color", "input", (event) => { el.color = event.target.value; paintAll(false); });
      listen("#left-fill", "input", (event) => { el.fill = event.target.value; paintAll(false); });
      listen("#left-font", "change", (event) => { el.font = event.target.value; paintAll(false); });
      listen("#left-size", "input", (event) => { el.size = Number(event.target.value); paintAll(false); });
      const nudge = (dy) => {
        pushHistory();
        el.y = Math.round(el.y + dy);
        paintAll();
      };
      const up = body.querySelector("#left-up");
      const down = body.querySelector("#left-down");
      if (up) up.addEventListener("click", () => nudge(-24));
      if (down) down.addEventListener("click", () => nudge(24));
      const del = body.querySelector("#left-del");
      if (del) del.addEventListener("click", () => propAct("del"));
      const done = body.querySelector("#left-done");
      if (done) done.addEventListener("click", () => {
        selected = null;
        picked = [];
        renderRail();
        paintAll();
      });
    }

    function renderProps() {
      const el = current();
      fillPlannerRail(el);
      const box = root.querySelector("#props");
      const page = slide();
      if (!el) {
        box.innerHTML = `
          <h3>Page</h3>
          <label>Background</label>
          <input class="color-input" id="page-bg" type="color" value="${toHex(page.bg)}" />
          <label>Second color</label>
          <input class="color-input" id="page-bg2" type="color" value="${toHex(page.bg2 || page.bg)}" />
          <label>Pattern</label>
          <select id="page-pattern">
            ${[["", "None"], ["dots", "Dots"], ["lines", "Lines"], ["paper", "Paper"]].map(([value, label]) => `<option value="${value}" ${page.pattern === value ? "selected" : ""}>${label}</option>`).join("")}
          </select>
          <p class="note">The purple dashed line is the safe edge for print. It stays off the downloaded file.</p>
          <div class="row" style="margin-top:10px">
            <button class="mini" data-prop="space-x">Space across</button>
            <button class="mini" data-prop="space-y">Space down</button>
          </div>
          <button class="btn light small" data-prop="dup-page">Duplicate page</button>
          <h3 style="margin-top:18px">Layers</h3>
          ${layersHtml()}`;
        box.querySelector("#page-bg").addEventListener("input", (e) => {
          page.bg = e.target.value;
          design.bg = e.target.value;
          paintAll(false);
        });
        box.querySelector("#page-bg2").addEventListener("input", (e) => {
          page.bg2 = e.target.value;
          paintAll(false);
        });
        box.querySelector("#page-pattern").addEventListener("change", (e) => {
          page.pattern = e.target.value;
          paintAll(false);
        });
        box.querySelector("[data-prop='dup-page']").addEventListener("click", () => propAct("dup-page"));
        box.querySelectorAll("[data-layer]").forEach((btn) => btn.addEventListener("click", () => {
          selected = btn.dataset.layer;
          paintAll();
        }));
        return;
      }
      box.innerHTML = `
        <h3>${el.type}</h3>
        ${el.type === "qr" ? `<label>QR link</label><input id="p-text" type="text" value="${escapeHtml(el.text || "")}" />` : ""}
        ${el.type === "badge" ? `<label>Label</label><input id="p-text" type="text" value="${escapeHtml(el.text || "NEW")}" />` : ""}
        ${el.type === "text" ? `<label>Text</label><textarea id="p-text">${escapeHtml(el.text)}</textarea>
          <label>Font</label><select id="p-font">${["Georgia", "Palatino Linotype", "Segoe UI", "Verdana", "Impact", "Courier New", "Trebuchet MS"].map((font) => `<option ${el.font === font ? "selected" : ""}>${font}</option>`).join("")}</select>
          <div class="field-inline"><span>Size</span><input id="p-size" type="range" min="12" max="160" value="${el.size}"></div>
          <label>Align</label><select id="p-align">${["left", "center", "right"].map((a) => `<option ${el.align === a ? "selected" : ""}>${a}</option>`).join("")}</select>
          <label><input id="p-bold" type="checkbox" ${el.bold ? "checked" : ""}/> Bold</label>
          <label>Color</label><input class="color-input" id="p-color" type="color" value="${toHex(el.color)}" />
          <label>Animation</label><select id="p-anim">${["none", "fade", "rise"].map((a) => `<option ${el.anim === a ? "selected" : ""}>${a}</option>`).join("")}</select>` : ""}
        ${el.type !== "text" && el.type !== "image" && el.type !== "qr" ? `<label>Fill</label><input class="color-input" id="p-fill" type="color" value="${toHex(el.fill || "#1d645d")}" />` : ""}
        ${el.type === "rect" || el.type === "slot" || el.type === "image" ? `<div class="field-inline"><span>Corner</span><input id="p-radius" type="range" min="0" max="80" value="${el.radius || 0}"></div>` : ""}
        <div class="field-inline"><span>Opacity</span><input id="p-op" type="range" min="10" max="100" value="${Math.round((el.opacity || 1) * 100)}"></div>
        <div class="field-inline"><span>Rotate</span><input id="p-rot" type="range" min="0" max="360" value="${el.rotate || 0}"></div>
        <div class="field-inline"><span>Stroke</span><input id="p-stroke" type="range" min="0" max="24" value="${el.strokeWidth || 0}"></div>
        <label>Stroke color</label><input class="color-input" id="p-stroke-color" type="color" value="${toHex(el.strokeColor || "#0d1216")}" />
        ${el.type !== "text" && el.type !== "image" && el.type !== "line" ? `<label>Gradient end</label><input class="color-input" id="p-fill2" type="color" value="${toHex(el.fill2 || el.fill || "#ffffff")}" />` : ""}
        <label><input id="p-shadow" type="checkbox" ${el.shadow ? "checked" : ""}/> Shadow</label>
        <div class="row"><input id="p-x" type="number" value="${Math.round(el.x)}" /><input id="p-y" type="number" value="${Math.round(el.y)}" /></div>
        <div class="row" style="margin-top:8px"><input id="p-w" type="number" value="${Math.round(el.w)}" /><input id="p-h" type="number" value="${Math.round(el.h)}" /></div>
        <div class="row" style="margin-top:10px">
          <button class="mini" data-prop="cx">Center</button>
          <button class="mini" data-prop="cy">Middle</button>
        </div>
        <div class="row" style="margin-top:8px">
          <button class="mini" data-prop="left">Left</button>
          <button class="mini" data-prop="right">Right</button>
        </div>
        <div class="row" style="margin-top:8px">
          <button class="mini" data-prop="front">Forward</button>
          <button class="mini" data-prop="back">Back</button>
        </div>
        <div class="row" style="margin-top:8px">
          <button class="mini" data-prop="dup">Duplicate</button>
          <button class="mini" data-prop="lock">${el.locked ? "Unlock" : "Lock"}</button>
        </div>
        <div class="row" style="margin-top:8px">
          <button class="mini" data-prop="group">Group</button>
          <button class="mini" data-prop="ungroup">Ungroup</button>
        </div>
        <div class="row" style="margin-top:8px">
          <button class="mini" data-prop="space-x">Space across</button>
          <button class="mini" data-prop="space-y">Space down</button>
        </div>
        <div class="row" style="margin-top:8px">
          <button class="mini" data-prop="save-bit">Save element</button>
          <button class="mini" data-prop="flip">Flip</button>
        </div>
        <div class="row" style="margin-top:8px">
          <button class="mini" data-prop="del">Delete</button>
        </div>
        ${layersHtml()}`;
      const listen = (sel, event, fn) => {
        const node = box.querySelector(sel);
        if (node) node.addEventListener(event, fn);
      };
      listen("#p-text", "input", (e) => { el.text = e.target.value; paintAll(false); });
      listen("#p-font", "change", (e) => { pushHistory(); el.font = e.target.value; paintAll(); });
      listen("#p-size", "input", (e) => { el.size = Number(e.target.value); paintAll(false); });
      listen("#p-align", "change", (e) => { el.align = e.target.value; paintAll(false); });
      listen("#p-bold", "change", (e) => { el.bold = e.target.checked; paintAll(false); });
      listen("#p-color", "input", (e) => { el.color = e.target.value; paintAll(false); });
      listen("#p-fill", "input", (e) => { el.fill = e.target.value; paintAll(false); });
      listen("#p-radius", "input", (e) => { el.radius = Number(e.target.value); paintAll(false); });
      listen("#p-op", "input", (e) => { el.opacity = Number(e.target.value) / 100; paintAll(false); });
      listen("#p-rot", "input", (e) => { el.rotate = Number(e.target.value); paintAll(false); });
      listen("#p-stroke", "input", (e) => { el.strokeWidth = Number(e.target.value); paintAll(false); });
      listen("#p-stroke-color", "input", (e) => { el.strokeColor = e.target.value; paintAll(false); });
      listen("#p-fill2", "input", (e) => { el.fill2 = e.target.value; paintAll(false); });
      listen("#p-shadow", "change", (e) => { el.shadow = e.target.checked; paintAll(false); });
      listen("#p-x", "change", (e) => { pushHistory(); el.x = Number(e.target.value) || 0; paintAll(); });
      listen("#p-y", "change", (e) => { pushHistory(); el.y = Number(e.target.value) || 0; paintAll(); });
      listen("#p-w", "change", (e) => { pushHistory(); el.w = Math.max(10, Number(e.target.value) || 10); paintAll(); });
      listen("#p-h", "change", (e) => { pushHistory(); el.h = Math.max(10, Number(e.target.value) || 10); paintAll(); });
      listen("#p-anim", "change", (e) => { el.anim = e.target.value; });
      box.querySelectorAll("[data-prop]").forEach((btn) => btn.addEventListener("click", () => propAct(btn.dataset.prop)));
      box.querySelectorAll("[data-layer]").forEach((btn) => btn.addEventListener("click", () => {
        selected = btn.dataset.layer;
        paintAll();
      }));
    }

    function layersHtml() {
      const items = [...slide().elements].reverse();
      if (!items.length) return `<p class="note">No objects yet.</p>`;
      return `<div class="layers">${items.map((item) => `<button class="layer ${item.id === selected || picked.includes(item.id) ? "on" : ""}" data-layer="${item.id}">${item.locked ? "Locked · " : ""}${item.group ? "Group · " : ""}${item.type}${item.text ? " · " + escapeHtml(String(item.text).split("\n")[0].slice(0, 16)) : ""}</button>`).join("")}</div>`;
    }

    function propAct(act) {
      if (act === "dup-page") {
        pushHistory();
        design.slides.splice(design.slide + 1, 0, clone(slide()));
        design.slide += 1;
        selected = null;
        paintAll();
        return;
      }
      if (act === "space-x" || act === "space-y") {
        spaceSelection(act === "space-x" ? "x" : "y");
        return;
      }
      if (act === "group") { groupSelection(); return; }
      if (act === "ungroup") { ungroupSelection(); return; }
      if (act === "save-bit") { saveCurrentBit(); return; }
      const elements = slide().elements;
      const index = elements.findIndex((el) => el.id === selected);
      const el = elements[index];
      if (!el) return;
      pushHistory();
      if (act === "del") {
        elements.splice(index, 1);
        selected = null;
      } else if (act === "dup") {
        const copy = clone(el);
        copy.id = uid();
        copy.x += 24;
        copy.y += 24;
        copy.locked = false;
        delete copy.group;
        elements.push(copy);
        selected = copy.id;
      } else if (act === "front" && index < elements.length - 1) {
        elements.splice(index, 1);
        elements.push(el);
      } else if (act === "back" && index > 0) {
        elements.splice(index, 1);
        elements.unshift(el);
      } else if (act === "cx") el.x = (design.w - el.w) / 2;
      else if (act === "cy") el.y = (design.h - el.h) / 2;
      else if (act === "left") el.x = 36;
      else if (act === "right") el.x = design.w - el.w - 36;
      else if (act === "lock") el.locked = !el.locked;
      else if (act === "flip" || act === "flip-h") el.flipX = !el.flipX;
      else if (act === "flip-v") el.flipY = !el.flipY;
      else if (act === "rot") el.rotate = ((el.rotate || 0) + 15) % 360;
      else if (act === "crop") el.crop = el.crop ? 0 : 0.12;
      else if (act === "anim") {
        const order = ["none", "fade", "rise"];
        el.anim = order[(order.indexOf(el.anim) + 1) % order.length];
        note(el.anim === "none" ? "Animation off" : `Animation: ${el.anim}. Press Present.`);
      } else if (act === "forward" && index < elements.length - 1) {
        elements.splice(index, 1);
        elements.splice(index + 1, 0, el);
      } else if (act === "backward" && index > 0) {
        elements.splice(index, 1);
        elements.splice(index - 1, 0, el);
      } else if (act === "align") {
        el.x = (design.w - el.w) / 2;
        el.y = (design.h - el.h) / 2;
      } else if (act === "bg") {
        knockOut(el);
        return;
      }
      paintAll();
    }

    function floatAct(act) {
      if (act === "replace") {
        tab = "elements";
        renderRail();
        note("Pick another asset");
        return;
      }
      propAct(act);
    }

    function knockOut(el) {
      if (!el.src) {
        note("Select a photo. A flat corner color can be removed on this device.");
        return;
      }
      const image = new Image();
      image.onload = () => {
        const copy = document.createElement("canvas");
        copy.width = image.width;
        copy.height = image.height;
        const ctx = copy.getContext("2d");
        ctx.drawImage(image, 0, 0);
        const frame = ctx.getImageData(0, 0, copy.width, copy.height);
        const data = frame.data;
        const base = [data[0], data[1], data[2]];
        for (let i = 0; i < data.length; i += 4) {
          const dist = Math.abs(data[i] - base[0]) + Math.abs(data[i + 1] - base[1]) + Math.abs(data[i + 2] - base[2]);
          if (dist < 72) data[i + 3] = 0;
        }
        ctx.putImageData(frame, 0, 0);
        el.src = copy.toDataURL("image/png");
        el.type = "image";
        paintAll();
        note("Flat background removed");
      };
      image.src = el.src;
    }

    function renderSlides() {
      const bar = root.querySelector("#slides");
      bar.innerHTML = design.slides.map((page, index) => `<button class="slide-dot ${index === design.slide ? "on" : ""}" data-slide="${index}">${index + 1}</button>`).join("") + `<button class="mini" id="add-slide">+</button>`;
      bar.querySelectorAll("[data-slide]").forEach((btn) => btn.addEventListener("click", () => {
        design.slide = Number(btn.dataset.slide);
        selected = null;
        paintAll();
      }));
      bar.querySelector("#add-slide").addEventListener("click", () => add("slide"));
    }

    function fit() {
      const stage = root.querySelector("#stage");
      const wrap = root.querySelector("#wrap");
      const pad = phoneLayout() ? 16 : stagePad;
      const maxW = Math.max(40, stage.clientWidth - pad);
      const maxH = stage.clientHeight - 10;
      const base = Math.min(maxW / design.w, maxH / design.h, 1);
      const scale = Math.max(0.08, base * zoom);
      wrap.style.width = `${design.w * scale}px`;
      wrap.style.height = `${design.h * scale}px`;
      wrap.dataset.scale = String(scale);
      const label = root.querySelector("#zoom-label");
      if (label) label.textContent = `${Math.round(scale * 100)}%`;
      return scale;
    }

    async function paintAll(refreshProps = true) {
      const canvas = root.querySelector("#design-canvas");
      await LibraryDraw.paint(canvas, design);
      fit();
      drawOverlay();
      renderSlides();
      if (refreshProps) renderProps();
      hooks.onChange(design);
    }

    function point(event) {
      const wrap = root.querySelector("#wrap");
      const rect = wrap.getBoundingClientRect();
      const scale = Number(wrap.dataset.scale || 1);
      return { x: (event.clientX - rect.left) / scale, y: (event.clientY - rect.top) / scale, scale };
    }

    function handleAt(el, x, y, scale) {
      if (el.rotate) return null;
      const s = 10 / scale;
      const corners = { nw: [el.x, el.y], ne: [el.x + el.w, el.y], sw: [el.x, el.y + el.h], se: [el.x + el.w, el.y + el.h] };
      return Object.entries(corners).find(([, pos]) => Math.abs(pos[0] - x) < s && Math.abs(pos[1] - y) < s)?.[0] || null;
    }

    function groupMates(el) {
      if (!el || !el.group) return el ? [el] : [];
      return slide().elements.filter((item) => item.group === el.group);
    }

    function onDown(event) {
      const { x, y, scale } = point(event);
      const elements = [...slide().elements].reverse();
      const hit = elements.find((el) => !el.locked && (LibraryDraw.hit(el, x, y) || handleAt(el, x, y, scale)))
        || elements.find((el) => LibraryDraw.hit(el, x, y));
      const previous = new Set(picked);
      if (selected) previous.add(selected);
      if (!hit) {
        selected = null;
        picked = [];
      } else if (event.shiftKey) {
        if (previous.has(hit.id) && previous.size > 1) previous.delete(hit.id);
        else previous.add(hit.id);
        selected = [...previous].includes(hit.id) ? hit.id : [...previous][0];
        picked = [...previous].filter((id) => id !== selected);
      } else if (hit.group) {
        selected = hit.id;
        picked = slide().elements.filter((el) => el.group === hit.group && el.id !== hit.id).map((el) => el.id);
      } else {
        selected = hit.id;
        picked = [];
      }
      if (hit) {
        if (hit.locked) {
          selected = hit.id;
          drag = null;
          drawOverlay();
          renderProps();
          return;
        }
        const handle = event.shiftKey ? null : handleAt(hit, x, y, scale);
        const mates = groupMates(hit).filter((item) => item.id !== hit.id).map((item) => ({ id: item.id, x: item.x, y: item.y }));
        drag = { id: hit.id, handle, dx: x - hit.x, dy: y - hit.y, start: clone(hit), mates, moved: false };
        pushHistory();
      }
      drawOverlay();
      renderProps();
    }

    function onMove(event) {
      if (!drag) return;
      const el = current();
      if (!el) return;
      const { x, y } = point(event);
      drag.moved = true;
      if (drag.handle) {
        const start = drag.start;
        if (drag.handle.includes("e")) el.w = Math.max(20, x - start.x);
        if (drag.handle.includes("s")) el.h = Math.max(20, y - start.y);
        if (drag.handle.includes("w")) {
          el.w = Math.max(20, start.x + start.w - x);
          el.x = x;
        }
        if (drag.handle.includes("n")) {
          el.h = Math.max(20, start.y + start.h - y);
          el.y = y;
        }
      } else {
        const dx = (x - drag.dx) - drag.start.x;
        const dy = (y - drag.dy) - drag.start.y;
        el.x = drag.start.x + dx;
        el.y = drag.start.y + dy;
        (drag.mates || []).forEach((mate) => {
          const item = slide().elements.find((entry) => entry.id === mate.id);
          if (item && !item.locked) {
            item.x = mate.x + dx;
            item.y = mate.y + dy;
          }
        });
        if (design.sizeId !== "digital") snap(el);
      }
      paintAll(false);
    }

    function onUp() {
      if (drag && !drag.moved) history.pop();
      drag = null;
      guides = { xs: [], ys: [] };
      drawOverlay();
    }

    function onDbl(event) {
      const el = current();
      if (!el) return;
      if (el.type === "text") {
        const next = window.prompt("Text", el.text);
        if (next != null) {
          pushHistory();
          el.text = next;
          paintAll();
        }
      } else if (el.type === "slot" || el.type === "image") {
        const input = document.createElement("input");
        input.type = "file";
        input.accept = "image/*";
        input.onchange = async () => {
          const file = input.files[0];
          if (!file) return;
          addImage(await readFile(file));
        };
        input.click();
      }
    }

    function onKey(event) {
      if (!root.querySelector(".editor")) return;
      const typing = ["INPUT", "TEXTAREA"].includes(document.activeElement?.tagName);
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "z" && !event.shiftKey) {
        event.preventDefault();
        undo();
        return;
      }
      if ((event.ctrlKey || event.metaKey) && (event.key.toLowerCase() === "y" || (event.shiftKey && event.key.toLowerCase() === "z"))) {
        event.preventDefault();
        redo();
        return;
      }
      if (typing) return;
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "c" && current()) {
        clip = clone(current());
        return;
      }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "v" && clip) {
        event.preventDefault();
        pushHistory();
        const copy = clone(clip);
        copy.id = uid();
        copy.x += 20;
        copy.y += 20;
        copy.locked = false;
        slide().elements.push(copy);
        selected = copy.id;
        paintAll();
        return;
      }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "d") {
        event.preventDefault();
        propAct("dup");
        return;
      }
      const el = current();
      if (!el) return;
      if (event.key === "[" || event.key === "]") {
        event.preventDefault();
        el.rotate = ((el.rotate || 0) + (event.key === "]" ? 15 : -15) + 360) % 360;
        paintAll();
        return;
      }
      if (event.key === "Delete" || event.key === "Backspace") {
        event.preventDefault();
        propAct("del");
      } else if (event.key.startsWith("Arrow")) {
        event.preventDefault();
        const step = event.shiftKey ? 10 : 1;
        if (event.key === "ArrowLeft") el.x -= step;
        if (event.key === "ArrowRight") el.x += step;
        if (event.key === "ArrowUp") el.y -= step;
        if (event.key === "ArrowDown") el.y += step;
        paintAll(false);
      }
    }

    function snap(el) {
      const xs = [0, design.w / 2, design.w];
      const ys = [0, design.h / 2, design.h];
      slide().elements.forEach((other) => {
        if (other.id === el.id) return;
        xs.push(other.x, other.x + other.w / 2, other.x + other.w);
        ys.push(other.y, other.y + other.h / 2, other.y + other.h);
      });
      const xHit = nearest(el.x, el.w, xs);
      const yHit = nearest(el.y, el.h, ys);
      guides = { xs: [], ys: [] };
      if (xHit) {
        el.x += xHit.delta;
        guides.xs.push(xHit.at);
      }
      if (yHit) {
        el.y += yHit.delta;
        guides.ys.push(yHit.at);
      }
    }

    function nearest(origin, size, targets) {
      const points = [origin, origin + size / 2, origin + size];
      let best = null;
      points.forEach((point) => {
        targets.forEach((target) => {
          const distance = Math.abs(point - target);
          if (distance < 8 && (!best || distance < best.distance)) best = { distance, delta: target - point, at: target };
        });
      });
      return best;
    }

    function applyPlannerSize(width, height) {
      width = Math.round(Number(width));
      height = Math.round(Number(height));
      if (!(width >= 600 && height >= 800 && width <= 2400 && height <= 4000)) return;
      if (width === design.w && height === design.h) return;
      pushHistory();
      const sx = width / design.w;
      const sy = height / design.h;
      design.w = width;
      design.h = height;
      design.sizeId = "digital";
      design.slides.forEach((page) => {
        page.elements.forEach((el) => {
          el.x *= sx;
          el.y *= sy;
          el.w *= sx;
          el.h *= sy;
          if (el.size) el.size = Math.max(10, Math.round(el.size * Math.min(sx, sy)));
        });
      });
      paintAll();
      renderRail();
    }

    function customSize() {
      const width = Number(window.prompt("Width in pixels", design.w));
      const height = Number(window.prompt("Height in pixels", design.h));
      if (!(width >= 80 && height >= 80 && width <= 4000 && height <= 4000)) return;
      pushHistory();
      const sx = width / design.w;
      const sy = height / design.h;
      design.w = width;
      design.h = height;
      design.sizeId = "custom";
      design.slides.forEach((page) => page.elements.forEach((el) => {
        el.x *= sx; el.y *= sy; el.w *= sx; el.h *= sy;
        if (el.size) el.size = Math.max(10, Math.round(el.size * Math.min(sx, sy)));
      }));
      paintAll();
    }

    function drawOverlay() {
      const canvas = root.querySelector("#overlay-canvas");
      const base = root.querySelector("#design-canvas");
      canvas.width = base.width;
      canvas.height = base.height;
      const ctx = canvas.getContext("2d");
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      if (design.grid) {
        ctx.strokeStyle = "rgba(13,18,22,.12)";
        ctx.lineWidth = 1;
        for (let x = 40; x < design.w; x += 40) {
          ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, design.h); ctx.stroke();
        }
        for (let y = 40; y < design.h; y += 40) {
          ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(design.w, y); ctx.stroke();
        }
      }
      if (guideOn()) {
        const margin = Math.max(18, Math.round(Math.min(design.w, design.h) * 0.045));
        ctx.save();
        ctx.strokeStyle = "rgba(139,61,255,.75)";
        ctx.setLineDash([10, 8]);
        ctx.lineWidth = 2;
        ctx.strokeRect(margin, margin, design.w - margin * 2, design.h - margin * 2);
        ctx.restore();
      }
      ctx.strokeStyle = "#8b3dff";
      ctx.lineWidth = 1;
      guides.xs.forEach((x) => { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, design.h); ctx.stroke(); });
      guides.ys.forEach((y) => { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(design.w, y); ctx.stroke(); });
      const el = current();
      slide().elements.forEach((item) => {
        const grouped = el && el.group && item.group === el.group && item.id !== el.id;
        if (item.id === selected || (!grouped && !picked.includes(item.id))) return;
        ctx.save();
        ctx.strokeStyle = "#8b3dff";
        ctx.setLineDash([5, 4]);
        ctx.lineWidth = 2;
        ctx.strokeRect(item.x, item.y, item.w, item.h);
        ctx.restore();
      });
      if (!el) {
        placeFloat();
        return;
      }
      const box = [[el.x, el.y], [el.x + el.w, el.y], [el.x + el.w, el.y + el.h], [el.x, el.y + el.h]].map(([x, y]) => spin(el, x, y));
      ctx.strokeStyle = "#c24b2a";
      ctx.lineWidth = 2;
      ctx.beginPath();
      box.forEach((point, index) => index ? ctx.lineTo(point[0], point[1]) : ctx.moveTo(point[0], point[1]));
      ctx.closePath();
      ctx.stroke();
      if (el.rotate) {
        placeFloat();
        return;
      }
      box.forEach(([x, y]) => {
        ctx.fillStyle = "#fffdf8";
        ctx.fillRect(x - 6, y - 6, 12, 12);
        ctx.strokeRect(x - 6, y - 6, 12, 12);
      });
      placeFloat();
    }

    function placeFloat() {
      const bar = root.querySelector("#float-bar");
      if (bar) bar.hidden = true;
    }

    function spin(el, x, y) {
      const cx = el.x + el.w / 2;
      const cy = el.y + el.h / 2;
      const angle = ((el.rotate || 0) * Math.PI) / 180;
      const dx = x - cx;
      const dy = y - cy;
      return [cx + dx * Math.cos(angle) - dy * Math.sin(angle), cy + dx * Math.sin(angle) + dy * Math.cos(angle)];
    }

    async function fileBlob(kind) {
      const canvas = root.querySelector("#design-canvas");
      const previous = design.grid;
      design.grid = false;
      await LibraryDraw.paint(canvas, design);
      design.grid = previous;
      const type = kind === "jpg" ? "image/jpeg" : "image/png";
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, type, 0.92));
      return blob;
    }

    async function cloudConfig() {
      try {
        const response = await fetch("cloud-config.json", { cache: "no-store" });
        if (!response.ok) return null;
        const data = await response.json();
        if (!data || !data.url || !data.anon) return null;
        return data;
      } catch (err) {
        return null;
      }
    }

    async function uploadShare(blob) {
      const cfg = await cloudConfig();
      if (!cfg || !blob) return "";
      const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
      const base = String(cfg.url).replace(/\/$/, "");
      const path = `shares/${id}.png`;
      try {
        const response = await fetch(`${base}/storage/v1/object/rgm-media/${path}`, {
          method: "POST",
          headers: {
            apikey: cfg.anon,
            Authorization: `Bearer ${cfg.anon}`,
            "Content-Type": "image/png",
            "x-upsert": "true"
          },
          body: blob
        });
        if (!response.ok) return "";
        return `${base}/storage/v1/object/public/rgm-media/${path}`;
      } catch (err) {
        return "";
      }
    }

    function showShare(url) {
      let box = document.querySelector("#share-box");
      if (!box) {
        box = document.createElement("div");
        box.id = "share-box";
        box.className = "share-box";
        document.body.appendChild(box);
      }
      const safe = String(url).replace(/"/g, "&quot;");
      box.innerHTML = `<p>This link opens the file on a phone or laptop.</p><input readonly value="${safe}" /><button type="button" id="share-copy">Copy link</button>`;
      const input = box.querySelector("input");
      box.querySelector("#share-copy").onclick = async () => {
        try {
          await navigator.clipboard.writeText(url);
          note("Link copied");
        } catch (err) {
          input.focus();
          input.select();
        }
      };
    }

    async function shareFile() {
      note("Preparing the file");
      const blob = await fileBlob("png");
      if (!blob) {
        note("The file could not be prepared");
        return;
      }
      const file = new File([blob], `${(design.name || "design").replace(/[^\w.-]+/g, "-")}.png`, { type: "image/png" });
      const link = await uploadShare(blob);
      if (link) {
        showShare(link);
        try { await navigator.clipboard.writeText(link); } catch (err) {}
        if (navigator.share) {
          try { await navigator.share({ title: design.name || "Template", text: "Open this file on your phone or laptop.", url: link }); } catch (err) {}
        }
        note("Link ready. Send it to any buyer.");
        return;
      }
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({ files: [file], title: design.name || "Template" });
          note("File sent. It opens on the other phone or laptop.");
          return;
        } catch (err) {}
      }
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = file.name;
      a.click();
      note("PNG downloaded. Send that file. It opens on a phone or laptop.");
    }

    async function download(kind) {
      const canvas = root.querySelector("#design-canvas");
      const previous = design.grid;
      design.grid = false;
      await LibraryDraw.paint(canvas, design);
      design.grid = previous;
      const a = document.createElement("a");
      a.href = canvas.toDataURL(kind === "jpg" ? "image/jpeg" : "image/png", 0.92);
      a.download = `${design.name || "design"}.${kind === "jpg" ? "jpg" : "png"}`;
      a.click();
    }

    async function downloadClear() {
      design.clear = true;
      await download("png");
      design.clear = false;
      await paintAll(false);
      note("Transparent PNG saved");
    }

    function downloadSvg() {
      const page = slide();
      const parts = [`<svg xmlns="http://www.w3.org/2000/svg" width="${design.w}" height="${design.h}" viewBox="0 0 ${design.w} ${design.h}">`];
      parts.push(`<rect width="100%" height="100%" fill="${page.bg || "#fffdf8"}"/>`);
      page.elements.forEach((el) => {
        const fill = el.fill || el.color || "#1d645d";
        const op = el.opacity == null ? 1 : el.opacity;
        const transform = `translate(${el.x + el.w / 2} ${el.y + el.h / 2}) rotate(${el.rotate || 0}) scale(${el.flipX ? -1 : 1} ${el.flipY ? -1 : 1}) translate(${-(el.x + el.w / 2)} ${-(el.y + el.h / 2)})`;
        if (el.type === "text") parts.push(`<text transform="${transform}" opacity="${op}" x="${el.x}" y="${el.y + (el.size || 32)}" fill="${el.color || "#111"}" font-size="${el.size || 32}">${escapeHtml(el.text || "")}</text>`);
        else if (el.type === "ellipse") parts.push(`<ellipse transform="${transform}" opacity="${op}" cx="${el.x + el.w / 2}" cy="${el.y + el.h / 2}" rx="${Math.abs(el.w) / 2}" ry="${Math.abs(el.h) / 2}" fill="${fill}"/>`);
        else if (el.type === "line") parts.push(`<line transform="${transform}" x1="${el.x}" y1="${el.y + el.h / 2}" x2="${el.x + el.w}" y2="${el.y + el.h / 2}" stroke="${el.color || "#111"}" stroke-width="4"/>`);
        else parts.push(`<rect transform="${transform}" opacity="${op}" x="${el.x}" y="${el.y}" width="${Math.abs(el.w)}" height="${Math.abs(el.h)}" rx="10" fill="${fill}"/>`);
      });
      parts.push("</svg>");
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([parts.join("")], { type: "image/svg+xml" }));
      a.download = `${(design.name || "design").replace(/[^\w.-]+/g, "-")}.svg`;
      a.click();
      note("SVG layout saved");
    }

    async function downloadMotion() {
      const canvas = root.querySelector("#design-canvas");
      if (typeof MediaRecorder === "undefined" || !MediaRecorder.isTypeSupported("video/webm")) {
        note("This browser saves motion as WebM only when recording is available");
        return;
      }
      const stream = canvas.captureStream(12);
      const rec = new MediaRecorder(stream, { mimeType: "video/webm" });
      const chunks = [];
      rec.ondataavailable = (event) => { if (event.data.size) chunks.push(event.data); };
      const done = new Promise((resolve) => { rec.onstop = resolve; });
      const saved = slide().elements.map((el) => el.opacity);
      rec.start();
      for (let frame = 0; frame < 16; frame++) {
        slide().elements.forEach((el, index) => {
          el.opacity = el.anim && el.anim !== "none" ? Math.min(1, frame / 10) : saved[index];
        });
        await LibraryDraw.paint(canvas, design);
        await new Promise((resolve) => setTimeout(resolve, 60));
      }
      slide().elements.forEach((el, index) => { el.opacity = saved[index]; });
      await LibraryDraw.paint(canvas, design);
      rec.stop();
      await done;
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob(chunks, { type: "video/webm" }));
      a.download = `${(design.name || "design").replace(/[^\w.-]+/g, "-")}.webm`;
      a.click();
      note("Motion saved as WebM");
    }

    async function downloadPdf() {
      const canvas = root.querySelector("#design-canvas");
      const previousSlide = design.slide;
      const previousGrid = design.grid;
      design.grid = false;
      const images = [];
      for (let i = 0; i < design.slides.length; i++) {
        design.slide = i;
        await LibraryDraw.paint(canvas, design);
        images.push(canvas.toDataURL("image/png"));
      }
      design.slide = previousSlide;
      design.grid = previousGrid;
      await LibraryDraw.paint(canvas, design);
      const card = design.sizeId === "card";
      const frame = document.createElement("iframe");
      frame.className = "print-frame";
      document.body.appendChild(frame);
      const doc = frame.contentDocument;
      doc.open();
      doc.write(`<!DOCTYPE html><html><head><title>${escapeHtml(design.name || "Library")}</title>
        <style>
          @page { size: ${card ? "3.5in 2in" : "auto"}; margin: ${card ? "0" : "12mm"}; }
          body { margin: 0; }
          img { display: block; ${card ? "width:3.5in;height:2in;" : "width:100%;height:auto;"} page-break-after: always; }
          img:last-child { page-break-after: auto; }
        </style></head><body>${images.map((src) => `<img src="${src}">`).join("")}</body></html>`);
      doc.close();
      setTimeout(() => {
        frame.contentWindow.focus();
        frame.contentWindow.print();
        setTimeout(() => frame.remove(), 1200);
      }, 200);
      note("Choose Save as PDF in the print dialog");
    }

    async function present() {
      const overlay = document.createElement("div");
      overlay.className = "present";
      overlay.innerHTML = `<canvas id="present-canvas"></canvas>`;
      document.body.appendChild(overlay);
      let index = design.slide || 0;
      const canvas = overlay.querySelector("canvas");
      const draw = async () => {
        const previous = design.slide;
        design.slide = index;
        await LibraryDraw.paint(canvas, design);
        design.slide = previous;
        canvas.style.opacity = "0";
        canvas.style.transform = "translateY(12px)";
        canvas.style.transition = "none";
        requestAnimationFrame(() => {
          canvas.style.transition = "opacity .45s ease, transform .45s ease";
          canvas.style.opacity = "1";
          canvas.style.transform = "none";
        });
      };
      await draw();
      function close() {
        overlay.remove();
        document.removeEventListener("keydown", key);
      }
      function key(event) {
        if (event.key === "Escape") close();
        if (event.key === "ArrowRight") { index = Math.min(design.slides.length - 1, index + 1); draw(); }
        if (event.key === "ArrowLeft") { index = Math.max(0, index - 1); draw(); }
      }
      overlay.addEventListener("click", close);
      document.addEventListener("keydown", key);
    }

    function destroy() {
      window.removeEventListener("keydown", onKey);
      root.innerHTML = "";
    }

    shell();
    renderRail();
    paintAll();
    window.addEventListener("resize", () => {
      syncPhone();
      fit();
      placeFloat();
    });
    return { destroy };
  }

  function readFile(file) {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.readAsDataURL(file);
    });
  }

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
  }

  function toHex(color) {
    if (!color) return "#221e1a";
    if (color.startsWith("#") && color.length === 7) return color;
    return "#221e1a";
  }

  return { mount, blank, fromTemplate, readFile, escapeHtml };
})();
