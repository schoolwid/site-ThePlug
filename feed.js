// ThePlug : feed vertical de découverte (façon TikTok).
// Utilise app.js : db, API (toutes les écritures), coque, visuels, blobSon, etc.
// Règle d'architecture : ce fichier ne modifie jamais db directement, il passe par API.
// Le jour où un backend existera, il suffira de réécrire API (app.js) avec des fetch.

const Feed = (() => {
  const ONGLETS = [["pour-toi", "Pour toi"], ["populaires", "Populaires"], ["nouveautes", "Nouveautés"]];
  const REACTIONS = ["🔥", "😭", "❤️", "🤯", "👏"];
  const audio = new Audio();   // UN seul lecteur pour tout le feed : deux sons ne peuvent jamais jouer ensemble
  audio.preload = "auto";

  let onglet = "pour-toi", ordre = [], curseur = 0, gouts = { g: {}, a: {} };
  let zone, scroller, obsActif, obsVisuel;
  let actifCle = null, actifId = null, muet = false, rafId = 0;
  let ac = null, analyseur = null, donnees = null, gain = null;
  let panneauId = null, reponseA = null, minuteurVue = 0, dernierTap = 0, dernierePiste = null, tapTimer = 0, minuteurToast = 0;
  const urls = new Map(), vuesSession = new Set(), lisse = new Float32Array(48);
  const grain = Math.floor(Math.random() * 1e6);

  const son = (id) => db.sons.find(s => s.id === id);
  const pisteDe = (cle) => cle ? scroller.querySelector('.piste[data-cle="' + cle + '"]') : null;
  const mmss = (t) => isFinite(t) && t > 0 ? Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0") : "0:00";
  const depuis = (d) => {
    const m = Math.floor((Date.now() - d) / 6e4);
    if (m < 1) return "à l’instant";
    if (m < 60) return "il y a " + m + " min";
    const h = Math.floor(m / 60);
    if (h < 24) return "il y a " + h + " h";
    const j = Math.floor(h / 24);
    return j < 30 ? "il y a " + j + " j" : dateFr(d);
  };

  // ----- Classement : « Pour toi » (goûts), « Populaires », « Nouveautés » -----
  const popularite = (s) => s.likes.length * 3 + s.commentaires.length * 2 + s.reposts.length * 3 + s.favoris.length * 2
    + s.partages + s.vues * 0.05 + Math.max(0, 7 - (Date.now() - s.date) / 864e5);

  function classer(nom) {
    db = charger();
    const m = moi(), art = new URLSearchParams(location.search).get("artiste");
    const tous = db.sons.filter(s => s.fichier && (!art || s.auteur === art));
    if (nom === "nouveautes") return tous.sort((a, b) => b.date - a.date);
    if (nom === "populaires") return tous.sort((a, b) => popularite(b) - popularite(a));
    // Pour toi : on apprend des likes, favoris, reposts, commentaires et écoutes de l'utilisateur
    const g = {}, a = {};
    db.sons.forEach(s => {
      const w = (s.likes.includes(m.email) ? 3 : 0) + (s.favoris.includes(m.email) ? 4 : 0) + (s.reposts.includes(m.email) ? 4 : 0)
        + (s.commentaires.some(c => c.auteur === m.email) ? 2 : 0) + Math.min(3, m.vus[s.id] || 0);
      if (w) { g[s.genre] = (g[s.genre] || 0) + w; a[s.auteur] = (a[s.auteur] || 0) + w; }
    });
    gouts = { g, a };
    const note = (s) => popularite(s) * 0.3 + (g[s.genre] || 0) * 2 + (a[s.auteur] || 0) + (m.amis.includes(s.auteur) ? 3 : 0)
      - (m.vus[s.id] ? 2 : 0) - (s.auteur === m.email ? 4 : 0) + rng(hash(s.id) ^ grain)() * 2;
    return tous.map(s => [s, note(s)]).sort((x, y) => y[1] - x[1]).map(x => x[0]);
  }
  function raison(s) {
    if (onglet !== "pour-toi") return "";
    if (gouts.a[s.auteur]) return "Tu aimes " + ((parEmail(s.auteur) || {}).nom || "cet artiste");
    if (gouts.g[s.genre]) return "Tu aimes le " + s.genre;
    return moi().amis.includes(s.auteur) ? "Un de tes amis" : "";
  }

  // ----- HTML d'une production (un écran) -----
  function htmlPiste(s, cle) {
    const a = parEmail(s.auteur) || { nom: "Inconnu" }, m = moi(), r = raison(s);
    const nouveau = Date.now() - s.date < 3 * 864e5;
    const bouton = (act, ico, n, label, on) =>
      `<button class="act ${on ? "on" : ""}" data-act="${act}" aria-label="${label}"${on === undefined ? "" : ` aria-pressed="${on}"`}><span class="ico">${ico}</span><b>${compact(n)}</b></button>`;
    return `
    <section class="piste" data-cle="${cle}" data-id="${esc(s.id)}" aria-label="${esc(s.titre)}">
      <div class="carte-feed">
        <div class="fond"></div>
        <div class="badges">${nouveau ? `<span class="badge neuf">NOUVEAU</span>` : ""}${s.demo ? `<span class="badge demo">DÉMO</span>` : ""}${r ? `<span class="badge raison">✨ ${esc(r)}</span>` : ""}</div>
        <div class="zone-visuel"><div class="pochette-box"><img class="pochette" alt="Pochette de ${esc(s.titre)}"></div></div>
        <canvas class="onde" aria-hidden="true"></canvas>
        <div class="infos">
          <div class="progression" data-prog role="slider" aria-label="Progression" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i></i></div>
          <div class="temps"><span data-t>0:00</span><span class="vues">▶ ${compact(s.vues)}</span><span data-d>0:00</span></div>
          <div class="titre-ligne"><span class="eq" aria-hidden="true"><i></i><i></i><i></i></span><h3>${esc(s.titre)}</h3></div>
          <a class="artiste" href="profil.html?u=${encodeURIComponent(s.auteur)}">@${esc(a.nom)}</a><span class="doux"> · ${depuis(s.date)} · ${esc(s.genre)}</span>
          ${s.legende ? `<p class="legende">${esc(s.legende)}</p>` : ""}
          <div class="tags">${(s.tags || []).map(t => `<a href="home.html?q=${encodeURIComponent(t)}">#${esc(t)}</a>`).join("")}</div>
        </div>
        <div class="etat-charge" aria-hidden="true"><i></i></div>
        <div class="etat-erreur"><p>Impossible de lire ce son.</p><button class="btn petit" data-act="reessayer">Réessayer</button></div>
        <div class="flash-play" aria-hidden="true"></div>
      </div>
      <div class="actions">
        <a class="act-avatar" href="profil.html?u=${encodeURIComponent(s.auteur)}" aria-label="Voir le profil de ${esc(a.nom)}">${avatar(a, "grand")}</a>
        ${bouton("like", "♥", s.likes.length, "J’aime", s.likes.includes(m.email))}
        ${bouton("com", "💬", s.commentaires.length, "Commentaires")}
        ${bouton("repost", "🔁", s.reposts.length, "Reposter", s.reposts.includes(m.email))}
        ${bouton("favori", "🔖", s.favoris.length, "Ajouter aux favoris", s.favoris.includes(m.email))}
        ${bouton("partager", "↗", s.partages, "Partager")}
      </div>
    </section>`;
  }

  // Chargement progressif : on ajoute quelques productions à la fois (scroll infini)
  function ajouterLot(n) {
    const lot = [];
    for (let i = 0; i < n && ordre.length; i++) {
      const s = ordre[curseur % ordre.length];
      lot.push(htmlPiste(s, s.id + "~" + Math.floor(curseur / ordre.length)));
      curseur++;
    }
    scroller.insertAdjacentHTML("beforeend", lot.join(""));
    scroller.querySelectorAll(".piste:not([data-obs])").forEach(p => { p.dataset.obs = "1"; obsActif.observe(p); obsVisuel.observe(p); });
  }
  function chargerVisuel(p) { // pochette : seulement quand l'écran approche
    if (p.dataset.visuel) return;
    p.dataset.visuel = "1";
    visuels(son(p.dataset.id)).then(v => { p.querySelector(".fond").style.backgroundImage = "url(" + v.flou + ")"; p.querySelector(".pochette").src = v.grande; });
  }

  // ----- Audio : un seul lecteur, une seule production active -----
  function initAudio() { // à appeler uniquement dans un vrai geste utilisateur (clic / touche)
    try {
      if (!ac) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        ac = new AC();
        const src = ac.createMediaElementSource(audio);
        analyseur = ac.createAnalyser();
        analyseur.fftSize = 128;
        analyseur.smoothingTimeConstant = 0.7;
        donnees = new Uint8Array(analyseur.frequencyBinCount);
        gain = ac.createGain();
        src.connect(analyseur); analyseur.connect(gain); gain.connect(ac.destination);
        appliquerMuet();
      }
      if (ac.state === "suspended") ac.resume();
    } catch (e) { ac = null; analyseur = null; gain = null; }
  }
  function appliquerMuet() {
    if (gain) { gain.gain.value = muet ? 0 : 1; audio.muted = false; } else audio.muted = muet;
    const b = $("#muet"); if (b) { b.textContent = muet ? "🔇" : "🔊"; b.setAttribute("aria-pressed", String(muet)); b.setAttribute("aria-label", muet ? "Réactiver le son" : "Couper le son"); }
  }
  function basculerMuet() { muet = !muet; try { localStorage.setItem("theplug-muet", muet ? "1" : "0"); } catch (e) {} appliquerMuet(); }

  async function urlSon(s) { // objet URL gardé en cache pour le son actif et ses voisins seulement
    if (urls.has(s.id)) return urls.get(s.id);
    const blob = await blobSon(s);
    if (!blob) throw new Error("introuvable");
    const u = URL.createObjectURL(blob);
    urls.set(s.id, u);
    return u;
  }
  function nettoyerUrls(piste) {
    const garde = new Set([piste, piste.previousElementSibling, piste.nextElementSibling].filter(Boolean).map(p => p.dataset.id));
    urls.forEach((u, id) => { if (!garde.has(id)) { URL.revokeObjectURL(u); urls.delete(id); } });
  }
  const etat = (p, nom) => { if (p) { ["charge", "joue", "erreur"].forEach(c => p.classList.toggle(c, c === nom)); } };

  function arreter() {
    audio.pause();
    clearTimeout(minuteurVue);
    const p = pisteDe(actifCle);
    if (p) { p.classList.remove("actif"); etat(p, null); majProgression(p, 0); }
    audio.removeAttribute("src");
    audio.load();
  }

  async function activer(cle) {
    if (cle === actifCle) return;
    arreter();
    actifCle = cle;
    const p = pisteDe(cle);
    if (!p) return;
    actifId = p.dataset.id;
    p.classList.add("actif");
    etat(p, "charge");
    lisse.fill(0);
    const s = son(actifId);
    try {
      const url = await urlSon(s);
      if (actifCle !== cle) return; // l'utilisateur est déjà passé à un autre son
      audio.src = url;
      audio.currentTime = 0;
      nettoyerUrls(p);
      jouer();
      const suivante = p.nextElementSibling; // on prépare le son suivant (lecture du fichier seulement)
      if (suivante) urlSon(son(suivante.dataset.id)).catch(() => {});
    } catch (e) { if (actifCle === cle) { etat(p, "erreur"); } }
    if (!p.nextElementSibling || !p.nextElementSibling.nextElementSibling) ajouterLot(4);
  }

  async function jouer() {
    const p = pisteDe(actifCle);
    try { await audio.play(); }
    catch (e) {
      if (e && e.name === "NotAllowedError") { $("#invite").hidden = false; etat(p, null); }
      else if (e && e.name !== "AbortError") etat(p, "erreur");
    }
  }
  function basculerLecture(p) {
    if (p.dataset.cle !== actifCle) { p.scrollIntoView({ behavior: "smooth" }); return; }
    const f = p.querySelector(".flash-play");
    if (audio.paused) { jouer(); f.textContent = "▶"; } else { audio.pause(); f.textContent = "❚❚"; }
    f.classList.remove("go"); void f.offsetWidth; f.classList.add("go");
  }
  const suivant = () => { const p = pisteDe(actifCle); if (p && p.nextElementSibling) p.nextElementSibling.scrollIntoView({ behavior: "smooth" }); };
  const precedent = () => { const p = pisteDe(actifCle); if (p && p.previousElementSibling) p.previousElementSibling.scrollIntoView({ behavior: "smooth" }); };

  audio.addEventListener("playing", () => {
    const p = pisteDe(actifCle); etat(p, "joue"); $("#invite").hidden = true;
    clearTimeout(minuteurVue);
    if (actifId && !vuesSession.has(actifId)) { // une écoute compte après 3 s de lecture
      const id = actifId;
      minuteurVue = setTimeout(async () => { vuesSession.add(id); await API.vue(id); majCompteurs(id); }, 3000);
    }
  });
  audio.addEventListener("pause", () => { const p = pisteDe(actifCle); if (p) p.classList.remove("joue"); clearTimeout(minuteurVue); });
  audio.addEventListener("waiting", () => { const p = pisteDe(actifCle); if (p && !audio.paused) p.classList.add("charge"); });
  audio.addEventListener("canplay", () => { const p = pisteDe(actifCle); if (p) p.classList.remove("charge"); });
  audio.addEventListener("ended", suivant);
  audio.addEventListener("error", () => { if (audio.getAttribute("src")) etat(pisteDe(actifCle), "erreur"); });

  // ----- Onde sonore réelle (analyse du signal audio) + progression + pulsation lumineuse -----
  function majProgression(p, f) {
    p.querySelector(".progression i").style.transform = "scaleX(" + f + ")";
    p.querySelector(".progression").setAttribute("aria-valuenow", String(Math.round(f * 100)));
  }
  function dessiner() {
    rafId = requestAnimationFrame(dessiner);
    const p = pisteDe(actifCle);
    if (!p || document.hidden) return;
    const jouant = !audio.paused && !audio.ended;
    const cv = p.querySelector(".onde"), dpr = Math.min(devicePixelRatio || 1, 2);
    const L = Math.round(cv.clientWidth * dpr), H = Math.round(cv.clientHeight * dpr);
    if (!L || !H) return;
    if (cv.width !== L || cv.height !== H) { cv.width = L; cv.height = H; cv.degrade = null; }
    const x = cv.getContext("2d");
    if (!cv.degrade) { cv.degrade = x.createLinearGradient(0, 0, L, 0); cv.degrade.addColorStop(0, "#6f7bff"); cv.degrade.addColorStop(0.5, "#b44bff"); cv.degrade.addColorStop(1, "#ff4f9a"); }
    const reel = analyseur && jouant;
    if (reel) analyseur.getByteFrequencyData(donnees);
    const t = performance.now() / 1000, N = lisse.length, W = L / N;
    x.clearRect(0, 0, L, H);
    x.fillStyle = cv.degrade;
    let basses = 0;
    for (let i = 0; i < N; i++) {
      // signal réel si l'analyseur est actif ; sinon (audio pas encore débloqué) petite animation de repli
      const v = reel ? donnees[Math.floor(i * donnees.length * 0.8 / N)] / 255
        : jouant ? 0.25 + 0.3 * Math.abs(Math.sin(t * 3 + i * 0.5) * Math.cos(t * 1.7 + i * 0.2)) : 0.03 + 0.02 * Math.sin(t + i);
      lisse[i] += (v - lisse[i]) * 0.4;
      const h = Math.max(2 * dpr, lisse[i] * H * 0.95);
      x.fillRect(i * W + W * 0.2, (H - h) / 2, W * 0.6, h);
      if (i < 6) basses += lisse[i] / 6;
    }
    p.style.setProperty("--pulse", basses.toFixed(3)); // la lumière de la carte pulse sur les basses
    const f = audio.duration ? audio.currentTime / audio.duration : 0;
    majProgression(p, f);
    const t1 = p.querySelector("[data-t]"), t2 = p.querySelector("[data-d]"), a = mmss(audio.currentTime), b = mmss(audio.duration);
    if (t1.textContent !== a) t1.textContent = a;
    if (t2.textContent !== b) t2.textContent = b;
  }

  // ----- Compteurs et états des boutons (toutes les copies d'un même son) -----
  function majCompteurs(id) {
    db = charger();
    const s = son(id), m = moi();
    if (!s) return;
    zone.querySelectorAll('.piste[data-id="' + id + '"]').forEach(p => {
      const set = (act, n, on) => {
        const b = p.querySelector('[data-act="' + act + '"]');
        b.querySelector("b").textContent = compact(n);
        if (on !== undefined) { b.classList.toggle("on", on); b.setAttribute("aria-pressed", String(on)); }
      };
      set("like", s.likes.length, s.likes.includes(m.email));
      set("com", s.commentaires.length);
      set("repost", s.reposts.length, s.reposts.includes(m.email));
      set("favori", s.favoris.length, s.favoris.includes(m.email));
      set("partager", s.partages);
      p.querySelector(".vues").textContent = "▶ " + compact(s.vues);
    });
  }
  function coeurPop(p) {
    const e = document.createElement("span");
    e.className = "coeur-pop"; e.textContent = "♥";
    p.querySelector(".carte-feed").appendChild(e);
    setTimeout(() => e.remove(), 800);
  }
  function toast(msg) {
    const t = $("#toast");
    t.textContent = msg; t.classList.add("on");
    clearTimeout(minuteurToast);
    minuteurToast = setTimeout(() => t.classList.remove("on"), 2200);
  }
  async function partager(id) {
    const s = son(id), url = new URL("home.html?son=" + encodeURIComponent(id), location.href).href;
    try {
      if (navigator.share && matchMedia("(pointer: coarse)").matches) await navigator.share({ title: s.titre + " · ThePlug", url });
      else { await navigator.clipboard.writeText(url); toast("Lien copié ✓"); }
      await API.partage(id);
      majCompteurs(id);
    } catch (e) { if (!e || e.name !== "AbortError") toast("Copie ce lien : " + url); }
  }

  // ----- Commentaires : panneau latéral (ordinateur) ou feuille du bas (mobile) -----
  function commentaireHtml(c, estRep, m) {
    const a = parEmail(c.auteur) || { nom: "Inconnu" };
    return `
      <div class="com ${estRep ? "rep" : ""}">
        ${avatar(a)}
        <div class="com-corps">
          <div class="com-tete"><a href="profil.html?u=${encodeURIComponent(c.auteur)}"><strong>${esc(a.nom)}</strong></a><span class="doux">${depuis(c.date)}</span></div>
          <p>${esc(c.texte)}</p>
          <div class="com-actions">
            ${REACTIONS.map(e => { const l = c.reactions[e] || [], on = l.includes(m.email); return `<button class="react ${on ? "on" : ""}" data-act="reagir" data-com="${c.id}" data-emoji="${e}" aria-pressed="${on}">${e}${l.length ? " <b>" + l.length + "</b>" : ""}</button>`; }).join("")}
            <button class="lien" data-act="repondre" data-com="${c.id}">Répondre</button>
          </div>
        </div>
      </div>`;
  }
  function rendrePanneau() {
    db = charger();
    const s = son(panneauId), m = moi();
    if (!s) return;
    const racines = s.commentaires.filter(c => !c.parent).sort((a, b) => b.date - a.date);
    const reps = (id) => s.commentaires.filter(c => c.parent === id).sort((a, b) => a.date - b.date);
    $("#panneau").innerHTML = `
      <header><h3>Commentaires · ${s.commentaires.length}</h3><button class="lien" data-act="fermer-com" aria-label="Fermer">✕</button></header>
      <div class="com-liste">${racines.map(c => commentaireHtml(c, false, m) + reps(c.id).map(r => commentaireHtml(r, true, m)).join("")).join("")
        || `<p class="doux">Pas encore de commentaire. Lance la discussion 🔥</p>`}</div>
      <form id="com-form">
        <p class="doux" id="com-rep" ${reponseA ? "" : "hidden"}>Réponse à ${esc(((parEmail((s.commentaires.find(c => c.id === reponseA) || {}).auteur) || {}).nom) || "")} <button type="button" class="lien" data-act="annuler-rep">annuler</button></p>
        <div class="ligne"><input name="t" placeholder="Ajoute un commentaire…" maxlength="280" required autocomplete="off" aria-label="Commentaire"><button class="btn petit">Envoyer</button></div>
      </form>`;
    $("#com-form").onsubmit = async (e) => {
      e.preventDefault();
      const t = new FormData(e.target).get("t").trim();
      if (!t) return;
      await API.commenter(panneauId, t, reponseA);
      reponseA = null;
      rendrePanneau();
      majCompteurs(panneauId);
      $("#panneau .com-liste").scrollTop = 0;
    };
  }
  function ouvrirPanneau(id) {
    panneauId = id; reponseA = null;
    const p = $("#panneau");
    p.classList.add("ouvert"); p.removeAttribute("inert"); p.setAttribute("aria-hidden", "false");
    rendrePanneau();
    const champ = $("#com-form input"); if (champ && !matchMedia("(pointer: coarse)").matches) champ.focus();
  }
  function fermerPanneau() {
    const p = $("#panneau");
    p.classList.remove("ouvert"); p.setAttribute("inert", ""); p.setAttribute("aria-hidden", "true");
    panneauId = null;
  }

  // ----- Actions (délégation d'événements) -----
  async function action(b) {
    const a = b.dataset.act, p = b.closest(".piste"), id = p ? p.dataset.id : panneauId;
    switch (a) {
      case "like": case "repost": case "favori": {
        const on = await API.basculer(id, { like: "likes", repost: "reposts", favori: "favoris" }[a]);
        majCompteurs(id);
        if (a === "like" && on && p) coeurPop(p);
        if (a === "repost") toast(on ? "Reposté : visible sur ton profil" : "Repost retiré");
        if (a === "favori") toast(on ? "Ajouté à tes favoris" : "Retiré de tes favoris");
        break;
      }
      case "com": ouvrirPanneau(id); break;
      case "partager": await partager(id); break;
      case "suiv": suivant(); break;
      case "prec": precedent(); break;
      case "muet": basculerMuet(); break;
      case "activer": $("#invite").hidden = true; await jouer(); break;
      case "reessayer": { const c = actifCle; actifCle = null; urls.delete(actifId); await activer(c); break; }
      case "fermer-com": fermerPanneau(); break;
      case "repondre": reponseA = b.dataset.com; rendrePanneau(); $("#com-form input").focus(); break;
      case "annuler-rep": reponseA = null; rendrePanneau(); break;
      case "reagir": await API.reagir(panneauId, b.dataset.com, b.dataset.emoji); rendrePanneau(); break;
      case "onglet": changerOnglet(b.dataset.onglet); break;
    }
  }

  function changerOnglet(nom) {
    onglet = nom;
    arreter(); actifCle = null;
    zone.querySelectorAll("[data-onglet]").forEach(b => { const on = b.dataset.onglet === nom; b.classList.toggle("on", on); b.setAttribute("aria-selected", String(on)); });
    ordre = classer(nom); curseur = 0;
    scroller.innerHTML = "";
    if (!ordre.length) {
      scroller.innerHTML = `<div class="feed-vide"><h3>Aucune production ici pour l’instant</h3><p class="doux">Publie la tienne depuis Plug : elle apparaîtra dans le feed.</p><a class="btn" href="plug.html">Brancher un son</a></div>`;
      return;
    }
    // lien partagé (?son=ID) : ce son s'ouvre en premier
    const voulu = new URLSearchParams(location.search).get("son"), i = ordre.findIndex(s => s.id === voulu);
    if (i > 0) ordre.unshift(ordre.splice(i, 1)[0]);
    ajouterLot(4);
    scroller.scrollTop = 0;
  }

  function mesurer() { // le feed occupe tout l'espace sous l'en-tête (et au-dessus du menu sur mobile)
    const h = $(".haut"), m = $(".menu"), mobile = matchMedia("(max-width: 700px)").matches;
    zone.style.top = (mobile ? h.offsetHeight : h.offsetHeight + m.offsetHeight) + "px";
    zone.style.bottom = (mobile ? m.offsetHeight : 0) + "px";
  }

  function demarrer() {
    const c = coque("home");
    if (!c) return;
    document.body.classList.add("feed");
    try { muet = localStorage.getItem("theplug-muet") === "1"; } catch (e) {}
    const art = new URLSearchParams(location.search).get("artiste"), artiste = art && parEmail(art);
    c.innerHTML = `
      <div class="feed-zone" id="zone">
        <div class="feed-barre">
          <div class="feed-onglets" role="tablist">
            ${ONGLETS.map(([k, t]) => `<button role="tab" data-act="onglet" data-onglet="${k}" class="${k === onglet ? "on" : ""}" aria-selected="${k === onglet}">${t}</button>`).join("")}
          </div>
          ${artiste ? `<a class="chip-disco" href="home.html" title="Quitter la discographie">Discographie · ${esc(artiste.nom)} ✕</a>` : ""}
          <button id="muet" class="muet" data-act="muet" aria-pressed="false"></button>
        </div>
        <div class="feed" id="feed" tabindex="0" aria-label="Feed de productions"></div>
        <div class="fleches"><button data-act="prec" aria-label="Son précédent">▲</button><button data-act="suiv" aria-label="Son suivant">▼</button></div>
        <aside class="panneau-com" id="panneau" inert aria-hidden="true" aria-label="Commentaires"></aside>
        <div class="invite" id="invite" hidden><button class="btn" data-act="activer">▶ Touche pour activer le son</button></div>
        <div class="toast" id="toast" role="status"></div>
      </div>`;
    zone = $("#zone"); scroller = $("#feed");
    appliquerMuet();
    mesurer();
    addEventListener("resize", mesurer);

    // Le son actif est celui de la production visible à plus de 60 %
    obsActif = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting && e.intersectionRatio >= 0.6) activer(e.target.dataset.cle); }), { root: scroller, threshold: [0.6] });
    obsVisuel = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) chargerVisuel(e.target); }), { root: scroller, rootMargin: "100% 0px" });

    zone.addEventListener("click", (e) => {
      initAudio(); // vrai geste utilisateur : on peut brancher l'analyseur audio sans risque
      const b = e.target.closest("[data-act]");
      if (b) { action(b); return; }
      if (e.target.closest("a, .progression, .panneau-com")) return;
      const carte = e.target.closest(".carte-feed");
      if (!carte) return;
      const p = carte.closest(".piste"), maintenant = Date.now();
      if (maintenant - dernierTap < 300 && p === dernierePiste) { // double tap = like
        clearTimeout(tapTimer); dernierTap = 0;
        if (!son(p.dataset.id).likes.includes(moi().email)) action(p.querySelector('[data-act="like"]'));
        else coeurPop(p);
      } else { dernierTap = maintenant; dernierePiste = p; tapTimer = setTimeout(() => basculerLecture(p), 300); }
    });
    zone.addEventListener("pointerdown", (e) => { // clic ou glissé sur la barre de progression
      const bar = e.target.closest(".progression");
      if (!bar || bar.closest(".piste").dataset.cle !== actifCle) return;
      bar.dataset.glisse = "1"; chercher(e, bar);
      try { bar.setPointerCapture(e.pointerId); } catch (x) {}
    });
    zone.addEventListener("pointermove", (e) => { const bar = e.target.closest(".progression"); if (bar && bar.dataset.glisse) chercher(e, bar); });
    zone.addEventListener("pointerup", (e) => { const bar = e.target.closest(".progression"); if (bar) delete bar.dataset.glisse; });
    function chercher(e, bar) {
      const r = bar.getBoundingClientRect(), f = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
      if (audio.duration) audio.currentTime = f * audio.duration;
    }
    document.addEventListener("keydown", (e) => {
      if (/INPUT|TEXTAREA|SELECT/.test((e.target.tagName || ""))) { if (e.key === "Escape") fermerPanneau(); return; }
      if (e.key !== "Escape") initAudio();
      if (e.key === "ArrowDown" || e.key === "PageDown") { e.preventDefault(); suivant(); }
      else if (e.key === "ArrowUp" || e.key === "PageUp") { e.preventDefault(); precedent(); }
      else if (e.key === " ") { e.preventDefault(); const p = pisteDe(actifCle); if (p) basculerLecture(p); }
      else if (e.key === "m") basculerMuet();
      else if (e.key === "Escape") fermerPanneau();
    });
    addEventListener("pagehide", () => audio.pause());

    rafId = requestAnimationFrame(dessiner);
    changerOnglet(onglet);
  }

  return { demarrer };
})();
