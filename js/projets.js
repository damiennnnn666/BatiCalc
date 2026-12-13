/**
 * BatiCalc - Module projets (couche métier) v1.2
 * ==============================================
 *
 * Évolution v1.1 → v1.2 :
 *   - Prise en compte du champ CONSOMMATION pour les matériaux :
 *       quantité de base = quantité élément × consommation
 *   - Nouveau helper `calculerMateriau(qElement, materiau)` qui renvoie
 *     le détail {quantiteBase, quantiteCommande, montantHT} pour affichage.
 *   - Libellés d'unités matériau exposés pour l'UI.
 *
 * Fonctions 100% pures : testables sans DOM ni LocalStorage.
 */

(function () {
  'use strict';

  const C = window.BatiCalc.calculs;

  // =======================================================================
  // CONSTANTES D'AFFICHAGE
  // =======================================================================

  const LIBELLES_UNITE_MATERIAU = {
    m:   'm',
    ml:  'ml',
    m2:  'm²',
    m3:  'm³',
    u:   'u',
    kg:  'kg',
    sac: 'sac',
    l:   'l',
  };

  function libelleUniteMateriau(u) { return LIBELLES_UNITE_MATERIAU[u] || u || ''; }

  // =======================================================================
  // CALCULS PAR ÉLÉMENT
  // =======================================================================

  function quantiteElement(element) {
    if (!element || !element.dimensions) return { valeur: 0, unite: '' };
    const d = element.dimensions;
    switch (element.type) {
      case 'longueur':  return { valeur: C.longueur(d.longueur), unite: 'm' };
      case 'surface':   return { valeur: C.surface(d.longueur, d.largeur), unite: 'm²' };
      case 'volume':    return { valeur: C.volume(d.longueur, d.largeur, d.hauteur), unite: 'm³' };
      case 'perimetre': return { valeur: C.perimetreRectangle(d.longueur, d.largeur), unite: 'm' };
      case 'quantite':  return { valeur: Number(d.nombre) || 0, unite: 'u' };
      default: return { valeur: 0, unite: '' };
    }
  }

  function libelleType(type) {
    return ({ longueur:'Longueur', surface:'Surface', volume:'Volume', perimetre:'Périmètre', quantite:'Quantité' })[type] || type;
  }

  /**
   * Calcul détaillé d'un matériau pour un élément donné.
   * Formules :
   *   quantité de base = qElement × consommation
   *   quantité avec pertes = qBase × (1 + pertes/100)
   *   total HT = qAvecPertes × prixUnitaire
   *
   * Aucun arrondi en interne : les décimales sont conservées intégralement.
   * L'arrondi n'intervient qu'à l'affichage via calculs.js:formaterNombre().
   *
   * @returns {{quantiteBase, quantiteCommande, montantHT}}
   */
  function calculerMateriau(qElement, materiau) {
    if (!materiau) return { quantiteBase: 0, quantiteCommande: 0, montantHT: 0 };
    const q = Number(qElement) || 0;
    const conso = Number(materiau.consommation);
    if (!isFinite(conso) || conso < 0) return { quantiteBase: 0, quantiteCommande: 0, montantHT: 0 };
    const quantiteBase = q * conso;
    const quantiteCommande = C.appliquerPertes(quantiteBase, Number(materiau.pourcentagePertes) || 0);
    const montantHT = C.coutTotal(quantiteCommande, Number(materiau.prixUnitaire) || 0);
    return { quantiteBase, quantiteCommande, montantHT };
  }

  /** Montant HT total d'un élément (somme de tous ses matériaux). */
  function montantElement(element) {
    if (!Array.isArray(element?.materiaux) || element.materiaux.length === 0) return 0;
    const q = quantiteElement(element).valeur;
    return element.materiaux.reduce((total, m) => total + calculerMateriau(q, m).montantHT, 0);
  }

  // =======================================================================
  // AGRÉGATS
  // =======================================================================

  function calculerStatsOuvrage(ouvrage) {
    const s = { nbElements: 0, volume: 0, surface: 0, longueur: 0, quantite: 0, nbMateriaux: 0, montantHT: 0 };
    if (!ouvrage || !Array.isArray(ouvrage.elements)) return s;
    s.nbElements = ouvrage.elements.length;
    ouvrage.elements.forEach((el) => {
      const q = quantiteElement(el).valeur;
      if (el.type === 'volume')    s.volume   += q;
      else if (el.type === 'surface')   s.surface  += q;
      else if (el.type === 'longueur' || el.type === 'perimetre') s.longueur += q;
      else if (el.type === 'quantite')  s.quantite += q;
      s.nbMateriaux += (el.materiaux || []).length;
      s.montantHT += montantElement(el);
    });
    return s;
  }

  function calculerStatsProjet(projet) {
    const s = { nbOuvrages: 0, nbElements: 0, volume: 0, surface: 0, longueur: 0, quantite: 0, nbMateriaux: 0, montantHT: 0 };
    if (!projet || !Array.isArray(projet.ouvrages)) return s;
    s.nbOuvrages = projet.ouvrages.length;
    projet.ouvrages.forEach((ouv) => {
      const so = calculerStatsOuvrage(ouv);
      s.nbElements += so.nbElements;
      s.volume     += so.volume;
      s.surface    += so.surface;
      s.longueur   += so.longueur;
      s.quantite   += so.quantite;
      s.nbMateriaux += so.nbMateriaux;
      s.montantHT  += so.montantHT;
    });
    return s;
  }

  function calculerStatsGlobales(projets) {
    const g = { nbProjets: 0, nbOuvrages: 0, nbElements: 0, volume: 0, surface: 0, longueur: 0, quantite: 0, nbMateriaux: 0, montantHT: 0 };
    if (!Array.isArray(projets)) return g;
    g.nbProjets = projets.length;
    projets.forEach((p) => {
      const s = calculerStatsProjet(p);
      g.nbOuvrages  += s.nbOuvrages;
      g.nbElements  += s.nbElements;
      g.volume      += s.volume;
      g.surface     += s.surface;
      g.longueur    += s.longueur;
      g.quantite    += s.quantite;
      g.nbMateriaux += s.nbMateriaux;
      g.montantHT   += s.montantHT;
    });
    return g;
  }

  // =======================================================================
  // TRI / FILTRE / FORMATAGE
  // =======================================================================

  function trierParDateMaj(projets) {
    return [...projets].sort((a, b) => {
      const da = new Date(a.updatedAt || a.createdAt || 0).getTime();
      const db = new Date(b.updatedAt || b.createdAt || 0).getTime();
      return db - da;
    });
  }

  function filtrerParNom(projets, terme) {
    if (!terme || typeof terme !== 'string') return projets;
    const t = terme.trim().toLowerCase();
    if (!t) return projets;
    return projets.filter((p) => (p.nom || '').toLowerCase().includes(t));
  }

  function dateRelative(iso) {
    if (!iso) return '—';
    const t = new Date(iso).getTime();
    if (isNaN(t)) return '—';
    const diffSec = Math.max(0, Math.round((Date.now() - t) / 1000));
    if (diffSec < 60) return 'à l\'instant';
    const diffMin = Math.round(diffSec / 60);
    if (diffMin < 60) return `il y a ${diffMin} min`;
    const diffH = Math.round(diffMin / 60);
    if (diffH < 24) return `il y a ${diffH} h`;
    const diffJ = Math.round(diffH / 24);
    if (diffJ < 7) return `il y a ${diffJ} j`;
    return new Date(iso).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });
  }

  function dateCourte(iso) {
    if (!iso) return '—';
    const t = new Date(iso);
    if (isNaN(t.getTime())) return '—';
    return t.toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' });
  }

  // =======================================================================
  // EXPORT
  // =======================================================================

  window.BatiCalc = window.BatiCalc || {};
  window.BatiCalc.projets = {
    LIBELLES_UNITE_MATERIAU, libelleUniteMateriau,
    quantiteElement, libelleType,
    calculerMateriau, montantElement,
    calculerStatsOuvrage, calculerStatsProjet, calculerStatsGlobales,
    trierParDateMaj, filtrerParNom,
    dateRelative, dateCourte,
  };
})();
