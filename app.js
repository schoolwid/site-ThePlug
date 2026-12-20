// ThePlug : code partagé par toutes les pages.
// Démo : tout est stocké dans ton navigateur (localStorage + IndexedDB pour les fichiers audio).

const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, c =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const CLE = "theplug";
const GENRES = ["Trap", "Pluggnb", "Rage", "Drill", "Boom bap", "Lo-fi", "R&B", "Afrobeat", "Soul / Funk", "Électro", "Pop", "Autre"];
const ROLES = ["Beatmaker", "Rappeur / Rappeuse", "Les deux"];
const TEINTES = ["#b44bff", "#ff4f9a", "#4d6bff", "#19c3a8", "#ffd23f"];

// ----- Icônes -----
const svg = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICONES = {
  home: svg('<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/>'),
  amis: svg('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.5 3-6 6.5-6s6.5 2.5 6.5 6"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14.5c2 .7 3.5 2.6 3.5 5.5"/>'),
  plug: svg('<path d="M9 2v5M15 2v5"/><path d="M6 7h12v4a6 6 0 0 1-12 0z"/><path d="M12 17v5"/>'),
  compte: svg('<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7"/>'),
  loupe: svg('<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>')
};

// ----- Données de départ : 3 artistes de démonstration -----
function graine() {
  const j = 864e5, n = Date.now();
  return {
    session: null,
    users: [
      { email: "kolo@demo", nom: "Kolo Beats", role: ROLES[0], genre: "Boom bap", bio: "Boom bap et samples soul.", amis: [], demo: true, enLigne: true },
      { email: "mina@demo", nom: "Mina Flow", role: ROLES[1], genre: "Rap", bio: "Rap conscient, cherche des prods mélancoliques.", amis: [], demo: true, enLigne: false },
      { email: "sable@demo", nom: "DJ Sable", role: ROLES[0], genre: "Lo-fi", bio: "Instrus lo-fi et jersey club.", amis: [], demo: true, enLigne: true }
    ],
    sons: [
      { id: "d1", auteur: "kolo@demo", titre: "Soul Crate Vol.1", genre: "Boom bap", date: n - j, likes: ["mina@demo", "sable@demo"], fichier: false },
      { id: "d2", auteur: "sable@demo", titre: "Midnight Drive", genre: "Lo-fi", date: n - 2 * j, likes: ["kolo@demo"], fichier: false },
      { id: "d3", auteur: "mina@demo", titre: "Lettre ouverte (a cappella)", genre: "Drill", date: n - 3 * j, likes: [], fichier: false }
    ],
    messages: []
  };
}

// ----- Migration : ajoute les champs du feed (vues, commentaires, reposts…) et des sons de démo -----
const DEMO_USERS = [
  { email: "nova@demo", nom: "Nova.wav", role: "Beatmaker", genre: "Pluggnb", bio: "Pluggnb flottant, synthés rêveurs.", amis: [], demo: true, enLigne: true, teinte: "#ff4f9a" },
  { email: "tr4p@demo", nom: "Tr4pgod", role: "Les deux", genre: "Rage", bio: "Rage, drill et basses qui font trembler le voisin.", amis: [], demo: true, enLigne: false, teinte: "#4d6bff" }
];
// [id, auteur, titre, genre, ancienneté (jours), légende, tags, écoutes]
const DEMO_SONS = [
  ["d4", "nova@demo", "Pluie sur l'A7", "Pluggnb", 0.4, "Ambiance nuit, synthés mouillés. Branche ton casque.", ["Pluggnb", "Dreamy"], 1840],
  ["d5", "tr4p@demo", "RAGE ROOM", "Rage", 0.9, "Pour les sessions de nuit. Volume au max.", ["Rage", "Trap"], 2630],
  ["d6", "kolo@demo", "Poussière d'or", "Boom bap", 1.6, "Sample soul retourné, caisse claire bien sèche.", ["BoomBap", "Sample"], 960],
  ["d7", "sable@demo", "Neon Bus 3AM", "Lo-fi", 2.2, "Dernier bus, vitres embuées.", ["Lofi", "Chill"], 1290],
  ["d8", "nova@demo", "Sweet Static", "Pluggnb", 3.5, "Prod pour voix autotunées.", ["Pluggnb", "Plug"], 720],
  ["d9", "tr4p@demo", "Cash Dream", "Drill", 4.5, "Drill sombre, 142 BPM.", ["Drill", "Dark"], 540]
];
function migrer(d) {
  const n = Date.now(), j = 864e5;
  if (!d.v2) {
    d.v2 = true;
    DEMO_USERS.forEach(u => { if (!d.users.some(x => x.email === u.email)) d.users.push({ ...u }); });
    DEMO_SONS.forEach(([id, auteur, titre, genre, jours, legende, tags, vues]) => {
      if (!d.sons.some(x => x.id === id)) d.sons.push({ id, auteur, titre, genre, date: n - jours * j, likes: [], legende, tags, vues, partages: Math.round(vues / 40), commentaires: [] });
    });
    const meta = { d1: ["Soul crate, boucle patinée à souhait.", ["BoomBap", "Soul"], 3120], d2: ["Lo-fi pour rouler la nuit.", ["Lofi", "Chill"], 2210], d3: ["Instru sombre, il manque une voix.", ["Drill", "Dark"], 410] };
    d.sons.forEach(s => { const m = meta[s.id]; if (m) { s.legende = s.legende || m[0]; if (!s.tags || !s.tags.length) s.tags = m[1]; s.vues = s.vues || m[2]; } });
    const d3 = d.sons.find(s => s.id === "d3");
    if (d3 && d3.titre.includes("a cappella")) d3.titre = "Lettre ouverte";
    const d1 = d.sons.find(s => s.id === "d1"), d2 = d.sons.find(s => s.id === "d2");
    if (d1 && !(d1.commentaires || []).length) d1.commentaires = [
      { id: "k1", auteur: "mina@demo", texte: "Cette boucle… 🔥 tu l'as trouvée où ?", date: n - 5 * 36e5, parent: null, reactions: { "🔥": ["sable@demo"] } },
      { id: "k2", auteur: "kolo@demo", texte: "Un vieux vinyle de soul, secret 😏", date: n - 4 * 36e5, parent: "k1", reactions: {} }];
    if (d2 && !(d2.commentaires || []).length) d2.commentaires = [
      { id: "k3", auteur: "nova@demo", texte: "Le dernier bus, on y est direct 😭", date: n - 9 * 36e5, parent: null, reactions: { "😭": ["kolo@demo", "mina@demo"] } }];
  }
  d.sons.forEach(s => {
    ["likes", "reposts", "favoris", "commentaires", "tags"].forEach(k => { if (!Array.isArray(s[k])) s[k] = []; });
    s.vues = s.vues || 0; s.partages = s.partages || 0; s.legende = s.legende || ""; s.pochette = !!s.pochette;
    s.demo = String(s.auteur).endsWith("@demo");
    if (s.demo) s.fichier = true; // le son de démo est généré à la demande (voir genererBoucle)
    s.commentaires.forEach(c => { if (!c.reactions) c.reactions = {}; if (c.parent === undefined) c.parent = null; });
  });
  d.users.forEach(u => { if (!u.vus) u.vus = {}; if (!u.amis) u.amis = []; });
  return d;
}

function charger() {
  try { const d = JSON.parse(localStorage.getItem(CLE)); if (d && d.users) return migrer(d); } catch {}
  return migrer(graine());
}
let db = charger();
function sauver() { try { localStorage.setItem(CLE, JSON.stringify(db)); } catch {} }
// Recharge les données, applique la modification, puis sauvegarde
function muter(fn) { db = charger(); fn(); sauver(); }

const moi = () => db.users.find(u => u.email === db.session);
const parEmail = (e) => db.users.find(u => u.email === e);
const enLigne = (u) => u.demo ? u.enLigne : Date.now() - (u.vu || 0) < 45000;
const dateFr = (d) => new Date(d).toLocaleDateString("fr-FR");
const avatar = (u, g = "") =>
  `<span class="avatar ${g}" style="background:${u.teinte || TEINTES[0]}">${esc((u.nom || "?").trim()[0].toUpperCase())}</span>`;

// ----- Fichiers audio : IndexedDB (trop gros pour localStorage) -----
const idb = {
  ouvrir() {
    return new Promise((ok, ko) => {
      const r = indexedDB.open("theplug", 1);
      r.onupgradeneeded = () => r.result.createObjectStore("fichiers");
      r.onsuccess = () => ok(r.result);
      r.onerror = () => ko(r.error);
    });
  },
  async mettre(cle, blob) {
    const d = await this.ouvrir();
    return new Promise((ok, ko) => {
      const t = d.transaction("fichiers", "readwrite");
      t.objectStore("fichiers").put(blob, cle);
      t.oncomplete = ok;
      t.onerror = () => ko(t.error);
    });
  },
  async lire(cle) {
    const d = await this.ouvrir();
    return new Promise((ok, ko) => {
      const q = d.transaction("fichiers").objectStore("fichiers").get(cle);
      q.onsuccess = () => ok(q.result);
      q.onerror = () => ko(q.error);
    });
  }
};

// ----- Petits outils partagés -----
const compact = (n) => n >= 1e6 ? (n / 1e6).toFixed(1).replace(".0", "") + "M" : n >= 1e4 ? Math.round(n / 1e3) + "k" : n >= 1e3 ? (n / 1e3).toFixed(1).replace(".0", "") + "k" : String(n);
const hash = (t) => [...String(t)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
const rng = (g) => { g = (Math.abs(g | 0) % 2147483646) + 1; return () => (g = (g * 16807) % 2147483647) / 2147483647; };

// ----- Sons de démo : de vrais beats générés dans le navigateur (OfflineAudioContext), stockés comme les autres fichiers -----
const STYLES = {
  "Trap":     { bpm: 140, k: [0, 7, 10], s: [8], h: 16, racine: 31, accord: [0, 3, 7], son: "sawtooth", filtre: 1200 },
  "Rage":     { bpm: 150, k: [0, 3, 8, 11], s: [4, 12], h: 16, racine: 33, accord: [0, 4, 7], son: "sawtooth", filtre: 2400 },
  "Drill":    { bpm: 142, k: [0, 6, 10, 13], s: [8], h: 8, racine: 29, accord: [0, 3, 7, 10], son: "square", filtre: 900 },
  "Pluggnb":  { bpm: 138, k: [0, 10], s: [8], h: 8, racine: 36, accord: [0, 4, 7, 11], son: "triangle", filtre: 1800 },
  "Boom bap": { bpm: 90, k: [0, 6, 10], s: [4, 12], h: 8, racine: 28, accord: [0, 3, 7, 10], son: "triangle", filtre: 1400 },
  "Lo-fi":    { bpm: 78, k: [0, 10], s: [4, 12], h: 8, racine: 33, accord: [0, 3, 7, 10], son: "sine", filtre: 1000, swing: true }
};
function versWav(buf) {
  const n = buf.length, sr = buf.sampleRate, d = buf.getChannelData(0), out = new DataView(new ArrayBuffer(44 + n * 2));
  const txt = (o, t) => { for (let i = 0; i < t.length; i++) out.setUint8(o + i, t.charCodeAt(i)); };
  txt(0, "RIFF"); out.setUint32(4, 36 + n * 2, true); txt(8, "WAVEfmt "); out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, 1, true);
  out.setUint32(24, sr, true); out.setUint32(28, sr * 2, true); out.setUint16(32, 2, true); out.setUint16(34, 16, true); txt(36, "data"); out.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) out.setInt16(44 + i * 2, Math.max(-1, Math.min(1, d[i])) * 32767, true);
  return new Blob([out], { type: "audio/wav" });
}
async function genererBoucle(genre) {
  const st = STYLES[genre] || STYLES["Trap"], sr = 22050, pas = 60 / st.bpm / 4, mesures = 8;
  const oc = new OfflineAudioContext(1, Math.ceil(mesures * 16 * pas * sr), sr);
  const sortie = oc.createGain(); sortie.gain.value = 0.8; sortie.connect(oc.destination);
  const bruit = oc.createBuffer(1, sr, sr), bd = bruit.getChannelData(0);
  for (let i = 0; i < sr; i++) bd[i] = Math.random() * 2 - 1;
  const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);
  const enveloppe = (g, t, dec, pic) => { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(pic, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.005 + dec); };
  const osc = (type, f0, f1, t, dec, pic) => {
    const o = oc.createOscillator(), g = oc.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(f1, 20), t + dec);
    enveloppe(g, t, dec, pic); o.connect(g); g.connect(sortie); o.start(t); o.stop(t + dec + 0.05);
  };
  const souffle = (t, dec, freq, pic, type) => {
    const b = oc.createBufferSource(), f = oc.createBiquadFilter(), g = oc.createGain();
    b.buffer = bruit; b.loop = true; f.type = type; f.frequency.value = freq; enveloppe(g, t, dec, pic);
    b.connect(f); f.connect(g); g.connect(sortie); b.start(t); b.stop(t + dec + 0.05);
  };
  const nappe = (t, dur, notes, vol) => { // accord tenu, filtré
    const f = oc.createBiquadFilter(), g = oc.createGain();
    f.type = "lowpass"; f.frequency.value = st.filtre;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.3); g.gain.setValueAtTime(vol, t + dur - 0.3); g.gain.linearRampToValueAtTime(0.0001, t + dur);
    f.connect(g); g.connect(sortie);
    notes.forEach(nn => { const o = oc.createOscillator(); o.type = st.son; o.frequency.value = midi(nn); o.detune.value = (Math.random() - 0.5) * 14; o.connect(f); o.start(t); o.stop(t + dur + 0.05); });
  };
  const prog = [0, -4, 3, -2];
  for (let m = 0; m < mesures; m++) {
    const dec = prog[Math.floor(m / 2) % 4], t0 = m * 16 * pas;
    nappe(t0, 16 * pas, st.accord.map(i => st.racine + 24 + i + dec), 0.045);
    for (let i = 0; i < 16; i++) {
      const t = t0 + i * pas + (st.swing && i % 2 ? pas * 0.3 : 0);
      if (st.k.includes(i)) { osc("sine", 150, 45, t, 0.18, 0.9); osc("sine", midi(st.racine + dec), midi(st.racine + dec), t, st.bpm < 100 ? 0.3 : 0.5, 0.6); }
      if (st.s.includes(i)) { souffle(t, 0.14, 1800, 0.5, "bandpass"); osc("triangle", 200, 150, t, 0.1, 0.3); }
      if (st.h === 16 || i % 2 === 0) souffle(t, 0.035, 7000, i % 4 === 0 ? 0.18 : 0.1, "highpass");
    }
  }
  return versWav(await oc.startRendering());
}
async function blobSon(s) { // le fichier audio d'une production (généré une fois pour les démos)
  let b = await idb.lire(s.id);
  if (!b && s.demo) { b = await genererBoucle(s.genre); await idb.mettre(s.id, b); }
  return b || null;
}

// ----- Visuels : pochette uploadée, sinon pochette générée selon le genre (déterministe) -----
const TEINTES_GENRE = { "Trap": 275, "Pluggnb": 295, "Rage": 330, "Drill": 205, "Boom bap": 35, "Lo-fi": 175, "R&B": 310, "Afrobeat": 25, "Soul / Funk": 45, "Électro": 220, "Pop": 340, "Autre": 260 };
function dessinerPochette(s) {
  const c = document.createElement("canvas");
  c.width = c.height = 320;
  const x = c.getContext("2d"), h = TEINTES_GENRE[s.genre] || 260, r = rng(hash(s.id));
  const g = x.createLinearGradient(0, 0, 320, 320);
  g.addColorStop(0, `hsl(${h},85%,16%)`); g.addColorStop(0.55, `hsl(${(h + 40) % 360},90%,42%)`); g.addColorStop(1, `hsl(${(h + 300) % 360},95%,60%)`);
  x.fillStyle = g; x.fillRect(0, 0, 320, 320);
  for (let i = 0; i < 7; i++) { x.beginPath(); x.arc(r() * 320, r() * 320, 20 + r() * 90, 0, 7); x.fillStyle = `hsla(${h + r() * 80},90%,${50 + r() * 30}%,${0.08 + r() * 0.18})`; x.fill(); }
  x.strokeStyle = "rgba(255,255,255,0.16)"; x.lineWidth = 1; // grille synthwave
  for (let i = 0; i < 9; i++) { x.beginPath(); x.moveTo(160, 190); x.lineTo(-80 + i * 60, 320); x.stroke(); }
  for (let i = 0; i < 5; i++) { const y = 190 + i * i * 7 + i * 6; x.beginPath(); x.moveTo(0, y); x.lineTo(320, y); x.stroke(); }
  x.fillStyle = "rgba(255,255,255,0.92)"; x.textAlign = "left"; x.textBaseline = "alphabetic";
  x.font = "900 30px Impact, 'Arial Black', sans-serif";
  String(s.titre).toUpperCase().slice(0, 28).split(/(.{1,14})(?:\s|$)/).filter(Boolean).slice(0, 2).forEach((l, i) => x.fillText(l, 16, 266 + i * 32));
  x.font = "700 12px Arial, sans-serif"; x.fillText("THEPLUG", 16, 24);
  return c;
}
const visuelsCache = new Map();
function visuels(s) {
  if (visuelsCache.has(s.id)) return visuelsCache.get(s.id);
  const p = (async () => {
    let cv = null;
    if (s.pochette) {
      try {
        const b = await idb.lire("cov:" + s.id), u = URL.createObjectURL(b);
        const img = await Promise.race([new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = u; }), new Promise((ok, ko) => setTimeout(ko, 4000))]); // si l'image ne charge pas : pochette générée
        cv = document.createElement("canvas"); cv.width = cv.height = 320;
        const m = Math.min(img.width, img.height); // recadrage carré centré
        cv.getContext("2d").drawImage(img, (img.width - m) / 2, (img.height - m) / 2, m, m, 0, 0, 320, 320);
        URL.revokeObjectURL(u);
      } catch (e) { cv = null; }
    }
    cv = cv || dessinerPochette(s);
    const fl = document.createElement("canvas"); fl.width = fl.height = 24;
    fl.getContext("2d").drawImage(cv, 0, 0, 24, 24); // 24 px étirés = fond flou sans coût de filtre CSS
    return { grande: cv.toDataURL("image/jpeg", 0.85), flou: fl.toDataURL() };
  })();
  visuelsCache.set(s.id, p);
  return p;
}

// ----- Couche de données : TOUTES les écritures du feed passent par ici -----
// Aujourd'hui : localStorage + IndexedDB, donc propre à ce navigateur.
// Backend futur : chaque méthode correspond à une route (POST /sons/:id/likes, POST /sons/:id/commentaires,
// POST /sons/:id/vues, …). Il suffira de réécrire cet objet avec des fetch (feed.js utilise déjà « await »).
const API = {
  basculer(id, champ) { // like / repost / favori : retourne le nouvel état
    let on = false;
    muter(() => {
      const s = db.sons.find(x => x.id === id), e = moi().email, i = s[champ].indexOf(e);
      if (i >= 0) s[champ].splice(i, 1); else { s[champ].push(e); on = true; }
    });
    return on;
  },
  commenter(id, texte, parent) {
    let c = null;
    muter(() => {
      const s = db.sons.find(x => x.id === id), cible = parent && s.commentaires.find(x => x.id === parent);
      c = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 5), auteur: moi().email, texte, date: Date.now(), parent: cible ? (cible.parent || cible.id) : null, reactions: {} };
      if (cible && cible.parent) c.texte = "@" + ((db.users.find(u => u.email === cible.auteur) || {}).nom || "") + " " + texte; // réponse à une réponse
      s.commentaires.push(c);
    });
    return c;
  },
  reagir(id, comId, emoji) {
    muter(() => {
      const c = db.sons.find(x => x.id === id).commentaires.find(x => x.id === comId), e = moi().email;
      const l = c.reactions[emoji] = c.reactions[emoji] || [], i = l.indexOf(e);
      if (i >= 0) l.splice(i, 1); else l.push(e);
      if (!l.length) delete c.reactions[emoji];
    });
  },
  vue(id) { muter(() => { const s = db.sons.find(x => x.id === id), m = moi(); s.vues++; m.vus[id] = (m.vus[id] || 0) + 1; }); },
  partage(id) { muter(() => { db.sons.find(x => x.id === id).partages++; }); }
};

// ----- Comptes -----
async function hasher(t) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("");
}
async function inscrire(email, nom, mdp) {
  db = charger();
  if (db.users.some(u => u.email === email)) return "Cette adresse e-mail a déjà un compte.";
  if (db.users.some(u => u.nom.toLowerCase() === nom.toLowerCase())) return "Ce nom d’artiste est déjà pris.";
  const h = await hasher(email + ":" + mdp);
  muter(() => {
    db.users.push({ email, nom, role: ROLES[0], genre: "", bio: "", teinte: TEINTES[0], amis: [], mdp: h, vu: Date.now() });
    db.session = email;
  });
  return null;
}
async function connecter(email, mdp) {
  db = charger();
  const u = db.users.find(u => u.email === email);
  if (!u || !u.mdp || u.mdp !== await hasher(email + ":" + mdp)) return "Adresse e-mail ou mot de passe incorrect.";
  muter(() => { db.session = email; });
  return null;
}

// ----- Coque commune : en-tête, recherche, menu (toutes les pages connectées) -----
let rafraichir = () => {};
let battement = null;

function coque(actif) {
  if (!moi()) { location.replace("connexion.html"); return null; }
  const vu = () => muter(() => { const u = moi(); if (u) u.vu = Date.now(); });
  vu();
  if (!battement) battement = setInterval(vu, 20000); // sert à savoir qui est « en ligne »

  const q = new URLSearchParams(location.search).get("q") || "";
  const items = [["home", "home.html", "Feed"], ["amis", "amis.html", "Amis"], ["plug", "plug.html", "Plug"], ["compte", "compte.html", "Mon compte"]];
  $("#app").innerHTML = `
    <header class="haut">
      <a class="logo" href="home.html">ThePlug</a>
      <form class="recherche" action="home.html" role="search">
        <input name="q" value="${esc(q)}" placeholder="Rechercher un son, un genre ou un artiste…" aria-label="Recherche">
        <button aria-label="Lancer la recherche">${ICONES.loupe}</button>
      </form>
      <button id="quitter" class="lien">Déconnexion</button>
    </header>
    <nav class="menu" aria-label="Navigation">
      ${items.map(([k, h, t]) => `<a href="${h}" class="${k === actif ? "actif" : ""} ${k === "plug" ? "plug" : ""}" ${k === actif ? 'aria-current="page"' : ""}>${ICONES[k]}<span>${t}</span></a>`).join("")}
    </nav>
    <main id="contenu"></main>`;
  return $("#contenu");
}

// ----- Cartes -----
const score = (s) => s.likes.length * 3 + Math.max(0, 7 - (Date.now() - s.date) / 864e5);

function carteSon(s) {
  const a = parEmail(s.auteur) || { nom: "Inconnu" }, m = moi();
  const aime = s.likes.includes(m.email);
  const ajout = s.auteur !== m.email && !m.amis.includes(s.auteur);
  return `
    <article class="carte">
      <div class="ligne">${avatar(a)}
        <div><a class="lienprofil" href="profil.html?u=${encodeURIComponent(s.auteur)}"><strong>${esc(a.nom)}</strong></a><div class="doux">${dateFr(s.date)}</div></div>
        ${ajout ? `<button class="sec petit droite" data-ami="${esc(s.auteur)}">+ Ami</button>` : ""}
      </div>
      <h3>${esc(s.titre)}</h3>
      <span class="tag">${esc(s.genre)}</span> <a class="doux" href="home.html?son=${encodeURIComponent(s.id)}">Ouvrir dans le feed</a>
      <div class="lecteur" id="l-${esc(s.id)}"><button class="btn petit" data-ecouter="${esc(s.id)}">▶ Écouter</button></div>
      <div class="ligne"><button class="sec petit ${aime ? "actif" : ""}" data-like="${esc(s.id)}" aria-label="Aimer">♥ ${s.likes.length}</button></div>
    </article>`;
}

function ligneUser(u) {
  const ami = moi().amis.includes(u.email);
  return `
    <li class="carte ligne">${avatar(u)}
      <div><a class="lienprofil" href="profil.html?u=${encodeURIComponent(u.email)}"><strong>${esc(u.nom)}</strong></a><div class="doux">${esc(u.role || "")}${u.genre ? " · " + esc(u.genre) : ""}</div></div>
      ${ami ? `<span class="doux droite">✓ Ami</span>` : `<button class="sec petit droite" data-ami="${esc(u.email)}">+ Ajouter</button>`}
    </li>`;
}

// ----- Clics communs : déconnexion, like, ami, écouter -----
document.addEventListener("click", async (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  const d = b.dataset;

  if (b.id === "quitter") { muter(() => { db.session = null; }); location.href = "connexion.html"; }

  if (d.like) {
    muter(() => {
      const s = db.sons.find(x => x.id === d.like), m = moi(), i = s.likes.indexOf(m.email);
      if (i >= 0) s.likes.splice(i, 1); else s.likes.push(m.email);
    });
    rafraichir();
  }

  if (d.ami) {
    muter(() => {
      const m = moi(), u = parEmail(d.ami);
      if (!m.amis.includes(u.email)) m.amis.push(u.email);
      if (!u.amis.includes(m.email)) u.amis.push(m.email);
    });
    rafraichir();
  }

  if (d.ecouter) {
    const s = db.sons.find(x => x.id === d.ecouter), zone = $("#l-" + d.ecouter);
    if (!s.fichier) { zone.innerHTML = `<span class="doux">Titre de démo : pas de fichier audio.</span>`; return; }
    try {
      const blob = await blobSon(s);
      if (!blob) throw 0;
      zone.innerHTML = `<audio controls autoplay src="${URL.createObjectURL(blob)}"></audio>`;
    } catch { zone.innerHTML = `<span class="doux">Fichier introuvable sur cet appareil.</span>`; }
  }
});

const Pages = {};

// ----- Fausses publicités façon 2010-2016 (colonnes de chaque côté du formulaire de connexion) -----
const PUBS_GAUCHE = `
  <aside class="pubs gauche" aria-hidden="true">
    <div class="pub tel">
      <small class="etiq">Publicité</small>
      <div class="scene3d"><div class="iph"><i class="ecr"></i><i class="bouton"></i></div></div>
      <b class="t1">LE SMARTPHONE<br>DU FUTUR</b>
      <span class="t2">Nouveau X5s · lecteur d’empreinte</span>
      <span class="t3">Dès 0€* — *avec forfait 24 mois</span>
    </div>
    <div class="pub kube">
      <small class="etiq">Publicité</small>
      <div class="orbe"></div>
      <b class="t1">KUBE 360</b>
      <span class="t2">JOUE SANS LIMITES</span>
      <div class="succes">🏆 Succès débloqué · 50G</div>
    </div>
    <div class="pub nuit">
      <small class="etiq">Publicité</small>
      <div class="carnet"><span>NOTE<br>DE LA<br>NUIT</span></div>
      <b class="t1">🍎 Ton nom est peut-être déjà écrit…</b>
      <span class="t2">Édition collector · 13 règles</span>
    </div>
  </aside>`;

const PUBS_DROITE = `
  <aside class="pubs droite" aria-hidden="true">
    <div class="pub gagne">
      <div class="barre98"><span>⚠ Message important</span><span>✕</span></div>
      <b class="t1">FÉLICITATIONS !!!</b>
      <span class="t2">Tu es le <em>1 000 000<sup>e</sup></em> visiteur !</span>
      <span class="bouton98">🎁 RÉCLAMER MON LECTEUR MP3 GRATUIT</span>
    </div>
    <div class="pub swag">
      <small class="etiq">Publicité</small>
      <b class="t1">YOLO<br>SWAG</b>
      <span class="t2">🧢 Snapbacks · NEW · DOPE · -50%</span>
    </div>
    <div class="pub sms">
      <small class="etiq">Publicité</small>
      <span class="tel2">📱</span>
      <b class="t1">TONNERIES ♫ MP3</b>
      <span class="t2">Envoie <u>ROCK</u> au 62 000</span>
      <span class="t3">0,35€ + prix d’un SMS</span>
    </div>
  </aside>`;

// ======================= PAGE : CONNEXION / INSCRIPTION =======================
Pages.connexion = () => {
  if (moi()) { location.replace("home.html"); return; }
  let inscription = false;
  $("#app").innerHTML = `
    <div class="centre">${PUBS_GAUCHE}<div class="panneau">
      <a class="retour" href="accueil.html">← Retour à la chambre</a>
      <h1 class="logo grand">ThePlug</h1>
      <p class="doux">Branche-toi. Poste tes prods, trouve ta team.</p>
      <div class="onglets">
        <button type="button" id="t1" class="actif">Connexion</button>
        <button type="button" id="t2">Inscription</button>
      </div>
      <form id="f" class="colonne">
        <label id="l-nom" hidden>Nom d’artiste<input name="nom" maxlength="30" autocomplete="nickname"></label>
        <label>Adresse e-mail<input name="email" type="email" required autocomplete="email"></label>
        <label>Mot de passe<input name="mdp" type="password" required minlength="6" autocomplete="current-password"></label>
        <label id="l-conf" hidden>Confirmer le mot de passe<input name="conf" type="password" minlength="6" autocomplete="new-password"></label>
        <p id="err" class="erreur" role="alert"></p>
        <button class="btn" id="ok">Se connecter</button>
      </form>
      <p class="note">Démo : les comptes restent dans ce navigateur. Pour de vrais comptes partagés entre artistes, il faudra un serveur.</p>
    </div>${PUBS_DROITE}</div>`;

  const f = $("#f");
  const onglet = (c) => {
    inscription = c;
    $("#t1").classList.toggle("actif", !c);
    $("#t2").classList.toggle("actif", c);
    $("#l-nom").hidden = $("#l-conf").hidden = !c;
    f.elements.nom.required = f.elements.conf.required = c;
    $("#ok").textContent = c ? "Créer mon compte" : "Se connecter";
    $("#err").textContent = "";
  };
  $("#t1").onclick = () => onglet(false);
  $("#t2").onclick = () => onglet(true);

  f.onsubmit = async (e) => {
    e.preventDefault();
    const d = new FormData(f), email = d.get("email").trim().toLowerCase(), mdp = d.get("mdp");
    try {
      let erreur;
      if (inscription) {
        erreur = mdp !== d.get("conf") ? "Les deux mots de passe ne correspondent pas."
                                       : await inscrire(email, d.get("nom").trim(), mdp);
      } else {
        erreur = await connecter(email, mdp);
      }
      if (erreur) { $("#err").textContent = erreur; return; }
      location.href = "home.html";
    } catch { $("#err").textContent = "Impossible ici : ouvre la page avec Live Server."; }
  };
};

// ======================= PAGE : ACCUEIL (tendances + recherche) =======================
Pages.home = () => {
  const q = (new URLSearchParams(location.search).get("q") || "").trim().toLowerCase();
  if (!q && typeof Feed !== "undefined") { Feed.demarrer(); return; } // sans recherche : feed vertical (feed.js)
  const c = coque("home");
  if (!c) return;

  rafraichir = () => {
    db = charger();
    const m = moi();
    if (!q) {
      const tri = [...db.sons].sort((a, b) => score(b) - score(a));
      c.innerHTML = `<h2>Tendances</h2><div class="grille">${tri.map(carteSon).join("")}</div>`;
      return;
    }
    const users = db.users.filter(u => u.email !== m.email && u.nom.toLowerCase().includes(q));
    const sons = db.sons.filter(s => [s.titre, s.genre, (parEmail(s.auteur) || {}).nom || "", s.legende || ""].concat(s.tags || []).some(t => t.toLowerCase().includes(q)));
    c.innerHTML = `
      <h2>Résultats pour « ${esc(q)} »</h2>
      <h3>Artistes</h3>
      <ul class="liste">${users.map(ligneUser).join("") || `<li class="doux">Aucun artiste trouvé.</li>`}</ul>
      <h3>Sons</h3>
      <div class="grille">${sons.map(carteSon).join("") || `<p class="doux">Aucun son trouvé.</p>`}</div>`;
  };
  rafraichir();
};

// ======================= PAGE : AMIS + MESSAGES =======================
Pages.amis = () => {
  const c = coque("amis");
  if (!c) return;
  let actif = null;

  function chat() {
    const m = moi(), u = parEmail(actif), zone = $("#chat");
    if (!u) { zone.innerHTML = `<p class="doux">Choisis un ami pour discuter.</p>`; return; }
    const msgs = db.messages.filter(x => (x.de === m.email && x.a === u.email) || (x.de === u.email && x.a === m.email));
    zone.innerHTML = `
      <div class="ligne">${avatar(u)}<strong>${esc(u.nom)}</strong><span class="doux">${enLigne(u) ? "en ligne" : "hors ligne"}</span></div>
      <div class="fil" id="fil">${msgs.map(x => `<p class="msg ${x.de === m.email ? "moi" : ""}">${esc(x.texte)}</p>`).join("") || `<p class="doux">Dis salut 👋</p>`}</div>
      <form id="envoi" class="ligne"><input name="t" placeholder="Ton message…" maxlength="500" required autocomplete="off" aria-label="Message"><button class="btn">Envoyer</button></form>`;
    $("#fil").scrollTop = 1e9;
    $("#envoi").onsubmit = (ev) => {
      ev.preventDefault();
      const t = new FormData(ev.target).get("t").trim();
      if (!t) return;
      muter(() => db.messages.push({ de: m.email, a: u.email, texte: t, date: Date.now() }));
      chat();
      $("#envoi input").focus();
    };
  }

  rafraichir = () => {
    db = charger();
    const liste = moi().amis.map(parEmail).filter(Boolean).sort((a, b) => enLigne(b) - enLigne(a));
    c.innerHTML = `
      <h2>Amis</h2>
      <div class="amis">
        <ul class="liste">${liste.map(u => `
          <li><button class="ami ${u.email === actif ? "actif" : ""}" data-chat="${esc(u.email)}">
            ${avatar(u)}<span>${esc(u.nom)}</span><i class="point ${enLigne(u) ? "on" : ""}" title="${enLigne(u) ? "En ligne" : "Hors ligne"}"></i>
          </button></li>`).join("") || `<li class="doux">Pas encore d’amis. Cherche des artistes avec la barre de recherche.</li>`}
        </ul>
        <section class="carte" id="chat"></section>
      </div>`;
    chat();
  };
  c.onclick = (e) => {
    const b = e.target.closest("[data-chat]");
    if (b) { actif = b.dataset.chat; rafraichir(); }
  };
  rafraichir();
};

// ======================= PAGE : MON COMPTE =======================
Pages.compte = () => {
  const c = coque("compte");
  if (!c) return;
  const m = moi(), nb = db.sons.filter(s => s.auteur === m.email).length;
  c.innerHTML = `
    <h2>Mon compte</h2>
    <form id="f" class="carte colonne">
      <div class="ligne">${avatar(m, "grand")}
        <div><strong>${esc(m.nom)}</strong><div class="doux">${esc(m.email)}</div>
        <div class="doux">${nb} son(s) posté(s) · ${m.amis.length} ami(s)</div><a href="profil.html?u=me">Voir mon profil public</a></div></div>
      <label>Nom d’artiste<input name="nom" value="${esc(m.nom)}" required maxlength="30"></label>
      <label>Profil<select name="role">${ROLES.map(r => `<option ${m.role === r ? "selected" : ""}>${r}</option>`).join("")}</select></label>
      <label>Genre préféré<select name="genre"><option value="">—</option>${GENRES.map(g => `<option ${m.genre === g ? "selected" : ""}>${esc(g)}</option>`).join("")}</select></label>
      <label>Bio<textarea name="bio" maxlength="160" rows="3">${esc(m.bio || "")}</textarea></label>
      <fieldset class="teintes"><legend>Couleur de l’avatar</legend>
        ${TEINTES.map(t => `<label class="pastille" style="background:${t}"><input type="radio" name="teinte" value="${t}" ${(m.teinte || TEINTES[0]) === t ? "checked" : ""}><span class="sr-only">${t}</span></label>`).join("")}
      </fieldset>
      <p id="msg" class="ok" role="status"></p>
      <button class="btn">Enregistrer</button>
    </form>`;

  $("#f").onsubmit = (e) => {
    e.preventDefault();
    const d = new FormData(e.target), nom = d.get("nom").trim();
    db = charger();
    if (db.users.some(u => u.email !== m.email && u.nom.toLowerCase() === nom.toLowerCase())) {
      $("#msg").textContent = "Ce nom d’artiste est déjà pris."; $("#msg").className = "erreur"; return;
    }
    muter(() => {
      const u = moi();
      Object.assign(u, { nom, role: d.get("role"), genre: d.get("genre"), bio: d.get("bio").trim(), teinte: d.get("teinte") });
    });
    Pages.compte();
    $("#msg").textContent = "Profil enregistré ✓";
  };
};

// ======================= PAGE : PLUG (envoyer un projet) =======================
Pages.plug = () => {
  const c = coque("plug");
  if (!c) return;
  c.innerHTML = `
    <h2>Plug ton projet</h2>
    <p class="doux">Envoie ta prod ou ton son (MP3, WAV ou M4A) : il apparaît dans le feed de la communauté.</p>
    <form id="f" class="carte colonne">
      <label>Nom du projet<input name="titre" required maxlength="80"></label>
      <label>Légende<textarea name="legende" maxlength="200" rows="2" placeholder="Raconte ton son en une phrase…"></textarea></label>
      <label>Fichier audio<input name="fichier" type="file" accept=".mp3,.wav,.m4a,audio/mpeg,audio/wav,audio/mp4,audio/x-m4a" required></label>
      <label>Genre<select name="genre">${GENRES.map(g => `<option>${esc(g)}</option>`).join("")}</select></label>
      <label>Tags<input name="tags" placeholder="#Pluggnb #Dreamy (5 maximum)" maxlength="80"></label>
      <label>Pochette (facultatif)<input name="pochette" type="file" accept="image/png,image/jpeg,image/webp"></label>
      <p id="msg" class="erreur" role="alert"></p>
      <button class="btn">Brancher mon son</button>
    </form>`;

  $("#f").onsubmit = async (e) => {
    e.preventDefault();
    const d = new FormData(e.target), fichier = d.get("fichier"), image = d.get("pochette"), msg = $("#msg");
    if (!/\.(mp3|wav|m4a)$/i.test(fichier.name)) { msg.textContent = "Format non accepté : choisis un MP3, un WAV ou un M4A."; return; }
    if (fichier.size > 30 * 1024 * 1024) { msg.textContent = "Fichier trop lourd (30 Mo maximum)."; return; }
    const avecImage = image && image.size > 0;
    if (avecImage && (!/^image\//.test(image.type) || image.size > 3 * 1024 * 1024)) { msg.textContent = "Pochette : une image de 3 Mo maximum."; return; }
    const genre = d.get("genre");
    let tags = String(d.get("tags") || "").split(/[\s,]+/).map(t => t.replace(/^#/, "").replace(/[^\p{L}\p{N}_]/gu, "")).filter(Boolean).slice(0, 5);
    if (!tags.length) tags = [genre.replace(/[^\p{L}\p{N}]/gu, "")];
    const id = Date.now().toString(36);
    try {
      await idb.mettre(id, fichier);
      if (avecImage) await idb.mettre("cov:" + id, image);
      muter(() => db.sons.push({
        id, auteur: moi().email, titre: d.get("titre").trim(), genre, date: Date.now(), fichier: true,
        legende: String(d.get("legende") || "").trim(), tags, pochette: !!avecImage,
        likes: [], reposts: [], favoris: [], commentaires: [], vues: 0, partages: 0
      }));
      location.href = "home.html?son=" + id; // on arrive directement sur son son dans le feed
    } catch { msg.textContent = "Impossible d’enregistrer le fichier ici : ouvre la page avec Live Server."; }
  };
};

// ======================= PAGE : PROFIL D'ARTISTE (discographie, reposts, favoris) =======================
Pages.profil = () => {
  const c = coque("amis");
  if (!c) return;
  let onglet = "sons";
  const cible = new URLSearchParams(location.search).get("u");

  rafraichir = () => {
    db = charger();
    const m = moi(), u = parEmail(cible === "me" ? m.email : cible);
    if (!u) { c.innerHTML = `<h2>Profil introuvable</h2><p class="doux">Cet artiste n’existe pas (ou pas sur cet appareil).</p>`; return; }
    const soi = u.email === m.email;
    const sons = db.sons.filter(x => x.auteur === u.email).sort((a, b) => b.date - a.date);
    const liste = onglet === "sons" ? sons : db.sons.filter(x => x[onglet].includes(u.email));
    const somme = (k) => sons.reduce((t, x) => t + (typeof x[k] === "number" ? x[k] : x[k].length), 0);
    const onglets = [["sons", "Sons"], ["reposts", "Reposts"]].concat(soi ? [["favoris", "Favoris"]] : []);
    c.innerHTML = `
      <div class="carte profil-tete">
        <div class="ligne">${avatar(u, "grand")}<div><h2>${esc(u.nom)}</h2><div class="doux">${esc(u.role || "")}${u.genre ? " · " + esc(u.genre) : ""}</div></div></div>
        <p>${esc(u.bio || "Pas encore de bio.")}</p>
        <div class="stats"><span><b>${sons.length}</b> sons</span><span><b>${compact(somme("vues"))}</b> écoutes</span><span><b>${compact(somme("likes"))}</b> likes</span><span><b>${u.amis.length}</b> amis</span></div>
        <div class="ligne">
          <a class="btn petit" href="home.html?artiste=${encodeURIComponent(u.email)}">▶ Discographie dans le feed</a>
          ${soi ? `<a class="sec petit" href="compte.html">Modifier mon profil</a>` : m.amis.includes(u.email) ? `<span class="doux">✓ Ami</span>` : `<button class="sec petit" data-ami="${esc(u.email)}">+ Ajouter</button>`}
        </div>
      </div>
      <div class="onglets-profil" role="tablist">${onglets.map(([k, t]) => `<button role="tab" data-tab="${k}" class="${k === onglet ? "on" : ""}" aria-selected="${k === onglet}">${t}</button>`).join("")}</div>
      <div class="grille-mini">${liste.map(x => `
        <a class="mini" href="home.html?son=${encodeURIComponent(x.id)}${onglet === "sons" ? "&artiste=" + encodeURIComponent(u.email) : ""}">
          <img alt="" data-cover="${esc(x.id)}"><span class="mini-titre">${esc(x.titre)}</span><span class="doux">▶ ${compact(x.vues)} · ${esc(x.genre)}</span>
        </a>`).join("") || `<p class="doux">Rien ici pour l’instant.</p>`}</div>`;
    c.querySelectorAll("[data-cover]").forEach(img => visuels(db.sons.find(x => x.id === img.dataset.cover)).then(v => { img.src = v.grande; }));
  };
  c.onclick = (e) => { const b = e.target.closest("[data-tab]"); if (b) { onglet = b.dataset.tab; rafraichir(); } };
  rafraichir();
};
