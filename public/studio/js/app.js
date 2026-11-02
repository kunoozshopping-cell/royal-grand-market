const LibraryApp = (() => {
  const app = document.getElementById("app");
  const state = {
    view: "home",
    menu: null,
    files: [],
    brand: { colors: ["#221e1a", "#c24b2a", "#1d645d", "#c8922a", "#f3ecdf"], word: "Library" },
    filter: "All",
    query: "",
    helpOpen: 0,
    notice: "",
    folder: "All",
    bits: []
  };
  let editorApi = null;

  const dbReady = new Promise((resolve, reject) => {
    const req = indexedDB.open("library-studio", 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains("files")) db.createObjectStore("files", { keyPath: "id" });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });

  async function loadFiles() {
    const db = await dbReady;
    state.files = await new Promise((resolve) => {
      const tx = db.transaction("files", "readonly");
      const req = tx.objectStore("files").getAll();
      req.onsuccess = () => resolve(req.result || []);
    });
  }

  async function saveFile(file) {
    file.updated = Date.now();
    const db = await dbReady;
    await new Promise((resolve, reject) => {
      const tx = db.transaction("files", "readwrite");
      tx.objectStore("files").put(file);
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
    await loadFiles();
    toast("Saved in your library");
  }

  function toast(message) {
    state.notice = message;
    const node = document.createElement("div");
    node.className = "toast";
    node.textContent = message;
    document.body.appendChild(node);
    setTimeout(() => node.remove(), 1800);
  }

  function escapeHtml(value) {
    return LibraryEditor.escapeHtml(value);
  }

  function readSession() {
    try {
      const brand = JSON.parse(localStorage.getItem("library-brand") || "null");
      if (brand) state.brand = brand;
      state.bits = JSON.parse(localStorage.getItem("library-bits") || "[]");
    } catch (err) {
      state.brand = { colors: ["#221e1a", "#c24b2a", "#1d645d", "#c8922a", "#f3ecdf"], word: "Library" };
    }
  }

  const creates = [
    ["Doc", "Docs", "#3d8bfd"],
    ["Whiteboard", "Whiteboards", "#2fbe6a"],
    ["Presentation", "Presentations", "#f5a524"],
    ["Social", "Social", "#f2558a"],
    ["Photo", "Photo editor", "#8b3dff"],
    ["Video", "Videos", "#1f2430"],
    ["Print", "Print", "#14b8a6"],
    ["Website", "Websites", "#3b6cff"],
    ["Sheet", "Sheets", "#22c55e"],
    ["Thank you", "Thank you", "#e11d48"],
    ["Invite", "Invitations", "#a855f7"],
    ["Logo", "Logos", "#fb7185"],
    ["Visiting card", "Visiting card", "#111827"]
  ];

  function side(active) {
    const links = [["home", "Home"], ["templates", "Templates"], ["library", "Projects"], ["brand", "Brand"], ["tools", "Tools"], ["help", "Help"]];
    return `<aside class="cv-side">
      <button class="brand" data-go="home"><span class="brand-mark"></span>Library</button>
      ${links.map(([id, label]) => `<button class="side-link ${active === id ? "on" : ""}" data-go="${id}">${label}</button>`).join("")}
    </aside>`;
  }

  function topbar() {
    return `<header class="cv-top">
      <form class="finder-form" role="search">
        <input id="finder" class="finder" type="search" enterkeyhint="search" autocomplete="off" placeholder="Search templates" value="${escapeHtml(state.query || "")}" />
        <button class="finder-go" type="submit">Search</button>
      </form>
      <button class="btn" data-menu="create">Create a design</button>
      ${state.menu === "create" ? `<div class="menu-pop create-menu">${LibraryData.sizes.map((size) => `<button data-item="${size.id}">${size.name}</button>`).join("")}</div>` : ""}
    </header>`;
  }

  function shell(main, active) {
    return `<div class="cv">${side(active)}<div class="cv-main">${topbar()}<div class="cv-scroll">${main}</div></div></div>`;
  }

  function home() {
    const groups = [...new Set(LibraryData.templates.map((tpl) => tpl.category))];
    const recent = state.files.slice().reverse().slice(0, 8);
    const galleries = [
      ["model", "House models", "200,000 house and laser models. 16 show at a time. Open one to change rooms, windows, and size.", "Search dollhouse 12"],
      ["digital", "Digital planners", "200,000 digital planners. 16 show at a time. Open one and edit it.", "Search pastel 12"],
      ["shirt", "T-shirt designs", "100,000 t-shirt designs. 16 show at a time.", "Search Shirt 12"],
      ["shoe", "Shoes designs", "50,000 shoe designs. 16 show at a time.", "Search Shoes 12"],
      ["watch", "Watch cards", "50,000 watch designs. 16 show at a time.", "Search Watch 12"],
      ["beauty", "Product pictures", "200,000 product pictures. 16 show at a time.", "Search Beauty 12"],
      ["card", "Card designs", "50,000 card designs. 16 show at a time.", "Search Card 12"],
      ["visit", "Visiting cards", "50,000 visiting cards. 16 show at a time.", "Search Card 12"],
      ["wall", "Wall art", "100,000 wall art designs. 16 show at a time.", "Search Wall 12"]
    ];
    const blocks = galleries.map(([kind, title, note, placeholder]) => `<section class="tpl-section">
      <div class="row-head"><h2>${title}</h2></div>
      <p class="note">${note}</p>
      <input class="finder design-finder" data-design-q="${kind}" type="search" enterkeyhint="search" autocomplete="off" placeholder="${placeholder}" />
      <div class="design-window design-page" data-design-page="${kind}" data-kind="${kind}"></div>
      <div class="design-pager">
        <button type="button" class="btn light small" data-design-prev="${kind}">Previous</button>
        <span data-design-count="${kind}"></span>
        <button type="button" class="btn light small" data-design-next="${kind}">Next</button>
      </div>
    </section>`).join("");
    return shell(`
      <h1 class="ask">Start a design</h1>
      <p class="note">Designs stay on this device.</p>
      ${blocks}
      <div class="row-head"><h2>Recent designs</h2></div>
      ${recent.length ? `<div class="h-row">${recent.map((file) => `<button class="file-card" data-open="${file.id}"><span class="file-preview">${escapeHtml(file.kind || "design")}</span><b>${escapeHtml(file.name || "Untitled")}</b></button>`).join("")}</div>` : `<p class="note">Your recent designs will show up here.</p>`}
      ${groups.map((group) => `<section class="tpl-section"><div class="row-head"><h2>${group}</h2><button class="text-btn" data-see="${group}">See all</button></div><div class="h-row">${LibraryData.templates.filter((tpl) => tpl.category === group).map(card).join("")}</div></section>`).join("")}
    `, "home");
  }

  function pageShell(body, active) {
    return shell(`<div class="page-block">${body}</div>`, active || "home");
  }

  function templatesView() {
    const cats = ["All", ...new Set(LibraryData.templates.map((tpl) => tpl.category))];
    const q = (state.query || "").trim().toLowerCase();
    const list = LibraryData.templates.filter((tpl) => (state.filter === "All" || tpl.category === state.filter) && (!q || `${tpl.name} ${tpl.category}`.toLowerCase().includes(q)));
    return pageShell(`
      <h1 class="ask">Templates</h1>
      ${q ? `<p class="note">${list.length} templates for “${escapeHtml(state.query.trim())}”</p>` : ""}
      <div class="chip-row">${cats.map((cat) => `<button class="chip ${state.filter === cat ? "on" : ""}" data-filter="${cat}">${cat}</button>`).join("")}</div>
      <div class="grid">${list.map(card).join("") || `<p class="note">No templates match that search.</p>`}</div>`, "templates");
  }

  function toolsView() {
    const tools = ["QR code", "Signature", "Graph maker", "Color wheel", "Font pairing", "Print to PDF", "Photo editor", "Videos", "Docs", "Sheets", "Whiteboards", "Websites"];
    return pageShell(`<h1 class="ask">Tools</h1><div class="grid">${tools.map((item) => `<button class="panel tool-link" data-item="${item}"><b>${item}</b></button>`).join("")}</div>`, "tools");
  }

  function card(tpl) {
    return `<button class="t-card" data-tpl="${tpl.id}"><span class="t-frame"><canvas data-thumb="${tpl.id}"></canvas></span><span class="t-name">${tpl.name}</span></button>`;
  }

  function productView() {
    return pageShell(`<h1 class="ask">Product</h1>
      <div class="grid">
        ${[["Design", "Text, shapes, photos, slides, and PNG export."], ["Photo", "Adjust, erase, and knock out a flat color."], ["Video", "Trim, record, and export WebM."], ["Docs", "Write a page and print it."], ["Sheets", "A grid with SUM for a column range."], ["Boards", "Pen and eraser, saved as strokes."], ["Websites", "Four editable lines, downloaded as HTML."], ["Brand kit", "Colors and a wordmark kept on this device."]].map(([title, copy]) => `<article class="panel"><h3>${title}</h3><p class="muted">${copy}</p></article>`).join("")}
      </div>`);
  }

  function businessView() {
    return pageShell(`<h1 class="ask">Business</h1>
      <div class="split"><article class="panel"><h3>Brand kit</h3><p>Keep the colors and wordmark you repeat on cards, mugs, and posts.</p><button class="btn small" data-go="brand">Open brand kit</button></article>
      <article class="panel"><h3>Print desk</h3><p>Lay out flyers and cards, then send images through Printable pages.</p><button class="btn light small" data-item="Flyers">Make a flyer</button></article></div>`);
  }

  function educationView() {
    return pageShell(`<h1 class="ask">Education</h1>
      <div class="grid">${LibraryData.lessons.map(([title, copy]) => `<article class="panel"><h3>${title}</h3><p class="muted">${copy}</p></article>`).join("")}</div>
      <button class="btn" data-go="school" style="margin-top:16px">Open design school</button>`);
  }

  function schoolView() {
    return pageShell(`<h1 class="ask">Design school</h1>${LibraryData.lessons.map(([title, copy], index) => `<article class="panel" style="margin-bottom:12px"><h3>${index + 1}. ${title}</h3><p>${copy}</p></article>`).join("")}`);
  }

  function helpView() {
    return pageShell(`<h1 class="ask">Help</h1>
      ${LibraryData.help.map(([title, copy], index) => `<button class="help-list" data-help="${index}"><b>${title}</b><div class="muted">${state.helpOpen === index ? copy : "Open"}</div></button>`).join("")}
      <article class="panel"><h3>Privacy</h3><p class="muted">Brand colors and files stay in this browser. Nothing is uploaded.</p></article>`);
  }

  function libraryView() {
    const folders = ["All", "Cards", "Social", "Print", "Other"];
    if (!state.files.length) return pageShell(`<h1 class="ask">Projects</h1><div class="empty">Nothing saved yet. Create a design, then press Save. Cards, Social, and Print folders appear here.</div>`, "library");
    const list = state.files.filter((file) => state.folder === "All" || LibraryData.folderFor(file) === state.folder).slice().reverse();
    return pageShell(`<h1 class="ask">Projects</h1>
      <div class="chip-row">${folders.map((name) => `<button class="chip ${state.folder === name ? "on" : ""}" data-folder="${name}">${name}</button>`).join("")}</div>
      <div class="grid">${list.map((file) => `<button class="file-card" data-open="${file.id}"><span class="file-preview">${escapeHtml(LibraryData.folderFor(file))}</span><b>${escapeHtml(file.name || "Untitled")}</b></button>`).join("") || `<p class="note">Nothing in ${escapeHtml(state.folder)} yet.</p>`}</div>`, "library");
  }

  function brandView() {
    return pageShell(`<h1 class="ask">${escapeHtml(state.brand.word)}</h1>
      <div class="panel" style="max-width:560px">
        <label>Wordmark</label><input id="word" type="text" value="${escapeHtml(state.brand.word)}" />
        <label>Colors</label>
        <div class="row">${state.brand.colors.map((color, i) => `<input type="color" data-brand="${i}" value="${color}" />`).join("")}</div>
        <button class="btn" id="save-brand" style="margin-top:12px">Save kit</button>
      </div>
      <h2 style="margin-top:22px">Saved elements</h2>
      ${state.bits.length ? `<div class="grid">${state.bits.map((bit) => `<article class="panel"><b>${escapeHtml(bit.label || bit.type)}</b><button class="text-btn" data-drop-bit="${bit.bitId}">Remove</button></article>`).join("")}</div>` : `<p class="note">In a design, select an object and press Save element. It stays on this device.</p>`}`);
  }

  function render() {
    editorApi = null;
    const views = { home, templates: templatesView, tools: toolsView, product: productView, business: businessView, education: educationView, school: schoolView, help: helpView, library: libraryView, brand: brandView };
    if (views[state.view]) {
      app.innerHTML = views[state.view]();
      bind();
      drawThumbs();
      mountGalleries();
      return;
    }
    app.innerHTML = "";
    const hooks = {
      onBack: () => go("home"),
      onSave: (file) => saveFile(file),
      onChange: () => {},
      brand: () => state.brand,
      saveBrand: (brand) => {
        state.brand = brand;
        localStorage.setItem("library-brand", JSON.stringify(brand));
        toast("Brand kit saved");
      },
      toast,
      bits: () => state.bits,
      saveBit: (copy) => {
        copy.bitId = "bit-" + Date.now().toString(36);
        state.bits.push(copy);
        try {
          localStorage.setItem("library-bits", JSON.stringify(state.bits));
          toast("Element saved on this device");
        } catch (err) {
          state.bits.pop();
          toast("That element is too large to save");
        }
      }
    };
    if (state.view === "design") editorApi = LibraryEditor.mount(app, state.design, hooks);
    else if (state.view === "photo") LibraryStudio.mountPhoto(app, hooks);
    else if (state.view === "video") LibraryStudio.mountVideo(app, hooks, false);
    else if (state.view === "record") LibraryStudio.mountVideo(app, hooks, true);
    else if (state.view === "doc") LibraryStudio.mountDoc(app, hooks);
    else if (state.view === "sheet") LibraryStudio.mountSheet(app, hooks);
    else if (state.view === "board") LibraryStudio.mountBoard(app, hooks);
    else if (state.view === "site") LibraryStudio.mountSite(app, hooks);
    else if (state.view === "pages") LibraryStudio.mountPages(app, hooks);
    else if (state.view === "walltool" && typeof LibraryWallTools !== "undefined") LibraryWallTools.mount(app, { onBack: () => go("home") }, state.wallMode || "neon", state.wallTpl || null);
    else if (state.view === "modeltool" && typeof LibraryModels !== "undefined") LibraryModels.mount(app, { onBack: () => go("home") }, state.modelTpl);
    else LibraryStudio.mountTool(app, hooks, state.view);
  }

  function drawThumbs() {
    document.querySelectorAll("[data-thumb]").forEach(async (canvas) => {
      const tpl = LibraryData.templates.find((item) => item.id === canvas.dataset.thumb);
      if (tpl) await LibraryDraw.paint(canvas, { ...tpl, slide: 0 }, 480);
    });
  }

  function bind() {
    const pop = app.querySelector(".menu-pop");
    if (pop) pop.addEventListener("click", (event) => event.stopPropagation());
    app.querySelectorAll("[data-go]").forEach((node) => node.addEventListener("click", () => go(node.dataset.go)));
    app.querySelectorAll("[data-menu]").forEach((node) => node.addEventListener("click", (event) => {
      event.stopPropagation();
      state.menu = state.menu === node.dataset.menu ? null : node.dataset.menu;
      render();
    }));
    app.querySelectorAll("[data-item]").forEach((node) => node.addEventListener("click", () => openItem(node.dataset.item)));
    app.querySelectorAll("[data-filter]").forEach((node) => node.addEventListener("click", () => {
      state.filter = node.dataset.filter;
      render();
    }));
    app.querySelectorAll("[data-see]").forEach((node) => node.addEventListener("click", () => {
      state.filter = node.dataset.see;
      go("templates", true);
    }));
    const finder = app.querySelector("#finder");
    const finderForm = app.querySelector(".finder-form");
    let composing = false;
    const applySearch = () => {
      if (!finder || composing) return;
      const next = finder.value;
      const caret = finder.selectionStart;
      const same = state.query === next && state.view === "templates" && state.filter === "All";
      state.query = next;
      if (same) return;
      state.filter = "All";
      state.menu = null;
      state.view = "templates";
      render();
      const again = app.querySelector("#finder");
      if (!again) return;
      again.focus();
      const pos = Math.max(0, Math.min(caret == null ? next.length : caret, next.length));
      try { again.setSelectionRange(pos, pos); } catch (err) {}
    };
    if (finder) {
      finder.addEventListener("compositionstart", () => { composing = true; });
      finder.addEventListener("compositionend", (event) => {
        composing = false;
        finder.value = event.target.value;
        applySearch();
      });
      finder.addEventListener("input", applySearch);
      finder.addEventListener("keydown", (event) => {
        if (event.key !== "Enter" && event.key !== "Go" && event.key !== "Search") return;
        event.preventDefault();
        applySearch();
      });
    }
    if (finderForm) finderForm.addEventListener("submit", (event) => {
      event.preventDefault();
      applySearch();
    });
    app.querySelectorAll("[data-tpl]").forEach((node) => node.addEventListener("click", () => openTemplate(node.dataset.tpl)));
    app.querySelectorAll("[data-help]").forEach((node) => node.addEventListener("click", () => {
      state.helpOpen = Number(node.dataset.help);
      render();
    }));
    app.querySelectorAll("[data-open]").forEach((node) => node.addEventListener("click", () => openFile(node.dataset.open)));
    app.querySelectorAll("[data-folder]").forEach((node) => node.addEventListener("click", () => {
      state.folder = node.dataset.folder;
      render();
    }));
    app.querySelectorAll("[data-drop-bit]").forEach((node) => node.addEventListener("click", () => {
      state.bits = state.bits.filter((bit) => bit.bitId !== node.dataset.dropBit);
      localStorage.setItem("library-bits", JSON.stringify(state.bits));
      render();
    }));
    const saveBrand = app.querySelector("#save-brand");
    if (saveBrand) saveBrand.onclick = () => {
      state.brand.word = app.querySelector("#word").value;
      app.querySelectorAll("[data-brand]").forEach((input) => {
        state.brand.colors[+input.dataset.brand] = input.value;
      });
      localStorage.setItem("library-brand", JSON.stringify(state.brand));
      toast("Brand kit saved");
    };
  }

  function go(view, keepFilter) {
    state.view = view;
    state.menu = null;
    if (view === "templates" && !keepFilter) {
      state.filter = "All";
      state.query = "";
    }
    render();
    window.scrollTo(0, 0);
  }

  function openItem(item) {
    if (item === "Visiting card" || item === "Visiting cards") {
      openTemplate("tpl-name-bar");
      return;
    }
    const target = LibraryData.routeFor[item] || item;
    state.menu = null;
    if (["photo", "video", "record", "doc", "sheet", "board", "site", "pages", "qr", "signature", "graph", "colors", "fonts"].includes(target)) {
      state.view = target === "pages" ? "pages" : target;
      if (target === "pdf") state.view = "pages";
      render();
      return;
    }
    if (["product", "business", "education", "help", "school", "library", "brand", "templates"].includes(target)) {
      go(target);
      return;
    }
    const size = LibraryData.sizes.find((entry) => entry.id === target);
    if (!size) return go("templates");
    if (size.kind === "design") {
      if (size.id === "mockup") {
        const tpl = LibraryData.templates.find((item) => item.sizeId === "mockup");
        if (tpl) {
          openTemplate(tpl.id);
          return;
        }
      }
      state.design = LibraryEditor.blank(size, size.name);
      state.view = "design";
      render();
      return;
    }
    state.view = size.kind === "pages" ? "pages" : size.kind === "board" ? "board" : size.kind;
    render();
  }

  function mountGalleries() {
    const pageSize = 16;
    document.querySelectorAll("[data-design-page]").forEach((pageEl) => {
      const kind = pageEl.dataset.designPage;
      const queryInput = document.querySelector(`[data-design-q="${kind}"]`);
      const countEl = document.querySelector(`[data-design-count="${kind}"]`);
      const prev = document.querySelector(`[data-design-prev="${kind}"]`);
      const next = document.querySelector(`[data-design-next="${kind}"]`);
      let query = "";
      let page = 0;
      const totalFor = () => {
        if (kind === "visit") return LibraryCards.count(query);
        if (kind === "wall") return LibraryWall.count({ query, group: "all", sub: "all", use: "all", fav: false });
        if (kind === "model") return LibraryModels.count(query);
        return LibraryDesigns.count(kind, query);
      };
      const designAt = (position) => {
        if (kind === "visit") return LibraryCards.at(LibraryCards.indexAt(query, position));
        if (kind === "wall") return LibraryWall.find("w-" + LibraryWall.indexAt({ query, group: "all", sub: "all", use: "all", fav: false }, position));
        if (kind === "model") return LibraryModels.at(LibraryModels.indexAt(query, position));
        return LibraryDesigns.at(kind, LibraryDesigns.indexAt(kind, query, position));
      };
      const paintPage = () => {
        const total = totalFor() || 0;
        const pages = Math.max(1, Math.ceil(total / pageSize));
        page = Math.min(Math.max(0, page), pages - 1);
        pageEl.innerHTML = "";
        const start = page * pageSize;
        const end = Math.min(total, start + pageSize);
        for (let position = start; position < end; position++) {
          const design = designAt(position);
          if (!design) continue;
          const button = document.createElement("button");
          button.className = kind === "model" ? "t-card house-card" : kind === "digital" ? "t-card planner-card" : "t-card";
          button.type = "button";
          if (kind === "model") {
            let saved = [];
            try { saved = JSON.parse(localStorage.getItem("library-model-favs") || "[]"); } catch (err) { saved = []; }
            const liked = Array.isArray(saved) && saved.includes(design.index);
            button.innerHTML = `<span class="t-frame"><img alt="" src="${design.photo}"><span class="file-badges">${(design.files || []).map((file) => `<span>${file}</span>`).join("")}</span><span class="house-hover">Customize</span></span><span class="t-meta"><span class="t-name"></span><span class="heart${liked ? " on" : ""}" data-heart="1" aria-label="Favorite"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M12 20s-7-4.4-7-9a4 4 0 0 1 7-2 4 4 0 0 1 7 2c0 4.6-7 9-7 9z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg></span></span>`;
            button.querySelector("[data-heart]").addEventListener("click", (event) => {
              event.stopPropagation();
              event.preventDefault();
              const heart = event.currentTarget;
              const on = heart.classList.contains("on");
              let current = [];
              try { current = JSON.parse(localStorage.getItem("library-model-favs") || "[]"); } catch (err) { current = []; }
              const next = Array.isArray(current) ? current.filter((id) => id !== design.index) : [];
              if (!on) next.push(design.index);
              localStorage.setItem("library-model-favs", JSON.stringify(next));
              heart.classList.toggle("on", !on);
            });
          } else if (kind === "digital") {
            button.innerHTML = `<span class="t-frame"><canvas></canvas></span><span class="t-name"></span>`;
          } else {
            button.innerHTML = `<span class="t-frame"><canvas></canvas></span><span class="t-name"></span>`;
          }
          button.querySelector(".t-name").textContent = design.name || design.title || "Design";
          button.addEventListener("click", () => {
            if (kind === "wall") {
              state.wallTpl = design;
              state.wallMode = design.tool || "neon";
              state.view = "walltool";
              state.menu = null;
              render();
              return;
            }
            if (kind === "model") {
              state.modelTpl = design;
              state.view = "modeltool";
              state.menu = null;
              render();
              return;
            }
            const opened = JSON.parse(JSON.stringify(design));
            opened.id = `${kind}-${design.index}`;
            opened.slide = 0;
            opened.kind = "design";
            state.design = opened;
            state.view = "design";
            state.menu = null;
            render();
          });
          pageEl.appendChild(button);
          const canvas = button.querySelector("canvas");
          if (canvas && kind === "wall") void LibraryWall.paint(canvas, design, 480);
          else if (canvas) void LibraryDraw.paint(canvas, design, 480);
        }
        if (countEl) countEl.textContent = total ? `${start + 1}–${end} of ${total}` : "0";
        if (prev) prev.disabled = page <= 0;
        if (next) next.disabled = page >= pages - 1;
      };
      if (prev) prev.addEventListener("click", (event) => {
        event.stopPropagation();
        page -= 1;
        paintPage();
      });
      if (next) next.addEventListener("click", (event) => {
        event.stopPropagation();
        page += 1;
        paintPage();
      });
      if (queryInput) queryInput.addEventListener("input", () => {
        query = queryInput.value;
        page = 0;
        paintPage();
      });
      paintPage();
    });
  }

  function openTemplate(id) {
    const tpl = LibraryData.templates.find((item) => item.id === id);
    state.design = LibraryEditor.fromTemplate(tpl);
    state.view = "design";
    state.menu = null;
    render();
  }

  function openFile(id) {
    const file = state.files.find((item) => item.id === id);
    if (!file) return;
    if (file.kind === "design") {
      state.design = file;
      state.view = "design";
      render();
      return;
    }
    const map = { doc: "doc", sheet: "sheet", board: "board", site: "site", video: "video" };
    state.view = map[file.kind] || "library";
    render();
  }

  document.addEventListener("click", () => {
    if (state.menu) {
      state.menu = null;
      render();
    }
  });

  readSession();
  render();
  loadFiles().then(render).catch(() => {});
})();
