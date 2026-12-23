/*
 * Editor für einen Song: Angaben, Teile mit Akkorden (Takt antippen, dann Akkord
 * antippen) und Ablauf. Gespeichert wird auf dem Gerät (siehe store.js).
 */
window.GBEditor = (function () {
  const C = window.Chords;
  const esc = s => window.esc(s);
  const PALETTE = ["E", "A", "D", "G", "C", "H7", "E7", "A7", "D7", "G7", "Am", "Em", "Dm", "F"];
  const PRESETS = ["Einleitung", "Teil 1", "Teil 2", "Teil 3", "Trio", "Zwischenspiel", "Schluss"];
  const TIMES = ["2/4", "3/4", "4/4", "6/8"];
  const STATUS = [["neu", "offen"], ["entwurf", "Entwurf"], ["fertig", "fertig"]];

  function render(app, song) {
    const isNew = !song;
    const s = isNew
      ? { id: "", title: "", artist: "", capo: 1, time: "2/4", status: "entwurf", custom: true, form: [], sections: {} }
      : GB.clone(song);
    s.form = s.form || [];
    s.sections = s.sections || {};
    if (!Object.keys(s.sections).length) {
      s.sections.s1 = { name: "Teil 1", bars: Array(16).fill("") };
      s.form = [{ section: "s1" }];
    }
    let sel = null;          // { sec, i } – ausgewählter Takt
    let split = false;       // zweiter Akkord im selben Takt
    let dirty = false;
    let otherOpen = false;   // Eingabefeld für weitere Akkorde
    const touch = () => { dirty = true; };
    const original = !isNew && GB.original(s.id);
    const extra = [];        // zusätzlich verwendete Akkorde für die Palette
    Object.values(s.sections).forEach(sec => sec.bars.forEach(b => b.split(/\s+/).forEach(c => {
      if (c && c !== "%" && !PALETTE.includes(c) && !extra.includes(c)) extra.push(c);
    })));

    app.innerHTML = `
      <div class="ed-head">
        <button class="btn glass" id="ed-cancel">Abbrechen</button>
        <h1>${isNew ? "Neuer Song" : "Song bearbeiten"}</h1>
        <button class="btn prominent" id="ed-save">Fertig</button>
      </div>

      <div class="group">
        <div class="row"><label for="f-title">Titel</label><input id="f-title" type="text" value="${esc(s.title)}" placeholder="Songtitel"></div>
        <div class="row"><label for="f-artist">Interpret</label><input id="f-artist" type="text" value="${esc(s.artist)}" placeholder="optional"></div>
        <div class="row"><label for="f-capo">Kapo</label><select id="f-capo">${[0, 1, 2, 3, 4, 5, 6, 7].map(n => `<option value="${n}"${(s.capo || 0) === n ? " selected" : ""}>${n ? n + ". Bund" : "ohne"}</option>`).join("")}</select></div>
        <div class="row"><label for="f-time">Takt</label><select id="f-time"><option value="">–</option>${TIMES.map(t => `<option${s.time === t ? " selected" : ""}>${t}</option>`).join("")}</select></div>
        <div class="row"><label for="f-status">Status</label><select id="f-status">${STATUS.map(([v, l]) => `<option value="${v}"${s.status === v ? " selected" : ""}>${l}</option>`).join("")}</select></div>
        <div class="row"><label for="f-info">Hinweis</label><input id="f-info" type="text" value="${esc(s.info)}" placeholder="z. B. Bum – Zack, Bass wechselnd"></div>
      </div>

      <h2 class="section-title">Teile · Takt antippen, dann Akkord wählen</h2>
      <div id="ed-sections"></div>
      <div class="ed-add"><span class="footnote">Teil hinzufügen:</span> ${PRESETS.map(p => `<button class="btn small" data-add="${esc(p)}">${esc(p)}</button>`).join("")}</div>

      <h2 class="section-title">Ablauf</h2>
      <div id="ed-form" class="group"></div>
      <div class="ed-add" style="margin-top:8px"><button class="btn small" id="ed-step">+ Schritt</button></div>

      <div class="ed-danger">
        ${original && song.edited ? `<button class="btn destructive" id="ed-reset">Auf Original zurücksetzen</button>` : ""}
        ${!isNew && s.custom ? `<button class="btn destructive" id="ed-delete">Song löschen</button>` : ""}
      </div>
      <div class="palette glass" id="ed-palette" hidden></div>
      <div class="palette-spacer"></div>`;

    const $ = q => app.querySelector(q);
    const secBox = $("#ed-sections"), formBox = $("#ed-form"), pal = $("#ed-palette");

    /* ---- Angaben ---- */
    const bind = (id, key, conv = v => v) => { $(id).addEventListener("input", e => { s[key] = conv(e.target.value); touch(); }); };
    bind("#f-title", "title"); bind("#f-artist", "artist"); bind("#f-info", "info");
    bind("#f-capo", "capo", Number); bind("#f-time", "time"); bind("#f-status", "status");

    /* ---- Teile ---- */
    function barHtml(id, b, i) {
      const on = sel && sel.sec === id && sel.i === i ? " on" : "";
      const label = b === "%" ? "%" : b ? b.split(/\s+/).map(esc).join(" ") : "";
      return `<button class="ebar${on}${b === "%" ? " repeat" : ""}" data-sec="${id}" data-i="${i}"><span class="num">${i + 1}</span>${label}</button>`;
    }
    function drawSections() {
      secBox.innerHTML = Object.entries(s.sections).map(([id, sec]) => `
        <div class="ed-sec" data-sec="${id}">
          <div class="ed-sec-head">
            <input class="sec-name" data-sec="${id}" value="${esc(sec.name)}" aria-label="Name des Teils">
            <span class="footnote">${sec.bars.length} ${sec.bars.length === 1 ? "Takt" : "Takte"}</span>
            <button class="btn small" data-act="add4" data-sec="${id}">+4 Takte</button>
            <button class="btn small" data-act="del4" data-sec="${id}">−4</button>
            <button class="btn small" data-act="dup" data-sec="${id}" title="Teil kopieren">Kopie</button>
            <button class="btn small destructive" data-act="delsec" data-sec="${id}">Löschen</button>
          </div>
          <div class="ebars">${sec.bars.map((b, i) => barHtml(id, b, i)).join("")}</div>
          <input class="sec-note-in" data-sec="${id}" value="${esc(sec.note)}" placeholder="Notiz zum Teil (optional)">
        </div>`).join("") || `<p class="footnote">Noch keine Teile.</p>`;
    }
    function redrawBars(id) {
      const box = secBox.querySelector(`.ed-sec[data-sec="${id}"] .ebars`);
      if (box) box.innerHTML = s.sections[id].bars.map((b, i) => barHtml(id, b, i)).join("");
    }
    function newSecId() { let n = 1; while (s.sections["s" + n]) n++; return "s" + n; }

    secBox.addEventListener("input", e => {
      const id = e.target.dataset.sec; if (!id) return;
      if (e.target.classList.contains("sec-name")) { s.sections[id].name = e.target.value; touch(); }
      if (e.target.classList.contains("sec-note-in")) { s.sections[id].note = e.target.value; touch(); }
    });
    secBox.addEventListener("change", e => { if (e.target.classList.contains("sec-name")) drawForm(); });
    secBox.addEventListener("click", e => {
      const bar = e.target.closest(".ebar");
      if (bar) {
        const prev = sel && sel.sec;
        sel = { sec: bar.dataset.sec, i: +bar.dataset.i };
        if (prev && prev !== sel.sec) redrawBars(prev);
        redrawBars(sel.sec); drawPalette();
        return;
      }
      const btn = e.target.closest("[data-act]"); if (!btn) return;
      const id = btn.dataset.sec, sec = s.sections[id];
      if (btn.dataset.act === "add4") sec.bars.push("", "", "", "");
      if (btn.dataset.act === "del4") {
        if (sec.bars.length <= 1) return;
        sec.bars.splice(Math.max(1, sec.bars.length - 4));
        if (sel && sel.sec === id && sel.i >= sec.bars.length) sel = null;
      }
      if (btn.dataset.act === "dup") {
        const nid = newSecId();
        s.sections[nid] = { ...GB.clone(sec), name: sec.name + " (2)" };
        s.form.push({ section: nid });
        drawForm();
      }
      if (btn.dataset.act === "delsec") {
        if (!confirm(`„${sec.name}“ löschen?`)) return;
        delete s.sections[id];
        s.form = s.form.filter(f => f.section !== id);
        if (sel && sel.sec === id) sel = null;
        drawForm();
      }
      touch(); drawSections(); drawPalette();
    });
    app.querySelector(".ed-add").addEventListener("click", e => {
      const b = e.target.closest("[data-add]"); if (!b) return;
      const id = newSecId();
      const len = b.dataset.add === "Schluss" ? 1 : b.dataset.add === "Einleitung" ? 4 : 16;
      s.sections[id] = { name: b.dataset.add, bars: Array(len).fill("") };
      s.form.push({ section: id });
      sel = { sec: id, i: 0 };
      touch(); drawSections(); drawForm(); drawPalette();
      secBox.querySelector(`.ed-sec[data-sec="${id}"]`).scrollIntoView({ behavior: "smooth", block: "center" });
    });

    /* ---- Akkord-Palette ---- */
    function drawPalette() {
      pal.hidden = !sel;
      if (!sel) return;
      const sec = s.sections[sel.sec];
      const chords = [...PALETTE, ...extra];
      pal.innerHTML = `
        <div class="pal-info"><b>${esc(sec.name)}</b><span class="secondary">Takt ${sel.i + 1} von ${sec.bars.length}</span>
          <span class="pal-split"><label class="switch"><input type="checkbox" id="p-split" role="switch"${split ? " checked" : ""} aria-label="Zwei Akkorde im Takt"><span></span></label> 2 Akkorde im Takt</span>
          <button class="btn small" data-p="done">Fertig</button></div>
        <div class="pal-keys">
          ${chords.map(c => `<button class="key" data-c="${esc(c)}">${esc(c)}</button>`).join("")}
          <button class="key alt" data-p="other">Andere …</button>
          <button class="key alt" data-c="%">% wie vorher</button>
          <button class="key alt" data-p="clear">leeren</button>
          <button class="key alt" data-p="prev">◀</button>
          <button class="key alt" data-p="next">▶</button>
        </div>
        <form class="pal-other" ${otherOpen ? "" : "hidden"}>
          <input id="p-other" placeholder="Akkord, z. B. Hm, F#7, Esus4" autocorrect="off" spellcheck="false" aria-label="Anderer Akkord">
          <button class="btn prominent" type="submit">Setzen</button>
        </form>`;
      if (otherOpen) pal.querySelector("#p-other").focus();
    }
    function setChord(c) {
      const bars = s.sections[sel.sec].bars;
      const cur = bars[sel.i];
      if (split && c !== "%" && cur && cur !== "%" && cur.split(/\s+/).length === 1) bars[sel.i] = cur + " " + c;
      else bars[sel.i] = c;
      const full = !split || c === "%" || bars[sel.i].split(/\s+/).length >= 2;
      if (full && sel.i < bars.length - 1) sel.i++;
      touch(); redrawBars(sel.sec); drawPalette();
    }
    pal.addEventListener("change", e => { if (e.target.id === "p-split") split = e.target.checked; });
    pal.addEventListener("submit", e => {
      e.preventDefault();
      const v = pal.querySelector("#p-other").value.trim();
      if (!v) return;
      if (!C.parse(v)) { toast(`„${v}“ unbekannt – z. B. A, Am, A7, Amaj7, Asus4`); return; }
      if (!PALETTE.includes(v) && !extra.includes(v)) extra.push(v);
      otherOpen = false;
      setChord(v);
    });
    pal.addEventListener("click", e => {
      const k = e.target.closest("[data-c],[data-p]"); if (!k) return;
      const bars = s.sections[sel.sec].bars;
      if (k.dataset.c) return setChord(k.dataset.c);
      const p = k.dataset.p;
      if (p === "done") { const id = sel.sec; sel = null; redrawBars(id); drawPalette(); return; }
      if (p === "clear") { bars[sel.i] = ""; touch(); }
      if (p === "prev" && sel.i > 0) sel.i--;
      if (p === "next" && sel.i < bars.length - 1) sel.i++;
      if (p === "other") { otherOpen = !otherOpen; drawPalette(); return; }
      redrawBars(sel.sec); drawPalette();
    });

    /* ---- Ablauf ---- */
    function drawForm() {
      const opts = cur => Object.entries(s.sections).map(([id, sec]) => `<option value="${id}"${id === cur ? " selected" : ""}>${esc(sec.name)}</option>`).join("");
      formBox.innerHTML = s.form.map((f, i) => `
        <div class="ed-step row" data-i="${i}">
          <span class="no">${i + 1}.</span>
          <select data-f="sec">${opts(f.section)}</select>
          <span class="rep">
            <button class="btn small" data-f="minus" aria-label="Weniger Wiederholungen">−</button>
            <b>${f.repeat || 1}×</b>
            <button class="btn small" data-f="plus" aria-label="Mehr Wiederholungen">+</button>
          </span>
          <button class="btn small" data-f="up" aria-label="Nach oben"${i ? "" : " disabled"}>↑</button>
          <button class="btn small" data-f="down" aria-label="Nach unten"${i < s.form.length - 1 ? "" : " disabled"}>↓</button>
          <button class="btn small destructive" data-f="del" aria-label="Schritt entfernen">Entfernen</button>
        </div>`).join("") || `<div class="row footnote">Noch kein Ablauf.</div>`;
    }
    formBox.addEventListener("change", e => {
      const row = e.target.closest(".ed-step"); if (!row) return;
      s.form[+row.dataset.i].section = e.target.value; touch();
    });
    formBox.addEventListener("click", e => {
      const b = e.target.closest("[data-f]"); if (!b || b.tagName === "SELECT") return;
      const i = +b.closest(".ed-step").dataset.i, f = s.form[i];
      const a = b.dataset.f;
      if (a === "plus") f.repeat = Math.min(9, (f.repeat || 1) + 1);
      if (a === "minus") f.repeat = Math.max(1, (f.repeat || 1) - 1);
      if (f.repeat === 1) delete f.repeat;
      if (a === "up" && i > 0) [s.form[i - 1], s.form[i]] = [s.form[i], s.form[i - 1]];
      if (a === "down" && i < s.form.length - 1) [s.form[i + 1], s.form[i]] = [s.form[i], s.form[i + 1]];
      if (a === "del") s.form.splice(i, 1);
      touch(); drawForm();
    });
    $("#ed-step").onclick = () => {
      const first = Object.keys(s.sections)[0];
      if (!first) return toast("Erst einen Teil anlegen");
      s.form.push({ section: first }); touch(); drawForm();
    };

    /* ---- Speichern / Abbrechen ---- */
    const back = () => { location.hash = s.id ? "#/song/" + encodeURIComponent(s.id) : "#/"; };
    $("#ed-cancel").onclick = () => { if (!dirty || confirm("Änderungen verwerfen?")) back(); };
    $("#ed-save").onclick = () => {
      s.title = (s.title || "").trim();
      if (!s.title) { toast("Bitte einen Titel eingeben"); $("#f-title").focus(); return; }
      if (isNew) s.id = GB.newId(s.title);
      const hasChords = Object.values(s.sections).some(sec => sec.bars.some(b => b && b !== "%"));
      if (s.status === "neu" && hasChords) s.status = "entwurf";
      if (!s.time) delete s.time;
      GB.saveSong(s);
      dirty = false;
      toast("Gesichert");
      back();
    };
    const reset = $("#ed-reset");
    if (reset) reset.onclick = () => { if (confirm("Alle Änderungen an diesem Song verwerfen und das Original aus dem Songbuch zeigen?")) { GB.resetSong(s.id); back(); } };
    const del = $("#ed-delete");
    if (del) del.onclick = () => { if (confirm(`„${s.title}“ endgültig löschen? Das lässt sich nicht rückgängig machen.`)) { GB.resetSong(s.id); location.hash = "#/"; } };

    drawSections(); drawForm(); drawPalette();
  }

  return { render };
})();
