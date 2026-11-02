const LibraryStudio = (() => {
  function uid() {
    return Math.random().toString(36).slice(2, 9);
  }

  function top(title, actions) {
    return `<div class="studio-top"><button class="btn light small" data-act="back">Back</button><strong style="font-family:Fraunces,serif;font-weight:520">${LibraryEditor.escapeHtml(title)}</strong><span class="grow"></span>${actions}</div>`;
  }

  function mountPhoto(root, hooks) {
    const state = { src: "", brightness: 100, contrast: 100, saturate: 100, blur: 0, brush: 28, mode: "adjust" };
    let img = null;
    let base = document.createElement("canvas");
    root.innerHTML = `<div class="studio">${top("Photo editor", `<button class="btn light small" data-act="save">Download PNG</button>`)}
      <div class="studio-body"><aside class="rail">
        <input type="file" id="file" accept="image/*" />
        <div class="tabs" style="margin-top:12px"><button class="on" data-mode="adjust">Adjust</button><button data-mode="erase">Erase</button><button data-mode="knock">Knockout</button></div>
        <div class="field-inline"><span>Light</span><input id="brightness" type="range" min="40" max="180" value="100"></div>
        <div class="field-inline"><span>Contrast</span><input id="contrast" type="range" min="40" max="180" value="100"></div>
        <div class="field-inline"><span>Color</span><input id="saturate" type="range" min="0" max="200" value="100"></div>
        <div class="field-inline"><span>Blur</span><input id="blur" type="range" min="0" max="12" value="0"></div>
        <label>Brush</label><input id="brush" type="range" min="6" max="80" value="28">
        <p class="note">Erase paints away pixels. Knockout samples a color when you click the photo and clears pixels close to it.</p>
        <button class="mini" id="fit">Fit copy</button>
      </aside><div class="studio-canvas"><canvas id="photo"></canvas></div></div></div>`;
    const canvas = root.querySelector("#photo");
    const ctx = canvas.getContext("2d");
    root.querySelector('[data-act="back"]').onclick = hooks.onBack;
    root.querySelectorAll("[data-mode]").forEach((btn) => btn.onclick = () => {
      state.mode = btn.dataset.mode;
      root.querySelectorAll("[data-mode]").forEach((item) => item.classList.toggle("on", item === btn));
    });
    ["brightness", "contrast", "saturate", "blur", "brush"].forEach((key) => {
      root.querySelector("#" + key).oninput = (e) => {
        state[key] = Number(e.target.value);
        if (key !== "brush") redraw();
      };
    });
    root.querySelector("#file").onchange = async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      state.src = await LibraryEditor.readFile(file);
      img = await LibraryDraw.loadImage(state.src);
      base.width = img.width;
      base.height = img.height;
      base.getContext("2d").drawImage(img, 0, 0);
      canvas.width = img.width;
      canvas.height = img.height;
      redraw();
    };
    root.querySelector("#fit").onclick = () => {
      if (!img) return;
      base.getContext("2d").drawImage(img, 0, 0, base.width, base.height);
      redraw();
    };
    root.querySelector('[data-act="save"]').onclick = () => {
      const a = document.createElement("a");
      a.href = canvas.toDataURL("image/png");
      a.download = "photo.png";
      a.click();
    };
    let drawing = false;
    canvas.addEventListener("pointerdown", (e) => {
      if (state.mode === "knock") return knockout(e);
      if (state.mode !== "erase") return;
      drawing = true;
      erase(e);
    });
    canvas.addEventListener("pointermove", (e) => { if (drawing) erase(e); });
    window.addEventListener("pointerup", () => { drawing = false; });
    function erase(e) {
      const rect = canvas.getBoundingClientRect();
      const x = (e.clientX - rect.left) * (canvas.width / rect.width);
      const y = (e.clientY - rect.top) * (canvas.height / rect.height);
      const b = base.getContext("2d");
      b.save();
      b.globalCompositeOperation = "destination-out";
      b.beginPath();
      b.arc(x, y, state.brush, 0, Math.PI * 2);
      b.fill();
      b.restore();
      redraw();
    }
    function knockout(e) {
      const rect = canvas.getBoundingClientRect();
      const x = Math.floor((e.clientX - rect.left) * (canvas.width / rect.width));
      const y = Math.floor((e.clientY - rect.top) * (canvas.height / rect.height));
      const bctx = base.getContext("2d");
      const data = bctx.getImageData(0, 0, base.width, base.height);
      const i = (y * base.width + x) * 4;
      const [tr, tg, tb] = [data.data[i], data.data[i + 1], data.data[i + 2]];
      for (let p = 0; p < data.data.length; p += 4) {
        const dist = Math.abs(data.data[p] - tr) + Math.abs(data.data[p + 1] - tg) + Math.abs(data.data[p + 2] - tb);
        if (dist < 70) data.data[p + 3] = 0;
      }
      bctx.putImageData(data, 0, 0);
      redraw();
    }
    function redraw() {
      if (!img) {
        canvas.width = 960;
        canvas.height = 600;
        ctx.fillStyle = "#fffdf8";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = "#4a433b";
        ctx.font = "500 28px Outfit, sans-serif";
        ctx.fillText("Upload a photo to begin", 60, 80);
        return;
      }
      canvas.width = base.width;
      canvas.height = base.height;
      ctx.filter = `brightness(${state.brightness}%) contrast(${state.contrast}%) saturate(${state.saturate}%) blur(${state.blur}px)`;
      ctx.drawImage(base, 0, 0);
      ctx.filter = "none";
    }
    redraw();
  }

  function mountVideo(root, hooks, record) {
    const state = { start: 0, end: 0, url: "" };
    root.innerHTML = `<div class="studio">${top(record ? "Camera recorder" : "Video editor", `<button class="btn small" data-act="export">Export selection</button>`)}
      <div class="studio-body"><aside class="rail">
        ${record ? `<button class="btn small" id="rec">Record</button><button class="mini" id="stop">Stop</button><p class="note">Recording uses your camera and saves a WebM clip in this browser.</p>` : `<input type="file" id="file" accept="video/*" />
        <label>In</label><input id="in" type="range" min="0" max="0" value="0" step="0.1">
        <label>Out</label><input id="out" type="range" min="0" max="0" value="0" step="0.1">
        <button class="mini" id="play">Play selection</button>
        <p class="note">Export writes the selected span as WebM. Browsers do not encode MP4 here.</p>`}
      </aside><div class="studio-canvas"><video class="preview" id="vid" controls playsinline></video></div></div></div>`;
    root.querySelector('[data-act="back"]').onclick = () => {
      if (state.url) URL.revokeObjectURL(state.url);
      hooks.onBack();
    };
    const video = root.querySelector("#vid");
    if (record) {
      let recorder;
      let chunks = [];
      root.querySelector("#rec").onclick = async () => {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        video.srcObject = stream;
        video.play();
        chunks = [];
        recorder = new MediaRecorder(stream);
        recorder.ondataavailable = (e) => chunks.push(e.data);
        recorder.onstop = () => {
          stream.getTracks().forEach((track) => track.stop());
          const blob = new Blob(chunks, { type: recorder.mimeType || "video/webm" });
          state.url = URL.createObjectURL(blob);
          video.srcObject = null;
          video.src = state.url;
          hooks.onSave({ id: uid(), kind: "video", name: "Recording", blob, updated: Date.now() });
        };
        recorder.start();
      };
      root.querySelector("#stop").onclick = () => recorder && recorder.stop();
      return;
    }
    root.querySelector("#file").onchange = (e) => {
      const file = e.target.files[0];
      if (!file) return;
      if (state.url) URL.revokeObjectURL(state.url);
      state.url = URL.createObjectURL(file);
      video.src = state.url;
      video.onloadedmetadata = () => {
        state.end = video.duration;
        ["in", "out"].forEach((id) => {
          const input = root.querySelector("#" + id);
          input.max = String(video.duration);
        });
        root.querySelector("#out").value = String(video.duration);
      };
    };
    root.querySelector("#in").oninput = (e) => { state.start = Number(e.target.value); video.currentTime = state.start; };
    root.querySelector("#out").oninput = (e) => { state.end = Number(e.target.value); };
    root.querySelector("#play").onclick = () => {
      video.currentTime = state.start;
      video.play();
      const stop = () => {
        if (video.currentTime >= state.end) {
          video.pause();
          video.removeEventListener("timeupdate", stop);
        }
      };
      video.addEventListener("timeupdate", stop);
    };
    root.querySelector('[data-act="export"]').onclick = async () => {
      if (!state.url) return;
      const canvas = document.createElement("canvas");
      canvas.width = video.videoWidth || 1280;
      canvas.height = video.videoHeight || 720;
      const ctx = canvas.getContext("2d");
      const stream = canvas.captureStream(30);
      const recorder = new MediaRecorder(stream);
      const chunks = [];
      recorder.ondataavailable = (e) => chunks.push(e.data);
      const done = new Promise((resolve) => { recorder.onstop = resolve; });
      video.currentTime = state.start;
      await video.play();
      recorder.start();
      const timer = setInterval(() => {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        if (video.currentTime >= state.end || video.paused) {
          clearInterval(timer);
          video.pause();
          recorder.stop();
        }
      }, 33);
      await done;
      const blob = new Blob(chunks, { type: "video/webm" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "clip.webm";
      a.click();
    };
  }

  function mountDoc(root, hooks) {
    const doc = hooks.draft || { id: uid(), kind: "doc", name: "Untitled doc", title: "Untitled", body: "Start writing.", font: "Georgia" };
    root.innerHTML = `<div class="studio">${top("Doc", `<select id="font"><option>Georgia</option><option>Segoe UI</option><option>Courier New</option></select><button class="btn light small" data-act="print">Print</button><button class="btn small" data-act="save">Save</button>`)}
      <div class="doc-page" style="font-family:${doc.font}"><h2 class="doc-title" contenteditable="true">${LibraryEditor.escapeHtml(doc.title)}</h2><div class="doc-body" contenteditable="true">${LibraryEditor.escapeHtml(doc.body)}</div></div></div>`;
    const page = root.querySelector(".doc-page");
    root.querySelector("#font").value = doc.font;
    root.querySelector("#font").onchange = (e) => { doc.font = e.target.value; page.style.fontFamily = doc.font; };
    root.querySelector('[data-act="back"]').onclick = hooks.onBack;
    root.querySelector('[data-act="print"]').onclick = () => window.print();
    root.querySelector('[data-act="save"]').onclick = () => {
      doc.title = root.querySelector(".doc-title").textContent;
      doc.body = root.querySelector(".doc-body").innerText;
      doc.name = doc.title;
      hooks.onSave(doc);
    };
  }

  function mountSheet(root, hooks) {
    const cols = 10;
    const rows = 24;
    const sheet = hooks.draft || { id: uid(), kind: "sheet", name: "Untitled sheet", cells: Array.from({ length: rows }, () => Array(cols).fill("")) };
    root.innerHTML = `<div class="studio">${top("Sheet", `<button class="btn light small" data-act="csv">Download CSV</button><button class="btn small" data-act="save">Save</button>`)}
      <div class="sheet-wrap"><table class="sheet"><thead><tr><th></th>${Array.from({ length: cols }, (_, i) => `<th>${String.fromCharCode(65 + i)}</th>`).join("")}</tr></thead><tbody>
      ${sheet.cells.map((row, r) => `<tr><th>${r + 1}</th>${row.map((cell, c) => `<td><input data-r="${r}" data-c="${c}" value="${LibraryEditor.escapeHtml(cell)}" title="${LibraryEditor.escapeHtml(display(sheet, r, c))}" /></td>`).join("")}</tr>`).join("")}
      </tbody></table><p class="note" style="padding:8px">Type =SUM(A1:A4) in a cell to add a vertical range.</p></div></div>`;
    root.querySelector('[data-act="back"]').onclick = hooks.onBack;
    root.querySelectorAll("input[data-r]").forEach((input) => input.onchange = () => {
      sheet.cells[+input.dataset.r][+input.dataset.c] = input.value;
      root.querySelectorAll("input[data-r]").forEach((node) => {
        node.title = display(sheet, +node.dataset.r, +node.dataset.c);
      });
    });
    root.querySelector('[data-act="save"]').onclick = () => hooks.onSave(sheet);
    root.querySelector('[data-act="csv"]').onclick = () => {
      const csv = sheet.cells.map((row) => row.map((cell, c) => {
        const r = sheet.cells.indexOf(row);
        return `"${String(display(sheet, r, c)).replace(/"/g, '""')}"`;
      }).join(",")).join("\n");
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
      a.download = "sheet.csv";
      a.click();
    };
  }

  function display(sheet, r, c) {
    const raw = sheet.cells[r][c] || "";
    const match = /^=SUM\(([A-Z])(\d+):\1(\d+)\)$/i.exec(raw.trim());
    if (!match) return raw;
    const col = match[1].toUpperCase().charCodeAt(0) - 65;
    let total = 0;
    for (let i = +match[2] - 1; i <= +match[3] - 1; i++) total += Number(sheet.cells[i]?.[col]) || 0;
    return String(total);
  }

  function mountBoard(root, hooks) {
    const board = hooks.draft || { id: uid(), kind: "board", name: "Whiteboard", strokes: [] };
    root.innerHTML = `<div class="studio">${top("Whiteboard", `<input id="pen" type="color" value="#221e1a"><input id="size" type="range" min="2" max="28" value="4"><button class="mini" data-tool="pen">Pen</button><button class="mini" data-tool="erase">Eraser</button><button class="btn light small" data-act="png">Download</button><button class="btn small" data-act="save">Save</button>`)}
      <div class="studio-canvas"><canvas class="board-canvas" id="board" width="1400" height="800"></canvas></div></div>`;
    const canvas = root.querySelector("#board");
    const ctx = canvas.getContext("2d");
    let tool = "pen";
    let drawing = null;
    function redraw() {
      ctx.fillStyle = "#fffdf8";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      board.strokes.forEach((stroke) => {
        ctx.strokeStyle = stroke.erase ? "#fffdf8" : stroke.color;
        ctx.lineWidth = stroke.size;
        ctx.lineCap = "round";
        ctx.beginPath();
        stroke.points.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
        ctx.stroke();
      });
    }
    function pos(e) {
      const rect = canvas.getBoundingClientRect();
      return { x: (e.clientX - rect.left) * (canvas.width / rect.width), y: (e.clientY - rect.top) * (canvas.height / rect.height) };
    }
    canvas.onpointerdown = (e) => {
      drawing = { color: root.querySelector("#pen").value, size: Number(root.querySelector("#size").value) * (tool === "erase" ? 3 : 1), erase: tool === "erase", points: [pos(e)] };
      board.strokes.push(drawing);
    };
    canvas.onpointermove = (e) => { if (!drawing) return; drawing.points.push(pos(e)); redraw(); };
    window.addEventListener("pointerup", () => { drawing = null; });
    root.querySelectorAll("[data-tool]").forEach((btn) => btn.onclick = () => { tool = btn.dataset.tool; });
    root.querySelector('[data-act="back"]').onclick = hooks.onBack;
    root.querySelector('[data-act="save"]').onclick = () => hooks.onSave(board);
    root.querySelector('[data-act="png"]').onclick = () => {
      const a = document.createElement("a");
      a.href = canvas.toDataURL("image/png");
      a.download = "board.png";
      a.click();
    };
    redraw();
  }

  function mountSite(root, hooks) {
    const site = hooks.draft || {
      id: uid(), kind: "site", name: "Untitled site",
      hero: "A room for the work",
      lede: "Tell visitors what this place is for.",
      body: "Hours, address, and a short note belong here.",
      close: "Come by this week."
    };
    function preview() {
      return `<section class="site-hero" contenteditable="true" id="s-hero">${LibraryEditor.escapeHtml(site.hero)}</section>
        <section class="site-block"><p contenteditable="true" id="s-lede">${LibraryEditor.escapeHtml(site.lede)}</p><p contenteditable="true" id="s-body">${LibraryEditor.escapeHtml(site.body)}</p></section>
        <section class="site-block" style="background:#221e1a;color:#f3ecdf"><strong contenteditable="true" id="s-close">${LibraryEditor.escapeHtml(site.close)}</strong></section>`;
    }
    root.innerHTML = `<div class="studio">${top("Website", `<button class="btn light small" data-act="html">Download HTML</button><button class="btn small" data-act="save">Save</button>`)}
      <div class="site-preview">${preview()}</div></div>`;
    root.querySelector('[data-act="back"]').onclick = hooks.onBack;
    function read() {
      site.hero = root.querySelector("#s-hero").textContent;
      site.lede = root.querySelector("#s-lede").textContent;
      site.body = root.querySelector("#s-body").textContent;
      site.close = root.querySelector("#s-close").textContent;
      site.name = site.hero;
    }
    root.querySelector('[data-act="save"]').onclick = () => { read(); hooks.onSave(site); };
    root.querySelector('[data-act="html"]').onclick = () => {
      read();
      const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${site.hero}</title><style>body{margin:0;font-family:Georgia,serif;color:#221e1a} .hero{background:#1d645d;color:#fff;padding:64px 40px;font-size:48px} .pad{padding:28px 40px;font-size:20px;line-height:1.5} .end{background:#221e1a;color:#f3ecdf}</style></head><body><div class="hero">${site.hero}</div><div class="pad"><p>${site.lede}</p><p>${site.body}</p></div><div class="pad end">${site.close}</div></body></html>`;
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([html], { type: "text/html" }));
      a.download = "page.html";
      a.click();
    };
  }

  function mountPages(root, hooks) {
    const pages = [];
    root.innerHTML = `<div class="studio">${top("Printable pages", `<button class="btn light small" data-act="print">Print / Save as PDF</button>`)}
      <div class="studio-body"><aside class="rail"><input id="file" type="file" accept="image/*" multiple><label>Caption</label><input id="cap" type="text" placeholder="Optional caption"><p class="note">Add images, then use the browser print dialog and choose Save as PDF.</p></aside>
      <div id="pages" class="studio-canvas" style="display:block"></div></div></div>`;
    root.querySelector('[data-act="back"]').onclick = hooks.onBack;
    root.querySelector("#file").onchange = async (e) => {
      for (const file of e.target.files) pages.push(await LibraryEditor.readFile(file));
      draw();
    };
    root.querySelector("#cap").oninput = draw;
    root.querySelector('[data-act="print"]').onclick = () => window.print();
    function draw() {
      const cap = root.querySelector("#cap").value;
      root.querySelector("#pages").innerHTML = pages.map((src) => `<div class="doc-page"><img alt="" src="${src}" style="width:100%"><p>${LibraryEditor.escapeHtml(cap)}</p></div>`).join("") || `<div class="empty">Add page images</div>`;
    }
  }

  function mountTool(root, hooks, tool) {
    const back = `<button class="btn light small" data-act="back">Back</button>`;
    if (tool === "qr") {
      root.innerHTML = `<div class="page"><div class="row">${back}<h1 style="font-size:48px;margin:0">QR code</h1></div><div class="tool-grid"><div class="panel"><label>Text or link</label><input id="q" type="text" value="https://library.local"><button class="btn small" id="make" style="margin-top:12px">Make code</button><p class="note">This draws a standard code on the page. It does not use a model.</p></div><canvas id="qr-canvas"></canvas></div></div>`;
      const go = () => LibraryQR.draw(root.querySelector("#qr-canvas"), root.querySelector("#q").value);
      root.querySelector("#make").onclick = go;
      go();
    } else if (tool === "signature") {
      root.innerHTML = `<div class="page"><div class="row">${back}<h1 style="font-size:48px;margin:0">Signature</h1></div><div class="tool-grid"><div class="panel"><input id="ink" type="color" value="#221e1a"><button class="mini" id="clear">Clear</button><button class="btn small" id="save">Download</button></div><canvas id="sig-canvas" width="900" height="320"></canvas></div></div>`;
      const canvas = root.querySelector("#sig-canvas");
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      let drawing = false;
      const pos = (e) => {
        const r = canvas.getBoundingClientRect();
        return { x: (e.clientX - r.left) * (canvas.width / r.width), y: (e.clientY - r.top) * (canvas.height / r.height) };
      };
      canvas.onpointerdown = (e) => { drawing = true; const p = pos(e); ctx.beginPath(); ctx.moveTo(p.x, p.y); };
      canvas.onpointermove = (e) => {
        if (!drawing) return;
        const p = pos(e);
        ctx.strokeStyle = root.querySelector("#ink").value;
        ctx.lineWidth = 2.5;
        ctx.lineCap = "round";
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
      };
      window.addEventListener("pointerup", () => { drawing = false; });
      root.querySelector("#clear").onclick = () => ctx.fillRect(0, 0, canvas.width, canvas.height);
      root.querySelector("#save").onclick = () => {
        const a = document.createElement("a");
        a.href = canvas.toDataURL("image/png");
        a.download = "signature.png";
        a.click();
      };
    } else if (tool === "graph") {
      root.innerHTML = `<div class="page"><div class="row">${back}<h1 style="font-size:48px;margin:0">Graph maker</h1></div><div class="tool-grid"><div class="panel"><label>Labels and values</label><textarea id="data">Mon, 4\nTue, 7\nWed, 5\nThu, 9</textarea><label>Type</label><select id="type"><option>bar</option><option>line</option><option>pie</option></select><button class="btn small" id="draw" style="margin-top:12px">Draw</button><button class="mini" id="dl">Download</button></div><canvas id="graph-canvas" width="800" height="460"></canvas></div></div>`;
      const canvas = root.querySelector("#graph-canvas");
      const draw = () => {
        const rows = root.querySelector("#data").value.split("\n").map((line) => line.split(",")).filter((p) => p.length >= 2);
        const labels = rows.map((r) => r[0].trim());
        const values = rows.map((r) => Number(r[1]) || 0);
        const ctx = canvas.getContext("2d");
        ctx.fillStyle = "#fffdf8";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        const type = root.querySelector("#type").value;
        const max = Math.max(...values, 1);
        if (type === "pie") {
          const sum = values.reduce((a, b) => a + b, 0) || 1;
          let angle = -Math.PI / 2;
          const colors = ["#1d645d", "#c24b2a", "#c8922a", "#221e1a", "#8a8174", "#d9d0c2"];
          values.forEach((value, i) => {
            const slice = (value / sum) * Math.PI * 2;
            ctx.beginPath();
            ctx.moveTo(280, 230);
            ctx.arc(280, 230, 160, angle, angle + slice);
            ctx.fillStyle = colors[i % colors.length];
            ctx.fill();
            angle += slice;
          });
          labels.forEach((label, i) => {
            ctx.fillStyle = colors[i % colors.length];
            ctx.fillRect(500, 80 + i * 32, 16, 16);
            ctx.fillStyle = "#221e1a";
            ctx.font = "16px Outfit, sans-serif";
            ctx.fillText(label, 526, 94 + i * 32);
          });
        } else {
          const gap = 560 / values.length;
          ctx.strokeStyle = "#d9d0c2";
          ctx.beginPath();
          ctx.moveTo(70, 40);
          ctx.lineTo(70, 380);
          ctx.lineTo(740, 380);
          ctx.stroke();
          values.forEach((value, i) => {
            const h = (value / max) * 300;
            const x = 90 + i * gap;
            if (type === "bar") {
              ctx.fillStyle = "#1d645d";
              ctx.fillRect(x, 380 - h, Math.min(48, gap - 16), h);
            }
            ctx.fillStyle = "#221e1a";
            ctx.font = "14px Outfit, sans-serif";
            ctx.fillText(labels[i], x, 404);
          });
          if (type === "line") {
            ctx.beginPath();
            ctx.strokeStyle = "#c24b2a";
            ctx.lineWidth = 3;
            values.forEach((value, i) => {
              const h = (value / max) * 300;
              const x = 100 + i * gap;
              if (i) ctx.lineTo(x, 380 - h);
              else ctx.moveTo(x, 380 - h);
            });
            ctx.stroke();
          }
        }
      };
      root.querySelector("#draw").onclick = draw;
      root.querySelector("#dl").onclick = () => {
        const a = document.createElement("a");
        a.href = canvas.toDataURL("image/png");
        a.download = "graph.png";
        a.click();
      };
      draw();
    } else if (tool === "colors") {
      root.innerHTML = `<div class="page"><div class="row">${back}<h1 style="font-size:48px;margin:0">Color wheel</h1></div><div class="tool-grid"><div class="panel"><label>Hex</label><input id="hex" type="text" value="#1d645d"><div id="sw" class="swatches" style="margin-top:12px"></div><p class="note">Complement, analogs, and a triad come from the hue you pick.</p></div><canvas id="wheel-canvas" width="360" height="360"></canvas></div></div>`;
      const canvas = root.querySelector("#wheel-canvas");
      const ctx = canvas.getContext("2d");
      const radius = 160;
      for (let a = 0; a < 360; a++) {
        const start = (a - 1) * Math.PI / 180;
        const end = a * Math.PI / 180;
        ctx.beginPath();
        ctx.moveTo(180, 180);
        ctx.arc(180, 180, radius, start, end);
        ctx.fillStyle = `hsl(${a} 70% 45%)`;
        ctx.fill();
      }
      ctx.beginPath();
      ctx.arc(180, 180, 70, 0, Math.PI * 2);
      ctx.fillStyle = "#fffdf8";
      ctx.fill();
      const paint = (hex) => {
        const hsl = hexToHsl(hex);
        const set = [hsl[0], (hsl[0] + 30) % 360, (hsl[0] + 180) % 360, (hsl[0] + 150) % 360, (hsl[0] + 210) % 360];
        root.querySelector("#sw").innerHTML = set.map((h) => `<button class="swatch" style="background:hsl(${h} 70% 45%)" title="hsl(${h} 70% 45%)"></button>`).join("");
      };
      canvas.onclick = (e) => {
        const r = canvas.getBoundingClientRect();
        const x = ((e.clientX - r.left) * (canvas.width / r.width)) - 180;
        const y = ((e.clientY - r.top) * (canvas.height / r.height)) - 180;
        let angle = Math.atan2(y, x) * 180 / Math.PI;
        if (angle < 0) angle += 360;
        const hex = hslToHex(angle, 70, 45);
        root.querySelector("#hex").value = hex;
        paint(hex);
      };
      root.querySelector("#hex").onchange = (e) => paint(e.target.value);
      paint("#1d645d");
    } else if (tool === "fonts") {
      root.innerHTML = `<div class="page"><div class="row">${back}<h1 style="font-size:48px;margin:0">Font pairing</h1></div><div class="grid">${LibraryData.pairs.map((pair) => `<article class="panel"><div class="note">${pair[2]}</div><div style="font-family:${pair[0]};font-size:40px;font-family:${pair[0]}">${pair[0]}</div><div style="font-family:${pair[1]};font-size:20px;margin-top:8px">Body set in ${pair[1]}. The quick brown fox keeps the shelf in order.</div></article>`).join("")}</div></div>`;
    }
    const backBtn = root.querySelector('[data-act="back"]');
    if (backBtn) backBtn.onclick = hooks.onBack;
  }

  function hexToHsl(hex) {
    const h = hex.replace("#", "");
    if (h.length !== 6) return [170, 70, 45];
    const r = parseInt(h.slice(0, 2), 16) / 255;
    const g = parseInt(h.slice(2, 4), 16) / 255;
    const b = parseInt(h.slice(4, 6), 16) / 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    let hue = 0;
    if (max !== min) {
      const d = max - min;
      hue = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
      hue = Math.round(hue * 60);
      if (hue < 0) hue += 360;
    }
    return [hue, 70, 45];
  }

  function hslToHex(h, s, l) {
    s /= 100; l /= 100;
    const k = (n) => (n + h / 30) % 12;
    const a = s * Math.min(l, 1 - l);
    const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
    const to = (v) => Math.round(v * 255).toString(16).padStart(2, "0");
    return `#${to(f(0))}${to(f(8))}${to(f(4))}`;
  }

  return { mountPhoto, mountVideo, mountDoc, mountSheet, mountBoard, mountSite, mountPages, mountTool };
})();
