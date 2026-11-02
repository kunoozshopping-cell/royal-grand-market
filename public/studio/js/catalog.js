const LibraryCatalog = (() => {
  const groups = [
    { id: "shapes", name: "3D & Shapes", count: 80000, subs: [
      { name: "Ribbons", types: [["ribbon", "Ribbon", 300, 120], ["bookmark", "Bookmark", 110, 180]] },
      { name: "Abstract", types: [["blob", "Blob", 170, 170], ["burst", "Burst", 170, 170], ["spark", "Spark", 170, 170]] },
      { name: "Emoji", types: [["smile", "Smile", 170, 170], ["heart", "Heart", 170, 170], ["star", "Star", 170, 170]] },
      { name: "Characters", types: [["user", "Person", 160, 180], ["crown", "Crown", 200, 150]] }
    ]},
    { id: "motion", name: "Motion Frames", count: 60000, subs: [
      { name: "Frames", types: [["film", "Film", 280, 160], ["frame", "Frame", 300, 220]] },
      { name: "Clips", types: [["play", "Play", 170, 170], ["wave", "Wave", 360, 48]] }
    ]},
    { id: "devices", name: "Device Mockups", count: 80000, subs: [
      { name: "Phones", types: [["phoneframe", "Phone", 180, 320]] },
      { name: "Tablets", types: [["tablet", "Tablet", 280, 200]] },
      { name: "Computers", types: [["laptop", "Laptop", 320, 220]] },
      { name: "Screens", types: [["tv", "TV", 320, 200], ["billboard", "Billboard", 340, 200], ["wallframe", "Wall frame", 240, 300]] }
    ]},
    { id: "graphics", name: "Graphics", count: 90000, subs: [
      { name: "Badges", types: [["badge", "Badge", 170, 170], ["seal", "Seal", 170, 170]] },
      { name: "Stickers", types: [["tag", "Tag", 240, 140], ["flower", "Flower", 170, 170], ["shield", "Shield", 170, 170]] },
      { name: "Gradients", types: [["rect", "Block", 280, 160], ["round", "Rounded", 280, 160], ["ellipse", "Circle", 180, 180]] }
    ]},
    { id: "photo", name: "Photo Frames", count: 70000, subs: [
      { name: "Frames", types: [["picture", "Picture", 220, 180], ["polaroid", "Polaroid", 200, 250]] },
      { name: "Backgrounds", types: [["slot", "Photo", 320, 240], ["rect", "Backdrop", 360, 220]] }
    ]},
    { id: "forms", name: "Forms", count: 60000, subs: [
      { name: "Business", types: [["form", "Form", 280, 320], ["checkbox", "Checkbox", 150, 150]] },
      { name: "Cards", types: [["doc", "Page", 150, 190], ["folder", "Folder", 190, 150]] },
      { name: "Plans", types: [["schedule", "Schedule", 300, 220], ["grid", "Planner", 280, 180], ["gantt", "Gantt", 320, 180]] }
    ]},
    { id: "charts", name: "Charts", count: 60000, subs: [
      { name: "Bars", types: [["bars", "Bar chart", 280, 180]] },
      { name: "Lines", types: [["linechart", "Line chart", 280, 180]] },
      { name: "Categories", types: [["pie", "Pie chart", 180, 180]] }
    ]}
  ];

  let cursor = 0;
  groups.forEach((group) => {
    group.start = cursor;
    const share = Math.floor(group.count / group.subs.length);
    group.subs.forEach((sub, index) => {
      sub.start = cursor;
      sub.count = index === group.subs.length - 1 ? group.start + group.count - cursor : share;
      cursor += sub.count;
    });
  });

  const TOTAL = cursor;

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

  function findSub(index) {
    for (let g = 0; g < groups.length; g++) {
      const group = groups[g];
      if (index < group.start || index >= group.start + group.count) continue;
      for (let s = 0; s < group.subs.length; s++) {
        const sub = group.subs[s];
        if (index >= sub.start && index < sub.start + sub.count) return { group, sub };
      }
    }
    return null;
  }

  function at(index) {
    if (index < 0 || index >= TOTAL) return null;
    const found = findSub(index);
    if (!found) return null;
    const variant = index - found.sub.start;
    const type = found.sub.types[variant % found.sub.types.length];
    const fill = hex((variant * 47) % 360, 52 + (variant % 5) * 8, 36 + (variant % 4) * 8);
    return {
      index,
      type: type[0],
      label: type[1],
      name: `${type[1]} ${variant + 1}`,
      group: found.group.name,
      sub: found.sub.name,
      w: type[2],
      h: type[3],
      fill
    };
  }

  function poolFor(query, category, subName) {
    const q = (query || "").trim().toLowerCase();
    const pools = [];
    groups.forEach((group) => {
      if (category && group.id !== category) return;
      group.subs.forEach((sub) => {
        if (subName && sub.name !== subName) return;
        sub.types.forEach((type, typeIndex) => {
          const hay = `${group.name} ${sub.name} ${type[1]} ${type[0]}`.toLowerCase();
          if (q && !hay.includes(q) && String(typeIndex + 1) !== q) return;
          const count = Math.floor((sub.count - typeIndex + sub.types.length - 1) / sub.types.length);
          if (count > 0) pools.push({ sub, typeIndex, count });
        });
      });
    });
    return pools;
  }

  function indexInPools(pools, offset) {
    for (let i = 0; i < pools.length; i++) {
      const pool = pools[i];
      if (offset < pool.count) return pool.sub.start + pool.typeIndex + offset * pool.sub.types.length;
      offset -= pool.count;
    }
    return null;
  }

  function slice(query, page, size, category, subName) {
    const q = (query || "").trim();
    const numeric = /^\d+$/.test(q) ? Number(q) : 0;
    if (numeric >= 1 && numeric <= TOTAL && !category && !subName) {
      return { total: 1, pages: 1, page: 0, items: [at(numeric - 1)] };
    }
    let total = TOTAL;
    let start = 0;
    let pools = null;
    if (q || category || subName) {
      pools = poolFor(q, category, subName);
      total = pools.reduce((sum, pool) => sum + pool.count, 0);
    } else if (category) {
      const group = groups.find((item) => item.id === category);
      if (group) {
        start = group.start;
        total = group.count;
      }
    }
    const pages = Math.max(1, Math.ceil(total / size) || 1);
    const safePage = Math.min(Math.max(0, page), pages - 1);
    const items = [];
    for (let n = 0; n < size && safePage * size + n < total; n++) {
      const offset = safePage * size + n;
      const index = pools ? indexInPools(pools, offset) : start + offset;
      const item = at(index);
      if (item) items.push(item);
    }
    return { total, pages, page: safePage, items };
  }

  function categories() {
    return groups.map((group) => ({
      id: group.id,
      name: group.name,
      count: group.count,
      subs: group.subs.map((sub) => sub.name)
    }));
  }

  return { TOTAL, at, slice, categories };
})();
