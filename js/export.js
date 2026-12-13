/**
 * BatiCalc - Module d'export (v1.3)
 * =================================
 *
 * Deux exports proposés par cette couche :
 *
 *   1. CSV complet du métré d'un projet, compatible Excel / LibreOffice FR :
 *      - BOM UTF-8 (pour qu'Excel ouvre correctement les accents)
 *      - Séparateur `;` (le point-virgule est le standard en France, car la
 *        virgule décimale française entre en conflit avec `,` comme sep.)
 *      - Virgule décimale pour les nombres
 *      - Guillemets systématiques autour des champs contenant `;`, `"` ou CRLF
 *
 *   2. Rapport HTML autonome, imprimable en PDF via Ctrl+P.
 *      Le HTML est un document complet (DOCTYPE + <head> + <style>) qu'on
 *      ouvre dans un nouvel onglet. L'utilisateur fait "Enregistrer en PDF"
 *      depuis la boîte d'impression de son navigateur (Chrome, Edge, Firefox,
 *      Safari savent tous le faire nativement).
 *
 * Fonctions pures : testables sans navigateur. On s'appuie sur projets.js
 * pour l'intégralité des calculs — pas de formule dupliquée ici.
 */

(function () {
  'use strict';

  const C = window.BatiCalc.calculs;
  const P = window.BatiCalc.projets;

  // =======================================================================
  // CSV
  // =======================================================================

  const CSV_SEP = ';';
  const CSV_NL = '\r\n';
  const BOM = '﻿';

  /** Échappe une cellule pour le CSV FR (guillemets si caractères spéciaux). */
  function csvEscape(v) {
    if (v === null || v === undefined) return '';
    const s = String(v);
    if (s.includes(CSV_SEP) || s.includes('"') || s.includes('\n') || s.includes('\r')) {
      return '"' + s.replaceAll('"', '""') + '"';
    }
    return s;
  }

  /** Formate un nombre en français (virgule décimale, N décimales). */
  function csvNum(n, decimales = 2) {
    if (n === null || n === undefined || !isFinite(n)) return '';
    return n.toFixed(decimales).replace('.', ',');
  }

  function csvLine(cells) { return cells.map(csvEscape).join(CSV_SEP); }

  function formatDimsCsv(el) {
    const d = el.dimensions || {};
    const fmt = (m) => `${csvNum(m.valeur, m.unite === 'm' ? 2 : 0).replace(',', '.')} ${m.unite}`;
    // Pour les dimensions on utilise le point décimal + l'unité : évite d'avoir
    // des virgules en plein milieu d'une cellule et empêche Excel d'y voir
    // plusieurs valeurs.
    switch (el.type) {
      case 'longueur':  return fmt(d.longueur);
      case 'surface':
      case 'perimetre': return `${fmt(d.longueur)} × ${fmt(d.largeur)}`;
      case 'volume':    return `${fmt(d.longueur)} × ${fmt(d.largeur)} × ${fmt(d.hauteur)}`;
      case 'quantite':  return `${d.nombre} u`;
      default: return '';
    }
  }

  /**
   * Génère la chaîne CSV complète d'un projet.
   * La chaîne commence par le BOM UTF-8 et se termine par un CRLF final.
   */
  function genererCSV(projet) {
    if (!projet) throw new Error('Projet manquant');
    const stats = P.calculerStatsProjet(projet);
    const date = new Date().toLocaleDateString('fr-FR');
    const lines = [];

    // Bloc d'en-tête (clé/valeur)
    lines.push(csvLine(['BatiCalc — Métré']));
    lines.push(csvLine(['Projet', projet.nom]));
    lines.push(csvLine(['Date d\'export', date]));
    lines.push(csvLine(['Nombre d\'ouvrages', stats.nbOuvrages]));
    lines.push(csvLine(['Nombre d\'éléments', stats.nbElements]));
    lines.push(csvLine(['Nombre de matériaux', stats.nbMateriaux]));
    lines.push(csvLine(['Total HT (€)', csvNum(stats.montantHT, 2)]));
    lines.push('');

    // En-tête du tableau détaillé
    lines.push(csvLine([
      'Ouvrage', 'Élément', 'Type', 'Dimensions', 'Quantité', 'Unité',
      'Matériau', 'Unité mat.', 'Consommation', 'Qté base',
      'Pertes %', 'Qté commandée', 'PU HT (€)', 'Total HT (€)'
    ]));

    // Une ligne par matériau. Si un élément n'a pas de matériau, on émet quand
    // même une ligne (avec champs matériau vides) — pour que la nomenclature
    // soit exhaustive.
    (projet.ouvrages || []).forEach((ouv) => {
      (ouv.elements || []).forEach((el) => {
        const q = P.quantiteElement(el);
        const dims = formatDimsCsv(el);
        if (!Array.isArray(el.materiaux) || el.materiaux.length === 0) {
          lines.push(csvLine([
            ouv.nom, el.nom, P.libelleType(el.type), dims,
            csvNum(q.valeur, 2), q.unite,
            '', '', '', '', '', '', '', ''
          ]));
        } else {
          el.materiaux.forEach((m) => {
            const r = P.calculerMateriau(q.valeur, m);
            lines.push(csvLine([
              ouv.nom, el.nom, P.libelleType(el.type), dims,
              csvNum(q.valeur, 2), q.unite,
              m.nom, P.libelleUniteMateriau(m.unite),
              csvNum(m.consommation, 3),
              csvNum(r.quantiteBase, 2),
              csvNum(m.pourcentagePertes, 1),
              csvNum(r.quantiteCommande, 2),
              csvNum(m.prixUnitaire, 2),
              csvNum(r.montantHT, 2),
            ]));
          });
        }
      });
    });

    // Ligne total à la fin pour un sanity check à l'ouverture
    lines.push('');
    lines.push(csvLine(['', '', '', '', '', '', '', '', '', '', '', '', 'Total général HT (€)', csvNum(stats.montantHT, 2)]));

    return BOM + lines.join(CSV_NL) + CSV_NL;
  }

  // =======================================================================
  // RAPPORT HTML (imprimable en PDF)
  // =======================================================================

  function esc(s) {
    if (s === null || s === undefined) return '';
    return String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;').replaceAll("'", '&#39;');
  }

  const fmt = (n, d = 2) => C.formaterNombre(n, d);
  const eur = (n) => C.formaterEuros(n);

  function dimsHtml(el) {
    const d = el.dimensions || {};
    const f = (m) => `${fmt(m.valeur, m.unite === 'm' ? 2 : 0)} ${esc(m.unite)}`;
    switch (el.type) {
      case 'longueur':  return f(d.longueur);
      case 'surface':
      case 'perimetre': return `${f(d.longueur)} × ${f(d.largeur)}`;
      case 'volume':    return `${f(d.longueur)} × ${f(d.largeur)} × ${f(d.hauteur)}`;
      case 'quantite':  return `${fmt(d.nombre, 0)} u`;
      default: return '—';
    }
  }

  function rendreMateriauxPrint(el, qElement) {
    if (!el.materiaux || el.materiaux.length === 0) {
      return '<p class="empty empty--inline">Aucun matériau associé.</p>';
    }
    return `
      <table class="tbl tbl--mat">
        <thead><tr>
          <th>Matériau</th><th>Unité</th>
          <th class="num">Conso /u</th><th class="num">Qté base</th>
          <th class="num">Pertes</th><th class="num">Qté commandée</th>
          <th class="num">PU HT</th><th class="num">Total HT</th>
        </tr></thead>
        <tbody>
          ${el.materiaux.map((m) => {
            const r = P.calculerMateriau(qElement, m);
            const u = P.libelleUniteMateriau(m.unite);
            return `<tr>
              <td class="primary">${esc(m.nom)}</td>
              <td>${esc(u)}</td>
              <td class="num">${fmt(m.consommation, 3)}</td>
              <td class="num">${fmt(r.quantiteBase, 2)} ${esc(u)}</td>
              <td class="num">${fmt(m.pourcentagePertes, 1)} %</td>
              <td class="num">${fmt(r.quantiteCommande, 2)} ${esc(u)}</td>
              <td class="num">${eur(m.prixUnitaire)}<span class="pu-u"> /${esc(u)}</span></td>
              <td class="num"><strong>${eur(r.montantHT)}</strong></td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>`;
  }

  function rendreOuvragePrint(ouv) {
    const s = P.calculerStatsOuvrage(ouv);
    let out = `
      <section class="section section--break">
        <h2 class="section__title">Ouvrage — ${esc(ouv.nom)}</h2>
        ${ouv.description ? `<p class="section__desc">${esc(ouv.description)}</p>` : ''}
        <div class="ouvrage-stats">
          <div><span>Éléments</span><strong>${s.nbElements}</strong></div>
          <div><span>Matériaux</span><strong>${s.nbMateriaux}</strong></div>
          ${s.surface > 0 ? `<div><span>Surface</span><strong>${fmt(s.surface, 2)} m²</strong></div>` : ''}
          ${s.volume > 0 ? `<div><span>Volume</span><strong>${fmt(s.volume, 2)} m³</strong></div>` : ''}
          ${s.longueur > 0 ? `<div><span>Longueur</span><strong>${fmt(s.longueur, 2)} m</strong></div>` : ''}
          <div class="ouvrage-stats__total"><span>Sous-total HT</span><strong>${eur(s.montantHT)}</strong></div>
        </div>`;

    if (!ouv.elements || ouv.elements.length === 0) {
      return out + '<p class="empty">Aucun élément dans cet ouvrage.</p></section>';
    }

    ouv.elements.forEach((el) => {
      const q = P.quantiteElement(el);
      const montant = P.montantElement(el);
      out += `
        <div class="element">
          <div class="element__head">
            <div class="element__nom">${esc(el.nom)}</div>
            <div class="element__meta">
              <span class="chip">${esc(P.libelleType(el.type))}</span>
              <span class="element__dims">${dimsHtml(el)}</span>
              <strong class="element__qty">${fmt(q.valeur, 2)} ${esc(q.unite)}</strong>
            </div>
          </div>
          ${rendreMateriauxPrint(el, q.valeur)}
          <div class="element__total">Total HT élément : <strong>${montant > 0 ? eur(montant) : '—'}</strong></div>
        </div>`;
    });

    return out + '</section>';
  }

  /**
   * Génère un document HTML autonome, prêt à l'impression.
   */
  function genererRapportHTML(projet) {
    if (!projet) throw new Error('Projet manquant');
    const stats = P.calculerStatsProjet(projet);
    const dateFr = new Date().toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' });

    const ouvragesHtml = (projet.ouvrages || []).map(rendreOuvragePrint).join('');

    return `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8">
  <title>${esc(projet.nom)} — Rapport BatiCalc</title>
  <style>${CSS_RAPPORT}</style>
</head>
<body>

  <!-- PAGE DE GARDE ================================================== -->
  <section class="cover">
    <header class="cover__head">
      <svg viewBox="0 0 32 32" width="48" height="48" aria-hidden="true">
        <rect x="4" y="4" width="24" height="24" rx="5" fill="#263746"/>
        <path d="M9 20 L16 10 L23 20 Z" fill="none" stroke="#E68A45" stroke-width="2" stroke-linejoin="round"/>
      </svg>
      <div>
        <div class="cover__app">BatiCalc</div>
        <div class="cover__sub">Rapport de métré</div>
      </div>
    </header>
    <div class="cover__body">
      <h1 class="cover__title">${esc(projet.nom)}</h1>
      <div class="cover__meta">
        <div><span>Date du rapport</span><strong>${esc(dateFr)}</strong></div>
        <div><span>Ouvrages</span><strong>${stats.nbOuvrages}</strong></div>
        <div><span>Éléments</span><strong>${stats.nbElements}</strong></div>
        <div><span>Matériaux</span><strong>${stats.nbMateriaux}</strong></div>
      </div>
      <div class="cover__total">
        <span>Total général HT</span>
        <strong>${eur(stats.montantHT)}</strong>
      </div>
    </div>
    <footer class="cover__foot">
      Généré avec BatiCalc v1.3 — ${esc(dateFr)}
    </footer>
  </section>

  <!-- SYNTHÈSE ======================================================== -->
  <section class="section section--break">
    <h2 class="section__title">Synthèse du projet</h2>
    <div class="stats-grid">
      <div class="stat"><div class="stat__label">Surface cumulée</div><div class="stat__value">${fmt(stats.surface, 2)} <span>m²</span></div></div>
      <div class="stat"><div class="stat__label">Volume cumulé</div><div class="stat__value">${fmt(stats.volume, 2)} <span>m³</span></div></div>
      <div class="stat"><div class="stat__label">Longueur cumulée</div><div class="stat__value">${fmt(stats.longueur, 2)} <span>m</span></div></div>
      <div class="stat stat--accent"><div class="stat__label">Montant total HT</div><div class="stat__value">${eur(stats.montantHT)}</div></div>
    </div>

    ${projet.ouvrages && projet.ouvrages.length > 0 ? `
      <h3 class="section__sub">Récapitulatif des ouvrages</h3>
      <table class="tbl">
        <thead><tr>
          <th>Ouvrage</th><th class="num">Élts</th>
          <th class="num">Surface (m²)</th><th class="num">Volume (m³)</th>
          <th class="num">Longueur (m)</th><th class="num">Montant HT</th>
        </tr></thead>
        <tbody>
          ${projet.ouvrages.map((o) => {
            const s = P.calculerStatsOuvrage(o);
            return `<tr>
              <td class="primary">${esc(o.nom)}</td>
              <td class="num">${s.nbElements}</td>
              <td class="num">${s.surface > 0 ? fmt(s.surface, 2) : '—'}</td>
              <td class="num">${s.volume > 0 ? fmt(s.volume, 2) : '—'}</td>
              <td class="num">${s.longueur > 0 ? fmt(s.longueur, 2) : '—'}</td>
              <td class="num"><strong>${s.montantHT > 0 ? eur(s.montantHT) : '—'}</strong></td>
            </tr>`;
          }).join('')}
        </tbody>
        <tfoot><tr>
          <td colspan="5" class="num">Total général HT</td>
          <td class="num"><strong>${eur(stats.montantHT)}</strong></td>
        </tr></tfoot>
      </table>
    ` : '<p class="empty">Ce projet ne contient aucun ouvrage.</p>'}
  </section>

  <!-- DÉTAIL PAR OUVRAGE ============================================= -->
  ${ouvragesHtml}

  <!-- BOUTONS (cachés à l'impression) -->
  <div class="print-actions no-print">
    <button type="button" onclick="window.print()">🖨️  Imprimer / Enregistrer en PDF</button>
    <button type="button" onclick="window.close()">Fermer</button>
  </div>

</body>
</html>`;
  }

  // =======================================================================
  // CSS DU RAPPORT (intégré au document pour qu'il soit autonome)
  // =======================================================================

  const CSS_RAPPORT = `
    * { box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      color: #1a2733; margin: 0; padding: 20px; background: #f5f6f8; font-size: 13px;
      -webkit-font-smoothing: antialiased;
    }
    @media print {
      body { padding: 0; background: #fff; }
      .no-print { display: none !important; }
      .section--break { page-break-before: always; }
      .cover { page-break-after: always; }
      table, .element { page-break-inside: avoid; }
      thead { display: table-header-group; }
      tfoot { display: table-footer-group; }
    }
    @page { size: A4; margin: 18mm 14mm; }

    /* PAGE DE GARDE */
    .cover {
      min-height: 260mm; max-width: 210mm; margin: 0 auto; padding: 30mm 20mm;
      background: #fff; display: flex; flex-direction: column; justify-content: space-between;
    }
    .cover__head { display: flex; align-items: center; gap: 14px; }
    .cover__app { font-size: 22px; font-weight: 600; color: #263746; letter-spacing: -0.02em; }
    .cover__sub { color: #5a6b7a; font-size: 13px; margin-top: 2px; }
    .cover__body { flex: 1; display: flex; flex-direction: column; justify-content: center; }
    .cover__title {
      font-size: 40px; margin: 0 0 36px; color: #1a2733; letter-spacing: -0.02em;
      border-left: 4px solid #E68A45; padding-left: 18px; font-weight: 600;
    }
    .cover__meta {
      display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; margin-bottom: 36px;
      padding: 22px; background: #f3f5f7; border-radius: 10px;
    }
    .cover__meta > div { display: flex; flex-direction: column; }
    .cover__meta span { font-size: 10px; text-transform: uppercase; color: #5a6b7a; letter-spacing: 0.05em; margin-bottom: 4px; }
    .cover__meta strong { font-size: 20px; color: #1a2733; font-weight: 600; font-variant-numeric: tabular-nums; }
    .cover__total {
      display: flex; justify-content: space-between; align-items: baseline;
      padding: 20px 24px; background: #263746; color: #fff; border-radius: 10px;
    }
    .cover__total span { text-transform: uppercase; font-size: 12px; letter-spacing: 0.06em; color: #e4ebf1; }
    .cover__total strong { font-size: 28px; color: #E68A45; font-weight: 600; font-variant-numeric: tabular-nums; }
    .cover__foot { text-align: center; color: #8a97a3; font-size: 10px; padding-top: 20px; border-top: 1px solid #e4e7eb; }

    /* SECTIONS */
    .section {
      background: #fff; padding: 20px 24px; max-width: 210mm; margin: 14px auto;
      border-radius: 8px; box-shadow: 0 1px 2px rgba(15,23,42,0.04);
    }
    @media print { .section { box-shadow: none; margin: 0; padding: 0 0 12px; border-radius: 0; } }
    .section__title {
      font-size: 20px; color: #263746; margin: 0 0 8px;
      border-bottom: 2px solid #E68A45; padding-bottom: 8px; font-weight: 600;
    }
    .section__sub { font-size: 14px; color: #263746; margin: 20px 0 10px; font-weight: 600; }
    .section__desc { color: #5a6b7a; font-style: italic; margin: 8px 0 16px; font-size: 12px; }

    /* STATS */
    .stats-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin: 14px 0 20px; }
    .stat { padding: 12px 14px; background: #f8f9fb; border: 1px solid #e4e7eb; border-radius: 6px; }
    .stat--accent { background: #263746; border-color: #263746; }
    .stat--accent .stat__label { color: #e4ebf1; }
    .stat--accent .stat__value { color: #E68A45; }
    .stat__label {
      font-size: 10px; text-transform: uppercase; color: #5a6b7a; letter-spacing: 0.04em; margin-bottom: 4px;
    }
    .stat__value { font-size: 17px; font-weight: 600; color: #1a2733; font-variant-numeric: tabular-nums; }
    .stat__value span { font-size: 12px; color: #5a6b7a; font-weight: 500; }

    /* TABLES */
    .tbl {
      width: 100%; border-collapse: collapse; font-size: 11.5px; margin: 10px 0;
      font-variant-numeric: tabular-nums;
    }
    .tbl thead th {
      background: #f3f5f7; padding: 7px 9px; text-align: left; font-weight: 600;
      color: #263746; border-bottom: 2px solid #cfd4da;
      font-size: 10px; text-transform: uppercase; letter-spacing: 0.03em;
    }
    .tbl tbody td { padding: 7px 9px; border-bottom: 1px solid #e4e7eb; }
    .tbl tbody tr:last-child td { border-bottom: none; }
    .tbl tfoot td { padding: 9px; background: #f3f5f7; font-weight: 600; border-top: 2px solid #cfd4da; }
    .tbl .num { text-align: right; }
    .tbl .primary { font-weight: 500; }
    .tbl--mat { font-size: 10.5px; margin-top: 4px; }
    .tbl--mat thead th { font-size: 9px; padding: 5px 7px; }
    .tbl--mat tbody td { padding: 5px 7px; }
    .pu-u { color: #8a97a3; font-weight: 400; font-size: 9px; }

    /* OUVRAGE */
    .ouvrage-stats {
      display: flex; flex-wrap: wrap; gap: 20px; margin: 14px 0 16px;
      padding: 12px 16px; background: #f8f9fb; border-left: 3px solid #E68A45; border-radius: 4px;
    }
    .ouvrage-stats > div { display: flex; flex-direction: column; }
    .ouvrage-stats span { font-size: 9px; text-transform: uppercase; color: #5a6b7a; letter-spacing: 0.04em; }
    .ouvrage-stats strong { font-size: 14px; color: #1a2733; margin-top: 2px; font-variant-numeric: tabular-nums; }
    .ouvrage-stats__total { margin-left: auto; }
    .ouvrage-stats__total strong { color: #E68A45; font-size: 16px; }

    /* ÉLÉMENT */
    .element {
      margin: 16px 0; padding-top: 14px; border-top: 1px dashed #e4e7eb;
    }
    .element:first-of-type { border-top: none; padding-top: 0; }
    .element__head {
      display: flex; justify-content: space-between; align-items: baseline;
      margin-bottom: 6px; gap: 14px; flex-wrap: wrap;
    }
    .element__nom { font-size: 13px; font-weight: 600; color: #1a2733; }
    .element__meta { display: flex; gap: 10px; align-items: baseline; color: #5a6b7a; font-size: 11px; }
    .element__dims { font-variant-numeric: tabular-nums; }
    .element__qty { color: #1a2733; font-size: 13px; font-variant-numeric: tabular-nums; }
    .element__total {
      text-align: right; padding: 6px 0 0; font-size: 12px; color: #5a6b7a;
      border-top: 1px solid #f3f5f7; margin-top: 6px;
    }
    .element__total strong { color: #E68A45; font-size: 14px; margin-left: 8px; font-variant-numeric: tabular-nums; }

    .chip {
      display: inline-block; padding: 1px 7px; background: #f3f5f7; border-radius: 10px;
      font-size: 9px; text-transform: uppercase; letter-spacing: 0.03em; color: #5a6b7a; font-weight: 500;
    }

    .empty { color: #8a97a3; text-align: center; padding: 18px; font-style: italic; font-size: 12px; }
    .empty--inline { padding: 8px; font-size: 10.5px; margin: 4px 0; }

    /* Boutons d'action (écran uniquement) */
    .print-actions {
      position: fixed; bottom: 20px; right: 20px; display: flex; gap: 10px; z-index: 100;
    }
    .print-actions button {
      padding: 10px 16px; border: 1px solid #263746; background: #263746; color: #fff;
      border-radius: 6px; cursor: pointer; font-size: 13px; font-weight: 500;
      font-family: inherit; box-shadow: 0 2px 8px rgba(0,0,0,0.15);
    }
    .print-actions button:nth-child(2) { background: #fff; color: #263746; }
    .print-actions button:hover { opacity: 0.92; }
  `;

  // =======================================================================
  // EXPORT
  // =======================================================================

  window.BatiCalc = window.BatiCalc || {};
  window.BatiCalc.export = {
    genererCSV,
    genererRapportHTML,
    // Exposés pour les tests
    _internal: { csvEscape, csvNum, csvLine, formatDimsCsv, BOM, CSV_SEP, CSV_NL },
  };
})();
