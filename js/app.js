'use strict';
const VIERGE = new URLSearchParams(location.search).get('version') === 'vierge';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const h = s => String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
const nb = n => Math.round(n).toLocaleString('fr-FR');
const de = v => /^Le /.test(v) ? 'du ' + v.slice(3) : /^Les /.test(v) ? 'des ' + v.slice(4) : /^[aeiouyhàâéèêîôû]/i.test(v) ? 'd’' + v : 'de ' + v;
const pluriel = (n, un, des) => `${n} ${n > 1 ? des : un}`;

/* ---------- Données et mémoire du navigateur ---------- */
const CLE = VIERGE ? 'dtm-vierge' : 'dtm-demo';
const ETAT = Object.assign({ favoris: [], roules: [], aimes: [], inscrits: [], avis: [], posts: [], reps: [], photos: [], parcours: [], pseudo: '' },
  (() => { try { return JSON.parse(localStorage.getItem(CLE)) || {}; } catch { return {}; } })());
function garder() {
  try { localStorage.setItem(CLE, JSON.stringify(ETAT)); return true; }
  catch { toast('La mémoire du navigateur est pleine : ce changement disparaîtra à la fermeture.'); return false; }
}
const D = VIERGE ? { parcours: [], membres: {}, avis: [], posts: [], sorties: [] } : DEMO;
const niveau = r => REGLAGES.niveaux.findIndex(n => r.km * (r.terrain === 'Gravel' ? 1.1 : 1) + r.dplus / 10 < n[1]);
const tous = () => [...ETAT.parcours, ...D.parcours.map(p => ({ ...p, ...BOUCLES[p.id] }))].map(r => ({ ...r, niv: niveau(r), env: [...new Set([...(r.ambiances || []), ...r.lieux.flatMap(l => l.env)])] }));
let P = tous();
const trouver = id => P.find(r => r.id === id);
const jourDe = j => { const d = new Date(); d.setDate(d.getDate() - j); return d; };
const ilya = t => { const j = Math.floor((Date.now() - t) / 864e5); return j < 1 ? 'aujourd’hui' : j === 1 ? 'hier' : j < 14 ? `il y a ${j} jours` : j < 60 ? `il y a ${Math.round(j / 7)} semaines` : new Date(t).toLocaleDateString('fr-FR'); };
const avisDe = id => [...ETAT.avis.filter(a => a.r === id), ...D.avis.filter(a => a[0] === id).map(a => ({ r: a[0], m: a[1], note: a[2], t: +jourDe(a[3]), txt: a[4] }))].sort((a, b) => b.t - a.t);
const noteDe = id => { const n = avisDe(id).filter(a => a.note); return n.length ? { n: n.length, m: n.reduce((s, a) => s + a.note, 0) / n.length } : null; };
const postsTous = () => [...ETAT.posts, ...D.posts.map(p => ({ ...p, t: +jourDe(p.j) }))].sort((a, b) => b.t - a.t);
const membre = m => D.membres[m] || { nom: ETAT.pseudo || 'Toi', ville: '', c: '#143326' };
const urlPhoto = k => PHOTOS[k]?.u || k;

/* ---------- Petits morceaux d'interface ---------- */
const ICO = {
  coeur: '<svg viewBox="0 0 24 24" class="ico" aria-hidden="true"><path d="M12 20S3.5 15 3.5 8.8A4.6 4.6 0 0 1 12 6.4a4.6 4.6 0 0 1 8.5 2.4C20.5 15 12 20 12 20Z"/></svg>',
  bulle: '<svg viewBox="0 0 24 24" class="ico" aria-hidden="true"><path d="M4 5h16v11h-9l-5 4v-4H4Z"/></svg>'
};
const COLLINES = 'M9 41C9 32 13 23 20 23c7 0 8 9 13 9 5 0 5-21 13-21 7 0 10 20 10 30 0 10-10 15-23 15S9 51 9 41Z';
const LOGO = `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="${COLLINES}" fill="none" stroke="currentColor" stroke-width="5" stroke-linejoin="round"/></svg>`;
// Le nom de l'agent : ses deux « o » sont des boucles, qui tournent pendant le calcul.
const VELOOP = '<span class="veloop">Vel<i>o</i><i>o</i>p</span>';
const marque = `<a class="marque" href="#accueil">${LOGO}<span>Détours et<br>Des Monts</span></a>`;
function chemin(trace, L = 100, H = 80, m = 4) {
  const k = Math.cos(trace[0][0] * Math.PI / 180), X = trace.map(p => p[1] * k), Y = trace.map(p => -p[0]);
  const x0 = Math.min(...X), y0 = Math.min(...Y), w = Math.max(...X) - x0, g = Math.max(...Y) - y0, s = Math.min((L - 2 * m) / w, (H - 2 * m) / g);
  const dx = (L - w * s) / 2, dy = (H - g * s) / 2;
  return 'M' + X.map((x, i) => ((x - x0) * s + dx).toFixed(1) + ' ' + ((Y[i] - y0) * s + dy).toFixed(1)).join('L') + 'Z';
}
const forme = t => `<svg class="forme" viewBox="0 0 100 80" aria-hidden="true"><path d="${chemin(t)}"/></svg>`;
const niv = r => `<span class="niv"><i aria-hidden="true">${[0, 1, 2, 3].map(i => `<b class="${i <= r.niv ? 'on' : ''}"></b>`).join('')}</i>${REGLAGES.niveaux[r.niv][0]}</span>`;
const etoiles = n => `<span class="etoiles" role="img" aria-label="${n} sur 5">${'★'.repeat(n)}${'☆'.repeat(5 - n)}</span>`;
const avatar = m => `<span class="av" style="background:${m.c}" aria-hidden="true">${h(m.nom[0])}</span>`;
const imgPhoto = (k, alt) => `<img src="${h(urlPhoto(k))}" alt="${h(alt || PHOTOS[k]?.t || 'Photo du parcours')}" loading="lazy" decoding="async">`;
const boutonCoeur = r => `<button class="coeur" data-act="favori" data-id="${h(r.id)}" aria-pressed="${ETAT.favoris.includes(r.id)}" aria-label="Garder ${h(r.nom)} dans mon carnet">${ICO.coeur}</button>`;
function carteParcours(r) {
  const n = noteDe(r.id);
  return `<article class="boucle"><div class="img ${r.photo ? '' : 'vide'}">${r.photo ? imgPhoto(r.photo, '') : ''}${forme(r.trace)}</div>${boutonCoeur(r)}
  <h3><a href="#parcours-${h(r.id)}">${h(r.nom)}</a></h3>
  <p class="doux petit">${h(r.depart)}, ${h(r.region)}${n ? ` <span aria-label="Note moyenne ${n.m.toFixed(1)} sur 5">★ ${n.m.toFixed(1).replace('.', ',')} (${n.n})</span>` : ''}</p>
  <p class="res">${h(r.resume)}</p>
  <div class="chiffres"><span>${nb(r.km)} km</span><span>${nb(r.dplus)} m D+</span><span>${h(r.terrain)}</span>${niv(r)}</div></article>`;
}
const mini = r => r ? `<a class="mini" href="#parcours-${h(r.id)}">${forme(r.trace)}<span><strong>${h(r.nom)}</strong>${nb(r.km)} km, ${nb(r.dplus)} m D+, ${h(r.terrain.toLowerCase())}</span></a>` : '';
const puces = (nom, opts, sel = [], type = 'checkbox') => `<div class="puces">${opts.map(([v, t]) => `<label><input type="${type}" name="${nom}" value="${h(v)}" ${sel.includes(v) ? 'checked' : ''}><span>${h(t)}</span></label>`).join('')}</div>`;
const mesures = r => `<dl class="mesures" style="margin:0">${[['Distance', nb(r.km) + ' km'], ['Dénivelé positif', nb(r.dplus) + ' m'], ['Terrain', h(r.terrain)], ['Durée en roulant', duree(r)]].map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>`;
function duree(r) { const m = Math.round((r.km / (r.terrain === 'Gravel' ? 18 : r.terrain === 'Mixte' ? 20 : 23) + r.dplus / 900) * 12) * 5; return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`; }
const vide = (titre, txt, bouton = '') => `<div class="vide-msg"><h3>${titre}</h3><p>${txt}</p>${bouton}</div>`;
const pseudo = id => `<div class="champ"><label for="${id}">Ton prénom</label><input type="text" id="${id}" name="pseudo" maxlength="30" required autocomplete="given-name" value="${h(ETAT.pseudo)}"></div>`;

let toastT;
function toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), 3600); }

/* ---------- Cartes ---------- */
let cartes = [];
function creerCarte(el) {
  if (!window.L?.map) { el.innerHTML = '<p style="padding:24px">La carte a besoin d’une connexion internet.</p>'; return null; }
  const c = window.L.map(el, { scrollWheelZoom: false });
  const velo = window.L.tileLayer('https://{s}.tile-cyclosm.openstreetmap.fr/cyclosm/{z}/{x}/{y}.png', { maxZoom: 18, attribution: 'CyclOSM, © contributeurs OpenStreetMap' });
  // Pas tile.openstreetmap.org : il refuse les pages ouvertes par double-clic (file://, sans Referer) et renvoie son refus en 200, donc sans tileerror.
  const plan = window.L.tileLayer('https://{s}.tile.openstreetmap.fr/osmfr/{z}/{x}/{y}.png', { maxZoom: 19, attribution: 'OpenStreetMap France, © contributeurs OpenStreetMap' }).addTo(c);
  let rates = 0;
  plan.on('tileerror', () => { if (++rates === 4) { c.removeLayer(plan); velo.addTo(c); } });
  window.L.control.layers({ 'Plan': plan, 'Carte vélo': velo }).addTo(c);
  cartes.push(c);
  return c;
}
function dessiner(c, r) {
  window.L.polyline(r.trace, { color: '#fff', weight: 9, opacity: .9 }).addTo(c);
  const l = window.L.polyline(r.trace, { color: '#B3381F', weight: 5 }).addTo(c);
  c.fitBounds(l.getBounds(), { padding: [24, 24] });
  window.L.circleMarker(r.trace[0], { radius: 9, color: '#143326', fillColor: '#F5CE1E', fillOpacity: 1, weight: 4 }).addTo(c).bindPopup(`<b>${h(r.depart)}</b>Départ et arrivée`);
  (r.lieux || []).forEach(x => window.L.circleMarker(x.p, { radius: 7, color: '#fff', fillColor: '#143326', fillOpacity: 1, weight: 2 }).addTo(c).bindPopup(`<b>${h(x.n)}</b>${h(x.txt)}`));
}
function profil(el, r, carte) {
  if (r.alt.length < 2) { el.innerHTML = '<p class="doux">Ce fichier ne contient pas d’altitude.</p>'; return; }
  const min = Math.min(...r.alt), max = Math.max(...r.alt), ech = Math.max(max - min, 80), cum = GPX.cumul(r.trace), T = cum.at(-1);
  const pts = r.alt.map((a, i) => `${(i / (r.alt.length - 1) * 1000).toFixed(1)} ${(155 - (a - min) / ech * 135).toFixed(1)}`);
  const repos = `De ${min} à ${max} m d’altitude. Survole le profil pour situer un point sur la carte.`;
  el.innerHTML = `<svg viewBox="0 0 1000 170" preserveAspectRatio="none" role="img" aria-label="Profil d’altitude, de ${min} à ${max} mètres"><path d="M0 170L${pts.join('L')}L1000 170Z" fill="#F5CE1E"/><path d="M${pts.join('L')}" fill="none" stroke="#143326" stroke-width="3" vector-effect="non-scaling-stroke"/><line y1="0" y2="170" stroke="#B3381F" stroke-width="3" vector-effect="non-scaling-stroke" visibility="hidden"/></svg><p class="lu petit">${repos}</p>`;
  const svg = $('svg', el), trait = $('line', el), lu = $('.lu', el); let rep;
  svg.addEventListener('pointermove', e => {
    const b = svg.getBoundingClientRect(), f = Math.max(0, Math.min(1, (e.clientX - b.left) / b.width)), d = f * T;
    trait.setAttribute('x1', f * 1000); trait.setAttribute('x2', f * 1000); trait.setAttribute('visibility', 'visible');
    lu.textContent = `Kilomètre ${(f * r.km).toFixed(1).replace('.', ',')}, altitude ${r.alt[Math.round(f * (r.alt.length - 1))]} m`;
    const i = Math.max(1, cum.findIndex(x => x >= d)), a = r.trace[i - 1], c = r.trace[i], u = (d - cum[i - 1]) / ((cum[i] - cum[i - 1]) || 1), p = [a[0] + (c[0] - a[0]) * u, a[1] + (c[1] - a[1]) * u];
    if (carte) rep ? rep.setLatLng(p) : rep = window.L.circleMarker(p, { radius: 9, color: '#fff', weight: 3, fillColor: '#B3381F', fillOpacity: 1 }).addTo(carte);
  });
  svg.addEventListener('pointerleave', () => { trait.setAttribute('visibility', 'hidden'); lu.textContent = repos; rep?.remove(); rep = null; });
}
const kmDuLieu = (r, l) => { const c = GPX.cumul(r.trace); let b = [9, 0]; r.trace.forEach((p, i) => { if (i) { const d = AGENT.distance(l.p, r.trace[i - 1], p); if (d < b[0] - .02) b = [d, c[i]]; } }); return { km: b[1] / c.at(-1) * r.km, ecart: b[0] }; };

/* ---------- Pages ---------- */
const PAGES = {};
let heroId = 'mormal';
function fenetre() {
  const r = trouver(heroId) || P[0];
  if (!r) return `<div class="fenetre"><svg class="vue" viewBox="4 6 56 54" role="img" aria-label="Un paysage de Flandre vu à travers deux collines"><defs><clipPath id="clip"><path d="${COLLINES}"/></clipPath></defs><image href="${PHOTOS.kemmel.u}" x="-4" y="6" width="72" height="54" preserveAspectRatio="xMidYMid slice" clip-path="url(#clip)"/><path class="trait" style="stroke-width:.7" pathLength="1" d="${COLLINES}"/></svg></div>`;
  const d = chemin(r.trace, 640, 540, 12), choix = ['mormal', 'deux-caps', 'pierrefonds', 'marais-audomarois', 'baie-de-somme', 'monts-de-flandre'].map(trouver).filter(Boolean);
  return `<div class="fenetre"><svg class="vue" viewBox="0 0 640 540" role="img" aria-label="Paysage vu à travers la forme de la boucle ${h(r.nom)}"><defs><clipPath id="clip"><path d="${d}"/></clipPath></defs>${r.photo ? `<image href="${h(urlPhoto(r.photo))}" width="640" height="540" preserveAspectRatio="xMidYMid slice" clip-path="url(#clip)"/>` : ''}<path class="trait" pathLength="1" d="${d}"/></svg>
  <p class="legende"><a href="#parcours-${h(r.id)}">${h(r.nom)}</a><span>${nb(r.km)} km au départ ${h(de(r.depart))}</span></p>
  <div class="choix" role="group" aria-label="Choisir une boucle">${choix.map(c => `<button data-act="hero" data-id="${h(c.id)}" aria-pressed="${c.id === r.id}" aria-label="${h(c.nom)}">${forme(c.trace)}</button>`).join('')}</div></div>`;
}
PAGES.accueil = () => {
  const top = VIERGE ? P.slice(0, 6) : ['monts-de-flandre', 'deux-caps', 'cassel-moulins', 'pays-des-collines', 'baie-de-somme', 'houblon-poperinge'].map(trouver);
  const ps = postsTous().filter(p => p.photo).slice(0, 2);
  return `<section class="hero"><div class="large"><div><h1>Le plus beau chemin n’est pas le plus court</h1>
  <p class="intro">Des boucles vélo et gravel dessinées par Mathieu Mollet, sur les petites routes des Hauts-de-France et de Belgique. Avec du paysage, de vraies pauses, et de quoi se fatiguer un peu.</p>
  <div class="actions">${P.length ? '<a class="b plein" href="#parcours">Choisir une boucle</a><a class="b" href="#veloop">Partir de chez moi avec Veloop</a>' : '<a class="b plein" href="#ajouter">Ajouter le premier parcours</a><a class="b" href="#veloop">Partir de chez moi avec Veloop</a>'}</div></div><div id="fenetre">${fenetre()}</div></div></section>
  ${P.length ? `<section class="rapide"><form class="large" data-form="rapide"><h2>Et toi, tu roules comment ?</h2>
  <label class="champ"><span>Terrain</span><select name="terrain"><option value="">Peu importe</option><option>Route</option><option>Gravel</option><option>Mixte</option></select></label>
  <label class="champ"><span>Distance</span><select name="km"><option value="">Peu importe</option><option value="45">Jusqu’à 45 km</option><option value="60">Jusqu’à 60 km</option><option value="100">Jusqu’à 100 km</option></select></label>
  <label class="champ"><span>Niveau</span><select name="niv"><option value="">Tous</option>${REGLAGES.niveaux.map((n, i) => `<option value="${i}">${n[0]}</option>`).join('')}</select></label>
  <button class="b jaune">Voir les boucles</button></form></section>` : ''}
  <section class="bloc"><div class="large"><div class="tete"><h2>${VIERGE ? 'Les parcours' : 'Les boucles du moment'}</h2>${P.length ? `<a class="lien" href="#parcours">Voir les ${P.length} parcours</a>` : ''}</div>
  ${top.length ? `<div class="grille">${top.map(carteParcours).join('')}</div>` : vide('Le carnet attend sa première trace', 'Dépose les fichiers GPX de Mathieu, un par un ou tous ensemble. Le site calcule la distance, le dénivelé et le niveau, puis dessine la carte.', '<a class="b plein" href="#ajouter">Ajouter des GPX</a>')}</div></section>
  <section class="mathieu bloc"><div class="large">${imgPhoto('kemmel2')}<div class="txt"><h2>Une personne derrière chaque virage</h2>
  <p>Mathieu Mollet est passionné de vélo et de gravel. Son plaisir, c’est autant de tracer que de rouler : dénicher la petite route parallèle, le chemin entre deux bois, la place de village où s’arrêter.</p>
  <p>Ses parcours sont tous des boucles. Certaines se font en famille, d’autres laissent des traces dans les cuisses. Toutes évitent les grands axes.</p><a class="b" href="#mathieu">Sa façon de tracer</a></div></div></section>
  <section class="bloc"><div class="large"><div class="tete"><h2>Ils en reviennent</h2><a class="lien" href="#communaute">Toute la communauté</a></div>
  ${ps.length ? `<div class="fil" style="grid-template-columns:repeat(auto-fit,minmax(min(380px,100%),1fr))">${ps.map(p => post(p, true)).join('')}</div>` : vide('Personne n’a encore raconté sa sortie', 'Les photos, les avis et les questions des cyclistes apparaîtront ici.', '<a class="b" href="#communaute">Écrire le premier message</a>')}</div></section>
  <section class="teaser bloc"><div class="large"><div class="txt"><h2>Aucune boucle ne part de chez toi ? Demande à ${VELOOP}</h2><p>Dis ce dont tu as envie, avec tes mots. Veloop trace une boucle depuis ta porte en suivant les habitudes de Mathieu : petites routes, beaux points de passage, pause au bon moment.</p></div>
  <form data-form="teaser"><label for="envie"><b>Ta sortie idéale</b></label><textarea id="envie" name="texte" placeholder="Une boucle gravel de 50 km depuis Bailleul, avec de la forêt et une terrasse à mi-chemin"></textarea><button class="b jaune">Préparer ma boucle</button></form></div></section>`;
};

let F = { terrain: [], niv: [], env: [], region: '', km: 1e9, dplus: 1e9, tri: VIERGE ? 'recent' : 'note', vue: 'liste' };
const maxDe = c => { const pas = c === 'km' ? 5 : 50; return Math.max(c === 'km' ? 60 : 500, ...P.map(r => Math.ceil(r[c] / pas) * pas)); };
function filtrer() {
  const l = P.filter(r => (!F.terrain.length || F.terrain.includes(r.terrain)) && (!F.niv.length || F.niv.includes(String(r.niv))) && F.env.every(e => r.env.includes(e)) && (!F.region || r.region === F.region) && r.km <= F.km && r.dplus <= F.dplus);
  const T = { recent: () => 0, note: (a, b) => (noteDe(b.id)?.n || 0) - (noteDe(a.id)?.n || 0), court: (a, b) => a.km - b.km, long: (a, b) => b.km - a.km, plat: (a, b) => a.dplus - b.dplus };
  return l.sort(T[F.tri]);
}
PAGES.parcours = () => {
  if (!P.length) return `<div class="large bloc">${vide('Aucun parcours pour l’instant', 'Les boucles de Mathieu apparaîtront ici dès que leurs fichiers GPX seront ajoutés.', '<a class="b plein" href="#ajouter">Ajouter des GPX</a>')}</div>`;
  const regs = [...new Set(P.map(r => r.region))].sort();
  return `<div class="large bloc" style="padding-top:40px"><div class="tete"><h1 style="font-size:clamp(42px,5.4vw,74px)">Les parcours</h1><p class="doux" style="max-width:30em">Tous reviennent à leur point de départ. Le niveau tient compte de la distance, du dénivelé et du terrain.</p></div>
  <div class="liste"><form class="filtres" id="filtres" aria-label="Filtres">
  <fieldset><legend>Terrain</legend>${puces('terrain', [['Route', 'Route'], ['Gravel', 'Gravel'], ['Mixte', 'Mixte']], F.terrain)}</fieldset>
  <fieldset><legend>Niveau</legend>${puces('niv', REGLAGES.niveaux.map((n, i) => [String(i), n[0]]), F.niv)}</fieldset>
  <div><div class="lig"><label for="f-km">Distance</label><output id="o-km"></output></div><input type="range" id="f-km" name="km" min="20" max="${maxDe('km')}" step="5" value="${F.km}"></div>
  <div><div class="lig"><label for="f-dp">Dénivelé</label><output id="o-dp"></output></div><input type="range" id="f-dp" name="dplus" min="50" max="${maxDe('dplus')}" step="50" value="${F.dplus}"></div>
  <fieldset><legend>Envies</legend>${puces('env', Object.entries(REGLAGES.ambiances), F.env)}</fieldset>
  <div class="champ"><label for="f-reg">Région</label><select id="f-reg" name="region"><option value="">Toutes</option>${regs.map(r => `<option ${r === F.region ? 'selected' : ''}>${h(r)}</option>`).join('')}</select></div>
  <button type="button" class="lien" data-act="raz">Effacer les filtres</button></form>
  <div><div class="barreoutils"><strong id="compte" aria-live="polite"></strong><label>Trier par <select id="tri">${[['recent', 'les derniers ajoutés'], ['note', 'les plus commentés'], ['court', 'les plus courts'], ['long', 'les plus longs'], ['plat', 'les plus plats']].map(([v, t]) => `<option value="${v}" ${v === F.tri ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
  <div class="bascule" role="group" aria-label="Affichage"><button data-act="vue" data-v="liste" aria-pressed="${F.vue === 'liste'}">Liste</button><button data-act="vue" data-v="carte" aria-pressed="${F.vue === 'carte'}">Carte</button></div></div><div id="resultats"></div></div></div></div>`;
};
function majListe() {
  const l = filtrer(), z = $('#resultats');
  cartes.forEach(c => c.remove()); cartes = [];
  $('#compte').textContent = pluriel(l.length, 'parcours', 'parcours');
  $('#o-km').textContent = F.km >= maxDe('km') ? 'toutes' : `jusqu’à ${F.km} km`; $('#o-dp').textContent = F.dplus >= maxDe('dplus') ? 'tous' : `jusqu’à ${F.dplus} m`;
  if (!l.length) { z.innerHTML = vide('Aucune boucle ne coche toutes ces cases', 'Retire un filtre, ou demande à Veloop une boucle qui te ressemble.', '<a class="b plein" href="#veloop">Demander à Veloop</a>'); return; }
  if (F.vue === 'liste') { z.innerHTML = `<div class="grille">${l.map(carteParcours).join('')}</div>`; return; }
  z.innerHTML = '<div class="carte" style="height:min(680px,75vh)"></div>';
  const c = creerCarte(z.firstChild); if (!c) return;
  const g = window.L.featureGroup().addTo(c);
  l.forEach(r => {
    const t = window.L.polyline(r.trace, { color: '#B3381F', weight: 4 }).addTo(g).bindPopup(`<b>${h(r.nom)}</b>${nb(r.km)} km, ${nb(r.dplus)} m D+<br><a href="#parcours-${h(r.id)}">Voir la boucle</a>`);
    t.on('mouseover', () => t.setStyle({ color: '#143326', weight: 7 })).on('mouseout', () => t.setStyle({ color: '#B3381F', weight: 4 }));
  });
  c.fitBounds(g.getBounds(), { padding: [20, 20] });
}
PAGES.parcours.apres = () => {
  if (!P.length) return;
  majListe();
  $('#filtres').addEventListener('input', e => {
    const f = new FormData(e.currentTarget);
    F = { ...F, terrain: f.getAll('terrain'), niv: f.getAll('niv'), env: f.getAll('env'), region: f.get('region'), km: +f.get('km') >= maxDe('km') ? 1e9 : +f.get('km'), dplus: +f.get('dplus') >= maxDe('dplus') ? 1e9 : +f.get('dplus') }; majListe();
  });
  $('#filtres').addEventListener('submit', e => e.preventDefault());
  $('#tri').addEventListener('change', e => { F.tri = e.target.value; majListe(); });
};

const photosDe = r => [...new Set([r.photo, ...(r.galerie || []), ...ETAT.photos.filter(p => p.r === r.id).map(p => p.u), ...postsTous().filter(p => p.parcours === r.id && p.photo).map(p => p.photo)].filter(Boolean))];
const listeAvis = id => { const a = avisDe(id); return a.length ? `<ul class="avis">${a.map(x => { const m = x.m ? membre(x.m) : { nom: x.nom, c: '#143326' }; return `<li>${avatar(m)}<div><div class="qui"><strong>${h(m.nom)}</strong>${x.note ? etoiles(x.note) : ''}<span class="doux petit">${ilya(x.t)}</span></div><p>${h(x.txt)}</p></div></li>`; }).join('')}</ul>` : '<p class="doux" style="margin-top:12px">Pas encore d’avis. Roule-la et raconte.</p>'; };
PAGES.fiche = id => {
  const r = trouver(id);
  if (!r) return `<div class="large bloc">${vide('Cette boucle n’est pas ici', 'Elle a peut-être été ajoutée depuis un autre navigateur.', '<a class="b plein" href="#parcours">Voir les parcours</a>')}</div>`;
  const n = noteDe(id), ph = photosDe(r), local = ETAT.parcours.some(p => p.id === id);
  return `<section class="fiche-tete"><div class="large"><div class="txt"><p>${h(r.depart)}, ${h(r.region)}${r.pays ? ` (${h(r.pays)})` : ''}</p><h1 style="font-size:clamp(46px,5.6vw,80px)">${h(r.nom)}</h1><p class="res">${h(r.resume)}</p>
  <p>${REGLAGES.niveaux[r.niv][0]}${n ? `, ${n.m.toFixed(1).replace('.', ',')} sur 5 pour ${n.n} avis` : ''}</p>
  <div class="actions"><button class="b jaune" data-act="gpx" data-id="${h(id)}">Télécharger le GPX</button><button class="b" data-act="favori" data-id="${h(id)}" aria-pressed="${ETAT.favoris.includes(id)}">Garder</button><button class="b" data-act="roule" data-id="${h(id)}" aria-pressed="${ETAT.roules.includes(id)}">Je l’ai roulée</button></div></div>
  <div class="img">${r.photo ? imgPhoto(r.photo) : `<div class="vide-forme">${forme(r.trace)}</div>`}</div></div></section>
  <div class="mesures-l"><div class="large">${mesures(r)}</div></div>
  <div class="large bloc fiche"><div class="pile"><section><h2 style="margin-bottom:18px">Le tracé</h2><div class="carte" id="carte"></div><div class="profil" id="profil"></div></section>
  ${r.lieux.length ? `<section><h2>Où s’arrêter</h2><ul class="lieux">${r.lieux.map(l => ({ ...l, ...kmDuLieu(r, l) })).sort((a, b) => a.km - b.km).map(l => `<li><span class="km">km ${nb(l.km)}</span><div><strong>${h(l.n)}</strong>${h(l.txt)}${l.ecart > .45 ? ` <span class="doux">Un détour de ${l.ecart.toFixed(1).replace('.', ',')} km.</span>` : ''}</div></li>`).join('')}</ul></section>` : ''}
  <section><div class="tete" style="margin:0"><h2>Les photos</h2><label class="fichier"><input type="file" accept="image/*" data-photo="${h(id)}" aria-label="Ajouter une photo de cette boucle"><span class="b">Ajouter une photo</span></label></div>
  ${ph.length ? `<div class="photos">${ph.map(k => `<button data-act="photo" data-k="${h(PHOTOS[k] ? k : ETAT.photos.findIndex(p => p.u === k) + '')}" data-src="${PHOTOS[k] ? '' : '1'}" aria-label="Agrandir la photo">${imgPhoto(k, '')}</button>`).join('')}</div>` : '<p class="doux" style="margin-top:12px">Aucune photo pour l’instant.</p>'}</section></div>
  <aside class="pile">${r.mot ? `<section class="cite"><h3>Le mot de Mathieu</h3><p>${h(r.mot)}</p></section>` : ''}
  <section><h2>Les avis</h2><div id="avis">${listeAvis(id)}</div>
  <form class="form" data-form="avis" data-id="${h(id)}" style="margin-top:24px"><h3>Donner mon avis</h3><fieldset class="notes" aria-label="Ma note">${[5, 4, 3, 2, 1].map(i => `<label title="${i} sur 5"><input type="radio" name="note" value="${i}" required aria-label="${i} sur 5">★</label>`).join('')}</fieldset>${pseudo('av-nom')}<div class="champ"><label for="av-txt">Ce que tu en retiens</label><textarea id="av-txt" name="txt" required maxlength="600" placeholder="L’état des chemins, ta pause préférée, un passage à connaître"></textarea></div><button class="b plein">Publier mon avis</button></form></section>
  ${local ? `<button class="lien" data-act="retirer" data-id="${h(id)}">Retirer ce parcours du site</button>` : ''}</aside></div>
  <section class="bloc" style="padding-top:0"><div class="large"><div class="tete"><h2>Dans le même esprit</h2></div><div class="grille">${P.filter(x => x.id !== id).sort((a, b) => ecart(r, a) - ecart(r, b)).slice(0, 3).map(carteParcours).join('') || '<p class="doux">D’autres boucles arrivent.</p>'}</div></div></section>`;
};
const ecart = (a, b) => Math.abs(a.niv - b.niv) * 2 + (a.terrain !== b.terrain) * 2 + GPX.km(a.trace[0], b.trace[0]) / 40;
PAGES.fiche.apres = id => { const r = trouver(id); if (!r) return; const c = creerCarte($('#carte')); if (c) dessiner(c, r); profil($('#profil'), r, c); };

const TYPES = { photo: 'a partagé une photo', reco: 'recommande une boucle', question: 'pose une question', nouveau: 'a tracé une nouvelle boucle' };
function post(p, court) {
  const m = p.m ? membre(p.m) : { nom: p.nom, c: '#143326' }, a = ETAT.aimes.includes(p.id), reps = [...(p.rep || []), ...ETAT.reps.filter(x => x.p === p.id).map(x => [null, x.txt, x.nom])];
  return `<article class="post"><header>${avatar(m)}<div><div><strong>${h(m.nom)}</strong> ${TYPES[p.type]}</div><span class="doux petit">${ilya(p.t)}</span></div></header><p class="corps">${h(p.texte)}</p>
  ${p.photo ? `<button class="grande" data-act="photopost" data-id="${h(p.id)}" aria-label="Agrandir la photo">${imgPhoto(p.photo)}</button>` : ''}${mini(trouver(p.parcours))}
  ${court ? '' : `<div class="gestes"><button class="aime" data-act="aime" data-id="${h(p.id)}" aria-pressed="${a}" aria-label="J’aime, ${(p.aime || 0) + a}">${ICO.coeur}<span>${(p.aime || 0) + a}</span></button><button data-act="repondre">${ICO.bulle}Répondre</button></div>
  ${reps.length ? `<ul class="reps">${reps.map(x => `<li><strong>${h(x[0] ? membre(x[0]).nom : x[2])}</strong> ${h(x[1])}</li>`).join('')}</ul>` : ''}<form class="rep-form" data-form="rep" data-id="${h(p.id)}" hidden><input type="text" name="txt" required maxlength="300" aria-label="Ta réponse" placeholder="Ta réponse"><button class="b plein">Envoyer</button></form>`}</article>`;
}
let filtreFil = '';
const listePosts = () => { const l = postsTous().filter(p => !filtreFil || p.type === filtreFil); return l.map(p => post(p)).join('') || vide('C’est calme par ici', filtreFil ? 'Aucun message de ce type pour l’instant.' : 'Partage ta sortie, une photo ou une question : tu seras la première personne à lancer la discussion.'); };
PAGES.communaute = () => `<div class="large bloc" style="padding-top:40px"><div class="tete"><h1 style="font-size:clamp(42px,5.4vw,74px)">La communauté</h1><p class="doux" style="max-width:32em">Des photos, des conseils, des questions, et des gens avec qui rouler dimanche.</p></div><div class="fil"><div>
  <form class="composer form" data-form="post"><h3>Raconte ta sortie</h3><div class="rang">${pseudo('po-nom')}<div class="champ"><label for="po-type">Tu veux</label><select id="po-type" name="type"><option value="photo">partager une sortie</option><option value="reco">recommander une boucle</option><option value="question">poser une question</option></select></div></div>
  <div class="champ"><label for="po-txt">Ton message</label><textarea id="po-txt" name="texte" required maxlength="800"></textarea></div>
  <div class="champ"><label for="po-par">La boucle</label><select id="po-par" name="parcours"><option value="">Aucune en particulier</option>${P.map(r => `<option value="${h(r.id)}">${h(r.nom)}</option>`).join('')}</select></div>
  <div class="actions"><label class="fichier"><input type="file" name="photo" accept="image/*" aria-label="Joindre une photo"><span class="b" id="po-ph">Joindre une photo</span></label><button class="b plein">Publier</button></div></form>
  <div class="puces" id="filtre-fil">${[['', 'Tout'], ['photo', 'Sorties'], ['reco', 'Recommandations'], ['question', 'Questions'], ['nouveau', 'Nouvelles boucles']].map(([v, t]) => `<label><input type="radio" name="ff" value="${v}" ${v === filtreFil ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div><div id="posts" style="margin-top:24px">${listePosts()}</div></div>
  <aside class="cote"><section><h2>Rouler ensemble</h2><div style="margin-top:18px">${D.sorties.map(s => { const d = jourDe(-s.dans), r = trouver(s.parcours), i = ETAT.inscrits.includes(s.id); return `<div class="sortie"><div class="date">${d.getDate()}<small>${d.toLocaleDateString('fr-FR', { month: 'short' })}</small></div><div><h3><a href="#parcours-${r.id}">${h(r.nom)}</a></h3><p>${d.toLocaleDateString('fr-FR', { weekday: 'long' })} à ${s.h}, ${h(r.depart)}. ${h(s.txt)}</p><p class="doux petit">Avec ${h(membre(s.m).nom)}, ${s.inscrits + i} inscrits sur ${s.max}</p><button class="b" data-act="inscrire" data-id="${s.id}" aria-pressed="${i}">${i ? 'Je n’y vais plus' : 'Je viens'}</button></div></div>`; }).join('') || '<p class="doux">Aucune sortie prévue. Les prochaines dates apparaîtront ici.</p>'}</div></section>
  ${VIERGE ? '' : `<section><h2>Les habitués</h2><ul class="membres">${Object.entries(D.membres).filter(([k]) => k !== 'mathieu').slice(0, 6).map(([k, m]) => `<li>${avatar(m)}<div><strong>${h(m.nom)}</strong><br><span class="doux petit">${h(m.ville)}, ${pluriel(D.avis.filter(a => a[1] === k).length, 'avis', 'avis')}</span></div></li>`).join('')}</ul></section>`}</aside></div></div>`;
PAGES.communaute.apres = () => {
  $('#filtre-fil').addEventListener('change', e => { filtreFil = e.target.value; $('#posts').innerHTML = listePosts(); });
  $('[name=photo]').addEventListener('change', e => { $('#po-ph').textContent = e.target.files[0] ? 'Photo prête' : 'Joindre une photo'; });
};

let brief = { texte: '', depart: '', km: 50, dplus: 250, terrain: 'Mixte', envies: ['cafe'], graine: 0 }, dernier = null, travail = 0;
PAGES.veloop = () => `<section class="brief-tete"><div class="large"><h1>${VELOOP}</h1><p class="accroche">Une boucle à la façon de Mathieu, depuis ta porte</p><p>Décris ta sortie ou règle les curseurs. Veloop suit de vraies petites routes et passe, quand c’est possible, par les lieux du carnet de Mathieu.</p></div></section>
  <div class="large bloc brief-page" style="padding-top:44px"><form class="brief" data-form="brief" id="brief">
  <div class="champ"><label for="br-txt">Avec tes mots</label><textarea id="br-txt" name="texte" placeholder="60 km de gravel depuis Bailleul, des côtes et une belle vue">${h(brief.texte)}</textarea><button type="button" class="lien" data-act="lire">Remplir les réglages avec ma phrase</button></div>
  <div class="champ"><label for="br-dep">Départ</label><input type="text" id="br-dep" name="depart" required placeholder="Adresse ou commune, en France ou en Belgique" value="${h(brief.depart)}"><button type="button" class="lien" data-act="position">Utiliser ma position</button></div>
  <div><div class="lig"><label for="br-km">Distance</label><output id="bo-km"></output></div><input type="range" id="br-km" name="km" min="20" max="120" step="5" value="${brief.km}"></div>
  <div><div class="lig"><label for="br-dp">Dénivelé souhaité</label><output id="bo-dp"></output></div><input type="range" id="br-dp" name="dplus" min="50" max="1200" step="50" value="${brief.dplus}"></div>
  <fieldset><legend>Terrain</legend>${puces('terrain', [['Route', 'Route'], ['Gravel', 'Gravel'], ['Mixte', 'Mixte']], [brief.terrain], 'radio')}</fieldset>
  <fieldset><legend>Envies</legend>${puces('envies', Object.entries(REGLAGES.ambiances), brief.envies)}</fieldset>
  <button class="b plein" id="br-ok">Tracer ma boucle</button><p class="petit doux">Ton départ est envoyé à OpenStreetMap et à BRouter pour calculer l’itinéraire. Rien n’est conservé par ce site.</p></form>
  <div id="sortie" aria-live="polite"></div></div>`;
PAGES.veloop.apres = () => {
  const f = $('#brief'), maj = () => { const d = new FormData(f); const dep = d.get('depart').trim(); if (dep !== brief.depart) brief.position = null; Object.assign(brief, { texte: d.get('texte'), depart: dep, km: +d.get('km'), dplus: +d.get('dplus'), terrain: d.get('terrain'), envies: d.getAll('envies') }); $('#bo-km').textContent = brief.km + ' km'; $('#bo-dp').textContent = 'environ ' + nb(brief.dplus) + ' m'; };
  f.addEventListener('input', maj); maj();
  if (dernier) montrerResultat(dernier); else accueilAgent();
};
const accueilAgent = () => { const r = trouver('pierrefonds'); $('#sortie').innerHTML = `<div class="attente">${r ? forme(r.trace) : ''}<h2>Ta boucle s’affichera ici</h2><p style="max-width:34em">Le calcul prend en général moins d’une minute. Pour l’instant, Veloop suit des règles simples. Bientôt, son intelligence artificielle apprendra directement des parcours de Mathieu.</p></div>`; };
function lirePhrase() {
  const b = AGENT.comprendre(brief.texte);
  if (b.km) brief.km = Math.max(20, Math.min(120, Math.round(b.km / 5) * 5));
  if (b.dplus) brief.dplus = Math.max(50, Math.min(1200, Math.round(b.dplus / 50) * 50));
  if (b.terrain) brief.terrain = b.terrain; if (b.depart) { brief.depart = b.depart; brief.position = null; } if (b.envies.length) brief.envies = b.envies;
  return Object.keys(b).length > 1 || b.envies.length;
}
async function lancer() {
  const moi = ++travail, z = $('#sortie'), ok = $('#br-ok'), pas = [];
  ok.disabled = true; ok.textContent = 'Tracé en cours';
  cartes.forEach(c => c.remove()); cartes = []; dernier = null;
  const suivi = t => { if (moi !== travail) return; pas.push(t); if ($('#suivi')) $('#suivi').innerHTML = pas.map((p, i) => `<li class="${i === pas.length - 1 ? 'court' : ''}">${h(p)}</li>`).join(''); };
  z.innerHTML = `<div class="attente"><h2 class="cherche">${VELOOP} cherche le bon détour</h2><ul class="suivi" id="suivi"></ul></div>`;
  if (innerWidth < 1060) z.scrollIntoView({ behavior: 'smooth', block: 'start' });
  try {
    const r = await AGENT.composer({ ...brief, lieux: P.flatMap(p => p.lieux) }, suivi);
    if (moi !== travail) return;
    dernier = { ...r, id: 'mesure-' + Date.now(), nom: r.depart === 'Ma position' ? 'Le détour de chez moi' : `Le détour ${de(r.depart)}`, region: 'Tracé par Veloop', resume: `Une boucle tracée par Veloop au départ ${de(r.depart)}.`, lieux: r.dedans, km0: brief.km, dp0: brief.dplus };
    if ($('#sortie')) montrerResultat(dernier);
  } catch (e) {
    if (moi === travail && $('#sortie')) $('#sortie').innerHTML = `<div class="attente"><h2>Pas de boucle cette fois</h2><p>${h(e instanceof TypeError ? 'Le service de tracé est injoignable. Vérifie ta connexion et réessaie.' : e.message)}</p></div>`;
  } finally { if ($('#br-ok')) { $('#br-ok').disabled = false; $('#br-ok').textContent = 'Tracer ma boucle'; } }
}
function montrerResultat(r) {
  const ek = r.km - r.km0, ed = r.dplus - r.dp0, garde = ETAT.parcours.some(p => p.id === r.id);
  $('#sortie').innerHTML = `<div class="resultat"><div><h2>${h(r.nom)}</h2><p class="doux" style="margin-top:8px">${Math.abs(ek) < r.km0 * .1 ? 'La distance correspond à ta demande' : `${nb(Math.abs(ek))} km de ${ek > 0 ? 'plus' : 'moins'} que demandé`}${Math.abs(ed) < Math.max(100, r.dp0 * .3) ? ', le dénivelé aussi.' : `, avec ${nb(Math.abs(ed))} m de dénivelé de ${ed > 0 ? 'plus' : 'moins'} que souhaité : le relief autour du départ y est pour beaucoup.`}</p></div>
  ${mesures(r)}<div class="carte" id="carte"></div><div class="profil" id="profil" style="margin:0"></div>
  ${r.lieux.length ? `<div><h3>Tu passes tout près de</h3><ul class="lieux">${r.lieux.map(l => ({ ...l, ...kmDuLieu(r, l) })).sort((a, b) => a.km - b.km).map(l => `<li><span class="km">km ${nb(l.km)}</span><div><strong>${h(l.n)}</strong>${h(l.txt)}${l.ecart > .45 ? ` <span class="doux">Un détour de ${l.ecart.toFixed(1).replace('.', ',')} km.</span>` : ''}</div></li>`).join('')}</ul></div>` : '<p class="alerte">Cette boucle ne croise aucun lieu du carnet. Il se remplira avec les parcours de Mathieu.</p>'}
  <div class="actions"><button class="b plein" data-act="gpx-mesure">Télécharger le GPX</button><button class="b" data-act="autre">Essayer une autre direction</button><button class="b" data-act="garder-mesure" ${garde ? 'disabled' : ''}>${garde ? 'Dans ton carnet' : 'Garder dans mon carnet'}</button></div><p class="petit doux">Tracé automatique, à vérifier avant de partir : travaux, chemins privés et fermetures ne sont pas toujours connus.</p></div>`;
  const c = creerCarte($('#carte')); if (c) dessiner(c, r); profil($('#profil'), r, c);
}

PAGES.mathieu = () => `<section class="fiche-tete"><div class="large"><div class="txt"><h1 style="font-size:clamp(46px,6vw,86px)">Mathieu trace, tout le monde roule</h1><p class="res">Passionné de vélo et de gravel, Mathieu Mollet dessine des boucles depuis des années. Il en a rempli un carnet entier. Ce site l’ouvre à tout le monde.</p></div><div class="img">${imgPhoto('mormal')}</div></div></section>
  <section class="bloc"><div class="large"><div class="tete"><h2>Ce qui fait un parcours de Mathieu</h2></div><div class="grille">${[['Toujours une boucle', 'On ne revient jamais sur ses pas. Le dernier kilomètre est aussi nouveau que le premier.'], ['Les petites routes d’abord', 'Un chemin de ferme vaut mieux qu’une départementale, même s’il rallonge un peu.'], ['Un paysage à chaque heure', 'Un point de vue, un bord d’eau, une allée de forêt : il se passe toujours quelque chose.'], ['Une pause qui se mérite', 'Une place de village ou une terrasse, placée là où les jambes la réclament.'], ['Pour toutes les jambes', 'De la balade du mercredi à la boucle qu’on raconte pendant un mois.'], ['Du plaisir, mais du sport', 'On vient pour profiter. On rentre quand même avec les joues rouges.']].map(([a, b]) => `<div style="border-top:2px solid var(--houblon);padding-top:14px"><h3 style="margin-bottom:8px">${a}</h3><p>${b}</p></div>`).join('')}</div></div></section>
  <section class="mathieu bloc"><div class="large">${imgPhoto('colza')}<div class="txt"><h2>De son carnet à ta porte</h2><p>Aujourd’hui, on partage ses boucles des Hauts-de-France et de Belgique, et on les améliore avec les retours de ceux qui les roulent.</p><p>Ensuite, Veloop, notre agent IA, apprendra de tous ces parcours pour en dessiner de nouveaux, au départ de chez toi, avec la même façon de choisir les routes.</p><a class="b plein" href="#veloop">Essayer Veloop</a></div></div></section>`;

PAGES.carnet = () => {
  const fav = P.filter(r => ETAT.favoris.includes(r.id)), roul = P.filter(r => ETAT.roules.includes(r.id));
  return `<div class="large bloc" style="padding-top:40px"><div class="tete"><h1 style="font-size:clamp(42px,5.4vw,74px)">Mon carnet</h1><p class="doux" style="max-width:30em">Enregistré dans ce navigateur, sans compte. Tu peux aussi <a href="#ajouter">ajouter un GPX</a>.</p></div>
  ${roul.length ? `<div style="background:var(--colza);border-radius:6px;padding:0 24px;margin-bottom:44px"><dl class="mesures" style="margin:0">${[['Boucles roulées', roul.length], ['Kilomètres', nb(roul.reduce((s, r) => s + r.km, 0))], ['Mètres grimpés', nb(roul.reduce((s, r) => s + r.dplus, 0))]].map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl></div>` : ''}
  <h2 style="margin-bottom:24px">À rouler</h2>${fav.length ? `<div class="grille">${fav.map(carteParcours).join('')}</div>` : vide('Rien de prévu ?', 'Touche le cœur d’une boucle pour la retrouver ici le jour où il fait beau.', '<a class="b plein" href="#parcours">Voir les parcours</a>')}
  ${roul.length ? `<h2 style="margin:56px 0 24px">Déjà roulées</h2><div class="grille">${roul.map(carteParcours).join('')}</div>` : ''}</div>`;
};

/* ---------- Import GPX ---------- */
let lus = [], erreurs = [];
PAGES.ajouter = () => `<div class="large bloc" style="padding-top:40px"><div class="tete"><h1 style="font-size:clamp(42px,5.4vw,74px)">Ajouter des parcours</h1><p class="doux" style="max-width:34em">Un ou plusieurs fichiers GPX. La distance, le dénivelé, le niveau et la carte se calculent tout seuls.</p></div>
  <label class="depot" id="depot"><input type="file" id="gpx" accept=".gpx,application/gpx+xml" multiple aria-label="Choisir des fichiers GPX"><strong>Dépose les GPX ici</strong><span>ou clique pour les choisir sur ton appareil</span></label>
  <p class="petit doux" style="margin:12px 0 28px">Pour l’instant, les parcours ajoutés restent dans ce navigateur. Ils seront visibles par tous quand le site aura son serveur.</p><div id="lus"></div></div>`;
PAGES.ajouter.apres = () => {
  const z = $('#depot');
  $('#gpx').addEventListener('change', e => { importer([...e.target.files]); e.target.value = ''; });
  ['dragover', 'dragleave', 'drop'].forEach(t => z.addEventListener(t, e => { e.preventDefault(); z.classList.toggle('dessus', t === 'dragover'); if (t === 'drop') importer([...e.dataTransfer.files]); }));
  majLus();
};
async function importer(fs) {
  saisir(); erreurs = [];
  for (const f of fs) try {
    if (!/\.gpx$/i.test(f.name)) throw new Error('ce n’est pas un fichier .gpx');
    const r = GPX.lire(await f.text(), f.name);
    lus.push({ ...r, terrain: 'Mixte', depart: '', region: '', resume: '', mot: '', ambiances: [], lieux: [] });
  } catch (e) { erreurs.push(`${f.name} : ${e.message}.`); }
  majLus();
}
function saisir() { $$('.fiche-gpx').forEach((e, i) => { const v = n => $(`[name="${n}-${i}"]`, e)?.value.trim() ?? ''; Object.assign(lus[i], { nom: v('nom'), depart: v('depart'), region: v('region'), resume: v('resume'), mot: v('mot'), terrain: $(`[name="terrain-${i}"]:checked`, e).value, ambiances: $$(`[name="amb-${i}"]:checked`, e).map(x => x.value) }); }); }
function majLus() {
  $('#lus').innerHTML = erreurs.map(e => `<p class="alerte err" role="alert" style="margin-bottom:10px">${h(e)}</p>`).join('') + (lus.length ? `<form data-form="gpx">${lus.map((r, i) => `<div class="fiche-gpx"><div>${forme(r.trace)}<p style="margin-top:10px"><strong>${nb(r.km)} km, ${nb(r.dplus)} m D+</strong><br>${REGLAGES.niveaux[niveau(r)][0]}</p><button type="button" class="lien" data-act="oter" data-i="${i}">Retirer</button></div><div class="form">
  ${r.ecart > .6 ? `<p class="alerte">Le départ et l’arrivée sont à ${r.ecart.toFixed(1).replace('.', ',')} km l’un de l’autre. Est-ce bien une boucle ?</p>` : ''}${r.alt.length ? '' : '<p class="alerte">Ce fichier n’a pas d’altitude : le dénivelé restera à zéro.</p>'}
  <div class="deux"><label class="champ"><span>Nom du parcours</span><input type="text" name="nom-${i}" required value="${h(r.nom)}"></label><label class="champ"><span>Commune de départ</span><input type="text" name="depart-${i}" required value="${h(r.depart)}"></label><label class="champ"><span>Région</span><select name="region-${i}">${REGLAGES.regions.map(x => `<option ${x === r.region ? 'selected' : ''}>${x}</option>`).join('')}</select></label></div>
  <fieldset style="border:0;padding:0;margin:0"><legend>Terrain</legend>${puces('terrain-' + i, [['Route', 'Route'], ['Gravel', 'Gravel'], ['Mixte', 'Mixte']], [r.terrain], 'radio')}</fieldset>
  <fieldset style="border:0;padding:0;margin:0"><legend>On y trouve</legend>${puces('amb-' + i, Object.entries(REGLAGES.ambiances), r.ambiances)}</fieldset>
  <label class="champ"><span>En une phrase</span><input type="text" name="resume-${i}" maxlength="160" value="${h(r.resume)}"></label><label class="champ"><span>Le mot de Mathieu</span><textarea name="mot-${i}" maxlength="500">${h(r.mot)}</textarea></label></div></div>`).join('')}<button class="b plein">${lus.length > 1 ? `Publier les ${lus.length} parcours` : 'Publier le parcours'}</button></form>` : '');
}

/* ---------- Photos envoyées ---------- */
function reduire(f) {
  return new Promise((ok, non) => {
    const i = new Image(), u = URL.createObjectURL(f);
    i.onload = () => { const s = Math.min(1, 1000 / Math.max(i.width, i.height)), c = document.createElement('canvas'); c.width = i.width * s; c.height = i.height * s; c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); URL.revokeObjectURL(u); ok(c.toDataURL('image/jpeg', .78)); };
    i.onerror = () => { URL.revokeObjectURL(u); non(new Error('Cette image ne peut pas être lue. Essaie en JPEG ou en PNG.')); };
    i.src = u;
  });
}
function voir(k) {
  const c = PHOTOS[k], d = $('#visionneuse');
  d.innerHTML = `${imgPhoto(k)}<div class="bas"><span class="petit">${c ? `Photo : ${h(c.a)}, <a href="${h(c.p)}" target="_blank" rel="noopener">${h(c.l)}</a>` : 'Photo de la communauté'}</span><button class="b" data-act="fermer">Fermer</button></div>`;
  d.showModal();
}
$('#visionneuse').addEventListener('click', e => { if (e.target === e.currentTarget) e.currentTarget.close(); });

/* ---------- Actions ---------- */
const basculer = (l, id) => { const i = ETAT[l].indexOf(id); i < 0 ? ETAT[l].push(id) : ETAT[l].splice(i, 1); garder(); return i < 0; };
const ACTES = {
  hero(b) { heroId = b.dataset.id; $('#fenetre').innerHTML = fenetre(); $(`[data-act=hero][data-id="${heroId}"]`).focus({ preventScroll: true }); },
  favori(b) { const o = basculer('favoris', b.dataset.id); $$(`[data-act=favori][data-id="${CSS.escape(b.dataset.id)}"]`).forEach(x => x.setAttribute('aria-pressed', o)); toast(o ? 'Gardée dans ton carnet' : 'Retirée de ton carnet'); },
  roule(b) { const o = basculer('roules', b.dataset.id); b.setAttribute('aria-pressed', o); toast(o ? 'Bien joué, elle compte dans ton carnet' : 'Retirée de tes boucles roulées'); },
  aime(b) { const o = basculer('aimes', b.dataset.id), s = $('span', b); s.textContent = +s.textContent + (o ? 1 : -1); b.setAttribute('aria-pressed', o); b.setAttribute('aria-label', `J’aime, ${s.textContent}`); },
  inscrire(b) { const o = basculer('inscrits', b.dataset.id); toast(o ? 'C’est noté, à bientôt sur la route' : 'Inscription annulée'); rendre(true); },
  repondre(b) { const f = $('.rep-form', b.closest('.post')); f.hidden = !f.hidden; if (!f.hidden) $('input', f).focus(); },
  gpx(b) { GPX.telecharger(trouver(b.dataset.id)); toast('GPX téléchargé'); },
  'gpx-mesure'() { GPX.telecharger(dernier); toast('GPX téléchargé'); },
  'garder-mesure'(b) { const { dedans, cap, rayon, note, ecart, km0, dp0, ...r } = dernier; ETAT.parcours.unshift(r); ETAT.favoris.push(r.id); garder(); P = tous(); b.disabled = true; b.textContent = 'Dans ton carnet'; toast('Gardée dans ton carnet'); },
  autre() { brief.graine++; lancer(); },
  lire() { if (!brief.texte.trim()) { toast('Écris d’abord ce dont tu as envie'); return; } const ok = lirePhrase(); rendre(true); toast(ok ? 'Réglages remplis, vérifie et lance le tracé' : 'Je n’ai rien reconnu : essaie avec une distance ou un lieu'); },
  position() {
    if (!navigator.geolocation) { toast('Ton navigateur ne donne pas la position. Saisis une commune.'); return; }
    navigator.geolocation.getCurrentPosition(p => { brief.depart = 'Ma position'; brief.position = [p.coords.latitude, p.coords.longitude]; if ($('#br-dep')) $('#br-dep').value = 'Ma position'; }, () => toast('Position refusée ou introuvable. Saisis une commune.'));
  },
  raz() { F = { ...F, terrain: [], niv: [], env: [], region: '', km: 1e9, dplus: 1e9 }; rendre(true); },
  vue(b) { F.vue = b.dataset.v; $$('[data-act=vue]').forEach(x => x.setAttribute('aria-pressed', x === b)); majListe(); },
  photo(b) { voir(b.dataset.src ? $('img', b).src : b.dataset.k); },
  photopost(b) { voir(postsTous().find(p => p.id === b.dataset.id).photo); },
  fermer() { $('#visionneuse').close(); },
  oter(b) { saisir(); lus.splice(+b.dataset.i, 1); majLus(); },
  retirer(b) { if (b.dataset.sur) { const id = b.dataset.id; ETAT.parcours = ETAT.parcours.filter(p => p.id !== id); ETAT.favoris = ETAT.favoris.filter(x => x !== id); ETAT.roules = ETAT.roules.filter(x => x !== id); garder(); P = tous(); location.hash = '#parcours'; toast('Parcours retiré'); } else { b.dataset.sur = 1; b.textContent = 'Clique encore pour confirmer le retrait'; } }
};
document.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b) ACTES[b.dataset.act](b); });
const memoPseudo = f => { ETAT.pseudo = f.get('pseudo').trim(); return ETAT.pseudo; };
const FORMS = {
  rapide(f) { const v = f.get('niv'); F = { ...F, terrain: f.get('terrain') ? [f.get('terrain')] : [], niv: v ? [v] : [], env: [], region: '', km: +f.get('km') || 1e9, dplus: 1e9 }; location.hash = '#parcours'; },
  teaser(f) { brief.texte = f.get('texte'); if (brief.texte.trim()) lirePhrase(); dernier = null; location.hash = '#veloop'; },
  brief() { if (!$('#br-ok').disabled) lancer(); },
  avis(f, el) { ETAT.avis.push({ r: el.dataset.id, nom: memoPseudo(f), note: +f.get('note'), txt: f.get('txt').trim(), t: Date.now() }); garder(); $('#avis').innerHTML = listeAvis(el.dataset.id); el.reset(); $('#av-nom').value = ETAT.pseudo; toast('Avis publié'); },
  rep(f, el) { ETAT.reps.push({ p: el.dataset.id, txt: f.get('txt').trim(), nom: ETAT.pseudo || 'Toi' }); garder(); el.closest('.post').outerHTML = post(postsTous().find(p => p.id === el.dataset.id)); toast('Réponse envoyée'); },
  async post(f) {
    const ph = f.get('photo'); let u = '';
    try { if (ph?.size) u = await reduire(ph); } catch (e) { toast(e.message); return; }
    ETAT.posts.push({ id: 'moi' + Date.now(), nom: memoPseudo(f), type: f.get('type'), texte: f.get('texte').trim(), parcours: f.get('parcours'), photo: u, aime: 0, t: Date.now() }); garder(); filtreFil = ''; rendre(true); toast('Publié');
  },
  gpx() {
    saisir(); const n = lus.length;
    lus.forEach((r, i) => { const { ecart, ...p } = r; ETAT.parcours.unshift({ ...p, id: 'gpx-' + Date.now() + '-' + i, resume: p.resume || `Une boucle de ${nb(p.km)} km au départ ${de(p.depart)}.` }); });
    const ok = garder(); lus = []; erreurs = []; P = tous(); F.tri = 'recent'; location.hash = '#parcours'; if (ok) toast(n > 1 ? `${n} parcours publiés` : 'Parcours publié');
  }
};
document.addEventListener('submit', e => { const n = e.target.dataset.form; if (n) { e.preventDefault(); FORMS[n](new FormData(e.target), e.target); } });
document.addEventListener('change', async e => {
  const id = e.target.dataset.photo; if (!id || !e.target.files[0]) return;
  try { ETAT.photos.push({ r: id, u: await reduire(e.target.files[0]) }); const ok = garder(); rendre(true); if (ok) toast('Photo ajoutée'); } catch (x) { toast(x.message); }
});

/* ---------- Navigation ---------- */
const MENU = [['parcours', 'Parcours'], ['communaute', 'Communauté'], ['mathieu', 'Mathieu'], ['carnet', 'Mon carnet'], ['veloop', VELOOP]];
function cadre(page) {
  const lien = ([k, t]) => `<a href="#${k}" ${k === 'veloop' ? 'class="onglet-veloop"' : ''} ${k === page ? 'aria-current="page"' : ''}>${t}</a>`;
  $('#bandeau').innerHTML = `<div class="large">${VIERGE ? '<span>Version vierge, prête pour les vrais parcours.</span><a href="?#accueil">Version simulée</a>' : '<span>Version simulée, tout est fictif sauf les routes.</span><a href="?version=vierge#accueil">Version vierge</a>'}</div>`;
  $('#entete').innerHTML = `<div class="large">${marque}<nav aria-label="Navigation principale">${MENU.map(lien).join('')}</nav><a class="b plein" href="#ajouter">Ajouter un GPX</a></div>`;
  $('#barre').innerHTML = [['parcours', 'Parcours'], ['veloop', VELOOP], ['communaute', 'Fil'], ['carnet', 'Carnet']].map(lien).join('');
  $('#pied').innerHTML = `<div class="large"><div>${marque}<p style="max-width:26em">Des boucles vélo et gravel dans les Hauts-de-France et en Belgique, tracées par Mathieu Mollet.</p></div><ul>${MENU.map(m => `<li>${lien(m)}</li>`).join('')}<li><a href="#ajouter">Ajouter des GPX</a></li></ul><div class="petit"><p>Photos sous licence libre, via Wikimedia Commons. <a href="#credits">Voir les crédits</a></p><p style="margin-top:12px">Cartes et tracés d’après OpenStreetMap, CyclOSM et BRouter.</p></div></div>`;
}
PAGES.credits = () => `<div class="large bloc"><h1 style="font-size:clamp(42px,5vw,70px);margin-bottom:24px">Crédits photo</h1><ul style="padding-left:20px;display:grid;gap:8px">${Object.values(PHOTOS).map(p => `<li><a href="${h(p.p)}" target="_blank" rel="noopener">${h(p.t)}</a>, ${h(p.a)}, ${h(p.l)}</li>`).join('')}</ul></div>`;
function rendre(surPlace) {
  const k = location.hash === '#sur-mesure' ? 'veloop' : location.hash.slice(1) || 'accueil', fiche = k.startsWith('parcours-'), id = fiche ? decodeURIComponent(k.slice(9)) : null, nom = fiche ? 'fiche' : PAGES[k] ? k : 'accueil', y = scrollY;
  if (k === 'contenu') return;
  cartes.forEach(c => c.remove()); cartes = [];
  cadre(fiche ? 'parcours' : nom);
  $('#contenu').innerHTML = PAGES[nom](id); PAGES[nom].apres?.(id);
  const t = $('#contenu h1')?.textContent; document.title = nom === 'accueil' || !t ? 'Détours et Des Monts' : `${t}, Détours et Des Monts`;
  scrollTo({ top: surPlace ? y : 0, behavior: 'instant' });
  if (!surPlace && rendre.deja) $('#contenu').focus({ preventScroll: true });
  rendre.deja = true;
}
addEventListener('hashchange', () => rendre());
rendre();
