// Lecture, analyse et écriture de fichiers GPX. Aucun serveur : tout se passe dans le navigateur.
const GPX = {
  km(a, b) {
    const k = Math.cos(a[0] * Math.PI / 180);
    return 111.32 * Math.hypot((a[1] - b[1]) * k, a[0] - b[0]);
  },
  cumul(t) {
    const c = [0];
    for (let i = 1; i < t.length; i++) c.push(c[i - 1] + GPX.km(t[i - 1], t[i]));
    return c;
  },
  // Dénivelé positif avec un seuil, pour ne pas compter le bruit du GPS comme des bosses.
  denivele(alt, seuil = 5) {
    let bas = alt[0], haut = alt[0], total = 0;
    for (const a of alt) {
      if (a > haut) haut = a;
      else if (haut - a > seuil) { if (haut - bas > seuil) total += haut - bas; bas = haut = a; }
      if (a < bas) bas = haut = a;
    }
    return Math.round(total + (haut - bas > seuil ? haut - bas : 0));
  },
  simplifier(p, eps = .00006) {
    const garde = new Uint8Array(p.length), pile = [[0, p.length - 1]];
    garde[0] = garde[p.length - 1] = 1;
    while (pile.length) {
      const [i, j] = pile.pop(), a = p[i], b = p[j], k = Math.cos(a[0] * Math.PI / 180);
      const dx = (b[1] - a[1]) * k, dy = b[0] - a[0], L = Math.hypot(dx, dy);
      let max = 0, m = 0;
      for (let n = i + 1; n < j; n++) {
        const x = (p[n][1] - a[1]) * k, y = p[n][0] - a[0];
        const d = L > 1e-9 ? Math.abs(x * dy - y * dx) / L : Math.hypot(x, y);
        if (d > max) { max = d; m = n; }
      }
      if (max > eps) { garde[m] = 1; pile.push([i, m], [m, j]); }
    }
    return p.filter((_, i) => garde[i]);
  },
  // points : [lat, lon, altitude ou null]
  analyser(points) {
    const c = GPX.cumul(points), km = c[c.length - 1], n = 400, alt = [];
    const aAlt = points.filter(p => p[2] != null).length > points.length * .8;
    if (aAlt) for (let i = 0, j = 0; i <= n; i++) {
      const d = km * i / n;
      while (j < c.length - 2 && c[j + 1] < d) j++;
      const a = points[j][2] ?? points[j + 1][2] ?? 0, b = points[j + 1][2] ?? a;
      alt.push(Math.round(a + (b - a) * Math.min(1, (d - c[j]) / ((c[j + 1] - c[j]) || 1))));
    }
    return {
      km: +km.toFixed(1), alt,
      dplus: aAlt ? GPX.denivele(points.map(p => p[2] ?? 0)) : 0,
      trace: GPX.simplifier(points).map(p => [+p[0].toFixed(5), +p[1].toFixed(5)]),
      ecart: GPX.km(points[0], points[points.length - 1])
    };
  },
  lire(texte, fichier = '') {
    const x = new DOMParser().parseFromString(texte, 'application/xml');
    if (x.querySelector('parsererror')) throw new Error('le fichier est abîmé ou ce n’est pas un GPX');
    let pts = [...x.getElementsByTagNameNS('*', 'trkpt')];
    if (!pts.length) pts = [...x.getElementsByTagNameNS('*', 'rtept')];
    const points = pts.map(p => {
      const e = p.getElementsByTagNameNS('*', 'ele')[0];
      const v = e ? parseFloat(e.textContent) : NaN;
      return [parseFloat(p.getAttribute('lat')), parseFloat(p.getAttribute('lon')), isNaN(v) ? null : v];
    }).filter(p => isFinite(p[0]) && isFinite(p[1]));
    if (points.length < 10) throw new Error('aucun tracé trouvé dans ce fichier');
    const t = x.getElementsByTagNameNS('*', 'trk')[0] || x.getElementsByTagNameNS('*', 'rte')[0];
    const nom = [...(t?.children || [])].find(e => e.localName === 'name')?.textContent.trim();
    return { nom: nom || fichier.replace(/\.gpx$/i, '').replace(/[_-]+/g, ' '), ...GPX.analyser(points) };
  },
  ecrire(r) {
    const c = GPX.cumul(r.trace), T = c[c.length - 1], x = s => String(s).replace(/[&<>"]/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));
    // On ajoute les points d'altitude entre les virages, pour ne pas perdre de bosses.
    const n = r.alt.length - 1, arrets = [...new Set([...c, ...(n > 0 ? r.alt.map((_, i) => T * i / n) : [])])].sort((a, b) => a - b);
    let j = 0;
    const pts = arrets.map(d => {
      while (j < c.length - 2 && c[j + 1] < d) j++;
      const u = Math.min(1, (d - c[j]) / ((c[j + 1] - c[j]) || 1)), a = r.trace[j], b = r.trace[j + 1];
      const f = d / T * n, k = Math.min(n - 1, Math.floor(f));
      const e = n > 0 ? `<ele>${(r.alt[k] + (r.alt[k + 1] - r.alt[k]) * (f - k)).toFixed(1)}</ele>` : '';
      return `<trkpt lat="${(a[0] + (b[0] - a[0]) * u).toFixed(6)}" lon="${(a[1] + (b[1] - a[1]) * u).toFixed(6)}">${e}</trkpt>`;
    }).join('\n');
    return `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="Détours et Des Monts" xmlns="http://www.topografix.com/GPX/1/1">\n<trk><name>${x(r.nom)}</name><trkseg>\n${pts}\n</trkseg></trk>\n</gpx>`;
  },
  telecharger(r) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([GPX.ecrire(r)], { type: 'application/gpx+xml' }));
    a.download = 'detours-' + r.nom.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-') + '.gpx';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
};
