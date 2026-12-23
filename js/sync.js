/*
 * Abgleich über GitHub: Notizen, Änderungen und Reihenfolge liegen als eine
 * JSON-Datei in einem PRIVATEN Repo. Jedes Gerät liest sie, führt sie mit dem
 * eigenen Stand zusammen und schreibt das Ergebnis zurück.
 *
 * Zugang: ein „fine-grained“ GitHub-Token, das nur dieses eine Repo darf
 * (Contents: Read and write). Es liegt nur im Speicher dieses Geräts.
 */
window.Sync = (function () {
  const API = "https://api.github.com";
  let state = { status: "off", last: GB.get("sync-last", 0), message: "" };
  let busy = false, again = false, timer = null;
  const listeners = [];

  const cfg = () => GB.get("sync", null);
  const configured = () => { const c = cfg(); return !!(c && c.repo && c.token); };
  function setState(patch) {
    state = { ...state, ...patch };
    if (patch.last) GB.set("sync-last", patch.last);
    listeners.forEach(fn => fn(state));
  }

  /* UTF-8-sicheres Base64 */
  const b64encode = str => { const bytes = new TextEncoder().encode(str); let bin = ""; bytes.forEach(b => { bin += String.fromCharCode(b); }); return btoa(bin); };
  const b64decode = b64 => new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\s/g, "")), c => c.charCodeAt(0)));

  /* JSON mit sortierten Schlüsseln, damit gleicher Inhalt gleich aussieht */
  const stable = v => Array.isArray(v) ? `[${v.map(stable).join(",")}]`
    : v && typeof v === "object" ? `{${Object.keys(v).sort().map(k => JSON.stringify(k) + ":" + stable(v[k])).join(",")}}`
    : JSON.stringify(v);

  async function gh(path, opts = {}, c = cfg()) {
    const res = await fetch(API + path, {
      ...opts,
      cache: "no-store",
      headers: { "Authorization": "Bearer " + c.token, "Accept": "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28", ...(opts.headers || {}) }
    });
    return res;
  }
  const filePath = c => `/repos/${c.repo}/contents/${encodeURIComponent(c.path || "songbuch-daten.json")}`;

  function explain(status) {
    if (status === 401) return "Token ungültig oder abgelaufen.";
    if (status === 403) return "Token hat keine Schreibrechte für dieses Repo.";
    if (status === 404) return "Repo nicht gefunden oder Token hat keinen Zugriff.";
    return "GitHub antwortet mit Fehler " + status + ".";
  }

  /* Verbindung prüfen, bevor sie gespeichert wird */
  async function test(c) {
    const r = await gh(`/repos/${c.repo}`, {}, c);
    if (!r.ok) throw new Error(explain(r.status));
    const repo = await r.json();
    if (repo.permissions && !repo.permissions.push) throw new Error("Token darf in dieses Repo nicht schreiben.");
    return { private: repo.private, branch: repo.default_branch };
  }

  async function runOnce() {
    const c = cfg();
    const branch = c.branch || "main";
    const r = await gh(filePath(c) + "?ref=" + encodeURIComponent(branch));
    let remote = null, sha = undefined;
    if (r.status === 404) remote = null;
    else if (!r.ok) throw Object.assign(new Error(explain(r.status)), { status: r.status });
    else { const j = await r.json(); sha = j.sha; remote = JSON.parse(b64decode(j.content)); }

    const before = stable(GB.snapshot());
    const merged = GB.absorb(remote || {});
    const remoteChangedUs = stable(merged) !== before;

    if (!remote || stable(merged) !== stable(GB.merge(remote, {}))) {
      const body = { message: "Songbuch: Abgleich " + new Date().toLocaleString("de-DE"), content: b64encode(JSON.stringify(merged, null, 2)), branch };
      if (sha) body.sha = sha;
      const p = await gh(filePath(c), { method: "PUT", body: JSON.stringify(body), headers: { "Content-Type": "application/json" } });
      if (p.status === 409 || p.status === 422) throw Object.assign(new Error("conflict"), { conflict: true });
      if (!p.ok) throw Object.assign(new Error(explain(p.status)), { status: p.status });
    }
    return remoteChangedUs;
  }

  async function run() {
    if (!configured()) { setState({ status: "off" }); return; }
    if (busy) { again = true; return; }
    if (!navigator.onLine) { setState({ status: "offline", message: "Offline – wird später abgeglichen." }); return; }
    busy = true; setState({ status: "busy", message: "" });
    try {
      let changed = false;
      for (let attempt = 0; ; attempt++) {
        try { changed = await runOnce(); break; }
        catch (e) { if (!e.conflict || attempt >= 2) throw e; }   // jemand war schneller: neu lesen
      }
      setState({ status: "ok", last: Date.now(), message: "" });
      if (changed) Sync.onRemoteChange && Sync.onRemoteChange();
    } catch (e) {
      const offline = e instanceof TypeError;
      setState({ status: offline ? "offline" : "error", message: offline ? "Offline – wird später abgeglichen." : e.message });
    } finally {
      busy = false;
      if (again) { again = false; run(); }
    }
  }

  /* Nach jeder Änderung kurz warten, dann abgleichen */
  GB.onChange(() => {
    if (!configured()) return;
    setState({ status: "pending" });
    clearTimeout(timer);
    timer = setTimeout(run, 2500);
  });
  window.addEventListener("online", run);
  let lastVisible = 0;
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && Date.now() - lastVisible > 30000) { lastVisible = Date.now(); run(); }
  });

  function configure(c) { GB.set("sync", c); run(); }
  function disconnect() { GB.set("sync", null); setState({ status: "off", message: "" }); }

  const Sync = { run, test, configure, disconnect, configured, cfg, state: () => state, subscribe: fn => listeners.push(fn), onRemoteChange: null };
  return Sync;
})();
