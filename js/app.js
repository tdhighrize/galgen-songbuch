(function () {
  const app = document.getElementById("app");
  const root = document.documentElement;
  const C = window.Chords;
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  window.esc = esc;

  const ICON = {
    chev: `<svg class="chev" viewBox="0 0 8 13" aria-hidden="true"><path d="M1.5 1.5 6.5 6.5l-5 5"/></svg>`,
    left: `<svg viewBox="0 0 12 20" aria-hidden="true"><path d="M10 2 2 10l8 8"/></svg>`,
    right: `<svg viewBox="0 0 12 20" aria-hidden="true"><path d="m2 2 8 8-8 8"/></svg>`,
    grip: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h16M4 12h16M4 16h16"/></svg>`,
    trash: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>`
  };

  /* ---------- Rückmeldung im Interface statt Alerts (feedback.md) ---------- */
  const toastEl = document.getElementById("toast");
  let toastTimer;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("show"), 2200);
  }
  window.toast = toast;

  /* ---------- Darstellung: Schriftgröße (Hell/Dunkel folgt dem System, dark-mode.md) ---------- */
  let scale = GB.get("scale", 1);
  const applyScale = () => { root.style.setProperty("--scale", scale); requestAnimationFrame(replaceThumbs); };
  applyScale();

  /* ---------- Hell/Dunkel: automatisch nach dem iPad oder per Knopf erzwungen ---------- */
  let theme = GB.get("theme", "auto");
  if (!["auto", "light", "dark"].includes(theme)) theme = "auto";
  const mq = window.matchMedia("(prefers-color-scheme: dark)");
  const isDark = () => theme === "dark" || (theme === "auto" && mq.matches);
  function applyTheme() {
    if (theme === "auto") delete root.dataset.theme; else root.dataset.theme = theme;
    document.getElementById("btn-theme").setAttribute("aria-label", isDark() ? "Hell einschalten" : "Dunkel einschalten");
    document.querySelectorAll('meta[name="theme-color"]').forEach(m => { m.content = isDark() ? "#15100b" : "#efe6d2"; });
  }
  function setTheme(t) { theme = t; GB.set("theme", t); applyTheme(); }
  applyTheme();
  mq.addEventListener("change", applyTheme);
  document.getElementById("btn-theme").onclick = () => setTheme(isDark() ? "light" : "dark");

  /* ---------- Gleitender Auswahl-Knopf (Tabs, Auswahlfelder) ---------- */
  const thumbs = {};   // letzte Position je Auswahlfeld, damit er nach dem Neuzeichnen weiterrutscht
  function placeThumb(box, el, key) {
    if (!box || !el) return;
    let th = box.querySelector(":scope > .seg-thumb");
    const fresh = !th;
    if (fresh) { th = document.createElement("span"); th.className = "seg-thumb"; th.setAttribute("aria-hidden", "true"); box.prepend(th); }
    const set = r => { th.style.width = r.w + "px"; th.style.height = r.h + "px"; th.style.transform = `translate(${r.x}px, ${r.y}px)`; };
    const r = { x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight };
    if (fresh) {
      th.classList.add("instant");
      set(key && thumbs[key] ? thumbs[key] : r);
      void th.offsetWidth;
      th.classList.remove("instant");
    }
    set(r);
    if (key) thumbs[key] = r;
  }
  function replaceThumbs() {
    document.querySelectorAll(".seg-thumb").forEach(th => {
      const box = th.parentElement, on = box.querySelector(".active, .on");
      if (!on) return;
      th.classList.add("instant");
      placeThumb(box, on);
      void th.offsetWidth;
      th.classList.remove("instant");
    });
  }
  window.addEventListener("resize", replaceThumbs);

  /* ---------- Bildschirm anlassen ---------- */
  let lock = null;
  async function requestWake() {
    if (!GB.get("wake", false) || lock || !("wakeLock" in navigator)) return;
    try { lock = await navigator.wakeLock.request("screen"); lock.addEventListener("release", () => { lock = null; }); } catch { /* braucht evtl. erst eine Berührung */ }
  }
  async function setWake(on) {
    GB.set("wake", on);
    if (on) await requestWake(); else if (lock) { await lock.release(); lock = null; }
  }
  requestWake();
  document.addEventListener("pointerdown", requestWake, { passive: true });
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") requestWake(); });

  /* ---------- Hilfen ---------- */
  const fmtDate = t => new Date(t).toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "2-digit" });
  const fmtTime = t => new Date(t).toLocaleString("de-DE", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
  const songChords = s => {
    const set = [];
    Object.values(s.sections || {}).forEach(sec => sec.bars.forEach(b => b.split(/\s+/).forEach(c => { if (c && c !== "%" && !set.includes(c)) set.push(c); })));
    return set;
  };
  const chordLink = c => `<button class="chordlink" data-chord="${esc(c)}" aria-label="Griffe für ${esc(c)}">${esc(c)}</button>`;
  const tabs = document.querySelector(".tabs");
  function setNav(which) {
    tabs.querySelectorAll("a").forEach(a => {
      const on = a.dataset.nav === which;
      a.classList.toggle("active", on);
      if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
    });
    placeThumb(tabs, tabs.querySelector("a.active"));
  }

  /* Den Tab-Knopf mit dem Finger rüberziehen – wie bei iOS */
  (function () {
    let start = null, moved = false, suppress = false;
    tabs.addEventListener("pointerdown", e => { start = { x: e.clientX, a: tabs.querySelector("a.active") }; moved = false; });
    tabs.addEventListener("pointermove", e => {
      if (!start || !start.a) return;
      const dx = e.clientX - start.x;
      if (!moved && Math.abs(dx) < 6) return;
      if (!moved) { moved = true; tabs.classList.add("dragging"); try { tabs.setPointerCapture(e.pointerId); } catch {} }
      const th = tabs.querySelector(".seg-thumb");
      const x = Math.max(4, Math.min(tabs.clientWidth - 4 - start.a.offsetWidth, start.a.offsetLeft + dx));
      th.style.transform = `translate(${x}px, ${start.a.offsetTop}px)`;
    });
    const end = () => {
      if (!start) return;
      tabs.classList.remove("dragging");
      if (moved) {
        suppress = true; setTimeout(() => { suppress = false; }, 80);
        const tr = tabs.querySelector(".seg-thumb").getBoundingClientRect(), cx = tr.left + tr.width / 2;
        const target = [...tabs.querySelectorAll("a")].find(a => { const r = a.getBoundingClientRect(); return cx >= r.left && cx <= r.right; }) || start.a;
        if (target === start.a) placeThumb(tabs, target); else location.hash = target.getAttribute("href");
      }
      start = null;
    };
    tabs.addEventListener("pointerup", end);
    tabs.addEventListener("pointercancel", end);
    tabs.addEventListener("click", e => { if (suppress) e.preventDefault(); }, true);
  })();
  const statusBadge = (s, cls = "badge") =>
    s.status === "entwurf" ? `<span class="${cls} warn">Entwurf</span>` : s.status === "neu" ? `<span class="${cls}">offen</span>` : "";

  /* ---------- Songliste ---------- */
  let reordering = false;
  function renderList() {
    setNav("songs");
    const q = GB.get("q", "");
    app.className = "";
    app.innerHTML = `
      <div class="list-head">
        <h1 class="large-title">Songbuch</h1>
        <button class="btn glass tint" id="reorder">${reordering ? "Fertig" : "Bearbeiten"}</button>
        <a class="btn prominent" href="#/neu" aria-label="Neuen Song anlegen">+ Song</a>
      </div>
      <input class="search" type="search" placeholder="Suchen" value="${esc(q)}" aria-label="Songs durchsuchen"${reordering ? " hidden" : ""}>
      <ul class="song-list group${reordering ? " reordering" : ""}"></ul>
      <p class="footnote list-foot">${reordering ? "Zum Umsortieren am Griff rechts ziehen." : "Galgenberg Musikanten · Gitarre · meist Kapo 1"}</p>`;
    const ul = app.querySelector(".song-list");
    const input = app.querySelector(".search");
    const notes = GB.allNotes();

    const draw = () => {
      const term = reordering ? "" : input.value.trim().toLowerCase();
      GB.set("q", input.value);
      const all = GB.songs();
      const songs = all.filter(s => !term || (s.title + " " + (s.artist || "")).toLowerCase().includes(term));
      ul.innerHTML = songs.map(s => {
        const n = (notes[s.id] || []).length;
        return `
        <li data-id="${esc(s.id)}">
          <a href="#/song/${encodeURIComponent(s.id)}">
            <span class="no">${all.indexOf(s) + 1}</span>
            <span class="l"><span class="t">${esc(s.title)}</span>
            <span class="m">${esc(s.artist || "")}${s.time ? " · " + esc(s.time) : ""}</span></span>
            <span class="r">
              ${n ? `<span class="badge">${n} Notiz${n > 1 ? "en" : ""}</span>` : ""}
              ${statusBadge(s)}
              <span class="c">${songChords(s).map(esc).join(" ")}</span>
              ${ICON.chev}
            </span>
          </a>
          <span class="grip" role="button" aria-label="${esc(s.title)} verschieben">${ICON.grip}</span>
        </li>`;
      }).join("") || `<li><span class="row secondary">Kein Song gefunden.</span></li>`;
    };
    input.oninput = draw;
    draw();
    enableDrag(ul);
    app.querySelector("#reorder").onclick = () => { reordering = !reordering; renderList(); };
  }

  /* Ziehen am Griff: die Zeile hängt am Finger, die anderen rutschen weich zur Seite.
     Pointer Events – Finger, Stift und Maus. */
  function enableDrag(ul) {
    ul.addEventListener("pointerdown", e => {
      const grip = e.target.closest(".grip");
      if (!grip || !ul.classList.contains("reordering")) return;
      e.preventDefault();
      const li = grip.closest("li");
      const items = [...ul.children];
      const from = items.indexOf(li);
      const rects = items.map(x => x.getBoundingClientRect());
      const h = rects[from].height;
      const startY = e.clientY, startScroll = window.scrollY;
      let y = startY, to = from, raf;

      ul.classList.add("is-dragging");
      li.classList.add("dragging");
      li.style.transition = "box-shadow .2s";
      items.forEach(x => { if (x !== li) x.style.transition = "transform .3s var(--ease)"; });

      const dyNow = () => y - startY + (window.scrollY - startScroll);
      const update = () => {
        const dy = dyNow();
        li.style.transform = `translateY(${dy}px) scale(1.02)`;
        const center = rects[from].top + h / 2 + dy;
        to = rects.reduce((n, r, i) => (i !== from && r.top + r.height / 2 < center ? n + 1 : n), 0);
        items.forEach((x, i) => {
          if (x === li) return;
          const shift = from < to && i > from && i <= to ? -h : from > to && i >= to && i < from ? h : 0;
          x.style.transform = shift ? `translateY(${shift}px)` : "";
        });
      };
      const tick = () => {
        if (y < 110) window.scrollBy(0, -8); else if (y > window.innerHeight - 80) window.scrollBy(0, 8);
        update();
        raf = requestAnimationFrame(tick);
      };
      const move = ev => { y = ev.clientY; };
      const up = () => {
        cancelAnimationFrame(raf);
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", up);
        window.removeEventListener("pointercancel", up);
        // Zeile weich in die Lücke fallen lassen
        const target = to > from ? rects[to].bottom - h - rects[from].top : rects[to].top - rects[from].top;
        li.style.transition = "transform .3s var(--ease), box-shadow .3s";
        li.style.transform = `translateY(${target}px)`;
        li.classList.remove("dragging");
        setTimeout(() => {
          ul.classList.remove("is-dragging");
          items.forEach(x => { x.style.transition = "none"; x.style.transform = ""; });
          const others = items.filter(x => x !== li);
          ul.insertBefore(li, others[to] || null);
          void ul.offsetHeight;
          items.forEach(x => { x.style.transition = ""; });
          if (to !== from) GB.setOrder([...ul.children].map(x => x.dataset.id));
          ul.querySelectorAll(".no").forEach((n, i) => { n.textContent = i + 1; });
        }, 300);
      };
      // Auf window lauschen, damit der Finger auch außerhalb der Zeile weiterzieht
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", up);
      window.addEventListener("pointercancel", up);
      raf = requestAnimationFrame(tick);
    });
  }

  /* ---------- Song-Ansicht ---------- */
  let navDir = "";       // Richtung für die kurze Seitenbewegung
  let current = null;    // { prev, next } der angezeigten Seite

  function renderBars(bars) {
    return bars.map((b, i) => {
      const num = `<span class="num">${i + 1}</span>`;
      if (b === "%") return `<div class="bar repeat">${num}%</div>`;
      if (!b) return `<div class="bar">${num}</div>`;
      return `<div class="bar">${num}${b.split(/\s+/).map(chordLink).join("")}</div>`;
    }).join("");
  }

  function renderSong(song) {
    setNav("songs");
    const all = GB.songs();
    const idx = all.findIndex(s => s.id === song.id);
    const prev = all[idx - 1], next = all[idx + 1];
    current = { prev, next };

    const hasForm = song.form && song.form.length;
    const formHtml = hasForm ? song.form.filter(f => song.sections[f.section]).map((f, i) => {
      const sec = song.sections[f.section];
      return `${i ? '<span class="arrow" aria-hidden="true">→</span>' : ""}<span class="step">${esc(sec.name)}${f.repeat > 1 ? ` · ${f.repeat}×` : ""}</span>`;
    }).join("") : "";

    const seen = new Set();
    const sectionsHtml = hasForm ? song.form.filter(f => song.sections[f.section] && !seen.has(f.section) && seen.add(f.section)).map(f => {
      const sec = song.sections[f.section];
      const plays = song.form.filter(x => x.section === f.section).reduce((n, x) => n + (x.repeat || 1), 0);
      return `
        <div class="sec">
          <div class="sec-label"><b>${esc(sec.name)}</b>${plays > 1 ? `<span>${plays}× spielen</span>` : ""}</div>
          <div class="sec-body">
            <div class="bars">${renderBars(sec.bars)}</div>
            ${sec.note ? `<div class="sec-note">${esc(sec.note)}</div>` : ""}
          </div>
        </div>`;
    }).join("") : `<div class="empty">Für diesen Song gibt es noch keinen Ablauf.<br>
        <a class="btn" href="#/edit/${encodeURIComponent(song.id)}">Ablauf eintragen</a></div>`;

    const navLink = (s, dir) => s
      ? `<a class="${dir}" href="#/song/${encodeURIComponent(s.id)}" data-dir="${dir}" aria-label="${dir === "prev" ? "Vorheriger" : "Nächster"} Song: ${esc(s.title)}">
           ${dir === "prev" ? ICON.left : ""}<span><small>${dir === "prev" ? "Vorheriger" : "Nächster"}</small><b>${esc(s.title)}</b></span>${dir === "next" ? ICON.right : ""}</a>`
      : `<a class="${dir}" aria-disabled="true"><span><small>${dir === "prev" ? "Anfang" : "Ende"} der Liste</small></span></a>`;

    app.className = "has-songnav" + (navDir ? " slide-" + navDir : "");
    navDir = "";
    app.innerHTML = `
      <div class="nav-row">
        <a class="btn glass" href="#/">${ICON.left.replace("<svg", '<svg class="ico"')} Songs</a>
        <span class="pos">${idx + 1} von ${all.length}</span>
        <a class="btn glass tint" href="#/edit/${encodeURIComponent(song.id)}">Bearbeiten</a>
      </div>
      <div class="song-head">
        <div>
          <h1>${esc(song.title)}</h1>
          ${song.artist ? `<div class="artist">${esc(song.artist)}</div>` : ""}
        </div>
        <div class="meta">
          ${song.capo ? `<span class="pill accent">Kapo ${song.capo}</span>` : `<span class="pill">ohne Kapo</span>`}
          ${song.time ? `<span class="pill">${esc(song.time)}</span>` : ""}
          ${song.status === "entwurf" ? '<span class="pill warn">Entwurf</span>' : song.status === "neu" ? '<span class="pill">offen</span>' : ""}
          ${song.spotify ? `<a class="pill link" href="${esc(song.spotify)}" target="_blank" rel="noopener">Spotify ↗</a>` : ""}
        </div>
      </div>
      ${hasForm ? `<div class="form" aria-label="Ablauf">${formHtml}</div>` : ""}
      ${song.info ? `<div class="info">${esc(song.info)}</div>` : ""}
      <div class="sheet">${sectionsHtml}</div>

      <h2 class="section-title">Probennotizen</h2>
      <form class="add">
        <textarea rows="1" placeholder="z. B. Teil 2 nur 1×, Trio in D …" aria-label="Neue Probennotiz"></textarea>
        <button class="btn prominent" type="submit">Hinzufügen</button>
      </form>
      <ul class="note-list"></ul>

      <nav class="songnav glass" aria-label="Songs blättern">${navLink(prev, "prev")}${navLink(next, "next")}</nav>`;

    app.querySelectorAll(".songnav a[data-dir]").forEach(a => a.addEventListener("click", () => { navDir = a.dataset.dir; }));

    const list = app.querySelector(".note-list");
    const drawNotes = () => {
      list.innerHTML = GB.notesOf(song.id).map(n => `
        <li><span class="d">${fmtDate(n.t)}</span><span class="tx">${esc(n.text)}</span>
        <button class="del" data-t="${n.t}" aria-label="Notiz löschen">${ICON.trash}</button></li>`).join("");
    };
    drawNotes();
    const ta = app.querySelector(".add textarea");
    ta.addEventListener("input", () => { ta.style.height = "auto"; ta.style.height = ta.scrollHeight + "px"; });
    app.querySelector(".add").onsubmit = e => {
      e.preventDefault();
      const v = ta.value.trim(); if (!v) return;
      GB.addNote(song.id, v); ta.value = ""; ta.style.height = ""; drawNotes();
    };
    list.onclick = e => {
      const b = e.target.closest(".del"); if (!b) return;
      if (confirm("Diese Notiz löschen?")) { GB.removeNote(song.id, +b.dataset.t); drawNotes(); toast("Notiz gelöscht"); }
    };
  }

  function go(dir) {
    if (!current) return;
    const s = current[dir];
    if (!s) return;
    navDir = dir;
    location.hash = "#/song/" + encodeURIComponent(s.id);
  }

  /* Wischen als Abkürzung (gestures.md: ergänzt die Leiste, ersetzt sie nicht) */
  let touch = null;
  app.addEventListener("touchstart", e => {
    if (!app.classList.contains("has-songnav") || e.touches.length !== 1) { touch = null; return; }
    const t = e.touches[0];
    if (t.clientX < 24 || t.clientX > window.innerWidth - 24 || e.target.closest("textarea, input")) { touch = null; return; }
    touch = { x: t.clientX, y: t.clientY, t: Date.now() };
  }, { passive: true });
  app.addEventListener("touchend", e => {
    if (!touch) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - touch.x, dy = t.clientY - touch.y;
    if (Math.abs(dx) > 80 && Math.abs(dy) < 50 && Date.now() - touch.t < 700) go(dx < 0 ? "next" : "prev");
    touch = null;
  }, { passive: true });

  /* Tastatur und Bluetooth-Pedal (senden meist Pfeil- oder Bild-Tasten) */
  document.addEventListener("keydown", e => {
    if (e.key === "Escape") { closeSheet(); return; }
    if (!app.classList.contains("has-songnav") || (e.target.closest && e.target.closest("input, textarea, select")) || e.metaKey || e.ctrlKey || e.altKey) return;
    const scrollable = document.documentElement.scrollHeight > window.innerHeight + 4;
    const nextKeys = ["ArrowRight", "PageDown"].concat(scrollable ? [] : ["ArrowDown", " "]);
    const prevKeys = ["ArrowLeft", "PageUp"].concat(scrollable ? [] : ["ArrowUp"]);
    if (nextKeys.includes(e.key)) { e.preventDefault(); go("next"); }
    if (prevKeys.includes(e.key)) { e.preventDefault(); go("prev"); }
  });

  /* ---------- Griffe ---------- */
  function voicingCards(pc, type) {
    const nm = C.name(pc, type);
    return C.voicings(pc, type).map(v => `<figure class="voicing">${C.svg(v, nm)}<figcaption>${esc(v.label)}</figcaption></figure>`).join("")
      || `<p class="secondary">Keine Griffe gefunden.</p>`;
  }

  function renderLibrary(rootName, typeId) {
    requestAnimationFrame(() => app.querySelectorAll(".seg").forEach(box => placeThumb(box, box.querySelector(".on"), "lib-" + box.getAttribute("aria-label"))));
    setNav("griffe");
    app.className = "";
    const pc = Math.max(0, C.ROOTS.indexOf(rootName || "A"));
    const type = C.TYPES.some(t => t.id === typeId) ? typeId : "dur";
    const ours = ["E", "A", "D", "G", "C", "H7", "E7", "A7", "D7", "G7"];
    const chip = c => { const p = C.parse(c); return `<a class="chip" href="#/griffe/${encodeURIComponent(p.root)}/${p.type}">${c}</a>`; };
    app.innerHTML = `
      <div class="list-head"><h1 class="large-title">Griffe</h1></div>
      <div class="quick" aria-label="Unsere Griffe">${ours.map(chip).join("")}</div>
      <div><div class="seg" role="group" aria-label="Grundton">
        ${C.ROOTS.map((r, i) => `<a class="${i === pc ? "on" : ""}" ${i === pc ? 'aria-current="true"' : ""} href="#/griffe/${encodeURIComponent(r)}/${type}">${r}</a>`).join("")}
      </div></div>
      <div><div class="seg" role="group" aria-label="Akkordtyp">
        ${C.TYPES.map(t => `<a class="${t.id === type ? "on" : ""}" ${t.id === type ? 'aria-current="true"' : ""} href="#/griffe/${encodeURIComponent(C.ROOTS[pc])}/${t.id}">${t.label}</a>`).join("")}
      </div></div>
      <h2 class="chord-name">${esc(C.name(pc, type))}</h2>
      <div class="voicings">${voicingCards(pc, type)}</div>
      <p class="footnote" style="margin-top:16px">Deutsche Schreibweise: H = engl. B, B = engl. B♭. Mit Kapo 1 klingt jeder Griff einen Halbton höher (Griff A klingt als B).</p>`;
  }

  /* ---------- Sheets ---------- */
  const overlay = document.createElement("div");
  overlay.className = "overlay"; overlay.hidden = true;
  document.body.appendChild(overlay);
  function openSheet(html, center) {
    overlay.innerHTML = `<div class="sheet-modal${center ? " center" : ""}" role="dialog" aria-modal="true">${center ? "" : '<div class="grabber" aria-hidden="true"></div>'}${html}</div>`;
    overlay.hidden = false;
    return overlay.firstElementChild;
  }
  function closeSheet() { overlay.hidden = true; overlay.innerHTML = ""; }
  overlay.addEventListener("click", e => { if (e.target === overlay || e.target.closest("[data-close]")) closeSheet(); });
  // Nach unten wischen schließt das Sheet
  let sheetY = null;
  overlay.addEventListener("touchstart", e => { const m = overlay.firstElementChild; sheetY = m && m.scrollTop === 0 ? e.touches[0].clientY : null; }, { passive: true });
  overlay.addEventListener("touchend", e => { if (sheetY !== null && e.changedTouches[0].clientY - sheetY > 90) closeSheet(); sheetY = null; }, { passive: true });

  /* Akkord im Song antippen -> Griffe */
  app.addEventListener("click", e => {
    const b = e.target.closest(".chordlink"); if (!b) return;
    const p = C.parse(b.dataset.chord);
    if (!p) return;
    openSheet(`
      <div class="sheet-head">
        <a class="btn glass" href="#/griffe/${encodeURIComponent(p.root)}/${p.type}">Alle Griffe</a>
        <h2 class="chord">${esc(C.name(p.pc, p.type))}</h2>
        <button class="btn glass tint" data-close>Fertig</button>
      </div>
      <div class="voicings">${voicingCards(p.pc, p.type)}</div>`);
  });

  /* Einstellungen */
  function openSettings() {
    const m = openSheet(`
      <div class="sheet-head"><span></span><h2>Einstellungen</h2><button class="btn glass tint" data-close>Fertig</button></div>

      <h3 class="section-title">Darstellung</h3>
      <div class="group">
        <div class="row"><span class="lbl">Erscheinungsbild</span>
          <span class="seg" id="s-theme" role="group" aria-label="Erscheinungsbild">
            ${[["auto", "Automatisch"], ["light", "Hell"], ["dark", "Dunkel"]].map(([v, l]) => `<button data-theme="${v}" class="${theme === v ? "on" : ""}" aria-pressed="${theme === v}">${l}</button>`).join("")}
          </span></div>
        <div class="row"><span class="lbl">Schriftgröße</span><span class="secondary" id="s-scale">${Math.round(scale * 100)} %</span>
          <span class="stepper"><button id="s-minus" aria-label="Kleiner">−</button><button id="s-plus" aria-label="Größer">+</button></span></div>
        <div class="row"><span class="lbl">Bildschirm anlassen</span>
          <label class="switch"><input type="checkbox" id="s-wake" role="switch"${GB.get("wake", false) ? " checked" : ""} aria-label="Bildschirm anlassen"><span></span></label></div>
      </div>
      <p class="help">„Automatisch“ folgt dem iPad. Der Mond-Knopf oben schaltet direkt um.</p>

      <h3 class="section-title">Abgleich über GitHub</h3>
      <div id="s-sync"></div>

      <h3 class="section-title">Sicherung als Datei</h3>
      <div class="group">
        <button class="row btn" id="s-export">Sicherung exportieren …</button>
        <label class="row btn">Sicherung importieren …<input id="s-import" type="file" accept="application/json,.json" hidden></label>
      </div>
      <p class="help">Enthält Notizen, Änderungen und Reihenfolge. Beim Importieren wird zusammengeführt, nichts geht verloren.</p>`, true);

    m.querySelector("#s-minus").onclick = () => { scale = Math.max(0.8, +(scale - 0.1).toFixed(1)); GB.set("scale", scale); applyScale(); m.querySelector("#s-scale").textContent = Math.round(scale * 100) + " %"; };
    m.querySelector("#s-plus").onclick = () => { scale = Math.min(1.5, +(scale + 0.1).toFixed(1)); GB.set("scale", scale); applyScale(); m.querySelector("#s-scale").textContent = Math.round(scale * 100) + " %"; };
    m.querySelector("#s-wake").onchange = e => setWake(e.target.checked);
    const segT = m.querySelector("#s-theme");
    requestAnimationFrame(() => placeThumb(segT, segT.querySelector(".on")));
    segT.onclick = e => {
      const b = e.target.closest("button"); if (!b) return;
      setTheme(b.dataset.theme);
      segT.querySelectorAll("button").forEach(x => { const on = x === b; x.classList.toggle("on", on); x.setAttribute("aria-pressed", on); });
      placeThumb(segT, b);
    };
    if (!("wakeLock" in navigator)) m.querySelector("#s-wake").closest(".row").hidden = true;

    m.querySelector("#s-export").onclick = () => {
      const blob = new Blob([JSON.stringify(GB.snapshot(), null, 2)], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `songbuch-sicherung-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    };
    m.querySelector("#s-import").onchange = async e => {
      const f = e.target.files[0]; if (!f) return;
      try { GB.absorb(JSON.parse(await f.text())); GB.touch(); toast("Sicherung importiert"); closeSheet(); route(); }
      catch { toast("Datei nicht lesbar"); }
    };
    drawSyncSettings(m.querySelector("#s-sync"));
  }

  function drawSyncSettings(box) {
    const c = Sync.cfg();
    const st = Sync.state();
    const statusText = {
      ok: "Abgeglichen" + (st.last ? " · " + fmtTime(st.last) : ""), pending: "Änderungen warten …", busy: "Gleiche ab …",
      offline: "Offline – wird später abgeglichen", error: "Fehler: " + st.message, off: "Nicht verbunden"
    }[st.status];
    if (c && c.token) {
      box.innerHTML = `
        <div class="group">
          <div class="row"><span class="lbl">Repo</span><span class="secondary">${esc(c.repo)}</span></div>
          <div class="row"><span class="lbl">Status</span><span class="${st.status === "error" ? "status-err" : "secondary"}">${esc(statusText)}</span></div>
          <button class="row btn" id="s-now">Jetzt abgleichen</button>
          <button class="row btn destructive" id="s-off">Verbindung trennen</button>
        </div>
        <p class="help">Notizen, Änderungen und Reihenfolge landen in <code>${esc(c.path || "songbuch-daten.json")}</code> im privaten Repo. Das Token liegt nur auf diesem Gerät.</p>`;
      box.querySelector("#s-now").onclick = () => Sync.run();
      box.querySelector("#s-off").onclick = () => {
        if (confirm("Verbindung trennen? Die Daten bleiben auf dem Gerät und im Repo, es wird nur nicht mehr abgeglichen.")) { Sync.disconnect(); drawSyncSettings(box); }
      };
      return;
    }
    box.innerHTML = `
      <div class="group">
        <div class="row"><label for="s-repo">Repo</label><input id="s-repo" type="text" placeholder="benutzer/galgen-daten" autocapitalize="off" autocorrect="off" spellcheck="false" value="${esc((c && c.repo) || "")}"></div>
        <div class="row"><label for="s-token">Token</label><input id="s-token" type="password" placeholder="github_pat_…" autocomplete="off"></div>
        <button class="row btn" id="s-connect">Verbinden</button>
      </div>
      <p class="help" id="s-msg"></p>
      <div class="help">Einmalig einrichten:
        <ol>
          <li>Auf github.com ein <b>privates</b> Repo anlegen, z. B. <code>galgen-daten</code>.</li>
          <li>Einstellungen → Developer settings → Fine-grained tokens → neues Token: nur dieses Repo, Berechtigung „Contents: Read and write“.</li>
          <li>Repo und Token hier eintragen. Auf jedem weiteren Gerät genauso.</li>
        </ol>
      </div>`;
    box.querySelector("#s-connect").onclick = async () => {
      const repo = box.querySelector("#s-repo").value.trim().replace(/^https:\/\/github\.com\//, "").replace(/\/$/, "");
      const token = box.querySelector("#s-token").value.trim();
      const msg = box.querySelector("#s-msg");
      if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) { msg.innerHTML = '<span class="status-err">Repo bitte als benutzer/name angeben.</span>'; return; }
      if (!token) { msg.innerHTML = '<span class="status-err">Bitte das Token eintragen.</span>'; return; }
      msg.textContent = "Prüfe Zugang …";
      try {
        const info = await Sync.test({ repo, token });
        if (!info.private) { msg.innerHTML = '<span class="status-err">Das Repo ist öffentlich. Bitte ein privates Repo nehmen – sonst sind die Notizen für alle lesbar.</span>'; return; }
        Sync.configure({ repo, token, branch: info.branch, path: "songbuch-daten.json" });
        toast("Verbunden");
        drawSyncSettings(box);
      } catch (e) {
        msg.innerHTML = `<span class="status-err">${esc(e instanceof TypeError ? "Keine Verbindung zu GitHub." : e.message)}</span>`;
      }
    };
  }

  document.getElementById("btn-settings").onclick = openSettings;

  /* Abgleich-Knopf in der Toolbar */
  const syncBtn = document.getElementById("btn-sync");
  const syncLabels = { ok: "Abgeglichen", pending: "Änderungen warten", busy: "Gleiche ab", offline: "Offline", error: "Abgleich fehlgeschlagen", off: "" };
  function showSync(st) {
    syncBtn.hidden = !Sync.configured();
    syncBtn.dataset.status = st.status;
    syncBtn.setAttribute("aria-label", "Abgleich: " + (syncLabels[st.status] || ""));
    syncBtn.title = syncLabels[st.status] + (st.status === "error" ? " – " + st.message : "");
    const box = overlay.querySelector("#s-sync");
    if (box && !box.querySelector("#s-repo")) drawSyncSettings(box);
  }
  Sync.subscribe(showSync);
  syncBtn.onclick = () => { const st = Sync.state(); if (st.status === "error") toast(st.message); Sync.run(); };
  Sync.onRemoteChange = () => {
    // Neue Daten von einem anderen Gerät: Ansicht auffrischen, aber nicht beim Tippen oder Bearbeiten
    const typing = document.activeElement && document.activeElement.matches("input, textarea");
    if (!typing && !location.hash.startsWith("#/edit") && !location.hash.startsWith("#/neu") && overlay.hidden) route();
  };
  showSync(Sync.state());
  Sync.run();

  /* ---------- Routing ---------- */
  function route() {
    closeSheet();
    const parts = location.hash.replace(/^#\/?/, "").split("/").map(decodeURIComponent);
    current = null;
    if (parts[0] === "song" || parts[0] === "edit") {
      const song = GB.song(parts[1]);
      if (!song) { location.hash = "#/"; return; }
      document.title = song.title + " · Galgenberg Songbuch";
      if (parts[0] === "edit") { setNav("songs"); app.className = ""; GBEditor.render(app, song); }
      else renderSong(song);
    } else if (parts[0] === "neu") {
      document.title = "Neuer Song · Galgenberg Songbuch";
      setNav("songs"); app.className = "";
      GBEditor.render(app, null);
    } else if (parts[0] === "griffe") {
      document.title = "Griffe · Galgenberg Songbuch";
      renderLibrary(parts[1], parts[2]);
    } else {
      document.title = "Galgenberg Songbuch";
      renderList();
    }
    window.scrollTo(0, 0);
  }
  window.addEventListener("hashchange", route);
  route();

  /* ---------- Offline (PWA) ---------- */
  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
    navigator.serviceWorker.register("sw.js").catch(e => console.warn("SW", e));
  }
})();
