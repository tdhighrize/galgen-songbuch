/*
 * Datenschicht. Alles, was in der App geändert wird (Abläufe, neue Songs,
 * Reihenfolge, Probennotizen), liegt im Speicher des Geräts (localStorage)
 * und überlagert die Songs aus data/songs.js. Der Abgleich (sync.js) führt
 * diesen Stand mit einer Datei im privaten GitHub-Repo zusammen.
 *
 * Damit Löschen auch auf anderen Geräten ankommt, wird nichts wirklich
 * entfernt, sondern als gelöscht markiert (mit Zeitstempel).
 */
window.GB = (function () {
  const PREFIX = "gb-";
  const get = (k, d) => { try { return JSON.parse(localStorage.getItem(PREFIX + k)) ?? d; } catch { return d; } };
  const set = (k, v) => localStorage.setItem(PREFIX + k, JSON.stringify(v));
  const clone = o => JSON.parse(JSON.stringify(o));
  const listeners = [];
  const changed = () => listeners.forEach(fn => fn());
  const onChange = fn => listeners.push(fn);

  /* ---------- Songs ---------- */
  const edits = () => get("edits", {});

  function songs() {
    const ed = edits();
    const live = e => e && !e.deleted;
    const base = window.SONGS.map(s => (live(ed[s.id]) ? { ...ed[s.id], id: s.id, edited: true } : s));
    const custom = Object.values(ed).filter(s => live(s) && s.custom && !window.SONGS.some(b => b.id === s.id));
    const all = [...base, ...custom];
    const ids = order().ids;
    const pos = s => { const i = ids.indexOf(s.id); return i < 0 ? 100000 + all.indexOf(s) : i; };
    return all.sort((a, b) => pos(a) - pos(b));
  }
  const song = id => songs().find(s => s.id === id);
  const original = id => window.SONGS.find(s => s.id === id);

  function saveSong(s) {
    const ed = edits();
    const copy = clone(s);
    delete copy.edited;
    copy.updated = Date.now();
    ed[s.id] = copy;
    set("edits", ed); changed();
  }
  /* Zurücksetzen (Repo-Song) bzw. Löschen (eigener Song) */
  function resetSong(id) {
    const ed = edits();
    ed[id] = { id, deleted: true, updated: Date.now() };
    set("edits", ed); changed();
  }
  function newId(title) {
    const base = (title || "song").toLowerCase()
      .replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss")
      .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "song";
    let id = base, n = 2;
    while (song(id) || edits()[id]) id = base + "-" + n++;
    return id;
  }

  /* ---------- Reihenfolge ---------- */
  function order() {
    const o = get("order", { ids: [], updated: 0 });
    return Array.isArray(o) ? { ids: o, updated: 1 } : o;   // altes Format (nur Liste)
  }
  const setOrder = ids => { set("order", { ids, updated: Date.now() }); changed(); };

  /* ---------- Probennotizen ---------- */
  const rawNotes = () => get("notes", {});
  function allNotes() {
    const out = {};
    for (const [id, list] of Object.entries(rawNotes())) {
      const live = list.filter(n => !n.deleted);
      if (live.length) out[id] = live;
    }
    return out;
  }
  const notesOf = id => allNotes()[id] || [];
  function addNote(id, text) {
    const a = rawNotes();
    a[id] = [{ t: Date.now(), text }, ...(a[id] || [])];
    set("notes", a); changed();
  }
  function removeNote(id, t) {
    const a = rawNotes();
    a[id] = (a[id] || []).map(n => (n.t === t ? { t, deleted: true, u: Date.now() } : n));
    set("notes", a); changed();
  }

  /* ---------- Gesamtstand, Zusammenführen ---------- */
  function snapshot() {
    return { app: "galgenberg-songbuch", version: 3, notes: rawNotes(), edits: edits(), order: order() };
  }

  /* Führt zwei Stände zusammen. Neuere Änderung gewinnt, Löschungen bleiben erhalten. */
  function merge(a, b) {
    const notes = {};
    for (const id of new Set([...Object.keys(a.notes || {}), ...Object.keys(b.notes || {})])) {
      const byT = new Map();
      for (const n of [...((a.notes || {})[id] || []), ...((b.notes || {})[id] || [])]) {
        const have = byT.get(n.t);
        if (!have || (n.deleted && !have.deleted)) byT.set(n.t, n);
      }
      notes[id] = [...byT.values()].sort((x, y) => y.t - x.t);
    }
    const edits = { ...(a.edits || {}) };
    for (const [id, s] of Object.entries(b.edits || {})) {
      if (!edits[id] || (s.updated || 0) > (edits[id].updated || 0)) edits[id] = s;
    }
    const oa = Array.isArray(a.order) ? { ids: a.order, updated: 1 } : (a.order || { ids: [], updated: 0 });
    const ob = Array.isArray(b.order) ? { ids: b.order, updated: 1 } : (b.order || { ids: [], updated: 0 });
    const order = (ob.updated || 0) > (oa.updated || 0) ? ob : oa;
    return { app: "galgenberg-songbuch", version: 3, notes, edits, order };
  }

  /* Übernimmt einen fremden Stand (Datei oder GitHub) in den Gerätespeicher. */
  function absorb(data) {
    const m = merge(snapshot(), data || {});
    set("notes", m.notes); set("edits", m.edits); set("order", m.order);
    return m;
  }

  return { get, set, clone, onChange, touch: changed, songs, song, original, saveSong, resetSong, newId, setOrder,
           allNotes, notesOf, addNote, removeNote, snapshot, merge, absorb };
})();
