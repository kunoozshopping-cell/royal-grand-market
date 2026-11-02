const LibraryData = (() => {
  const sizes = [
    { id: "presentation", name: "Presentation", w: 1280, h: 720, kind: "design" },
    { id: "social-post", name: "Social post", w: 1080, h: 1080, kind: "design" },
    { id: "story", name: "Story", w: 1080, h: 1920, kind: "design" },
    { id: "facebook", name: "Facebook post", w: 1200, h: 630, kind: "design" },
    { id: "thumbnail", name: "Video thumbnail", w: 1280, h: 720, kind: "design" },
    { id: "card", name: "Business card", w: 1050, h: 600, kind: "design" },
    { id: "flyer", name: "Flyer", w: 800, h: 1120, kind: "design" },
    { id: "poster", name: "Poster", w: 800, h: 1200, kind: "design" },
    { id: "certificate", name: "Certificate", w: 1400, h: 980, kind: "design" },
    { id: "invitation", name: "Invitation", w: 900, h: 1200, kind: "design" },
    { id: "thankyou", name: "Thank you card", w: 1000, h: 700, kind: "design" },
    { id: "resume", name: "Resume", w: 800, h: 1100, kind: "design" },
    { id: "brochure", name: "Brochure", w: 1400, h: 800, kind: "design" },
    { id: "tshirt", name: "T-shirt", w: 1000, h: 1200, kind: "design" },
    { id: "mug", name: "Mug", w: 1400, h: 700, kind: "design" },
    { id: "sticker", name: "Sticker", w: 800, h: 800, kind: "design" },
    { id: "hoodie", name: "Hoodie", w: 1000, h: 1200, kind: "design" },
    { id: "label", name: "Label", w: 900, h: 480, kind: "design" },
    { id: "logo", name: "Logo", w: 800, h: 800, kind: "design" },
    { id: "collage", name: "Photo collage", w: 1200, h: 800, kind: "design" },
    { id: "mockup", name: "Mockup", w: 1200, h: 800, kind: "design" },
    { id: "website", name: "Website", w: 1100, h: 760, kind: "site" },
    { id: "doc", name: "Doc", w: 816, h: 1056, kind: "doc" },
    { id: "sheet", name: "Sheet", w: 1100, h: 720, kind: "sheet" },
    { id: "whiteboard", name: "Whiteboard", w: 1400, h: 800, kind: "board" },
    { id: "photo", name: "Photo", w: 1200, h: 800, kind: "photo" },
    { id: "video", name: "Video", w: 1280, h: 720, kind: "video" },
    { id: "digital", name: "Digital page", w: 1400, h: 1800, kind: "design" },
    { id: "pdf", name: "Printable pages", w: 800, h: 1040, kind: "pages" }
  ];

  let n = 1;
  const id = () => "e" + n++;
  const text = (x, y, w, h, value, extra) => ({
    id: id(), type: "text", x, y, w, h, text: value, size: 42, font: "Georgia",
    color: "#221e1a", align: "left", bold: false, opacity: 1, ...extra
  });
  const rect = (x, y, w, h, fill, extra) => ({
    id: id(), type: "rect", x, y, w, h, fill, radius: 0, opacity: 1, ...extra
  });
  const ellipse = (x, y, w, h, fill) => ({
    id: id(), type: "ellipse", x, y, w, h, fill, opacity: 1
  });
  const star = (x, y, w, h, fill) => ({
    id: id(), type: "star", x, y, w, h, fill, opacity: 1
  });
  const slot = (x, y, w, h) => ({
    id: id(), type: "slot", x, y, w, h, fill: "#efe7da", radius: 18, opacity: 1, label: "Add photo"
  });
  const qr = (x, y, size, value) => ({
    id: id(), type: "qr", x, y, w: size, h: size, text: value, role: "qr", opacity: 1
  });

  function design(name, sizeId, category, bg, elements, pattern) {
    const size = sizes.find((s) => s.id === sizeId);
    return {
      id: "tpl-" + name.toLowerCase().replace(/\s+/g, "-"),
      name,
      category,
      kind: "design",
      w: size.w,
      h: size.h,
      sizeId,
      bg,
      slides: [{ bg, elements, pattern: pattern || "" }]
    };
  }

  const templates = [
    design("Studio talk", "presentation", "Presentations", "#f7f1e6", [
      rect(0, 0, 18, 720, "#c24b2a"),
      text(70, 180, 760, 220, "The reading room", { size: 78, font: "Georgia" }),
      text(70, 420, 640, 80, "A presentation template with room to breathe.", { size: 28, color: "#4a433b" })
    ]),
    design("Night slides", "presentation", "Presentations", "#221e1a", [
      rect(860, 0, 420, 720, "#1d645d"),
      text(70, 220, 740, 180, "Chapter one", { size: 84, color: "#f3ecdf" }),
      text(70, 430, 500, 70, "Notes, quotes, and still frames.", { size: 26, color: "#d9d0c2" })
    ]),
    design("Market square", "social-post", "Social", "#1d645d", [
      text(70, 250, 940, 220, "OPEN LATE", { size: 110, color: "#f6f1e7", align: "center", font: "Georgia" }),
      text(160, 500, 760, 80, "Friday reading hour · 7pm", { size: 32, color: "#f6f1e7", align: "center" })
    ]),
    design("Story cover", "story", "Social", "#c24b2a", [
      text(70, 620, 940, 280, "New on the shelf", { size: 92, color: "#fff8f4", align: "left" }),
      text(70, 940, 800, 90, "Swipe through this week’s picks.", { size: 32, color: "#ffe8df" })
    ]),
    design("Wide announcement", "facebook", "Social", "#fffdf8", [
      rect(0, 0, 16, 630, "#c8922a"),
      text(60, 180, 900, 160, "Community hours", { size: 72 }),
      text(60, 360, 700, 70, "Tue–Sat · 9 to 6", { size: 32, color: "#4a433b" })
    ]),
    design("Thumbnail", "thumbnail", "Video", "#221e1a", [
      rect(0, 470, 1280, 250, "#c24b2a"),
      text(48, 150, 900, 220, "How to bind a book", { size: 70, color: "#f3ecdf" }),
      text(48, 530, 700, 90, "12 minute workshop", { size: 36, color: "#fff8f4" })
    ]),
    design("Letterpress card", "card", "Print", "#f7f1e6", [
      text(48, 150, 600, 90, "Amina Shah", { size: 48 }),
      text(48, 250, 500, 60, "Printer & binder", { size: 24, color: "#4a433b" }),
      text(48, 430, 500, 50, "studio@library.local", { size: 22, color: "#1d645d" })
    ]),
    design("Saturday flyer", "flyer", "Print", "#fffdf8", [
      rect(0, 0, 800, 280, "#1d645d"),
      text(40, 70, 720, 150, "Book fair", { size: 84, color: "#f6f1e7" }),
      text(48, 360, 700, 200, "Handmade covers, readings, and paper stalls on the courtyard lawn.", { size: 32, color: "#221e1a" }),
      text(48, 920, 500, 70, "Gate opens at 10", { size: 28, color: "#c24b2a" })
    ]),
    design("Exhibition poster", "poster", "Print", "#221e1a", [
      text(50, 160, 700, 280, "Paper & pigment", { size: 78, color: "#f3ecdf" }),
      rect(50, 500, 180, 12, "#c8922a"),
      text(50, 560, 680, 220, "A month of prints from the local press.", { size: 32, color: "#d9d0c2" })
    ]),
    design("Dinner invitation", "invitation", "Print", "#f6efe4", [
      text(80, 220, 740, 80, "You are invited", { size: 28, align: "center", color: "#1d645d" }),
      text(80, 340, 740, 180, "Harvest supper", { size: 72, align: "center" }),
      text(120, 620, 660, 140, "Saturday · the long table · bring a chair if you can", { size: 26, align: "center", color: "#4a433b" })
    ]),
    design("Tri-fold brochure", "brochure", "Print", "#fffdf8", [
      rect(0, 0, 460, 800, "#1d645d"),
      text(36, 80, 390, 180, "Visit", { size: 72, color: "#f6f1e7" }),
      text(500, 80, 840, 100, "Three rooms. One library.", { size: 40 }),
      text(500, 220, 820, 180, "Reading room, print shop, and the quiet loft upstairs.", { size: 26, color: "#4a433b" })
    ]),
    design("Shirt graphic", "tshirt", "Print", "#f4efe6", [
      text(80, 420, 840, 180, "QUIET\nPLEASE", { size: 92, align: "center" })
    ]),
    design("Mug wrap", "mug", "Print", "#1d645d", [
      text(80, 250, 1240, 160, "Slow mornings", { size: 84, color: "#f6f1e7", align: "center" })
    ]),
    design("Round sticker", "sticker", "Print", "#c8922a", [
      text(70, 300, 660, 160, "ON LOAN", { size: 84, color: "#221e1a", align: "center" })
    ]),
    design("Hoodie back", "hoodie", "Print", "#221e1a", [
      text(80, 360, 840, 240, "NIGHT\nSTACK", { size: 100, color: "#f3ecdf", align: "center" })
    ]),
    design("Shelf label", "label", "Print", "#fffdf8", [
      rect(0, 0, 14, 480, "#c24b2a"),
      text(40, 160, 800, 120, "Poetry · A–F", { size: 54 })
    ]),
    design("Mark", "logo", "Logos", "#fffdf8", [
      rect(300, 180, 200, 200, "#221e1a", { radius: 28 }),
      text(80, 430, 640, 140, "LIBRARY", { size: 64, align: "center" })
    ]),
    design("Two-up collage", "collage", "Photos", "#e7dece", [
      slot(30, 30, 560, 740),
      slot(610, 30, 560, 740)
    ]),
    design("Three frames", "collage", "Photos", "#fffdf8", [
      slot(24, 24, 760, 752),
      slot(808, 24, 368, 360),
      slot(808, 408, 368, 368)
    ]),
    design("Desk mockup", "mockup", "Photos", "#d9cfc0", [
      rect(180, 80, 840, 520, "#221e1a", { radius: 28 }),
      slot(210, 110, 780, 430),
      rect(520, 600, 160, 16, "#4a433b", { radius: 8 })
    ]),
    design("Draw sheet", "logo", "Photos", "#fffdf8", [
      text(40, 30, 400, 50, "Sketch", { size: 22, color: "#4a433b" })
    ]),
    design("Thank you", "thankyou", "Cards", "#fbf6ef", [
      rect(0, 0, 28, 700, "#8b3dff"),
      ellipse(760, -40, 280, 280, "#f3e8ff"),
      star(820, 80, 90, 90, "#f5a524"),
      text(70, 180, 760, 140, "Thank you", { size: 84, align: "left" }),
      text(70, 340, 700, 80, "for being here", { size: 32, color: "#5c6470" }),
      text(70, 520, 600, 50, "With love", { size: 22, color: "#8b3dff" })
    ]),
    design("Wedding day", "invitation", "Cards", "#f8f1f6", [
      rect(48, 48, 804, 1104, "#ffffff", { radius: 8 }),
      rect(70, 70, 760, 4, "#c4a574"),
      rect(70, 1126, 760, 4, "#c4a574"),
      text(100, 160, 700, 40, "TOGETHER WITH THEIR FAMILIES", { size: 16, align: "center", color: "#8a7355" }),
      text(90, 280, 720, 180, "Amina & Omar", { size: 64, align: "center" }),
      text(140, 500, 620, 70, "request the pleasure of your company", { size: 22, align: "center", color: "#5c6470" }),
      text(140, 680, 620, 90, "Saturday  18  June", { size: 36, align: "center" }),
      text(160, 820, 580, 80, "The garden hall  ·  6 in the evening", { size: 22, align: "center", color: "#5c6470" })
    ]),
    design("Grocery store", "social-post", "Social", "#ffffff", [
      rect(0, 0, 1080, 420, "#128a3e"),
      rect(0, 860, 1080, 220, "#128a3e"),
      text(60, 120, 700, 220, "GROCERY\nSTORE", { size: 78, color: "#ffffff", bold: true }),
      text(60, 360, 520, 40, "All you need, one grocery store.", { size: 22, color: "#e8ffe8" }),
      rect(60, 470, 280, 64, "#f5c518", { radius: 32 }),
      text(60, 478, 280, 50, "ORDER NOW", { size: 22, align: "center", bold: true }),
      text(60, 620, 420, 40, "Fresh produce", { size: 26, color: "#128a3e" }),
      text(60, 680, 420, 40, "Pantry staples", { size: 26, color: "#128a3e" }),
      text(60, 740, 420, 40, "Friendly service", { size: 26, color: "#128a3e" }),
      ellipse(760, 80, 180, 180, "#19a34a"),
      text(780, 140, 140, 70, "FREE\nDELIVERY", { size: 22, align: "center", color: "#ffffff", bold: true })
    ]),
    design("Business plan", "presentation", "Presentations", "#1d4ed8", [
      text(80, 180, 900, 80, "STUDIO", { size: 22, color: "#dbeafe" }),
      text(80, 250, 980, 180, "Business\nplan", { size: 84, color: "#ffffff", bold: true }),
      text(80, 560, 500, 40, "2026", { size: 28, color: "#bfdbfe" })
    ]),
    design("Simple resume", "resume", "Docs", "#ffffff", [
      rect(0, 0, 260, 1100, "#1e293b"),
      text(36, 80, 200, 80, "Your\nname", { size: 32, color: "#ffffff", bold: true }),
      text(36, 280, 190, 40, "Role", { size: 16, color: "#cbd5e1" }),
      text(300, 70, 460, 50, "Experience", { size: 28, bold: true }),
      text(300, 140, 450, 120, "Add the places you have worked and what you did there.", { size: 18, color: "#334155" }),
      text(300, 300, 460, 50, "Education", { size: 28, bold: true }),
      text(300, 370, 450, 80, "School, year, and a short line.", { size: 18, color: "#334155" })
    ]),
    design("Evening menu", "flyer", "Print", "#fffdf8", [
      rect(0, 0, 800, 180, "#1d645d"),
      text(48, 48, 700, 90, "Evening menu", { size: 52, color: "#f6f1e7" }),
      text(48, 230, 700, 40, "Soup", { size: 26, bold: true }),
      text(48, 280, 700, 36, "Lentil bowl", { size: 22, color: "#4a433b" }),
      text(48, 360, 700, 40, "Main", { size: 26, bold: true }),
      text(48, 410, 700, 36, "Herb chicken", { size: 22, color: "#4a433b" }),
      text(48, 490, 700, 40, "Sweet", { size: 26, bold: true }),
      text(48, 540, 700, 36, "Cardamom cake", { size: 22, color: "#4a433b" })
    ], "lines"),
    design("Shop prices", "poster", "Print", "#fffdf8", [
      rect(0, 0, 800, 220, "#111827"),
      text(48, 60, 700, 100, "Today’s prices", { size: 52, color: "#ffffff" }),
      text(48, 280, 500, 50, "Bread", { size: 32 }),
      text(520, 280, 230, 50, "120", { size: 32, align: "right" }),
      text(48, 380, 500, 50, "Milk", { size: 32 }),
      text(520, 380, 230, 50, "180", { size: 32, align: "right" }),
      text(48, 480, 500, 50, "Rice", { size: 32 }),
      text(520, 480, 230, 50, "250", { size: 32, align: "right" }),
      text(48, 980, 700, 50, "Prices change with the market.", { size: 20, color: "#5c6470" })
    ], "dots"),
    design("Open studio", "poster", "Print", "#f7f1e6", [
      rect(40, 40, 720, 1120, "#ffffff"),
      text(80, 180, 640, 80, "OPEN", { size: 28, align: "center", color: "#8b3dff" }),
      text(80, 280, 640, 220, "Studio\nhours", { size: 84, align: "center" }),
      text(120, 620, 560, 80, "Tuesday to Saturday", { size: 28, align: "center", color: "#4a433b" }),
      text(120, 720, 560, 60, "10 to 6", { size: 36, align: "center" })
    ]),
    design("City night", "story", "Social", "#111827", [
      text(70, 220, 900, 80, "TONIGHT", { size: 28, color: "#f5a524" }),
      text(70, 320, 900, 280, "City night", { size: 96, color: "#ffffff" }),
      text(70, 1500, 860, 80, "Doors at 8", { size: 32, color: "#e5e7eb" })
    ], "dots"),
    design("Course certificate", "certificate", "Print", "#fffdf8", [
      rect(36, 36, 1328, 908, "#ffffff"),
      rect(56, 56, 1288, 868, "rgba(0,0,0,0)", { strokeWidth: 3, strokeColor: "#c4a574" }),
      text(120, 140, 1160, 50, "CERTIFICATE", { size: 22, align: "center", color: "#8a7355" }),
      text(140, 280, 1120, 120, "This confirms", { size: 28, align: "center", color: "#5c6470" }),
      text(140, 380, 1120, 120, "Your name", { size: 72, align: "center" }),
      text(180, 560, 1040, 80, "finished the workshop with care.", { size: 26, align: "center", color: "#4a433b" }),
      text(180, 760, 1040, 40, "Library studio", { size: 18, align: "center", color: "#8b3dff" })
    ], "paper"),
    visit("Name bar", "#fffdf8", [
      rect(0, 0, 18, 600, "#8b3dff"),
      text(64, 150, 640, 80, "Amina Shah", { size: 52, bold: true, role: "name" }),
      text(64, 240, 560, 46, "Studio director", { size: 24, color: "#5c6470", role: "title" }),
      text(64, 390, 520, 36, "0300 000 0000", { size: 20, role: "phone" }),
      text(64, 432, 560, 36, "hello@studio.local", { size: 20, role: "email" }),
      text(64, 474, 560, 36, "studio.local", { size: 20, color: "#8b3dff", role: "web" }),
      qr(840, 200, 160, "https://studio.local")
    ], "#8b3dff", [
      text(80, 210, 890, 80, "Amina Shah", { size: 44, color: "#ffffff", align: "center", bold: true, role: "name" }),
      text(120, 320, 810, 70, "12 Garden Road, Lahore", { size: 22, color: "#f3e8ff", align: "center", role: "address" })
    ]),
    visit("Night card", "#0d1216", [
      rect(0, 250, 220, 6, "#f5a524"),
      text(48, 140, 700, 90, "Omar Ali", { size: 56, color: "#ffffff", bold: true, role: "name" }),
      text(48, 270, 500, 40, "Architect", { size: 22, color: "#f5a524", role: "title" }),
      text(48, 430, 500, 34, "+92 300 0000000", { size: 18, color: "#e5e7eb", role: "phone" }),
      text(48, 470, 560, 34, "omar@studio.local", { size: 18, color: "#e5e7eb", role: "email" }),
      qr(840, 200, 160, "https://studio.local")
    ], "#111827", [
      text(80, 230, 890, 70, "Omar Ali", { size: 40, color: "#ffffff", align: "center", role: "name" }),
      text(100, 330, 850, 60, "studio.local", { size: 22, color: "#f5a524", align: "center", role: "web" })
    ]),
    visit("Centered card", "#fbf7f1", [
      text(80, 160, 890, 90, "Hira Noor", { size: 54, align: "center", bold: true, role: "name" }),
      text(160, 260, 730, 40, "Photographer", { size: 22, align: "center", color: "#5c6470", role: "title" }),
      rect(470, 320, 110, 3, "#c4a574"),
      text(80, 360, 890, 36, "0321 000 0000", { size: 18, align: "center", role: "phone" }),
      text(80, 404, 890, 36, "hira@studio.local", { size: 18, align: "center", role: "email" }),
      text(80, 448, 890, 36, "studio.local", { size: 18, align: "center", color: "#8b3dff", role: "web" })
    ], "#1d645d", [
      text(80, 250, 890, 80, "Hira Noor", { size: 42, color: "#ffffff", align: "center", role: "name" }),
      text(120, 350, 810, 50, "Available for portraits", { size: 20, color: "#d1fae5", align: "center", role: "title" })
    ]),
    visit("Split card", "#ffffff", [
      rect(0, 0, 400, 600, "#111827"),
      text(36, 180, 330, 90, "Sana Khan", { size: 42, color: "#ffffff", bold: true, role: "name" }),
      text(36, 400, 320, 40, "Editor", { size: 20, color: "#c4b5fd", role: "title" }),
      text(450, 180, 540, 40, "0300 111 2222", { size: 22, role: "phone" }),
      text(450, 240, 540, 40, "sana@studio.local", { size: 22, role: "email" }),
      text(450, 300, 540, 40, "studio.local", { size: 22, color: "#8b3dff", role: "web" }),
      text(450, 400, 540, 80, "Karachi", { size: 20, color: "#5c6470", role: "address" })
    ], "#111827", [
      text(80, 250, 890, 80, "Sana Khan", { size: 42, color: "#ffffff", align: "center", role: "name" }),
      qr(445, 360, 160, "https://studio.local")
    ]),
    visit("Quiet line", "#ffffff", [
      text(70, 150, 760, 90, "Bilal Raza", { size: 52, bold: true, role: "name" }),
      text(70, 250, 700, 40, "Printer", { size: 22, color: "#5c6470", role: "title" }),
      rect(70, 320, 180, 4, "#0d1216"),
      text(70, 380, 500, 36, "0300 000 0000", { size: 18, role: "phone" }),
      text(70, 422, 560, 36, "bilal@studio.local", { size: 18, role: "email" }),
      text(70, 464, 500, 36, "studio.local", { size: 18, color: "#1d645d", role: "web" }),
      qr(860, 200, 140, "https://studio.local")
    ], "#f4f1ea", [
      text(80, 240, 890, 70, "Bilal Raza", { size: 36, align: "center", role: "name" }),
      text(100, 330, 850, 50, "14 Press Lane", { size: 20, align: "center", color: "#5c6470", role: "address" })
    ])
  ];

  function visit(name, bg, front, backBg, back) {
    const size = sizes.find((item) => item.id === "card");
    return {
      id: "tpl-" + name.toLowerCase().replace(/\s+/g, "-"),
      name,
      category: "Visiting cards",
      kind: "design",
      w: size.w,
      h: size.h,
      sizeId: "card",
      bg,
      slides: [{ bg, elements: front }, { bg: backBg, elements: back }]
    };
  }

  const menu = {
    Design: [
      ["Digital", ["Sheets", "Docs", "Whiteboards", "Presentations", "Social", "Photo editor", "Videos", "Print", "Websites", "Printable pages"]],
      ["Print", ["Visiting cards", "Business cards", "Invitations", "Flyers", "Brochures", "T-shirts", "Mugs", "Stickers", "Hoodies", "Labels", "Posters"]],
      ["Photos", ["Photo editor", "Color knockout", "Photo collages", "Mockups", "Draw", "Logos"]],
      ["Video and audio", ["Video editor", "Video trimmer", "Camera recorder", "Export WebM"]]
    ],
    Product: [
      ["Studio", ["Visual suite", "Brand kit", "Resize", "Animations", "Templates", "Your library"]],
      ["Tools", ["QR code", "Signature", "Graph maker", "Color wheel", "Font pairing", "Print to PDF"]]
    ],
    Business: [
      ["Teams", ["Brand kit", "Shared library", "Print desk", "Case notes"]]
    ],
    Education: [
      ["Classrooms", ["Lesson slides", "Worksheets", "Posters", "Student showcase"]]
    ],
    Help: [
      ["Support", ["Help center", "Design school", "Shortcuts", "Privacy notes"]]
    ]
  };

  const routeFor = {
    Sheets: "sheet",
    Docs: "doc",
    Whiteboards: "whiteboard",
    Presentations: "presentation",
    Social: "social-post",
    "Photo editor": "photo",
    Videos: "video",
    Print: "flyer",
    Websites: "website",
    "Printable pages": "pdf",
    "Business cards": "card",
    Invitations: "invitation",
    "Thank you": "thankyou",
    Resume: "resume",
    Flyers: "flyer",
    Brochures: "brochure",
    "T-shirts": "tshirt",
    Mugs: "mug",
    Stickers: "sticker",
    Hoodies: "hoodie",
    Labels: "label",
    Posters: "poster",
    "Color knockout": "photo",
    "Photo collages": "collage",
    Mockups: "mockup",
    Draw: "whiteboard",
    Logos: "logo",
    "Video editor": "video",
    "Video trimmer": "video",
    "Camera recorder": "record",
    "Export WebM": "video",
    "Visual suite": "product",
    "Brand kit": "brand",
    Resize: "presentation",
    Animations: "presentation",
    Templates: "templates",
    "Your library": "library",
    "QR code": "qr",
    Signature: "signature",
    "Graph maker": "graph",
    "Color wheel": "colors",
    "Font pairing": "fonts",
    "Print to PDF": "pdf",
    Business: "business",
    Education: "education",
    "Shared library": "library",
    "Print desk": "pdf",
    "Case notes": "business",
    "Lesson slides": "presentation",
    Worksheets: "doc",
    "Student showcase": "templates",
    "Help center": "help",
    "Design school": "school",
    Shortcuts: "help",
    "Privacy notes": "help"
  };

  const help = [
    ["Start a design", "Choose Start designing or any format from the Design menu. A blank file or a template opens in the studio."],
    ["Edit text and shapes", "In a design, use Text, Rectangle, or Ellipse. Drag to move. Drag the corner handle to resize. Double-click text to rewrite it."],
    ["Photos", "Open Photo editor to upload a picture, then adjust light, color, blur, and a manual erase brush. Color knockout removes one flat color you sample. Nothing here is generated."],
    ["Video", "Upload a clip, set in and out points, and export the selection as WebM. Camera recorder saves a new clip from your webcam."],
    ["Docs, sheets, boards", "Docs are pages you can print. Sheets calculate simple sums. Whiteboards store pen strokes on this browser."],
    ["Websites", "Stack a hero, a text block, and a closing band, edit the words, then download a single HTML file."],
    ["Resize", "Inside a design, pick another size. Elements scale to the new frame."],
    ["Present", "Presentations play slide to slide. Each text box can fade or rise."],
    ["Brand kit", "Save colors and a wordmark on this browser, then apply them to the selected object."],
    ["Save", "Save keeps the project in this browser. File in the editor downloads PNG, JPG, a PDF print, a contact card, or a design file you can open again. Save as template keeps a layout under My templates."],
    ["Shortcuts", "Delete removes the selection. Arrow keys nudge. Ctrl+Z undoes a design change."]
  ];

  const lessons = [
    ["Build a title slide", "Open Presentations, add a short title, and set the animation to Rise before you present."],
    ["Print a flyer", "Choose Flyers, edit the words, then Download PNG or use Printable pages."],
    ["Make a worksheet", "Open Docs, write the prompts, and print from the browser."],
    ["Poster critique", "Duplicate a poster template and swap colors from your brand kit."]
  ];

  const pairs = [
    ["Georgia", "Segoe UI", "Editorial"],
    ["Palatino Linotype", "Calibri", "Classroom"],
    ["Impact", "Verdana", "Poster"],
    ["Courier New", "Georgia", "Letterpress"],
    ["Trebuchet MS", "Georgia", "Community"]
  ];

  function folderFor(file) {
    if (file && file.folder) return file.folder;
    const id = (file && file.sizeId) || "";
    if (["card", "thankyou", "invitation"].includes(id)) return "Cards";
    if (["social-post", "story", "facebook", "thumbnail"].includes(id)) return "Social";
    if (["flyer", "poster", "brochure", "label", "resume", "certificate", "tshirt", "mug", "sticker", "hoodie"].includes(id)) return "Print";
    return "Other";
  }

  function savedTemplates() {
    try {
      return JSON.parse(localStorage.getItem("library-my-templates") || "[]");
    } catch (err) {
      return [];
    }
  }

  savedTemplates().forEach((tpl) => {
    if (tpl && tpl.id && !templates.some((item) => item.id === tpl.id)) templates.push(tpl);
  });

  function remember(tpl) {
    const list = savedTemplates().filter((item) => item.id !== tpl.id);
    list.push(tpl);
    localStorage.setItem("library-my-templates", JSON.stringify(list));
    const index = templates.findIndex((item) => item.id === tpl.id);
    if (index >= 0) templates[index] = tpl;
    else templates.push(tpl);
  }

  return { sizes, templates, menu, routeFor, help, lessons, pairs, remember, folderFor };
})();
