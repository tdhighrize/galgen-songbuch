/*
 * Songdaten. Ein Song = ein Objekt in window.SONGS.
 *
 * capo:    Kapo-Bund (bei uns meist 1 – Griffe bleiben einfach: E, A, D, G, C, H7 …)
 * time:    Taktart
 * status:  "neu" (noch kein Ablauf), "entwurf" (Vorschlag, nach Gehör prüfen), "fertig"
 * form:    Reihenfolge der Teile, repeat = wie oft
 * sections.<id>.bars: ein Eintrag pro Takt
 *   "A"     ganzer Takt A
 *   "A E7"  Takt geteilt
 *   "%"     wie vorheriger Takt
 * info:    eine kurze Zeile (Anschlag, Besonderheit)
 *
 * Akkordnamen in deutscher Schreibweise: H7 = engl. B7.
 * Probennotizen werden in der App gespeichert, nicht hier.
 */
const sp = id => "https://open.spotify.com/track/" + id;

/*
 * Entwurfs-Vorlagen nach Gattung (nicht nach Gehör!). Griffe für Kapo 1:
 * Griff A klingt B (B♭), Griff D klingt Es – die typischen Blasmusik-Tonarten.
 * Stufen: I = Grundakkord, V = Dominante (7), IV = Unterdominante; das Trio geht meist nach IV.
 */
const KEYS = {
  A: { I: "A", V: "E7", IV: "D", toIV: "A7" },
  D: { I: "D", V: "A7", IV: "G", toIV: "D7" },
  G: { I: "G", V: "D7", IV: "C", toIV: "G7" }
};
const TRIO_KEY = { A: "D", D: "G", G: "C" };
const KEYS_C = { I: "C", V: "G7", IV: "F", toIV: "C7" };
const steps = (k, pattern) => pattern.split(" ").map(x => (x === "%" ? "%" : k[x]));
const HINT = "Schema-Vorschlag nach Gattung, nicht nach Gehör – in der Probe prüfen und im Editor anpassen.";

function draft(kind, key, extra = {}) {
  const k = KEYS[key], t = KEYS[TRIO_KEY[key]] || KEYS_C;
  const two = kind !== "walzer";
  const sections = {
    intro: { name: "Einleitung", bars: steps(k, two ? "V % % %" : "V % % % V % % %") },
    a: { name: "Teil 1", bars: steps(k, "I % V % V % I % I % V % V % I %") },
    b: { name: "Teil 2", bars: steps(k, "V % I % V % I % I % IV % V % I %") },
    trio: { name: "Trio", bars: steps(t, "I % % V V % % I I % % V V % % I"),
            note: `Trio nach ${t.I} (Unterdominante). Übergang davor: ${k.toIV}.` },
    schluss: { name: "Schluss", bars: steps(kind === "lied" ? k : t, "I") }
  };
  let form = [{ section: "intro" }, { section: "a", repeat: 2 }, { section: "b", repeat: 2 }, { section: "trio", repeat: 2 }, { section: "schluss" }];
  if (kind === "lied") {
    sections.a.name = "Strophe";
    sections.b = { name: "Refrain", bars: steps(k, "IV % I % V % I % IV % I % V % I %") };
    delete sections.trio;
    form = [{ section: "intro" }, { section: "a" }, { section: "b" }, { section: "a" }, { section: "b" }, { section: "a" }, { section: "b", repeat: 2 }, { section: "schluss" }];
  }
  const info = {
    marsch: "Marsch: Bum – Zack, Bass auf 1, Akkord kurz auf 2.",
    polka: "Polka: Bum – Zack, flott und kurz. Bass wechselnd Grundton/Quinte.",
    walzer: "Walzer: Bum – Zack – Zack, Bass auf 1, Akkord auf 2 und 3.",
    boarisch: "Gattung noch offen (Boarischer/Polka?): Bum – Zack angenommen.",
    lied: "Lied: Strophe/Refrain-Schema angenommen, Gesang führt."
  }[kind];
  return Object.assign({ time: two ? "2/4" : "3/4", status: "entwurf", info: info + " " + HINT, form, sections }, extra);
}

window.SONGS = [
  /* Reihenfolge wie in der Spotify-Playlist „Galgen“. In der App per Drag & Drop änderbar. */
  { id: "gruss-an-oberbayern",      title: "Gruß an Oberbayern",        artist: "Kapelle Josef Menzl",       spotify: sp("70ZPvrLoYQizI1ps2bpKij"), capo: 1, ...draft("marsch", "A") },
  { id: "am-freitag-scho-kemma",    title: "Am Freitag scho kemma",     artist: "Berghammer Tanzlmusi",      spotify: sp("2EVxORxpxmP0NpDnhb08N6"), capo: 1, ...draft("boarisch", "A") },
  { id: "wasserfall-walzer",        title: "Wasserfall Walzer",         artist: "Innviertler Wadlbeisser",   spotify: sp("5IFxqCJDd9bzqiAJ8qqW0U"), capo: 1, ...draft("walzer", "D") },
  { id: "pinsdorfer-walzer",        title: "Pinsdorfer Walzer",         artist: "Die Gromberger",            spotify: sp("2MwzLAFxEZSdVYJBZIAsTg"), capo: 1, ...draft("walzer", "D") },
  { id: "gute-fahrt",               title: "Gute Fahrt",                artist: "Die Inntaler",              spotify: sp("1PYVBM4NkHpXP3sLp0MUXZ"), capo: 1, ...draft("polka", "A") },
  {
    id: "flachviertler-polka",
    title: "Flachviertler Polka",
    artist: "Flachviertler Musikanten",
    spotify: sp("69CTs1Tuhbw5JeDqB28LaZ"),
    capo: 1,
    time: "2/4",
    status: "entwurf",
    info: "Polka: Bum – Zack, flott und kurz. Bass wechselnd Grundton/Quinte. Nach Gehör eingetragen (Probe Dez. 2026).",
    form: [
      { section: "a", repeat: 2 },
      { section: "b", repeat: 2 },
      { section: "a", repeat: 2 },
      { section: "trio", repeat: 2 }
    ],
    sections: {
      a:    { name: "Teil 1", bars: ["E", "%", "E", "%", "H", "%", "H", "%", "E", "%", "E", "%", "H", "%", "H", "%"] },
      b:    { name: "Teil 2", bars: ["H", "%", "H", "%", "C#", "%", "C#", "%", "H", "%", "H", "%", "C#", "%", "C#", "%"] },
      trio: { name: "Teil 3", bars: ["A", "%", "A", "%", "E", "%", "E", "%", "E", "%", "E", "%", "A", "%", "A", "%"] }
    }
  },
  { id: "122er-polka",              title: "122er Polka",               artist: "Stoakruagmusi",             spotify: sp("6t1L3KGwEXsv0tAlZ9RAhZ"), capo: 1, ...draft("polka", "A") },
  { id: "hoellengebirgsmarsch",     title: "Höllengebirgsmarsch",       artist: "Kreuther Jagamusi",         spotify: sp("3q3V3AHxAZyLBbaCdy0cRW"), capo: 1, ...draft("marsch", "A") },
  { id: "rote-haferlschuah",        title: "Rote Haferlschuah",         artist: "Kapelle Josef Menzl",       spotify: sp("4w7hkGMO2WNx1tVdJhWSJG"), capo: 1, ...draft("boarisch", "A") },
  { id: "bins-a-junger-witwer",     title: "Bin's a junger Witwer",     artist: "Tegernseer Tanzlmusi",      spotify: sp("7cKiwzLfbchPEp9cRDeODy"), capo: 1, ...draft("lied", "A") },
  { id: "mia-san-vom-gradnertal",   title: "Mia san vom Gradnertal",    artist: "Tegernseer Tanzlmusi",      spotify: sp("51ol3gfoS3IP3qDJZoaIPC"), capo: 1, ...draft("lied", "D") },
  { id: "von-ainring-nach-aussee",  title: "Von Ainring nach Aussee",   artist: "Hoagascht Musikanten",      spotify: sp("0X28nb8givtRvAE0KpBStM"), capo: 1, ...draft("boarisch", "A") },
  { id: "auf-die-ohren",            title: "Auf die Ohren",             artist: "Berghammer Tanzlmusi",      spotify: sp("39EE896HyHXBxpbJkcJPQd"), capo: 1, ...draft("boarisch", "A") },
  { id: "wien-bleibt-wien",         title: "Wien bleibt Wien",          artist: "Neue Böhmische Blasmusik",  spotify: sp("2YDGH5Txeh7VLSAKQDZZIg"), capo: 1, ...draft("marsch", "D") },
  { id: "munti-polka",              title: "Munti Polka",               artist: "Tegernseer Tanzlmusi",      spotify: sp("2s1WH3X0wf0EuQKsKEtacK"), capo: 1, ...draft("polka", "A") },
  { id: "s-kost-ja-nix",            title: "'s kost ja nix",            artist: "Virginia Blos",             spotify: sp("58F3Ns25iWDSqHF7yYi0g4"), capo: 1, ...draft("boarisch", "A") },
  {
    id: "marsch-der-steirer",
    title: "Marsch der Steirer",
    artist: "Schneiderwirt Trio",
    spotify: sp("69eV88sqOek1HVHvuPcRwP"),
    capo: 1,
    time: "2/4",
    status: "entwurf",
    info: "Bum – Zack: Bass auf 1, Akkord kurz auf 2. Bass wechselnd.",
    form: [
      { section: "intro" },
      { section: "a", repeat: 2 },
      { section: "b", repeat: 2 },
      { section: "trio", repeat: 2 },
      { section: "schluss" }
    ],
    sections: {
      intro:   { name: "Einleitung", bars: ["E7", "%", "%", "%"] },
      a:       { name: "Teil 1", bars: ["A", "%", "E7", "%", "E7", "%", "A", "%", "A", "%", "E7", "%", "E7", "%", "A", "%"] },
      b:       { name: "Teil 2", bars: ["E7", "%", "A", "%", "E7", "%", "A", "%", "A", "%", "E7", "%", "E7", "%", "A", "%"] },
      trio:    { name: "Trio", bars: ["A", "%", "%", "E7", "E7", "%", "%", "A", "A", "%", "%", "E7", "E7", "%", "%", "A"],
                 note: "Leiser. Falls Trio nach D geht: A→D, E7→A7." },
      schluss: { name: "Schluss", bars: ["A"], note: "Ein Schlag, abstoppen." }
    }
  },
  { id: "am-stoa-drobn",            title: "Am Stoa drobn",             artist: "Berghammer Tanzlmusi",      spotify: sp("60GsvhGj7DV7nweRgFhXSn"), capo: 1, ...draft("boarisch", "A") },
  { id: "x1-kommunal",              title: "X1 Kommunal",               artist: "Dreieckmusi",               spotify: sp("6a6C3hKowKxtRYKfEu7zOw"), capo: 1, ...draft("boarisch", "A") }
];
