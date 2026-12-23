// Aperçu de Veloop, l'agent sur mesure. Il suit des règles (pas encore d'IA) mais produit de vraies boucles :
// Nominatim situe le départ, BRouter trace sur les petites routes d'OpenStreetMap.
// Pour brancher une vraie IA plus tard : garder composer(brief, suivi) et sa valeur de retour.
const AGENT = {
  profils: { Route: 'fastbike-verylowtraffic', Gravel: 'gravel', Mixte: 'trekking' },

  comprendre(texte) {
    const t = texte.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''), b = { envies: [] };
    const dp = t.match(/(\d{2,4})\s*(?:m\b|metres?)?\s*(?:de\s*)?(?:d\s*\+|deniv)/) || t.match(/(?:d\s*\+|denivele)\D{0,12}(\d{2,4})/);
    const km = t.match(/(\d{2,3})\s*(?:km|kilom|bornes)/), h = t.match(/(\d)\s*(?:h\b|heures?)/);
    if (km) b.km = +km[1]; else if (h) b.km = +h[1] * 22;
    if (dp) b.dplus = +dp[1];
    else if (/\bplat|tranquille|facile|sans (?:trop de )?(?:cote|bosse|denivele)/.test(t)) b.dplus = 100;
    else if (/\bcotes?\b|bosse|grimp|\bmonts?\b|costaud|vallonn/.test(t)) b.dplus = 600;
    if (/gravel|chemin|terre/.test(t)) b.terrain = 'Gravel'; else if (/\broute|bitume|asphalte/.test(t)) b.terrain = 'Route';
    const m = { cafe: /cafe|bar\b|biere|estaminet|terrasse|pause/, foret: /foret|bois\b|ombre/, eau: /canal|riviere|mer\b|eau\b|marais|plage/, vue: /vue|panorama|paysage|point haut/, patrimoine: /moulin|chateau|village|patrimoine|abbaye/ };
    for (const k in m) if (m[k].test(t)) b.envies.push(k);
    const d = texte.match(/(?:depuis|départ(?: de)?|pars de|partir de|autour de|chez moi à|habite(?: à)?)\s+([A-ZÀ-Ý][\p{L}'’-]+(?:[ -](?:[A-ZÀ-Ý][\p{L}'’-]+|en|sur|sous|lez|les|la|le|de|du))*)/u);
    if (d) b.depart = d[1].replace(/\s(?:en|sur|sous|lez|les|la|le|de|du)$/, '');
    return b;
  },

  async situer(q) {
    const r = await fetch('https://nominatim.openstreetmap.org/search?' + new URLSearchParams({ q, format: 'json', limit: 1, countrycodes: 'fr,be', 'accept-language': 'fr' }));
    if (!r.ok) throw new Error('Le service d’adresses ne répond pas. Réessaie dans une minute.');
    const d = await r.json();
    if (!d.length) throw new Error('Départ introuvable. Essaie avec le nom de la commune, par exemple « Bailleul ».');
    return { p: [+d[0].lat, +d[0].lon], nom: d[0].display_name.split(',')[0] };
  },

  async tracer(pts, terrain) {
    const u = 'https://brouter.de/brouter?lonlats=' + pts.map(p => p[1].toFixed(5) + ',' + p[0].toFixed(5)).join('|') + `&profile=${AGENT.profils[terrain]}&alternativeidx=0&format=geojson`;
    const c = new AbortController(), fin = setTimeout(() => c.abort(), 30000);
    try {
      const r = await fetch(u, { signal: c.signal });
      if (!r.ok) return null;
      return AGENT.sansCulDeSac((await r.json()).features[0].geometry.coordinates.map(p => [p[1], p[0], p[2] ?? null]));
    } catch { return null; } finally { clearTimeout(fin); }
  },

  // Un aller-retour repasse par les mêmes points : on les retire pour garder une vraie boucle.
  sansCulDeSac(P) {
    const s = [];
    for (const p of P) {
      const n = s.length, egal = q => q && q[0] === p[0] && q[1] === p[1];
      if (egal(s[n - 1])) continue;
      if (egal(s[n - 2])) s.pop(); else s.push(p);
    }
    return AGENT.sansAntenne(s);
  },

  // Même chose quand l'aller et le retour suivent deux voies parallèles : on coupe les détours longs et sans épaisseur.
  sansAntenne(P) {
    const k = Math.cos(P[0][0] * Math.PI / 180), X = P.map(p => p[1] * k * 111.32), Y = P.map(p => p[0] * 111.32), c = GPX.cumul(P), aire = [0];
    for (let i = 1; i < P.length; i++) aire.push(aire[i - 1] + ((X[i - 1] - X[0]) * (Y[i] - Y[0]) - (X[i] - X[0]) * (Y[i - 1] - Y[0])) / 2);
    const r = [];
    for (let i = 0; i < P.length; i++) {
      r.push(P[i]);
      let saut = 0;
      for (let j = i + 2; j < P.length && c[j] - c[i] < Math.min(12, c.at(-1) * .3); j++) {
        const l = c[j] - c[i];
        if (l < .25 || Math.hypot(X[j] - X[i], Y[j] - Y[i]) > .05) continue;
        const a = Math.abs(aire[j] - aire[i] + ((X[j] - X[0]) * (Y[i] - Y[0]) - (X[i] - X[0]) * (Y[j] - Y[0])) / 2);
        if (a / l < .04) saut = j;
      }
      if (saut) i = saut - 1;
    }
    return r;
  },

  cercle(dep, cap, rayon, lieux) {
    const k = Math.cos(dep[0] * Math.PI / 180), km = 111.32, pris = new Set();
    const c = [dep[0] + rayon * Math.cos(cap) / km, dep[1] + rayon * Math.sin(cap) / km / k], pts = [dep];
    for (let i = 1; i <= 5; i++) {
      const a = cap + Math.PI + i * Math.PI / 3;
      let p = [c[0] + rayon * Math.cos(a) / km, c[1] + rayon * Math.sin(a) / km / k];
      const l = lieux.filter(x => !pris.has(x)).map(x => [GPX.km(p, x.p), x]).sort((a, b) => a[0] - b[0])[0];
      if (l && l[0] < rayon * .45) { pris.add(l[1]); p = l[1].p; }
      pts.push(p);
    }
    return [...pts, dep];
  },

  async composer(b, suivi) {
    suivi('Je situe ton départ');
    const dep = b.position ? { p: b.position, nom: 'Ma position' } : await AGENT.situer(b.depart);
    const tous = b.lieux.filter(l => GPX.km(l.p, dep.p) < b.km * .5);
    const voulu = tous.filter(l => b.envies.some(e => l.env.includes(e)));
    const lieux = voulu.length ? voulu : tous;
    suivi(tous.length ? `J’ai ${tous.length} lieux du carnet à portée de roue` : 'Aucun lieu du carnet par ici, je cherche les petites routes');
    const note = r => Math.abs(r.km - b.km) / b.km * 1.5 + Math.abs(r.dplus - b.dplus) / Math.max(b.dplus, 200) * .5 + (r.dedans.length ? 0 : .1);
    const essai = async (cap, rayon) => {
      const P = await AGENT.tracer(AGENT.cercle(dep.p, cap, rayon, lieux), b.terrain);
      if (!P || P.length < 20) return null;
      const r = { ...GPX.analyser(P), cap, rayon };
      r.dedans = tous.filter(l => r.trace.some((p, i) => i && AGENT.distance(l.p, r.trace[i - 1], p) < .6));
      r.note = note(r);
      return r;
    };
    const r0 = b.km / (2 * Math.PI) * .82, base = b.graine * 1.1, noms = ['une première direction', 'une deuxième direction', 'une troisième direction'];
    let bons = [];
    for (let i = 0; i < 3; i++) {
      suivi(`J’essaie ${noms[i]}`);
      const r = await essai(base + i * 2 * Math.PI / 3, r0);
      if (r) bons.push(r);
    }
    if (!bons.length) throw new Error('Le service de tracé n’a pas trouvé de boucle ici. Réessaie, ou change le départ ou la distance.');
    for (let i = 0; i < 2; i++) {
      const m = bons.sort((a, b) => a.note - b.note)[0];
      if (Math.abs(m.km - b.km) / b.km < .07) break;
      suivi(`J’ajuste la boucle : ${Math.round(m.km)} km pour ${b.km} demandés`);
      const r = await essai(m.cap, m.rayon * b.km / m.km);
      if (r) bons.push(r);
    }
    return { ...bons.sort((a, b) => a.note - b.note)[0], depart: dep.nom, terrain: b.terrain };
  },

  distance(p, a, b) {
    const k = Math.cos(p[0] * Math.PI / 180), dx = (b[1] - a[1]) * k, dy = b[0] - a[0], L = dx * dx + dy * dy || 1e-12;
    const x = (p[1] - a[1]) * k, y = p[0] - a[0], u = Math.max(0, Math.min(1, (x * dx + y * dy) / L));
    return 111.32 * Math.hypot(x - u * dx, y - u * dy);
  }
};
