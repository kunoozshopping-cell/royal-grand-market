const LibraryQR = (() => {
  const EXP = new Uint8Array(512);
  const LOG = new Uint8Array(256);
  (() => {
    let x = 1;
    for (let i = 0; i < 255; i++) {
      EXP[i] = x;
      LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
  })();

  function mul(a, b) {
    if (!a || !b) return 0;
    return EXP[LOG[a] + LOG[b]];
  }

  function rs(data, eccLen) {
    const divisor = new Array(eccLen).fill(0);
    divisor[eccLen - 1] = 1;
    let root = 1;
    for (let i = 0; i < eccLen; i++) {
      for (let j = 0; j < eccLen; j++) {
        divisor[j] = mul(divisor[j], root);
        if (j + 1 < eccLen) divisor[j] ^= divisor[j + 1];
      }
      root = mul(root, 0x02);
    }
    const result = new Array(eccLen).fill(0);
    data.forEach((byte) => {
      const factor = byte ^ result.shift();
      result.push(0);
      divisor.forEach((coef, i) => {
        result[i] ^= mul(coef, factor);
      });
    });
    return result;
  }

  function makeMatrix(size) {
    return Array.from({ length: size }, () => Array(size).fill(null));
  }

  function setFinder(m, x, y) {
    for (let dy = -1; dy <= 7; dy++) {
      for (let dx = -1; dx <= 7; dx++) {
        const xx = x + dx;
        const yy = y + dy;
        if (xx < 0 || yy < 0 || xx >= m.length || yy >= m.length) continue;
        const on = dx >= 0 && dx <= 6 && dy >= 0 && dy <= 6 && (dx === 0 || dx === 6 || dy === 0 || dy === 6 || (dx >= 2 && dx <= 4 && dy >= 2 && dy <= 4));
        m[yy][xx] = on;
      }
    }
  }

  function alignmentPositions(version, size) {
    if (version < 2) return [];
    const count = Math.floor(version / 7) + 2;
    const step = Math.floor((version * 8 + count * 3 + 5) / (count * 4 - 4)) * 2;
    const result = [6];
    for (let pos = size - 7; result.length < count; pos -= step) result.splice(1, 0, pos);
    return result;
  }

  function setAlign(m, cx, cy) {
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        const on = Math.max(Math.abs(dx), Math.abs(dy)) !== 1;
        m[cy + dy][cx + dx] = on;
      }
    }
  }

  const FORMAT = [0x77c4, 0x72f3, 0x7daa, 0x789d, 0x662f, 0x6318, 0x6c41, 0x6976];

  function penalty(m) {
    const n = m.length;
    let score = 0;
    for (let y = 0; y < n; y++) {
      let run = 1;
      for (let x = 1; x < n; x++) {
        if (m[y][x] === m[y][x - 1]) run++;
        else {
          if (run >= 5) score += run - 2;
          run = 1;
        }
      }
      if (run >= 5) score += run - 2;
    }
    return score;
  }

  function apply(version, data) {
    const size = 21 + (version - 1) * 4;
    const eccLen = version === 2 ? 10 : version === 3 ? 15 : 20;
    const capacity = version === 2 ? 34 : version === 3 ? 55 : 80;
    const bytes = Array.from(new TextEncoder().encode(data)).slice(0, capacity - 3);
    const bits = [];
    const push = (value, len) => {
      for (let i = len - 1; i >= 0; i--) bits.push((value >> i) & 1);
    };
    push(0b0100, 4);
    push(bytes.length, 8);
    bytes.forEach((b) => push(b, 8));
    for (let i = 0; i < 4 && bits.length < capacity * 8; i++) bits.push(0);
    while (bits.length % 8) bits.push(0);
    const codewords = [];
    for (let i = 0; i < bits.length; i += 8) {
      let v = 0;
      for (let b = 0; b < 8; b++) v = (v << 1) | bits[i + b];
      codewords.push(v);
    }
    const pads = [0xec, 0x11];
    let p = 0;
    while (codewords.length < capacity) codewords.push(pads[p++ % 2]);
    const full = codewords.concat(rs(codewords, eccLen));
    const allBits = [];
    full.forEach((c) => {
      for (let i = 7; i >= 0; i--) allBits.push((c >> i) & 1);
    });
    const positionsA = [[8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8], [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8]];
    const positionsB = [];
    for (let i = 0; i < 8; i++) positionsB.push([size - 1 - i, 8]);
    for (let i = 8; i < 15; i++) positionsB.push([8, size - 15 + i]);

    let best = null;
    let bestScore = Infinity;
    for (let mask = 0; mask < 8; mask++) {
      const m = makeMatrix(size);
      setFinder(m, 0, 0);
      setFinder(m, size - 7, 0);
      setFinder(m, 0, size - 7);
      for (let i = 0; i < size; i++) {
        if (m[6][i] == null) m[6][i] = i % 2 === 0;
        if (m[i][6] == null) m[i][6] = i % 2 === 0;
      }
      alignmentPositions(version, size).forEach((y) => {
        alignmentPositions(version, size).forEach((x) => {
          const corner = (x < 10 && y < 10) || (x > size - 10 && y < 10) || (x < 10 && y > size - 10);
          if (!corner) setAlign(m, x, y);
        });
      });
      m[size - 8][8] = true;
      positionsA.concat(positionsB).forEach(([x, y]) => { m[y][x] = false; });
      let bit = 0;
      for (let col = size - 1; col > 0; col -= 2) {
        if (col === 6) col--;
        const upward = ((col + 1) & 2) === 0;
        for (let i = 0; i < size; i++) {
          const y = upward ? size - 1 - i : i;
          for (let dx = 0; dx < 2; dx++) {
            const x = col - dx;
            if (m[y][x] != null) continue;
            const raw = bit < allBits.length ? allBits[bit++] === 1 : false;
            const invert = mask === 0 ? (x + y) % 2 === 0
              : mask === 1 ? y % 2 === 0
              : mask === 2 ? x % 3 === 0
              : mask === 3 ? (x + y) % 3 === 0
              : mask === 4 ? (Math.floor(y / 2) + Math.floor(x / 3)) % 2 === 0
              : mask === 5 ? ((x * y) % 2) + ((x * y) % 3) === 0
              : mask === 6 ? (((x * y) % 2) + ((x * y) % 3)) % 2 === 0
              : (((x + y) % 2) + ((x * y) % 3)) % 2 === 0;
            m[y][x] = invert ? !raw : raw;
          }
        }
      }
      const format = FORMAT[mask];
      for (let i = 0; i < 15; i++) {
        const on = ((format >> i) & 1) === 1;
        m[positionsA[i][1]][positionsA[i][0]] = on;
        m[positionsB[i][1]][positionsB[i][0]] = on;
      }
      const score = penalty(m);
      if (score < bestScore) {
        bestScore = score;
        best = m;
      }
    }
    return best;
  }

  function draw(canvas, text) {
    const value = (text || "library").slice(0, 40);
    const version = value.length <= 20 ? 2 : value.length <= 40 ? 3 : 4;
    const matrix = apply(version, value);
    const n = matrix.length;
    const scale = 8;
    const quiet = 4;
    canvas.width = (n + quiet * 2) * scale;
    canvas.height = canvas.width;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fffdf8";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#221e1a";
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        if (matrix[y][x]) ctx.fillRect((x + quiet) * scale, (y + quiet) * scale, scale, scale);
      }
    }
  }

  return { draw };
})();
