/*
 * Akkord-Bibliothek: erzeugt Griffvarianten über den ganzen Hals.
 *
 * Deutsche Schreibweise: H = engl. B, B = engl. B♭.
 * Saiten: tiefe E (Index 0) bis hohe e (Index 5).
 *
 * Jede Form ("E-Form", "A-Form" …) ist ein verschiebbarer Griff:
 *   str = Saite mit dem Grundton (0 = tiefe E, 1 = A, 2 = D)
 *   off = Bund je Saite relativ zum Grundton-Bund, null = nicht spielen
 *   openOnly = nur als offener Griff (mit Leersaiten) verwenden
 */
(function () {
  const ROOTS = ["C", "C♯", "D", "E♭", "E", "F", "F♯", "G", "A♭", "A", "B", "H"];
  const ALIAS = { "C#": 1, "Db": 1, "D♭": 1, "D#": 3, "Eb": 3, "Es": 3, "F#": 6, "Gb": 6, "G♭": 6, "Fis": 6,
                  "G#": 8, "Ab": 8, "As": 8, "A#": 10, "Bb": 10, "B♭": 10, "Cis": 1, "Dis": 3, "Gis": 8, "Ais": 10 };
  const OPEN = [4, 9, 2, 7, 11, 4]; // E A D G H e
  const x = null;

  const TYPES = [
    { id: "dur",  label: "Dur",   suffix: "" },
    { id: "moll", label: "Moll",  suffix: "m" },
    { id: "7",    label: "7",     suffix: "7" },
    { id: "m7",   label: "m7",    suffix: "m7" },
    { id: "maj7", label: "maj7",  suffix: "maj7" },
    { id: "6",    label: "6",     suffix: "6" },
    { id: "m6",   label: "m6",    suffix: "m6" },
    { id: "9",    label: "9",     suffix: "9" },
    { id: "add9", label: "add9",  suffix: "add9" },
    { id: "sus4", label: "sus4",  suffix: "sus4" },
    { id: "sus2", label: "sus2",  suffix: "sus2" },
    { id: "dim",  label: "dim",   suffix: "dim" },
    { id: "aug",  label: "aug",   suffix: "aug" }
  ];

  const SHAPES = {
    dur:  [{ n: "E-Form", s: 0, off: [0, 2, 2, 1, 0, 0] }, { n: "A-Form", s: 1, off: [x, 0, 2, 2, 2, 0] },
           { n: "D-Form", s: 2, off: [x, x, 0, 2, 3, 2] }, { n: "C-Form", s: 1, off: [x, 0, -1, -3, -2, -3] },
           { n: "G-Form", s: 0, off: [0, -1, -3, -3, -3, 0], openOnly: true }],
    moll: [{ n: "E-Form", s: 0, off: [0, 2, 2, 0, 0, 0] }, { n: "A-Form", s: 1, off: [x, 0, 2, 2, 1, 0] },
           { n: "D-Form", s: 2, off: [x, x, 0, 2, 3, 1] }],
    "7":  [{ n: "E-Form", s: 0, off: [0, 2, 0, 1, 0, 0] }, { n: "A-Form", s: 1, off: [x, 0, 2, 0, 2, 0] },
           { n: "D-Form", s: 2, off: [x, x, 0, 2, 1, 2] }, { n: "C-Form", s: 1, off: [x, 0, -1, 0, -2, -3] },
           { n: "E-Form (hoch)", s: 0, off: [0, 2, 0, 1, 3, 0] },
           { n: "G-Form", s: 0, off: [0, -1, -3, -3, -3, -2], openOnly: true }, { n: "C-Form (2)", s: 1, off: [x, 0, -1, 0, -2, 0], openOnly: true }],
    m7:   [{ n: "E-Form", s: 0, off: [0, 2, 0, 0, 0, 0] }, { n: "A-Form", s: 1, off: [x, 0, 2, 0, 1, 0] },
           { n: "D-Form", s: 2, off: [x, x, 0, 2, 1, 1] }, { n: "E-Form (hoch)", s: 0, off: [0, 2, 2, 0, 3, 0] }],
    maj7: [{ n: "E-Form", s: 0, off: [0, x, 1, 1, 0, x] }, { n: "A-Form", s: 1, off: [x, 0, 2, 1, 2, 0] },
           { n: "D-Form", s: 2, off: [x, x, 0, 2, 2, 2] }, { n: "C-Form", s: 1, off: [x, 0, -1, -3, -3, -3] },
           { n: "D-Form (2)", s: 2, off: [x, x, 0, -1, -2, -3], openOnly: true }],
    "6":  [{ n: "E-Form", s: 0, off: [0, x, -1, 1, 0, x] }, { n: "A-Form", s: 1, off: [x, 0, 2, 2, 2, 2] },
           { n: "D-Form", s: 2, off: [x, x, 0, 2, 0, 2] }, { n: "C-Form", s: 1, off: [x, 0, -1, -1, -2, -3] },
           { n: "G-Form", s: 0, off: [0, -1, -3, -3, -3, -3], openOnly: true }],
    m6:   [{ n: "E-Form", s: 0, off: [0, x, -1, 0, 0, x] }, { n: "A-Form", s: 1, off: [x, 0, 2, 2, 1, 2] },
           { n: "D-Form", s: 2, off: [x, x, 0, 2, 0, 1] }],
    "9":  [{ n: "E-Form", s: 0, off: [0, 2, 0, 1, 0, 2] }, { n: "C-Form", s: 1, off: [x, 0, -1, 0, 0, x] }],
    add9: [{ n: "E-Form", s: 0, off: [0, 2, 4, 1, 0, 0] }, { n: "C-Form", s: 1, off: [x, 0, -1, -3, 0, -3] },
           { n: "A-Form", s: 1, off: [x, 0, 2, 4, 2, 0] }],
    sus4: [{ n: "E-Form", s: 0, off: [0, 2, 2, 2, 0, 0] }, { n: "A-Form", s: 1, off: [x, 0, 2, 2, 3, 0] },
           { n: "D-Form", s: 2, off: [x, x, 0, 2, 3, 3] }],
    sus2: [{ n: "A-Form", s: 1, off: [x, 0, 2, 2, 0, 0] }, { n: "D-Form", s: 2, off: [x, x, 0, 2, 3, 0] }],
    dim:  [{ n: "E-Form", s: 0, off: [0, x, -1, 0, -1, x] }, { n: "A-Form", s: 1, off: [x, 0, 1, -1, 1, x] },
           { n: "D-Form", s: 2, off: [x, x, 0, 1, 0, 1] }],
    aug:  [{ n: "E-Form", s: 0, off: [0, x, 2, 1, 1, x] }, { n: "A-Form", s: 1, off: [x, 0, 3, 2, 2, 1] },
           { n: "D-Form", s: 2, off: [x, x, 0, 3, 3, 2] }]
  };

  function rootPc(r) {
    const i = ROOTS.indexOf(r);
    if (i >= 0) return i;
    return ALIAS[r] ?? null;
  }

  /* "E7" -> {root:"E", pc:4, type:"7"}; "F#m" -> {root:"F♯", pc:6, type:"moll"} */
  function parse(name) {
    const m = String(name).trim().match(/^([A-H])(#|♯|b|♭|is|es|s)?(.*)$/);
    if (!m) return null;
    let pc = rootPc(m[1] + (m[2] || ""));
    if (pc === null) pc = rootPc(m[1]);
    const suf = m[3].replace(/^moll$/, "m").replace(/^°$/, "dim").replace(/^dim7$/, "dim").replace(/^\+$/, "aug");
    const t = TYPES.find(t => t.suffix === suf);
    if (pc === null || !t) return null;
    return { root: ROOTS[pc], pc, type: t.id };
  }

  function voicings(pc, type) {
    const all = [];
    for (const sh of SHAPES[type] || []) {
      const r0 = (pc - OPEN[sh.s] + 12) % 12;
      for (const r of [r0, r0 + 12]) {
        const frets = sh.off.map(o => (o === null ? "x" : r + o));
        const nums = frets.filter(f => f !== "x");
        if (nums.some(f => f < 0) || Math.max(...nums) > 15) continue;
        const fretted = nums.filter(f => f > 0);
        if (fretted.length && Math.max(...fretted) - Math.min(...fretted) > 4) continue;
        const open = nums.includes(0);
        if (sh.openOnly && !open) continue;
        const min = fretted.length ? Math.min(...fretted) : 0;
        const atMin = frets.filter(f => f === min).length;
        all.push({
          shape: sh.n, frets, open,
          pos: open ? 0 : min,
          barre: !open && atMin >= 2 ? min : 0,
          label: open ? "offen" : `${min}. Bund · ${sh.n}`
        });
      }
    }
    // Zuerst je Form die tiefste Lage, dann auffüllen bis 4 – sortiert nach Lage
    const seen = new Set(), pick = [];
    const key = v => v.frets.join(",");
    const byPos = all.sort((a, b) => a.pos - b.pos);
    const shapesDone = new Set();
    for (const v of byPos) if (!shapesDone.has(v.shape) && !seen.has(key(v))) { shapesDone.add(v.shape); seen.add(key(v)); pick.push(v); }
    for (const v of byPos) if (pick.length < 4 && !seen.has(key(v))) { seen.add(key(v)); pick.push(v); }
    return pick.sort((a, b) => a.pos - b.pos).slice(0, 4);
  }

  function name(pc, type) {
    return ROOTS[pc] + TYPES.find(t => t.id === type).suffix;
  }

  /* SVG-Griffbild. v = {frets:[…], barre?} */
  function svg(v, title) {
    const W = 120, H = 150, left = 22, top = 30, gap = 16, fretH = 22, rows = 5;
    const fretted = v.frets.filter(f => typeof f === "number" && f > 0);
    const maxF = fretted.length ? Math.max(...fretted) : 0;
    const base = maxF > rows ? Math.min(...fretted) : 1;
    const right = left + gap * 5;
    let s = `<svg viewBox="0 0 ${W} ${H}" class="chord-svg" role="img" aria-label="${title || "Griff"}">`;
    if (base === 1) s += `<rect x="${left - 1}" y="${top - 4}" width="${gap * 5 + 2}" height="4" class="nut"/>`;
    else s += `<text x="${left - 11}" y="${top + fretH * 0.68}" class="basefret">${base}</text>`;
    for (let i = 0; i <= rows; i++) s += `<line x1="${left}" y1="${top + i * fretH}" x2="${right}" y2="${top + i * fretH}" class="fret"/>`;
    for (let i = 0; i < 6; i++) s += `<line x1="${left + i * gap}" y1="${top}" x2="${left + i * gap}" y2="${top + rows * fretH}" class="string"/>`;
    if (v.barre) {
      const idx = v.frets.map((f, i) => (f === v.barre ? i : -1)).filter(i => i >= 0);
      const y = top + (v.barre - base + 0.5) * fretH;
      s += `<rect x="${left + idx[0] * gap - 7}" y="${y - 7}" width="${(idx[idx.length - 1] - idx[0]) * gap + 14}" height="14" rx="7" class="dot"/>`;
    }
    v.frets.forEach((f, i) => {
      const cx = left + i * gap;
      if (f === "x") s += `<text x="${cx}" y="${top - 9}" class="mark">×</text>`;
      else if (f === 0) s += `<circle cx="${cx}" cy="${top - 13}" r="4.5" class="open"/>`;
      else if (f !== v.barre) s += `<circle cx="${cx}" cy="${top + (f - base + 0.5) * fretH}" r="7" class="dot"/>`;
    });
    return s + `</svg>`;
  }

  window.Chords = { ROOTS, TYPES, parse, voicings, name, svg };
})();
