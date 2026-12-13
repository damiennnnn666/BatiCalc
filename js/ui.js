/**
 * BatiCalc - Module interface (UI) v1.2
 * =====================================
 *
 * Ajouts v1.2 :
 *   - Nouvelle vue "Catalogue" (route #catalogue) remplaçant le placeholder
 *     Matériaux. CRUD complet des items du catalogue.
 *   - Dans le détail projet, chaque élément affiche son montant HT total
 *     et un bouton pour ouvrir le panneau matériaux de l'élément.
 *   - Panneau "Matériaux de l'élément" avec tableau détaillé
 *     (nom, unité, conso, pertes, PU, qté commandée, total HT) et CRUD.
 *   - Modale d'ajout/édition matériau avec pré-remplissage depuis le catalogue.
 *   - Les stats montant HT remontent automatiquement.
 */

(function () {
  'use strict';

  const C = window.BatiCalc.calculs;
  const S = window.BatiCalc.storage;
  const P = window.BatiCalc.projets;

  // =======================================================================
  // HELPERS DOM
  // =======================================================================

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  function esc(str) {
    if (str === null || str === undefined) return '';
    return String(str).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;').replaceAll("'", '&#39;');
  }

  // =======================================================================
  // TOASTS
  // =======================================================================

  function toast(message, type = 'info', duree = 3500) {
    const conteneur = $('#toasts');
    if (!conteneur) { console.log(`[${type}]`, message); return; }
    const el = document.createElement('div');
    el.className = `toast toast--${type}`;
    el.setAttribute('role', type === 'error' ? 'alert' : 'status');
    el.textContent = message;
    conteneur.appendChild(el);
    requestAnimationFrame(() => el.classList.add('is-visible'));
    setTimeout(() => { el.classList.remove('is-visible'); setTimeout(() => el.remove(), 250); }, duree);
  }

  // =======================================================================
  // THÈME
  // =======================================================================

  function initThemeToggle() {
    const b = $('#themeToggle');
    if (!b) return;
    b.addEventListener('click', () => {
      const html = document.documentElement;
      const n = html.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      html.setAttribute('data-theme', n);
      try { localStorage.setItem('baticalc.theme', n); } catch (e) {}
    });
  }

  // =======================================================================
  // MODALES <dialog>
  // =======================================================================

  let dernierDeclencheur = null;

  function ouvrirModale(idDialog, declencheur = null) {
    const dlg = document.getElementById(idDialog);
    if (!dlg) return;
    dernierDeclencheur = declencheur || document.activeElement;
    dlg.showModal();
    const premierChamp = dlg.querySelector('input, select, textarea, button:not(.dialog__close)');
    if (premierChamp) setTimeout(() => premierChamp.focus(), 0);
  }

  function fermerModale(dlg, valeur) {
    if (!dlg || !dlg.open) return;
    dlg.close(valeur || '');
    if (dernierDeclencheur && typeof dernierDeclencheur.focus === 'function') dernierDeclencheur.focus();
    dernierDeclencheur = null;
  }

  function initDialogs() {
    $$('dialog.dialog').forEach((dlg) => {
      dlg.addEventListener('click', (e) => { if (e.target === dlg) fermerModale(dlg); });
      dlg.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => fermerModale(dlg)));
    });
  }

  // =======================================================================
  // ROUTAGE
  // =======================================================================

  function vueCourante() {
    const h = (location.hash || '#dashboard').slice(1);
    if (h.startsWith('projet/')) return 'projet';
    return ({
      dashboard: 'dashboard', projets: 'projets',
      catalogue: 'catalogue', metres: 'placeholder',
    })[h] || 'dashboard';
  }

  function projetIdCourant() {
    const m = location.hash.match(/^#projet\/(.+)$/);
    return m ? m[1] : null;
  }

  const ID_VUES = {
    dashboard: 'viewDashboard', projets: 'viewProjets',
    projet: 'viewProjetDetail', catalogue: 'viewCatalogue',
    placeholder: 'viewPlaceholder',
  };

  function naviguer() {
    const vue = vueCourante();
    $$('.view').forEach((v) => v.hidden = true);
    $('#' + ID_VUES[vue]).hidden = false;

    if (vue === 'placeholder') {
      $('#placeholderTitre').textContent = 'Métrés globaux';
      $('#placeholderTexte').textContent =
        'Vue consolidée de tous les métrés — disponible dans une prochaine version. Pour l\'instant, utilisez la section "Projets" pour créer et gérer vos ouvrages.';
    }

    $$('.nav-link').forEach((l) => {
      const dv = l.dataset.view;
      const actif = dv === vue || (vue === 'projet' && dv === 'projets');
      l.classList.toggle('is-active', actif);
    });

    rafraichirVueCourante();
  }

  function rafraichirVueCourante() {
    const vue = vueCourante();
    if (vue === 'dashboard') rendreDashboard();
    else if (vue === 'projets') rendreVueProjets();
    else if (vue === 'projet')  rendreVueProjetDetail();
    else if (vue === 'catalogue') rendreVueCatalogue();
  }

  // =======================================================================
  // RENDU : DASHBOARD
  // =======================================================================

  function rendreDashboard() {
    const projets = P.trierParDateMaj(S.listerProjets());
    const stats = P.calculerStatsGlobales(projets);

    $('[data-stat="projets"]').textContent = C.formaterNombre(stats.nbProjets, 0);
    $('[data-stat="elements"]').textContent = C.formaterNombre(stats.nbElements, 0);
    $('[data-stat="volume"]').innerHTML = `${C.formaterNombre(stats.volume, 2)} <span class="stat-card__unit">m³</span>`;
    $('[data-stat="montant"]').innerHTML = `${C.formaterNombre(stats.montantHT, 2)} <span class="stat-card__unit">€</span>`;
    $('[data-stat-hint="projets"]').textContent =
      stats.nbProjets === 0 ? 'Aucun projet pour le moment'
      : stats.nbProjets === 1 ? '1 projet actif'
      : `${stats.nbProjets} projets actifs`;

    rendreTableProjets(projets.slice(0, 5), '#projetsRecentsBody');
  }

  // =======================================================================
  // RENDU : LISTE PROJETS
  // =======================================================================

  let filtreCourant = '';

  function rendreVueProjets() {
    const tous = P.trierParDateMaj(S.listerProjets());
    const filtres = P.filtrerParNom(tous, filtreCourant);
    rendreTableProjets(filtres, '#projetsTableBody', { avecActions: true });
    $('#projetsCount').textContent =
      filtres.length === tous.length
        ? `${tous.length} projet${tous.length > 1 ? 's' : ''}`
        : `${filtres.length} sur ${tous.length}`;
  }

  function rendreTableProjets(projets, selectorTbody, { avecActions = false } = {}) {
    const tbody = $(selectorTbody);
    if (!tbody) return;
    if (projets.length === 0) {
      tbody.innerHTML = `
        <tr class="empty-row"><td colspan="${avecActions ? 7 : 6}">
          <div class="empty-state">
            <svg viewBox="0 0 48 48" width="40" height="40"><rect x="8" y="12" width="32" height="28" rx="3" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 18 H40 M14 26 H24 M14 32 H30" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>
            <p class="empty-state__title">${filtreCourant && avecActions ? 'Aucun projet ne correspond' : 'Aucun projet pour le moment'}</p>
            <p class="empty-state__hint">${filtreCourant && avecActions ? 'Essayez un autre terme.' : 'Créez votre premier projet pour commencer un métré.'}</p>
            ${!filtreCourant ? '<button class="btn btn--primary" data-action="nouveau-projet">Créer un projet</button>' : ''}
          </div>
        </td></tr>`;
      return;
    }

    tbody.innerHTML = projets.map((p) => {
      const s = P.calculerStatsProjet(p);
      const date = P.dateRelative(p.updatedAt || p.createdAt);
      return `
        <tr class="row-clickable" data-action="ouvrir-projet" data-id="${esc(p.id)}" tabindex="0" role="link">
          <td class="cell-primary">${esc(p.nom)}</td>
          <td>${C.formaterNombre(s.nbElements, 0)}${s.nbOuvrages > 0 ? ` <span class="text-subtle">(${s.nbOuvrages} ouvrage${s.nbOuvrages > 1 ? 's' : ''})</span>` : ''}</td>
          <td class="num">${s.volume > 0 ? C.formaterNombre(s.volume, 2) : '—'}</td>
          <td class="num">${s.surface > 0 ? C.formaterNombre(s.surface, 2) : '—'}</td>
          <td class="num">${s.montantHT > 0 ? C.formaterEuros(s.montantHT) : '—'}</td>
          <td class="text-muted">${esc(date)}</td>
          ${avecActions ? `
            <td class="actions" data-no-click>
              <div class="action-group">
                <button class="btn btn--icon" data-action="renommer" data-id="${esc(p.id)}" title="Renommer"><svg viewBox="0 0 20 20" width="16" height="16"><path d="M3 15 L3 17 L5 17 L15 7 L13 5 Z M12 6 L14 8" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg></button>
                <button class="btn btn--icon" data-action="exporter" data-id="${esc(p.id)}" title="Exporter"><svg viewBox="0 0 20 20" width="16" height="16"><path d="M10 3 V13 M6 9 L10 13 L14 9 M3 16 H17" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
                <button class="btn btn--icon btn--icon-danger" data-action="supprimer" data-id="${esc(p.id)}" title="Supprimer"><svg viewBox="0 0 20 20" width="16" height="16"><path d="M5 6 H15 M8 6 V4 H12 V6 M6 6 L7 16 H13 L14 6" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg></button>
              </div>
            </td>` : ''}
        </tr>`;
    }).join('');
  }

  // =======================================================================
  // RENDU : DÉTAIL PROJET
  // =======================================================================

  const ouvragesOuverts = new Set();

  function rendreVueProjetDetail() {
    const id = projetIdCourant();
    const projet = id ? S.obtenirProjet(id) : null;
    const root = $('#viewProjetDetail');

    if (!projet) {
      root.innerHTML = `
        <header class="page-header">
          <div>
            <a href="#projets" class="back-link"><svg viewBox="0 0 20 20" width="14" height="14"><path d="M12 4 L6 10 L12 16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/></svg>Retour à la liste</a>
            <h1 class="page-title">Projet introuvable</h1>
            <p class="page-subtitle">Ce projet a peut-être été supprimé.</p>
          </div>
        </header>`;
      return;
    }

    const stats = P.calculerStatsProjet(projet);
    root.innerHTML = `
      <header class="page-header">
        <div>
          <a href="#projets" class="back-link"><svg viewBox="0 0 20 20" width="14" height="14"><path d="M12 4 L6 10 L12 16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/></svg>Retour à la liste</a>
          <h1 class="page-title">${esc(projet.nom)}</h1>
          <p class="page-subtitle">Créé le ${esc(P.dateCourte(projet.createdAt))} · ${stats.nbOuvrages} ouvrage${stats.nbOuvrages > 1 ? 's' : ''} · ${stats.nbElements} élément${stats.nbElements > 1 ? 's' : ''} · ${stats.nbMateriaux} matériau${stats.nbMateriaux > 1 ? 'x' : ''}</p>
        </div>
        <div class="page-actions">
          <button class="btn btn--ghost" data-action="renommer" data-id="${esc(projet.id)}">Renommer</button>
          <button class="btn btn--ghost" data-action="exporter" data-id="${esc(projet.id)}" title="Exporter en JSON (sauvegarde ou partage)">
            <svg viewBox="0 0 20 20" width="14" height="14"><path d="M10 3 V13 M6 9 L10 13 L14 9 M3 16 H17" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>
            JSON
          </button>
          <button class="btn btn--ghost" data-action="export-csv" data-id="${esc(projet.id)}" title="Export détaillé pour Excel / LibreOffice">
            <svg viewBox="0 0 20 20" width="14" height="14"><rect x="3" y="4" width="14" height="12" rx="1" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M3 9 H17 M7 4 V16 M11 4 V16" stroke="currentColor" stroke-width="1.2"/></svg>
            CSV
          </button>
          <button class="btn btn--ghost" data-action="rapport-pdf" data-id="${esc(projet.id)}" title="Rapport imprimable (Ctrl+P → Enregistrer en PDF)">
            <svg viewBox="0 0 20 20" width="14" height="14"><path d="M5 3 H12 L15 6 V17 H5 Z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M12 3 V6 H15 M7 10 H13 M7 13 H11" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>
            Rapport PDF
          </button>
          <button class="btn btn--primary" data-action="nouvel-ouvrage" data-projet-id="${esc(projet.id)}">
            <svg viewBox="0 0 20 20" width="16" height="16"><path d="M10 4 V16 M4 10 H16" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/></svg>
            Nouvel ouvrage
          </button>
        </div>
      </header>

      <section class="stat-grid">
        <article class="stat-card"><div class="stat-card__label">Surface cumulée</div><div class="stat-card__value">${C.formaterNombre(stats.surface, 2)} <span class="stat-card__unit">m²</span></div><div class="stat-card__hint">${stats.surface > 0 ? 'Somme des éléments "surface"' : 'Aucune surface'}</div></article>
        <article class="stat-card"><div class="stat-card__label">Volume cumulé</div><div class="stat-card__value">${C.formaterNombre(stats.volume, 2)} <span class="stat-card__unit">m³</span></div><div class="stat-card__hint">${stats.volume > 0 ? 'Somme des éléments "volume"' : 'Aucun volume'}</div></article>
        <article class="stat-card"><div class="stat-card__label">Longueur cumulée</div><div class="stat-card__value">${C.formaterNombre(stats.longueur, 2)} <span class="stat-card__unit">m</span></div><div class="stat-card__hint">Longueurs + périmètres</div></article>
        <article class="stat-card"><div class="stat-card__label">Montant total HT</div><div class="stat-card__value">${C.formaterNombre(stats.montantHT, 2)} <span class="stat-card__unit">€</span></div><div class="stat-card__hint">${stats.nbMateriaux} matériau${stats.nbMateriaux > 1 ? 'x' : ''}, pertes incluses</div></article>
      </section>

      <div id="ouvragesListe">${rendreOuvragesListe(projet)}</div>`;
  }

  function rendreOuvragesListe(projet) {
    if (!projet.ouvrages || projet.ouvrages.length === 0) {
      return `
        <section class="panel"><div class="empty-state" style="padding: 48px 24px;">
          <svg viewBox="0 0 48 48" width="40" height="40"><path d="M8 40 V18 L24 8 L40 18 V40 Z M16 40 V26 H32 V40" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>
          <p class="empty-state__title">Aucun ouvrage pour ce projet</p>
          <p class="empty-state__hint">Créez votre premier ouvrage (Terrassement, Maçonnerie, Peinture…) pour commencer le métré.</p>
          <button class="btn btn--primary" data-action="nouvel-ouvrage" data-projet-id="${esc(projet.id)}">Créer un ouvrage</button>
        </div></section>`;
    }

    return projet.ouvrages.map((ouv) => {
      const stats = P.calculerStatsOuvrage(ouv);
      const ouvert = ouvragesOuverts.has(ouv.id);
      return `
        <section class="ouvrage" data-ouvrage-id="${esc(ouv.id)}">
          <header class="ouvrage__header">
            <button type="button" class="ouvrage__toggle" data-action="toggle-ouvrage" data-id="${esc(ouv.id)}" aria-expanded="${ouvert}">
              <svg class="ouvrage__chevron ${ouvert ? 'is-open' : ''}" viewBox="0 0 20 20" width="14" height="14"><path d="M6 8 L10 12 L14 8" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/></svg>
              <span class="ouvrage__nom">${esc(ouv.nom)}</span>
              <span class="ouvrage__compteur">${stats.nbElements} élément${stats.nbElements > 1 ? 's' : ''}</span>
            </button>
            <div class="ouvrage__stats">
              ${stats.surface > 0 ? `<span class="chip chip--surface">${C.formaterNombre(stats.surface, 2)} m²</span>` : ''}
              ${stats.volume > 0 ? `<span class="chip chip--volume">${C.formaterNombre(stats.volume, 2)} m³</span>` : ''}
              ${stats.longueur > 0 ? `<span class="chip chip--longueur">${C.formaterNombre(stats.longueur, 2)} m</span>` : ''}
              ${stats.quantite > 0 ? `<span class="chip">${C.formaterNombre(stats.quantite, 0)} u</span>` : ''}
              ${stats.montantHT > 0 ? `<span class="chip chip--montant">${C.formaterEuros(stats.montantHT)}</span>` : ''}
            </div>
            <div class="ouvrage__actions">
              <button class="btn btn--icon" data-action="modifier-ouvrage" data-id="${esc(ouv.id)}" title="Modifier"><svg viewBox="0 0 20 20" width="16" height="16"><path d="M3 15 L3 17 L5 17 L15 7 L13 5 Z M12 6 L14 8" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg></button>
              <button class="btn btn--icon btn--icon-danger" data-action="supprimer-ouvrage" data-id="${esc(ouv.id)}" title="Supprimer"><svg viewBox="0 0 20 20" width="16" height="16"><path d="M5 6 H15 M8 6 V4 H12 V6 M6 6 L7 16 H13 L14 6" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg></button>
            </div>
          </header>

          <div class="ouvrage__body" ${ouvert ? '' : 'hidden'}>
            ${ouv.description ? `<p class="ouvrage__description">${esc(ouv.description)}</p>` : ''}
            ${rendreElementsTable(ouv)}
            <div class="ouvrage__actions-bas">
              <button class="btn btn--secondary btn--sm" data-action="nouvel-element" data-ouvrage-id="${esc(ouv.id)}">
                <svg viewBox="0 0 20 20" width="14" height="14"><path d="M10 4 V16 M4 10 H16" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/></svg>
                Ajouter un élément
              </button>
            </div>
          </div>
        </section>`;
    }).join('');
  }

  function rendreElementsTable(ouvrage) {
    if (!ouvrage.elements || ouvrage.elements.length === 0) {
      return `<div class="empty-state empty-state--inline"><p class="empty-state__hint">Aucun élément dans cet ouvrage.</p></div>`;
    }
    return `
      <div class="table-wrapper">
        <table class="table table--compact">
          <thead><tr>
            <th>Nom</th><th>Type</th><th>Dimensions</th>
            <th class="num">Quantité</th><th>Matériaux</th><th class="num">Total HT</th><th class="actions"></th>
          </tr></thead>
          <tbody>
            ${ouvrage.elements.map((el) => {
              const q = P.quantiteElement(el);
              const nbMat = (el.materiaux || []).length;
              const mtEl = P.montantElement(el);
              return `
                <tr>
                  <td class="cell-primary">${esc(el.nom)}</td>
                  <td><span class="chip chip--${el.type}">${esc(P.libelleType(el.type))}</span></td>
                  <td class="text-muted">${formatDimensions(el)}</td>
                  <td class="num"><strong>${C.formaterNombre(q.valeur, 2)}</strong> ${esc(q.unite)}</td>
                  <td>
                    <button class="btn btn--secondary btn--sm" data-action="materiaux-element" data-ouvrage-id="${esc(ouvrage.id)}" data-id="${esc(el.id)}">
                      ${nbMat === 0 ? 'Ajouter' : `${nbMat} matériau${nbMat > 1 ? 'x' : ''}`}
                    </button>
                  </td>
                  <td class="num">${mtEl > 0 ? `<strong>${C.formaterEuros(mtEl)}</strong>` : '<span class="text-subtle">—</span>'}</td>
                  <td class="actions">
                    <div class="action-group">
                      <button class="btn btn--icon" data-action="modifier-element" data-ouvrage-id="${esc(ouvrage.id)}" data-id="${esc(el.id)}" title="Modifier"><svg viewBox="0 0 20 20" width="16" height="16"><path d="M3 15 L3 17 L5 17 L15 7 L13 5 Z M12 6 L14 8" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg></button>
                      <button class="btn btn--icon btn--icon-danger" data-action="supprimer-element" data-ouvrage-id="${esc(ouvrage.id)}" data-id="${esc(el.id)}" title="Supprimer"><svg viewBox="0 0 20 20" width="16" height="16"><path d="M5 6 H15 M8 6 V4 H12 V6 M6 6 L7 16 H13 L14 6" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg></button>
                    </div>
                  </td>
                </tr>`;
            }).join('')}
          </tbody>
        </table>
      </div>`;
  }

  function formatDimensions(el) {
    const d = el.dimensions || {};
    const fmt = (m) => `${C.formaterNombre(m.valeur, m.unite === 'm' ? 2 : 0)} ${esc(m.unite)}`;
    switch (el.type) {
      case 'longueur':  return fmt(d.longueur);
      case 'surface':
      case 'perimetre': return `${fmt(d.longueur)} × ${fmt(d.largeur)}`;
      case 'volume':    return `${fmt(d.longueur)} × ${fmt(d.largeur)} × ${fmt(d.hauteur)}`;
      case 'quantite':  return `${C.formaterNombre(d.nombre, 0)} u`;
      default: return '—';
    }
  }

  // =======================================================================
  // RENDU : CATALOGUE
  // =======================================================================

  function rendreVueCatalogue() {
    const items = S.listerCatalogue().slice().sort((a, b) => (a.nom || '').localeCompare(b.nom || '', 'fr'));
    const tbody = $('#catalogueBody');
    $('#catalogueCount').textContent = `${items.length} matériau${items.length > 1 ? 'x' : ''} au catalogue`;

    if (items.length === 0) {
      tbody.innerHTML = `
        <tr class="empty-row"><td colspan="6">
          <div class="empty-state">
            <svg viewBox="0 0 48 48" width="40" height="40"><rect x="8" y="12" width="32" height="28" rx="3" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M14 20 H34 M14 26 H34 M14 32 H26" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>
            <p class="empty-state__title">Catalogue vide</p>
            <p class="empty-state__hint">Créez des matériaux réutilisables entre tous vos projets (prix, unité, consommation type).</p>
            <button class="btn btn--primary" data-action="nouveau-catalogue-item">Ajouter un matériau</button>
          </div>
        </td></tr>`;
      return;
    }

    tbody.innerHTML = items.map((it) => `
      <tr>
        <td class="cell-primary">${esc(it.nom)}</td>
        <td>${esc(it.categorie || '—')}</td>
        <td>${esc(P.libelleUniteMateriau(it.unite))}</td>
        <td class="num">${it.consommationDefaut !== undefined ? C.formaterNombre(it.consommationDefaut, 3) : '—'}</td>
        <td class="num">${it.pourcentagePertesDefaut !== undefined ? C.formaterNombre(it.pourcentagePertesDefaut, 1) + ' %' : '—'}</td>
        <td class="num"><strong>${C.formaterEuros(it.prixUnitaire)}</strong><span class="text-subtle"> / ${esc(P.libelleUniteMateriau(it.unite))}</span></td>
        <td class="actions">
          <div class="action-group">
            <button class="btn btn--icon" data-action="modifier-catalogue-item" data-id="${esc(it.id)}" title="Modifier"><svg viewBox="0 0 20 20" width="16" height="16"><path d="M3 15 L3 17 L5 17 L15 7 L13 5 Z M12 6 L14 8" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg></button>
            <button class="btn btn--icon btn--icon-danger" data-action="supprimer-catalogue-item" data-id="${esc(it.id)}" title="Supprimer"><svg viewBox="0 0 20 20" width="16" height="16"><path d="M5 6 H15 M8 6 V4 H12 V6 M6 6 L7 16 H13 L14 6" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg></button>
          </div>
        </td>
      </tr>`).join('');
  }

  // =======================================================================
  // ACTIONS PROJETS / OUVRAGES / ÉLÉMENTS (v1.1 — inchangé)
  // =======================================================================

  function actionNouveauProjet(d) {
    $('#dialogCreerNom').value = ''; $('#dialogCreerErreur').textContent = '';
    ouvrirModale('dialogCreer', d);
  }
  function validerCreation(e) {
    e.preventDefault();
    const nom = $('#dialogCreerNom').value.trim();
    const err = $('#dialogCreerErreur');
    if (!nom) { err.textContent = 'Le nom est obligatoire.'; return; }
    if (nom.length > 80) { err.textContent = 'Le nom doit faire 80 caractères maximum.'; return; }
    try {
      const p = S.creerProjet(nom);
      fermerModale($('#dialogCreer'));
      toast(`Projet "${nom}" créé.`, 'success');
      location.hash = `#projet/${p.id}`;
      if (vueCourante() === 'projet' && projetIdCourant() === p.id) rafraichirVueCourante();
    } catch (ex) { err.textContent = ex.message; }
  }

  function actionRenommer(id, d) {
    const p = S.obtenirProjet(id);
    if (!p) { toast('Projet introuvable.', 'error'); return; }
    $('#dialogRenommerNom').value = p.nom; $('#dialogRenommerId').value = id;
    $('#dialogRenommerErreur').textContent = '';
    ouvrirModale('dialogRenommer', d);
  }
  function validerRenommage(e) {
    e.preventDefault();
    const id = $('#dialogRenommerId').value;
    const n = $('#dialogRenommerNom').value.trim();
    const err = $('#dialogRenommerErreur');
    if (!n) { err.textContent = 'Le nom est obligatoire.'; return; }
    try {
      const p = S.obtenirProjet(id); if (!p) throw new Error('Projet introuvable.');
      p.nom = n; S.mettreAJourProjet(p);
      fermerModale($('#dialogRenommer'));
      toast(`Projet renommé en "${n}".`, 'success');
      rafraichirVueCourante();
    } catch (ex) { err.textContent = ex.message; }
  }

  function actionSupprimer(id, d) {
    const p = S.obtenirProjet(id);
    if (!p) { toast('Projet introuvable.', 'error'); return; }
    $('#dialogSupprimerNom').textContent = p.nom; $('#dialogSupprimerId').value = id;
    ouvrirModale('dialogSupprimer', d);
  }
  function validerSuppression() {
    const id = $('#dialogSupprimerId').value;
    try {
      const p = S.obtenirProjet(id);
      S.supprimerProjet(id, { force: true });
      fermerModale($('#dialogSupprimer'));
      toast(`Projet "${p?.nom || ''}" supprimé.`, 'success');
      if (vueCourante() === 'projet' && projetIdCourant() === id) location.hash = '#projets';
      else rafraichirVueCourante();
    } catch (ex) { toast(ex.message, 'error'); }
  }

  function actionExporter(id) {
    try {
      const p = S.obtenirProjet(id); if (!p) throw new Error('Projet introuvable.');
      declencherTelechargement(`baticalc-${slugifier(p.nom)}.json`, S.exporterJSON({ projetId: id }), 'application/json');
      toast(`Projet "${p.nom}" exporté en JSON.`, 'success');
    } catch (ex) { toast(ex.message, 'error'); }
  }

  function actionExporterCSV(id) {
    try {
      const p = S.obtenirProjet(id); if (!p) throw new Error('Projet introuvable.');
      const csv = window.BatiCalc.export.genererCSV(p);
      declencherTelechargement(`baticalc-${slugifier(p.nom)}.csv`, csv, 'text/csv;charset=utf-8');
      toast('Export CSV téléchargé.', 'success');
    } catch (ex) { toast(ex.message, 'error'); }
  }

  function actionRapportPDF(id) {
    try {
      const p = S.obtenirProjet(id); if (!p) throw new Error('Projet introuvable.');
      const html = window.BatiCalc.export.genererRapportHTML(p);
      const w = window.open('', '_blank');
      if (!w) {
        toast('Impossible d\'ouvrir le rapport. Autorisez les fenêtres pop-up pour ce site.', 'error', 5000);
        return;
      }
      w.document.open();
      w.document.write(html);
      w.document.close();
      // Le navigateur se chargera du Ctrl+P. On évite l'auto-print qui peut
      // surprendre : l'utilisateur voit le rapport, puis clique "Imprimer".
      toast('Rapport ouvert dans un nouvel onglet.', 'success');
    } catch (ex) { toast(ex.message, 'error'); }
  }

  function actionOuvrirProjet(id) { location.hash = `#projet/${id}`; }

  // Ouvrages
  function actionNouvelOuvrage(projetId, d) {
    $('#dialogOuvrageTitre').textContent = 'Nouvel ouvrage';
    $('#dialogOuvrageId').value = ''; $('#dialogOuvrageProjetId').value = projetId;
    $('#dialogOuvrageNom').value = ''; $('#dialogOuvrageDescription').value = '';
    $('#dialogOuvrageErreur').textContent = '';
    $('#dialogOuvrageValider').textContent = 'Créer l\'ouvrage';
    ouvrirModale('dialogOuvrage', d);
  }
  function actionModifierOuvrage(ouvrageId, d) {
    const projetId = projetIdCourant();
    const o = S.obtenirOuvrage(projetId, ouvrageId);
    if (!o) { toast('Ouvrage introuvable.', 'error'); return; }
    $('#dialogOuvrageTitre').textContent = 'Modifier l\'ouvrage';
    $('#dialogOuvrageId').value = ouvrageId; $('#dialogOuvrageProjetId').value = projetId;
    $('#dialogOuvrageNom').value = o.nom; $('#dialogOuvrageDescription').value = o.description || '';
    $('#dialogOuvrageErreur').textContent = '';
    $('#dialogOuvrageValider').textContent = 'Enregistrer';
    ouvrirModale('dialogOuvrage', d);
  }
  function validerOuvrageForm(e) {
    e.preventDefault();
    const projetId = $('#dialogOuvrageProjetId').value;
    const ouvrageId = $('#dialogOuvrageId').value;
    const nom = $('#dialogOuvrageNom').value.trim();
    const description = $('#dialogOuvrageDescription').value.trim();
    const err = $('#dialogOuvrageErreur');
    if (!nom) { err.textContent = 'Le nom est obligatoire.'; return; }
    try {
      if (ouvrageId) {
        const o = S.obtenirOuvrage(projetId, ouvrageId);
        o.nom = nom; o.description = description;
        S.mettreAJourOuvrage(projetId, o);
        toast('Ouvrage modifié.', 'success');
      } else {
        const o = S.creerOuvrage(projetId, { nom, description });
        ouvragesOuverts.add(o.id);
        toast(`Ouvrage "${nom}" créé.`, 'success');
      }
      fermerModale($('#dialogOuvrage'));
      rafraichirVueCourante();
    } catch (ex) { err.textContent = ex.message; }
  }
  function actionSupprimerOuvrage(ouvrageId, d) {
    const projetId = projetIdCourant();
    const o = S.obtenirOuvrage(projetId, ouvrageId);
    if (!o) { toast('Ouvrage introuvable.', 'error'); return; }
    $('#dialogSupprimerOuvrageNom').textContent = o.nom;
    $('#dialogSupprimerOuvrageCompteur').textContent = o.elements.length === 0 ? 'aucun élément' : `${o.elements.length} élément${o.elements.length > 1 ? 's' : ''}`;
    $('#dialogSupprimerOuvrageProjetId').value = projetId;
    $('#dialogSupprimerOuvrageId').value = ouvrageId;
    ouvrirModale('dialogSupprimerOuvrage', d);
  }
  function validerSuppressionOuvrage() {
    const projetId = $('#dialogSupprimerOuvrageProjetId').value;
    const ouvrageId = $('#dialogSupprimerOuvrageId').value;
    try {
      S.supprimerOuvrage(projetId, ouvrageId, { force: true });
      ouvragesOuverts.delete(ouvrageId);
      fermerModale($('#dialogSupprimerOuvrage'));
      toast('Ouvrage supprimé.', 'success');
      rafraichirVueCourante();
    } catch (ex) { toast(ex.message, 'error'); }
  }
  function toggleOuvrage(id) {
    if (ouvragesOuverts.has(id)) ouvragesOuverts.delete(id); else ouvragesOuverts.add(id);
    rafraichirVueCourante();
  }

  // Éléments
  function actionNouvelElement(ouvrageId, d) { ouvrirDialogElement({ ouvrageId }); dernierDeclencheur = d; }
  function actionModifierElement(ouvrageId, elementId, d) {
    const projetId = projetIdCourant();
    const el = S.obtenirElement(projetId, ouvrageId, elementId);
    if (!el) { toast('Élément introuvable.', 'error'); return; }
    ouvrirDialogElement({ ouvrageId, element: el });
    dernierDeclencheur = d;
  }
  function ouvrirDialogElement({ ouvrageId, element = null }) {
    const projetId = projetIdCourant();
    const edition = !!element;
    $('#dialogElementTitre').textContent = edition ? 'Modifier l\'élément' : 'Nouvel élément';
    $('#dialogElementValider').textContent = edition ? 'Enregistrer' : 'Ajouter l\'élément';
    $('#dialogElementProjetId').value = projetId;
    $('#dialogElementOuvrageId').value = ouvrageId;
    $('#dialogElementId').value = element?.id || '';
    $('#dialogElementNom').value = element?.nom || '';
    $('#dialogElementType').value = element?.type || 'surface';
    $('#dialogElementErreur').textContent = '';
    rendreChampsDimensions(element);
    ouvrirModale('dialogElement', null);
  }

  function rendreChampsDimensions(element = null) {
    const type = $('#dialogElementType').value;
    const conteneur = $('#dialogElementDimensions');
    const d = element?.dimensions || {};
    const champMesure = (cle, label, uDef = 'm') => {
      const m = d[cle] || {};
      const v = m.valeur !== undefined ? m.valeur : '';
      const u = m.unite || uDef;
      return `
        <div class="dim-field">
          <label class="field-label" for="dim-${cle}">${label}</label>
          <div class="dim-input-group">
            <input type="number" step="any" min="0" class="input input--numeric" id="dim-${cle}" data-dim="${cle}" value="${v}" required>
            <select class="select" data-dim-unit="${cle}">
              <option value="m"${u==='m'?' selected':''}>m</option>
              <option value="cm"${u==='cm'?' selected':''}>cm</option>
              <option value="mm"${u==='mm'?' selected':''}>mm</option>
            </select>
          </div>
        </div>`;
    };
    let html = '';
    switch (type) {
      case 'longueur':  html = champMesure('longueur', 'Longueur'); break;
      case 'surface':   html = champMesure('longueur','Longueur') + champMesure('largeur','Largeur'); break;
      case 'volume':    html = champMesure('longueur','Longueur') + champMesure('largeur','Largeur') + champMesure('hauteur','Hauteur'); break;
      case 'perimetre': html = champMesure('longueur','Longueur') + champMesure('largeur','Largeur'); break;
      case 'quantite':
        html = `<div class="dim-field">
          <label class="field-label" for="dim-nombre">Nombre d'unités</label>
          <div class="dim-input-group">
            <input type="number" step="1" min="0" class="input input--numeric" id="dim-nombre" data-dim="nombre" value="${d.nombre !== undefined ? d.nombre : ''}" required>
            <span class="dim-unit-fixed">u</span>
          </div></div>`;
        break;
    }
    html += `<div class="apercu-calcul" id="dialogElementApercu"></div>`;
    conteneur.innerHTML = html;
    conteneur.querySelectorAll('input, select').forEach((el) => {
      el.addEventListener('input', majApercuCalcul);
      el.addEventListener('change', majApercuCalcul);
    });
    majApercuCalcul();
  }

  function lireDimensionsDepuisFormulaire(type) {
    const dims = {};
    const c = $('#dialogElementDimensions');
    if (type === 'quantite') {
      dims.nombre = parseFloat(c.querySelector('[data-dim="nombre"]').value);
    } else {
      c.querySelectorAll('[data-dim]').forEach((input) => {
        const cle = input.dataset.dim;
        const unite = c.querySelector(`[data-dim-unit="${cle}"]`)?.value || 'm';
        dims[cle] = { valeur: parseFloat(input.value), unite };
      });
    }
    return dims;
  }

  function majApercuCalcul() {
    const type = $('#dialogElementType').value;
    const apercu = $('#dialogElementApercu');
    if (!apercu) return;
    try {
      const dims = lireDimensionsDepuisFormulaire(type);
      const q = P.quantiteElement({ type, dimensions: dims });
      if (!isFinite(q.valeur) || q.valeur <= 0) {
        apercu.innerHTML = `<span class="apercu-calcul__label">Quantité :</span> <span class="text-subtle">—</span>`;
      } else {
        apercu.innerHTML = `<span class="apercu-calcul__label">Quantité calculée :</span> <strong>${C.formaterNombre(q.valeur, 2)}</strong> ${esc(q.unite)}`;
      }
    } catch (e) {
      apercu.innerHTML = `<span class="apercu-calcul__label text-muted">Quantité : —</span>`;
    }
  }

  function validerElementForm(e) {
    e.preventDefault();
    const projetId = $('#dialogElementProjetId').value;
    const ouvrageId = $('#dialogElementOuvrageId').value;
    const elementId = $('#dialogElementId').value;
    const nom = $('#dialogElementNom').value.trim();
    const type = $('#dialogElementType').value;
    const err = $('#dialogElementErreur');
    if (!nom) { err.textContent = 'Le nom est obligatoire.'; return; }
    try {
      const dimensions = lireDimensionsDepuisFormulaire(type);
      if (elementId) {
        const el = S.obtenirElement(projetId, ouvrageId, elementId);
        if (!el) throw new Error('Élément introuvable.');
        el.nom = nom; el.type = type; el.dimensions = dimensions;
        S.mettreAJourElement(projetId, ouvrageId, el);
        toast('Élément modifié.', 'success');
      } else {
        S.creerElement(projetId, ouvrageId, { nom, type, dimensions });
        toast(`Élément "${nom}" ajouté.`, 'success');
      }
      fermerModale($('#dialogElement'));
      rafraichirVueCourante();
    } catch (ex) { err.textContent = ex.message; }
  }

  function actionSupprimerElement(ouvrageId, elementId, d) {
    const projetId = projetIdCourant();
    const el = S.obtenirElement(projetId, ouvrageId, elementId);
    if (!el) { toast('Élément introuvable.', 'error'); return; }
    $('#dialogSupprimerElementNom').textContent = el.nom;
    $('#dialogSupprimerElementProjetId').value = projetId;
    $('#dialogSupprimerElementOuvrageId').value = ouvrageId;
    $('#dialogSupprimerElementId').value = elementId;
    ouvrirModale('dialogSupprimerElement', d);
  }
  function validerSuppressionElement() {
    try {
      S.supprimerElement($('#dialogSupprimerElementProjetId').value, $('#dialogSupprimerElementOuvrageId').value, $('#dialogSupprimerElementId').value, { force: true });
      fermerModale($('#dialogSupprimerElement'));
      toast('Élément supprimé.', 'success');
      rafraichirVueCourante();
    } catch (ex) { toast(ex.message, 'error'); }
  }

  // =======================================================================
  // ACTIONS : MATÉRIAUX (v1.2 — nouveau)
  // =======================================================================

  // Contexte courant quand on manipule des matériaux dans la modale panneau.
  // Il reste défini tant qu'on manipule un élément donné, ce qui permet au
  // listener `close` sur les sous-modales de ré-ouvrir le panneau parent
  // quand l'utilisateur annule (ESC, backdrop, bouton Annuler).
  let contexteMateriaux = { projetId: null, ouvrageId: null, elementId: null };

  function actionMateriauxElement(ouvrageId, elementId, d) {
    const projetId = projetIdCourant();
    const el = S.obtenirElement(projetId, ouvrageId, elementId);
    if (!el) { toast('Élément introuvable.', 'error'); return; }
    contexteMateriaux = { projetId, ouvrageId, elementId };
    rendreModaleMateriaux();
    ouvrirModale('dialogMateriaux', d);
  }

  function rendreModaleMateriaux() {
    const { projetId, ouvrageId, elementId } = contexteMateriaux;
    const el = S.obtenirElement(projetId, ouvrageId, elementId);
    if (!el) return;
    const qEl = P.quantiteElement(el);

    $('#dialogMateriauxTitre').textContent = `Matériaux : ${el.nom}`;
    $('#dialogMateriauxSousTitre').innerHTML =
      `Élément <span class="chip chip--${el.type}">${esc(P.libelleType(el.type))}</span> · quantité de référence : <strong>${C.formaterNombre(qEl.valeur, 2)} ${esc(qEl.unite)}</strong>`;

    const materiaux = el.materiaux || [];
    const tbody = $('#dialogMateriauxBody');
    const totalFooter = $('#dialogMateriauxTotal');

    if (materiaux.length === 0) {
      tbody.innerHTML = `
        <tr class="empty-row"><td colspan="8">
          <div class="empty-state empty-state--inline">
            <p class="empty-state__hint">Aucun matériau associé à cet élément.</p>
          </div>
        </td></tr>`;
      totalFooter.textContent = '—';
      return;
    }

    let totalHT = 0;
    tbody.innerHTML = materiaux.map((m) => {
      const r = P.calculerMateriau(qEl.valeur, m);
      totalHT += r.montantHT;
      const uLbl = P.libelleUniteMateriau(m.unite);
      return `
        <tr>
          <td class="cell-primary">${esc(m.nom)}${m.catalogueId ? ' <span class="chip chip--small">catalogue</span>' : ''}</td>
          <td>${esc(uLbl)}</td>
          <td class="num">${C.formaterNombre(m.consommation, 3)}</td>
          <td class="num">${C.formaterNombre(r.quantiteBase, 2)} ${esc(uLbl)}</td>
          <td class="num">${C.formaterNombre(m.pourcentagePertes, 1)} %</td>
          <td class="num"><strong>${C.formaterNombre(r.quantiteCommande, 2)}</strong> ${esc(uLbl)}</td>
          <td class="num">${C.formaterEuros(m.prixUnitaire)}<span class="text-subtle"> / ${esc(uLbl)}</span></td>
          <td class="num"><strong>${C.formaterEuros(r.montantHT)}</strong></td>
          <td class="actions">
            <div class="action-group">
              <button class="btn btn--icon" data-action="modifier-materiau" data-id="${esc(m.id)}" title="Modifier"><svg viewBox="0 0 20 20" width="14" height="14"><path d="M3 15 L3 17 L5 17 L15 7 L13 5 Z M12 6 L14 8" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg></button>
              <button class="btn btn--icon btn--icon-danger" data-action="supprimer-materiau" data-id="${esc(m.id)}" title="Supprimer"><svg viewBox="0 0 20 20" width="14" height="14"><path d="M5 6 H15 M8 6 V4 H12 V6 M6 6 L7 16 H13 L14 6" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg></button>
            </div>
          </td>
        </tr>`;
    }).join('');
    totalFooter.innerHTML = `<strong>${C.formaterEuros(totalHT)}</strong>`;
  }

  function actionNouveauMateriau() { ouvrirDialogMateriau({}); }
  function actionModifierMateriau(materiauId) {
    const { projetId, ouvrageId, elementId } = contexteMateriaux;
    const m = S.obtenirMateriau(projetId, ouvrageId, elementId, materiauId);
    if (!m) { toast('Matériau introuvable.', 'error'); return; }
    ouvrirDialogMateriau({ materiau: m });
  }

  function ouvrirDialogMateriau({ materiau = null }) {
    const edition = !!materiau;
    $('#dialogMateriauTitre').textContent = edition ? 'Modifier le matériau' : 'Ajouter un matériau';
    $('#dialogMateriauValider').textContent = edition ? 'Enregistrer' : 'Ajouter';
    $('#dialogMateriauId').value = materiau?.id || '';
    $('#dialogMateriauNom').value = materiau?.nom || '';
    $('#dialogMateriauUnite').value = materiau?.unite || 'u';
    $('#dialogMateriauConsommation').value = materiau?.consommation !== undefined ? materiau.consommation : 1;
    $('#dialogMateriauPertes').value = materiau?.pourcentagePertes !== undefined ? materiau.pourcentagePertes : 0;
    $('#dialogMateriauPrix').value = materiau?.prixUnitaire !== undefined ? materiau.prixUnitaire : '';
    $('#dialogMateriauCatalogueId').value = materiau?.catalogueId || '';
    $('#dialogMateriauErreur').textContent = '';

    // Remplir le picker catalogue
    const picker = $('#dialogMateriauCataloguePicker');
    const items = S.listerCatalogue().slice().sort((a, b) => (a.nom || '').localeCompare(b.nom || '', 'fr'));
    picker.innerHTML = '<option value="">— Choisir dans le catalogue —</option>' +
      items.map((i) => `<option value="${esc(i.id)}">${esc(i.nom)} (${esc(P.libelleUniteMateriau(i.unite))}, ${C.formaterEuros(i.prixUnitaire)})</option>`).join('');
    picker.value = materiau?.catalogueId || '';

    majApercuMateriau();
    // On ferme le panneau parent le temps d'afficher cette sous-modale.
    // Le listener `close` sur dialogMateriau le rouvrira automatiquement
    // au retour (que l'utilisateur ait validé, annulé ou appuyé sur ESC).
    const panneau = $('#dialogMateriaux');
    if (panneau.open) panneau.close();
    ouvrirModale('dialogMateriau', null);
  }

  function auChangementCatalogue() {
    const id = $('#dialogMateriauCataloguePicker').value;
    if (!id) return;
    const it = S.obtenirCatalogueItem(id);
    if (!it) return;
    $('#dialogMateriauNom').value = it.nom;
    $('#dialogMateriauUnite').value = it.unite;
    $('#dialogMateriauPrix').value = it.prixUnitaire;
    if (it.consommationDefaut !== undefined) $('#dialogMateriauConsommation').value = it.consommationDefaut;
    if (it.pourcentagePertesDefaut !== undefined) $('#dialogMateriauPertes').value = it.pourcentagePertesDefaut;
    $('#dialogMateriauCatalogueId').value = it.id;
    majApercuMateriau();
  }

  function majApercuMateriau() {
    const apercu = $('#dialogMateriauApercu');
    if (!apercu) return;
    const { projetId, ouvrageId, elementId } = contexteMateriaux;
    const el = S.obtenirElement(projetId, ouvrageId, elementId);
    if (!el) { apercu.textContent = ''; return; }
    const qEl = P.quantiteElement(el).valeur;
    const conso = parseFloat($('#dialogMateriauConsommation').value) || 0;
    const pertes = parseFloat($('#dialogMateriauPertes').value) || 0;
    const prix = parseFloat($('#dialogMateriauPrix').value) || 0;
    const unite = $('#dialogMateriauUnite').value;
    const r = P.calculerMateriau(qEl, { consommation: conso, pourcentagePertes: pertes, prixUnitaire: prix });
    const uLbl = P.libelleUniteMateriau(unite);
    apercu.innerHTML = `
      <div class="apercu-calcul__grille">
        <div><span class="apercu-calcul__label">Quantité de base :</span> <strong>${C.formaterNombre(r.quantiteBase, 2)}</strong> ${esc(uLbl)}</div>
        <div><span class="apercu-calcul__label">Avec pertes :</span> <strong>${C.formaterNombre(r.quantiteCommande, 2)}</strong> ${esc(uLbl)}</div>
        <div><span class="apercu-calcul__label">Total HT :</span> <strong>${C.formaterEuros(r.montantHT)}</strong></div>
      </div>`;
  }

  function validerMateriauForm(e) {
    e.preventDefault();
    const { projetId, ouvrageId, elementId } = contexteMateriaux;
    const id = $('#dialogMateriauId').value;
    const donnees = {
      nom: $('#dialogMateriauNom').value.trim(),
      unite: $('#dialogMateriauUnite').value,
      consommation: parseFloat($('#dialogMateriauConsommation').value),
      pourcentagePertes: parseFloat($('#dialogMateriauPertes').value),
      prixUnitaire: parseFloat($('#dialogMateriauPrix').value),
      catalogueId: $('#dialogMateriauCatalogueId').value || undefined,
    };
    const err = $('#dialogMateriauErreur');
    try {
      if (id) {
        const existant = S.obtenirMateriau(projetId, ouvrageId, elementId, id);
        if (!existant) throw new Error('Matériau introuvable.');
        Object.assign(existant, donnees); existant.id = id;
        if (!donnees.catalogueId) delete existant.catalogueId;
        S.mettreAJourMateriau(projetId, ouvrageId, elementId, existant);
        toast('Matériau modifié.', 'success');
      } else {
        S.creerMateriau(projetId, ouvrageId, elementId, donnees);
        toast('Matériau ajouté.', 'success');
      }
      fermerModale($('#dialogMateriau'));
      // Le listener `close` sur dialogMateriau se chargera de rouvrir le
      // panneau parent — on évite d'empiler les showModal.
      rafraichirVueCourante();
    } catch (ex) { err.textContent = ex.message; }
  }

  function actionSupprimerMateriau(materiauId) {
    const { projetId, ouvrageId, elementId } = contexteMateriaux;
    const m = S.obtenirMateriau(projetId, ouvrageId, elementId, materiauId);
    if (!m) { toast('Matériau introuvable.', 'error'); return; }
    $('#dialogSupprimerMateriauNom').textContent = m.nom;
    $('#dialogSupprimerMateriauId').value = materiauId;
    // On ferme temporairement le panneau pour passer au-dessus
    $('#dialogMateriaux').close();
    ouvrirModale('dialogSupprimerMateriau', null);
  }
  function validerSuppressionMateriau() {
    const { projetId, ouvrageId, elementId } = contexteMateriaux;
    try {
      S.supprimerMateriau(projetId, ouvrageId, elementId, $('#dialogSupprimerMateriauId').value, { force: true });
      fermerModale($('#dialogSupprimerMateriau'));
      toast('Matériau supprimé.', 'success');
      // Le listener `close` rouvrira le panneau parent avec la liste à jour.
      rafraichirVueCourante();
    } catch (ex) { toast(ex.message, 'error'); }
  }

  // =======================================================================
  // ACTIONS : CATALOGUE (v1.2 — nouveau)
  // =======================================================================

  function actionNouveauCatalogueItem(d) {
    ouvrirDialogCatalogueItem({ item: null, declencheur: d });
  }
  function actionModifierCatalogueItem(id, d) {
    const it = S.obtenirCatalogueItem(id);
    if (!it) { toast('Item introuvable.', 'error'); return; }
    ouvrirDialogCatalogueItem({ item: it, declencheur: d });
  }
  function ouvrirDialogCatalogueItem({ item = null, declencheur = null }) {
    const edition = !!item;
    $('#dialogCatalogueTitre').textContent = edition ? 'Modifier un matériau du catalogue' : 'Nouveau matériau du catalogue';
    $('#dialogCatalogueValider').textContent = edition ? 'Enregistrer' : 'Ajouter';
    $('#dialogCatalogueId').value = item?.id || '';
    $('#dialogCatalogueNom').value = item?.nom || '';
    $('#dialogCatalogueCategorie').value = item?.categorie || '';
    $('#dialogCatalogueUnite').value = item?.unite || 'u';
    $('#dialogCatalogueConsoDefaut').value = item?.consommationDefaut !== undefined ? item.consommationDefaut : '';
    $('#dialogCataloguePertesDefaut').value = item?.pourcentagePertesDefaut !== undefined ? item.pourcentagePertesDefaut : '';
    $('#dialogCataloguePrix').value = item?.prixUnitaire !== undefined ? item.prixUnitaire : '';
    $('#dialogCatalogueErreur').textContent = '';
    ouvrirModale('dialogCatalogue', declencheur);
  }
  function validerCatalogueForm(e) {
    e.preventDefault();
    const id = $('#dialogCatalogueId').value;
    const donnees = {
      nom: $('#dialogCatalogueNom').value.trim(),
      categorie: $('#dialogCatalogueCategorie').value.trim(),
      unite: $('#dialogCatalogueUnite').value,
      prixUnitaire: parseFloat($('#dialogCataloguePrix').value),
    };
    const vConso = $('#dialogCatalogueConsoDefaut').value;
    const vPertes = $('#dialogCataloguePertesDefaut').value;
    if (vConso !== '') donnees.consommationDefaut = parseFloat(vConso);
    if (vPertes !== '') donnees.pourcentagePertesDefaut = parseFloat(vPertes);
    const err = $('#dialogCatalogueErreur');
    try {
      if (id) {
        const it = S.obtenirCatalogueItem(id);
        if (!it) throw new Error('Item introuvable.');
        const nouvel = { ...it, ...donnees };
        if (donnees.consommationDefaut === undefined) delete nouvel.consommationDefaut;
        if (donnees.pourcentagePertesDefaut === undefined) delete nouvel.pourcentagePertesDefaut;
        if (!donnees.categorie) delete nouvel.categorie;
        S.mettreAJourCatalogueItem(nouvel);
        toast('Matériau mis à jour.', 'success');
      } else {
        S.creerCatalogueItem(donnees);
        toast('Matériau ajouté au catalogue.', 'success');
      }
      fermerModale($('#dialogCatalogue'));
      rafraichirVueCourante();
    } catch (ex) { err.textContent = ex.message; }
  }
  function actionSupprimerCatalogueItem(id, d) {
    const it = S.obtenirCatalogueItem(id);
    if (!it) { toast('Item introuvable.', 'error'); return; }
    $('#dialogSupprimerCatalogueNom').textContent = it.nom;
    $('#dialogSupprimerCatalogueId').value = id;
    ouvrirModale('dialogSupprimerCatalogue', d);
  }
  function validerSuppressionCatalogue() {
    try {
      S.supprimerCatalogueItem($('#dialogSupprimerCatalogueId').value, { force: true });
      fermerModale($('#dialogSupprimerCatalogue'));
      toast('Matériau retiré du catalogue.', 'success');
      rafraichirVueCourante();
    } catch (ex) { toast(ex.message, 'error'); }
  }

  // =======================================================================
  // IMPORT JSON
  // =======================================================================

  function actionImporter(d) {
    $('#dialogImporterFichier').value = '';
    $('#dialogImporterErreur').textContent = '';
    $('#dialogImporterApercu').textContent = '';
    $('#dialogImporterValider').disabled = true;
    ouvrirModale('dialogImporter', d);
  }

  function apercuFichierImport() {
    const f = $('#dialogImporterFichier').files[0];
    const ap = $('#dialogImporterApercu'); const err = $('#dialogImporterErreur'); const v = $('#dialogImporterValider');
    err.textContent = ''; ap.textContent = ''; v.disabled = true;
    if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      try {
        let o = JSON.parse(r.result); o = S.migrerStore(o); S.validerStore(o);
        const nbCat = (o.catalogue || []).length;
        ap.innerHTML = `
          <div class="apercu">
            <div><b>Version :</b> ${esc(o.version)}</div>
            <div><b>Projets :</b> ${o.projets.length}${nbCat ? ` · <b>Items catalogue :</b> ${nbCat}` : ''}</div>
            <ul class="apercu__liste">
              ${o.projets.slice(0, 10).map((p) => {
                const nbO = p.ouvrages?.length || 0;
                const nbE = (p.ouvrages || []).reduce((n, o2) => n + (o2.elements?.length || 0), 0);
                return `<li>${esc(p.nom)} — ${nbO} ouvrage${nbO > 1 ? 's' : ''}, ${nbE} élément${nbE > 1 ? 's' : ''}</li>`;
              }).join('')}
              ${o.projets.length > 10 ? `<li>… et ${o.projets.length - 10} autre(s)</li>` : ''}
            </ul>
          </div>`;
        v.disabled = false;
      } catch (ex) { err.textContent = ex.message; }
    };
    r.onerror = () => { err.textContent = 'Impossible de lire le fichier.'; };
    r.readAsText(f);
  }

  function validerImport() {
    const f = $('#dialogImporterFichier').files[0];
    const mode = $('#dialogImporterMode').value;
    const err = $('#dialogImporterErreur');
    if (!f) { err.textContent = 'Sélectionner un fichier JSON.'; return; }
    const r = new FileReader();
    r.onload = () => {
      try {
        if (mode === 'ecraser') {
          fermerModale($('#dialogImporter'));
          if (!confirm('ATTENTION : cette action va remplacer TOUS vos projets existants. Continuer ?')) return;
          const res = S.importerJSON(r.result, { mode: 'ecraser', force: true });
          toast(`${res.projetsImportes} projet(s) importé(s) (store écrasé).`, 'success');
        } else {
          const res = S.importerJSON(r.result, { mode, force: true });
          fermerModale($('#dialogImporter'));
          toast(`${res.projetsImportes} projet(s) importé(s).`, 'success');
        }
        rafraichirVueCourante();
      } catch (ex) { err.textContent = ex.message; }
    };
    r.readAsText(f);
  }

  // =======================================================================
  // UTILITAIRES
  // =======================================================================

  function declencherTelechargement(nom, contenu, mime) {
    const blob = new Blob([contenu], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = nom;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  function slugifier(nom) {
    return (nom || 'projet').toLowerCase()
      .normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'projet';
  }

  // =======================================================================
  // WIRING GLOBAL
  // =======================================================================

  function initEvenements() {
    document.body.addEventListener('click', (e) => {
      const noClick = e.target.closest('[data-no-click]');
      const action = e.target.closest('[data-action]');
      if (!action) return;
      if (noClick && action.dataset.action === 'ouvrir-projet') return;
      const id = action.dataset.id;
      const nom = action.dataset.action;
      switch (nom) {
        case 'nouveau-projet':           actionNouveauProjet(action); break;
        case 'importer':                 actionImporter(action); break;
        case 'renommer':                 actionRenommer(id, action); break;
        case 'supprimer':                actionSupprimer(id, action); break;
        case 'exporter':                 actionExporter(id); break;
        case 'ouvrir-projet':            actionOuvrirProjet(id); break;
        case 'export-csv':               actionExporterCSV(id); break;
        case 'rapport-pdf':              actionRapportPDF(id); break;
        case 'nouvel-ouvrage':           actionNouvelOuvrage(action.dataset.projetId, action); break;
        case 'modifier-ouvrage':         actionModifierOuvrage(id, action); break;
        case 'supprimer-ouvrage':        actionSupprimerOuvrage(id, action); break;
        case 'toggle-ouvrage':           toggleOuvrage(id); break;
        case 'nouvel-element':           actionNouvelElement(action.dataset.ouvrageId, action); break;
        case 'modifier-element':         actionModifierElement(action.dataset.ouvrageId, id, action); break;
        case 'supprimer-element':        actionSupprimerElement(action.dataset.ouvrageId, id, action); break;
        case 'materiaux-element':        actionMateriauxElement(action.dataset.ouvrageId, id, action); break;
        case 'nouveau-materiau':         actionNouveauMateriau(); break;
        case 'modifier-materiau':        actionModifierMateriau(id); break;
        case 'supprimer-materiau':       actionSupprimerMateriau(id); break;
        case 'nouveau-catalogue-item':   actionNouveauCatalogueItem(action); break;
        case 'modifier-catalogue-item':  actionModifierCatalogueItem(id, action); break;
        case 'supprimer-catalogue-item': actionSupprimerCatalogueItem(id, action); break;
      }
    });

    document.body.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const t = e.target.closest('.row-clickable');
      if (!t) return;
      e.preventDefault();
      actionOuvrirProjet(t.dataset.id);
    });

    $('#dialogCreerForm').addEventListener('submit', validerCreation);
    $('#dialogRenommerForm').addEventListener('submit', validerRenommage);
    $('#dialogSupprimerValider').addEventListener('click', validerSuppression);
    $('#dialogOuvrageForm').addEventListener('submit', validerOuvrageForm);
    $('#dialogSupprimerOuvrageValider').addEventListener('click', validerSuppressionOuvrage);
    $('#dialogElementForm').addEventListener('submit', validerElementForm);
    $('#dialogElementType').addEventListener('change', () => rendreChampsDimensions());
    $('#dialogSupprimerElementValider').addEventListener('click', validerSuppressionElement);
    $('#dialogImporterFichier').addEventListener('change', apercuFichierImport);
    $('#dialogImporterValider').addEventListener('click', validerImport);

    // v1.2
    $('#dialogMateriauForm').addEventListener('submit', validerMateriauForm);
    $('#dialogMateriauCataloguePicker').addEventListener('change', auChangementCatalogue);
    ['dialogMateriauConsommation','dialogMateriauPertes','dialogMateriauPrix','dialogMateriauUnite'].forEach((id) => {
      $('#' + id).addEventListener('input', majApercuMateriau);
      $('#' + id).addEventListener('change', majApercuMateriau);
    });
    $('#dialogSupprimerMateriauValider').addEventListener('click', validerSuppressionMateriau);

    // Quand une sous-modale matériau se ferme (validation, annulation, ESC ou
    // backdrop), on rouvre automatiquement le panneau parent avec la liste à
    // jour — sauf si l'utilisateur a navigué entre-temps.
    ['#dialogMateriau', '#dialogSupprimerMateriau'].forEach((sel) => {
      $(sel).addEventListener('close', () => {
        if (contexteMateriaux.elementId && !$('#dialogMateriaux').open && vueCourante() === 'projet') {
          const el = S.obtenirElement(contexteMateriaux.projetId, contexteMateriaux.ouvrageId, contexteMateriaux.elementId);
          if (el) { rendreModaleMateriaux(); $('#dialogMateriaux').showModal(); }
          else contexteMateriaux = { projetId: null, ouvrageId: null, elementId: null };
        }
      });
    });
    // Reset du contexte quand le panneau lui-même est fermé par l'utilisateur,
    // pour qu'une ouverture ultérieure parte d'un état propre.
    $('#dialogMateriaux').addEventListener('close', () => {
      // Petit délai pour laisser passer d'éventuels showModal consécutifs.
      setTimeout(() => {
        if (!$('#dialogMateriaux').open && !$('#dialogMateriau').open && !$('#dialogSupprimerMateriau').open) {
          contexteMateriaux = { projetId: null, ouvrageId: null, elementId: null };
        }
      }, 0);
    });
    $('#dialogCatalogueForm').addEventListener('submit', validerCatalogueForm);
    $('#dialogSupprimerCatalogueValider').addEventListener('click', validerSuppressionCatalogue);

    const recherche = $('#rechercheProjets');
    if (recherche) recherche.addEventListener('input', (e) => { filtreCourant = e.target.value; rendreVueProjets(); });

    window.addEventListener('hashchange', naviguer);
  }

  document.addEventListener('DOMContentLoaded', () => {
    initThemeToggle();
    initDialogs();
    initEvenements();
    naviguer();
  });

  window.BatiCalc = window.BatiCalc || {};
  window.BatiCalc.ui = { rafraichirVueCourante, toast };
})();
