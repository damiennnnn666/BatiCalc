/**
 * BatiCalc - Module de stockage (v1.2)
 * ====================================
 *
 * Évolutions v1.1 → v1.2 :
 *   - Les matériaux portent désormais :
 *       - unite          (ex. m², ml, kg, sac, u…)
 *       - consommation   (qté matériau par unité d'élément)
 *       - pourcentagePertes, prixUnitaire, nom (inchangés)
 *     Le champ v1.1 "uniteFacturation" est renommé "unite" et une
 *     consommation par défaut (1) est ajoutée — migration automatique.
 *   - Nouveau : catalogue de matériaux réutilisables, au niveau du store.
 *     Les prix du catalogue NE MODIFIENT PAS les matériaux déjà attribués
 *     aux éléments (copie au moment de l'ajout, pas de lien vivant).
 *
 * Schéma v1.2 :
 *   store = {
 *     version:"1.2", updatedAt,
 *     projets: [ projet = { id, nom, createdAt, updatedAt, ouvrages:[
 *       ouvrage = { id, nom, description, elements:[
 *         element = { id, nom, type, dimensions, materiaux:[
 *           materiau = { id, nom, unite, consommation, pourcentagePertes, prixUnitaire, catalogueId? }
 *         ]}
 *       ]}
 *     ]}],
 *     catalogue: [ catalogueItem = { id, nom, unite, categorie?, consommationDefaut?, pourcentagePertesDefaut?, prixUnitaire } ]
 *   }
 *
 * Note d'implémentation : le module est encapsulé dans une IIFE pour
 * isoler ses constantes top-level (UNITES_LONGUEUR, SCHEMA_VERSION, etc.)
 * du scope global du document. Sans cela, les constantes partagées avec
 * calculs.js provoqueraient une SyntaxError au chargement.
 */

(function () {
  'use strict';

// =========================================================================
// 0) CONSTANTES
// =========================================================================

const STORAGE_KEY = 'baticalc.v1';
const SCHEMA_VERSION = '1.2';
const VERSIONS_SUPPORTEES = ['1.0', '1.1', '1.2'];

const TYPES_ELEMENT = ['surface', 'volume', 'longueur', 'perimetre', 'quantite'];
const UNITES_LONGUEUR = ['m', 'cm', 'mm'];
const UNITES_MATERIAU = ['m', 'ml', 'm2', 'm3', 'u', 'kg', 'sac', 'l'];

// =========================================================================
// 1) UTILITAIRES
// =========================================================================

function genererId(prefixe = 'id') {
  const alea = Math.random().toString(36).slice(2, 10);
  const temps = Date.now().toString(36).slice(-4);
  return `${prefixe}_${temps}${alea}`;
}

function maintenantISO() { return new Date().toISOString(); }

function storeVide() {
  return { version: SCHEMA_VERSION, updatedAt: maintenantISO(), projets: [], catalogue: [] };
}

// =========================================================================
// 2) MIGRATION
// =========================================================================

/**
 * Migre un store en place vers la version courante.
 * Chaîne : v1.0 → v1.1 → v1.2
 * Jamais destructif : chaque étape conserve les données existantes.
 */
function migrerStore(data) {
  if (!data || typeof data !== 'object') return data;

  // v1.0 → v1.1 : projet.elements → projet.ouvrages[0] = "Général"
  if (data.version === '1.0') {
    data.projets = (data.projets || []).map((p) => {
      if (Array.isArray(p.ouvrages)) return p;
      const elements = Array.isArray(p.elements) ? p.elements : [];
      const migre = { ...p };
      delete migre.elements;
      migre.ouvrages = elements.length > 0
        ? [{ id: genererId('o'), nom: 'Général', description: 'Éléments repris depuis la version précédente.', elements }]
        : [];
      return migre;
    });
    data.version = '1.1';
  }

  // v1.1 → v1.2 : matériaux renommés + consommation par défaut + catalogue créé
  if (data.version === '1.1') {
    data.projets = (data.projets || []).map((projet) => {
      projet.ouvrages = (projet.ouvrages || []).map((ouv) => {
        ouv.elements = (ouv.elements || []).map((el) => {
          el.materiaux = (el.materiaux || []).map((m) => {
            const nouveau = { ...m };
            // Renommage uniteFacturation → unite
            if (nouveau.uniteFacturation !== undefined && nouveau.unite === undefined) {
              nouveau.unite = nouveau.uniteFacturation;
            }
            delete nouveau.uniteFacturation;
            // Consommation par défaut = 1 (comportement v1.1 : qté matériau = qté élément)
            if (nouveau.consommation === undefined) nouveau.consommation = 1;
            return nouveau;
          });
          return el;
        });
        return ouv;
      });
      return projet;
    });
    if (!Array.isArray(data.catalogue)) data.catalogue = [];
    data.version = '1.2';
  }

  // Normalisation : tout store même v1.2 doit avoir un catalogue tableau
  if (data.version === '1.2' && !Array.isArray(data.catalogue)) data.catalogue = [];

  return data;
}

// =========================================================================
// 3) VALIDATION
// =========================================================================

function validerMesure(m, nomChamp) {
  if (!m || typeof m !== 'object') throw new Error(`Champ "${nomChamp}" manquant ou invalide.`);
  if (typeof m.valeur !== 'number' || !isFinite(m.valeur) || m.valeur < 0) {
    throw new Error(`"${nomChamp}.valeur" doit être un nombre positif.`);
  }
  if (!UNITES_LONGUEUR.includes(m.unite)) {
    throw new Error(`"${nomChamp}.unite" invalide : "${m.unite}". Attendu : ${UNITES_LONGUEUR.join(', ')}.`);
  }
}

function validerMateriau(mat, idxMateriau, contexteElement) {
  const contexte = `${contexteElement}, matériau #${idxMateriau + 1}`;
  if (!mat || typeof mat !== 'object') throw new Error(`${contexte} : objet manquant.`);
  if (typeof mat.nom !== 'string' || !mat.nom.trim()) throw new Error(`${contexte} : "nom" requis.`);
  if (!UNITES_MATERIAU.includes(mat.unite)) {
    throw new Error(`${contexte} : "unite" invalide ("${mat.unite}"). Attendu : ${UNITES_MATERIAU.join(', ')}.`);
  }
  if (typeof mat.consommation !== 'number' || !isFinite(mat.consommation) || mat.consommation < 0) {
    throw new Error(`${contexte} : "consommation" doit être un nombre >= 0.`);
  }
  if (typeof mat.pourcentagePertes !== 'number' || !isFinite(mat.pourcentagePertes) || mat.pourcentagePertes < 0) {
    throw new Error(`${contexte} : "pourcentagePertes" doit être un nombre >= 0.`);
  }
  if (typeof mat.prixUnitaire !== 'number' || !isFinite(mat.prixUnitaire) || mat.prixUnitaire < 0) {
    throw new Error(`${contexte} : "prixUnitaire" doit être un nombre >= 0.`);
  }
}

function validerElement(el, idx, contexteOuvrage = '') {
  const contexte = `${contexteOuvrage ? contexteOuvrage + ', ' : ''}élément #${idx + 1}`;
  if (!el || typeof el !== 'object') throw new Error(`${contexte} : objet manquant.`);
  if (typeof el.nom !== 'string' || !el.nom.trim()) throw new Error(`${contexte} : "nom" requis.`);
  if (!TYPES_ELEMENT.includes(el.type)) {
    throw new Error(`${contexte} : type "${el.type}" invalide. Attendu : ${TYPES_ELEMENT.join(', ')}.`);
  }
  if (!el.dimensions || typeof el.dimensions !== 'object') throw new Error(`${contexte} : "dimensions" manquant.`);
  const d = el.dimensions;
  switch (el.type) {
    case 'longueur':
      validerMesure(d.longueur, `${contexte}.dimensions.longueur`);
      break;
    case 'surface':
    case 'perimetre':
      validerMesure(d.longueur, `${contexte}.dimensions.longueur`);
      validerMesure(d.largeur,  `${contexte}.dimensions.largeur`);
      break;
    case 'volume':
      validerMesure(d.longueur, `${contexte}.dimensions.longueur`);
      validerMesure(d.largeur,  `${contexte}.dimensions.largeur`);
      validerMesure(d.hauteur,  `${contexte}.dimensions.hauteur`);
      break;
    case 'quantite':
      if (typeof d.nombre !== 'number' || !isFinite(d.nombre) || d.nombre < 0) {
        throw new Error(`${contexte}.dimensions.nombre doit être un nombre positif.`);
      }
      break;
  }
  if (el.materiaux !== undefined) {
    if (!Array.isArray(el.materiaux)) throw new Error(`${contexte} : "materiaux" doit être un tableau.`);
    el.materiaux.forEach((m, i) => validerMateriau(m, i, contexte));
  }
}

function validerOuvrage(ouv, idx) {
  const contexte = `ouvrage #${idx + 1}`;
  if (!ouv || typeof ouv !== 'object') throw new Error(`${contexte} : objet manquant.`);
  if (typeof ouv.nom !== 'string' || !ouv.nom.trim()) throw new Error(`${contexte} : "nom" requis.`);
  if (ouv.description !== undefined && typeof ouv.description !== 'string') {
    throw new Error(`${contexte} : "description" doit être une chaîne.`);
  }
  if (!Array.isArray(ouv.elements)) throw new Error(`${contexte} : "elements" doit être un tableau.`);
  ouv.elements.forEach((el, i) => validerElement(el, i, contexte));
}

function validerProjet(projet) {
  if (!projet || typeof projet !== 'object') throw new Error('Projet invalide : objet manquant.');
  if (typeof projet.nom !== 'string' || !projet.nom.trim()) throw new Error('Projet invalide : "nom" requis.');
  if (!Array.isArray(projet.ouvrages)) throw new Error('Projet invalide : "ouvrages" doit être un tableau.');
  projet.ouvrages.forEach((o, i) => validerOuvrage(o, i));
}

function validerCatalogueItem(item, idx = 0) {
  const contexte = `catalogue item #${idx + 1}`;
  if (!item || typeof item !== 'object') throw new Error(`${contexte} : objet manquant.`);
  if (typeof item.nom !== 'string' || !item.nom.trim()) throw new Error(`${contexte} : "nom" requis.`);
  if (!UNITES_MATERIAU.includes(item.unite)) {
    throw new Error(`${contexte} : "unite" invalide ("${item.unite}").`);
  }
  if (typeof item.prixUnitaire !== 'number' || !isFinite(item.prixUnitaire) || item.prixUnitaire < 0) {
    throw new Error(`${contexte} : "prixUnitaire" doit être >= 0.`);
  }
  if (item.consommationDefaut !== undefined) {
    if (typeof item.consommationDefaut !== 'number' || item.consommationDefaut < 0) {
      throw new Error(`${contexte} : "consommationDefaut" invalide.`);
    }
  }
  if (item.pourcentagePertesDefaut !== undefined) {
    if (typeof item.pourcentagePertesDefaut !== 'number' || item.pourcentagePertesDefaut < 0) {
      throw new Error(`${contexte} : "pourcentagePertesDefaut" invalide.`);
    }
  }
  if (item.categorie !== undefined && typeof item.categorie !== 'string') {
    throw new Error(`${contexte} : "categorie" doit être une chaîne.`);
  }
}

function validerStore(store) {
  if (!store || typeof store !== 'object') throw new Error('Fichier invalide : contenu illisible.');
  if (!VERSIONS_SUPPORTEES.includes(store.version)) {
    throw new Error(`Version de schéma non supportée : "${store.version}". Attendu : ${VERSIONS_SUPPORTEES.join(' ou ')}.`);
  }
  if (!Array.isArray(store.projets)) throw new Error('Fichier invalide : "projets" doit être un tableau.');
  // On valide avec la forme CIBLE ; la migration s'exécute avant.
  if (store.version === SCHEMA_VERSION) {
    store.projets.forEach((p) => validerProjet(p));
    if (store.catalogue !== undefined) {
      if (!Array.isArray(store.catalogue)) throw new Error('"catalogue" doit être un tableau.');
      store.catalogue.forEach((c, i) => validerCatalogueItem(c, i));
    }
  }
}

// =========================================================================
// 4) LECTURE / ÉCRITURE LOCALSTORAGE
// =========================================================================

function chargerStore() {
  const brut = localStorage.getItem(STORAGE_KEY);
  if (!brut) return storeVide();
  try {
    let data = JSON.parse(brut);
    data = migrerStore(data);
    validerStore(data);
    if (!Array.isArray(data.catalogue)) data.catalogue = [];
    return data;
  } catch (e) {
    console.warn('[BatiCalc] Store LocalStorage illisible, utilisation d\'un store vide. Raison :', e.message);
    return storeVide();
  }
}

function sauvegarderStore(store) {
  store.version = SCHEMA_VERSION;
  if (!Array.isArray(store.catalogue)) store.catalogue = [];
  validerStore(store);
  store.updatedAt = maintenantISO();
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch (e) {
    throw new Error('Impossible de sauvegarder : espace de stockage du navigateur saturé. Exportez vos projets en JSON pour en libérer.');
  }
  return store;
}

function effacerStore({ force = false } = {}) {
  if (!force) throw new Error('Effacement refusé : passer { force: true } après confirmation utilisateur.');
  localStorage.removeItem(STORAGE_KEY);
  return storeVide();
}

// =========================================================================
// 5) CRUD PROJETS
// =========================================================================

function listerProjets() { return chargerStore().projets; }
function obtenirProjet(id) { return chargerStore().projets.find((p) => p.id === id); }

function creerProjet(nom) {
  if (typeof nom !== 'string' || !nom.trim()) throw new Error('Le nom du projet est requis.');
  const store = chargerStore();
  const projet = {
    id: genererId('p'), nom: nom.trim(),
    createdAt: maintenantISO(), updatedAt: maintenantISO(),
    ouvrages: [],
  };
  store.projets.push(projet);
  sauvegarderStore(store);
  return projet;
}

function mettreAJourProjet(projet) {
  validerProjet(projet);
  if (!projet.id) throw new Error('ID de projet manquant.');
  const store = chargerStore();
  const idx = store.projets.findIndex((p) => p.id === projet.id);
  if (idx === -1) throw new Error(`Projet introuvable : ${projet.id}`);
  projet.updatedAt = maintenantISO();
  store.projets[idx] = projet;
  sauvegarderStore(store);
  return projet;
}

function supprimerProjet(id, { force = false } = {}) {
  if (!force) throw new Error('Suppression refusée : passer { force: true } après confirmation utilisateur.');
  const store = chargerStore();
  const avant = store.projets.length;
  store.projets = store.projets.filter((p) => p.id !== id);
  if (store.projets.length === avant) throw new Error(`Projet introuvable : ${id}`);
  sauvegarderStore(store);
  return store;
}

// =========================================================================
// 6) CRUD OUVRAGES
// =========================================================================

function _trouverProjetMutable(store, projetId) {
  const projet = store.projets.find((p) => p.id === projetId);
  if (!projet) throw new Error(`Projet introuvable : ${projetId}`);
  return projet;
}

function obtenirOuvrage(projetId, ouvrageId) {
  return obtenirProjet(projetId)?.ouvrages?.find((o) => o.id === ouvrageId);
}

function creerOuvrage(projetId, { nom, description = '' } = {}) {
  if (typeof nom !== 'string' || !nom.trim()) throw new Error('Le nom de l\'ouvrage est requis.');
  const store = chargerStore();
  const projet = _trouverProjetMutable(store, projetId);
  const ouvrage = {
    id: genererId('o'), nom: nom.trim(),
    description: (description || '').trim(), elements: [],
  };
  projet.ouvrages.push(ouvrage);
  projet.updatedAt = maintenantISO();
  sauvegarderStore(store);
  return ouvrage;
}

function mettreAJourOuvrage(projetId, ouvrage) {
  if (!ouvrage || !ouvrage.id) throw new Error('ID de l\'ouvrage manquant.');
  const store = chargerStore();
  const projet = _trouverProjetMutable(store, projetId);
  const idx = projet.ouvrages.findIndex((o) => o.id === ouvrage.id);
  if (idx === -1) throw new Error(`Ouvrage introuvable : ${ouvrage.id}`);
  validerOuvrage(ouvrage, idx);
  projet.ouvrages[idx] = ouvrage;
  projet.updatedAt = maintenantISO();
  sauvegarderStore(store);
  return ouvrage;
}

function supprimerOuvrage(projetId, ouvrageId, { force = false } = {}) {
  if (!force) throw new Error('Suppression refusée : passer { force: true } après confirmation utilisateur.');
  const store = chargerStore();
  const projet = _trouverProjetMutable(store, projetId);
  const avant = projet.ouvrages.length;
  projet.ouvrages = projet.ouvrages.filter((o) => o.id !== ouvrageId);
  if (projet.ouvrages.length === avant) throw new Error(`Ouvrage introuvable : ${ouvrageId}`);
  projet.updatedAt = maintenantISO();
  sauvegarderStore(store);
  return projet;
}

// =========================================================================
// 7) CRUD ÉLÉMENTS
// =========================================================================

function obtenirElement(projetId, ouvrageId, elementId) {
  return obtenirOuvrage(projetId, ouvrageId)?.elements?.find((e) => e.id === elementId);
}

function creerElement(projetId, ouvrageId, donnees) {
  const store = chargerStore();
  const projet = _trouverProjetMutable(store, projetId);
  const ouvrage = projet.ouvrages.find((o) => o.id === ouvrageId);
  if (!ouvrage) throw new Error(`Ouvrage introuvable : ${ouvrageId}`);
  const element = {
    id: genererId('e'),
    nom: (donnees?.nom || '').trim(),
    type: donnees?.type,
    dimensions: donnees?.dimensions || {},
    materiaux: Array.isArray(donnees?.materiaux) ? donnees.materiaux : [],
  };
  validerElement(element, ouvrage.elements.length, `ouvrage ${ouvrage.nom}`);
  ouvrage.elements.push(element);
  projet.updatedAt = maintenantISO();
  sauvegarderStore(store);
  return element;
}

function mettreAJourElement(projetId, ouvrageId, element) {
  if (!element || !element.id) throw new Error('ID de l\'élément manquant.');
  const store = chargerStore();
  const projet = _trouverProjetMutable(store, projetId);
  const ouvrage = projet.ouvrages.find((o) => o.id === ouvrageId);
  if (!ouvrage) throw new Error(`Ouvrage introuvable : ${ouvrageId}`);
  const idx = ouvrage.elements.findIndex((e) => e.id === element.id);
  if (idx === -1) throw new Error(`Élément introuvable : ${element.id}`);
  validerElement(element, idx, `ouvrage ${ouvrage.nom}`);
  ouvrage.elements[idx] = element;
  projet.updatedAt = maintenantISO();
  sauvegarderStore(store);
  return element;
}

function supprimerElement(projetId, ouvrageId, elementId, { force = false } = {}) {
  if (!force) throw new Error('Suppression refusée : passer { force: true } après confirmation utilisateur.');
  const store = chargerStore();
  const projet = _trouverProjetMutable(store, projetId);
  const ouvrage = projet.ouvrages.find((o) => o.id === ouvrageId);
  if (!ouvrage) throw new Error(`Ouvrage introuvable : ${ouvrageId}`);
  const avant = ouvrage.elements.length;
  ouvrage.elements = ouvrage.elements.filter((e) => e.id !== elementId);
  if (ouvrage.elements.length === avant) throw new Error(`Élément introuvable : ${elementId}`);
  projet.updatedAt = maintenantISO();
  sauvegarderStore(store);
  return ouvrage;
}

// =========================================================================
// 8) CRUD MATÉRIAUX (dans un élément)
// =========================================================================

function obtenirMateriau(projetId, ouvrageId, elementId, materiauId) {
  return obtenirElement(projetId, ouvrageId, elementId)?.materiaux?.find((m) => m.id === materiauId);
}

/**
 * Crée un matériau dans un élément.
 * donnees = { nom, unite, consommation, pourcentagePertes, prixUnitaire, catalogueId? }
 */
function creerMateriau(projetId, ouvrageId, elementId, donnees) {
  const store = chargerStore();
  const projet = _trouverProjetMutable(store, projetId);
  const ouvrage = projet.ouvrages.find((o) => o.id === ouvrageId);
  if (!ouvrage) throw new Error(`Ouvrage introuvable : ${ouvrageId}`);
  const element = ouvrage.elements.find((e) => e.id === elementId);
  if (!element) throw new Error(`Élément introuvable : ${elementId}`);

  const mat = {
    id: genererId('m'),
    nom: (donnees?.nom || '').trim(),
    unite: donnees?.unite,
    consommation: Number(donnees?.consommation),
    pourcentagePertes: Number(donnees?.pourcentagePertes) || 0,
    prixUnitaire: Number(donnees?.prixUnitaire) || 0,
  };
  if (donnees?.catalogueId) mat.catalogueId = String(donnees.catalogueId);

  // Validation AVANT ajout : rien n'est écrit si invalide.
  validerMateriau(mat, element.materiaux.length, `élément ${element.nom}`);

  if (!Array.isArray(element.materiaux)) element.materiaux = [];
  element.materiaux.push(mat);
  projet.updatedAt = maintenantISO();
  sauvegarderStore(store);
  return mat;
}

function mettreAJourMateriau(projetId, ouvrageId, elementId, materiau) {
  if (!materiau || !materiau.id) throw new Error('ID du matériau manquant.');
  const store = chargerStore();
  const projet = _trouverProjetMutable(store, projetId);
  const ouvrage = projet.ouvrages.find((o) => o.id === ouvrageId);
  if (!ouvrage) throw new Error(`Ouvrage introuvable : ${ouvrageId}`);
  const element = ouvrage.elements.find((e) => e.id === elementId);
  if (!element) throw new Error(`Élément introuvable : ${elementId}`);
  const idx = (element.materiaux || []).findIndex((m) => m.id === materiau.id);
  if (idx === -1) throw new Error(`Matériau introuvable : ${materiau.id}`);
  validerMateriau(materiau, idx, `élément ${element.nom}`);
  element.materiaux[idx] = materiau;
  projet.updatedAt = maintenantISO();
  sauvegarderStore(store);
  return materiau;
}

function supprimerMateriau(projetId, ouvrageId, elementId, materiauId, { force = false } = {}) {
  if (!force) throw new Error('Suppression refusée : passer { force: true } après confirmation utilisateur.');
  const store = chargerStore();
  const projet = _trouverProjetMutable(store, projetId);
  const ouvrage = projet.ouvrages.find((o) => o.id === ouvrageId);
  if (!ouvrage) throw new Error(`Ouvrage introuvable : ${ouvrageId}`);
  const element = ouvrage.elements.find((e) => e.id === elementId);
  if (!element) throw new Error(`Élément introuvable : ${elementId}`);
  const avant = (element.materiaux || []).length;
  element.materiaux = (element.materiaux || []).filter((m) => m.id !== materiauId);
  if (element.materiaux.length === avant) throw new Error(`Matériau introuvable : ${materiauId}`);
  projet.updatedAt = maintenantISO();
  sauvegarderStore(store);
  return element;
}

// =========================================================================
// 9) CATALOGUE DE MATÉRIAUX
// -------------------------------------------------------------------------
// Catalogue partagé par tous les projets, stocké au niveau du store.
// Un item du catalogue est un TEMPLATE : lorsqu'on l'ajoute à un élément,
// ses valeurs sont COPIÉES dans le matériau de l'élément. Mettre à jour
// un item du catalogue NE CHANGE JAMAIS les matériaux déjà attribués.
// =========================================================================

function listerCatalogue() { return chargerStore().catalogue || []; }
function obtenirCatalogueItem(id) { return listerCatalogue().find((c) => c.id === id); }

function creerCatalogueItem(donnees) {
  const item = {
    id: genererId('c'),
    nom: (donnees?.nom || '').trim(),
    unite: donnees?.unite,
    prixUnitaire: Number(donnees?.prixUnitaire) || 0,
  };
  if (donnees?.categorie) item.categorie = String(donnees.categorie).trim();
  if (donnees?.consommationDefaut !== undefined && donnees.consommationDefaut !== '') {
    item.consommationDefaut = Number(donnees.consommationDefaut);
  }
  if (donnees?.pourcentagePertesDefaut !== undefined && donnees.pourcentagePertesDefaut !== '') {
    item.pourcentagePertesDefaut = Number(donnees.pourcentagePertesDefaut);
  }
  validerCatalogueItem(item);
  const store = chargerStore();
  if (!Array.isArray(store.catalogue)) store.catalogue = [];
  store.catalogue.push(item);
  sauvegarderStore(store);
  return item;
}

function mettreAJourCatalogueItem(item) {
  if (!item || !item.id) throw new Error('ID de l\'item manquant.');
  const store = chargerStore();
  const idx = (store.catalogue || []).findIndex((c) => c.id === item.id);
  if (idx === -1) throw new Error(`Item catalogue introuvable : ${item.id}`);
  validerCatalogueItem(item);
  store.catalogue[idx] = item;
  sauvegarderStore(store);
  return item;
}

function supprimerCatalogueItem(id, { force = false } = {}) {
  if (!force) throw new Error('Suppression refusée : passer { force: true } après confirmation utilisateur.');
  const store = chargerStore();
  const avant = (store.catalogue || []).length;
  store.catalogue = (store.catalogue || []).filter((c) => c.id !== id);
  if (store.catalogue.length === avant) throw new Error(`Item catalogue introuvable : ${id}`);
  sauvegarderStore(store);
  return store;
}

// =========================================================================
// 10) EXPORT / IMPORT JSON
// =========================================================================

function exporterJSON({ projetId } = {}) {
  const store = chargerStore();
  let aExporter;
  if (projetId) {
    const projet = store.projets.find((p) => p.id === projetId);
    if (!projet) throw new Error(`Projet introuvable : ${projetId}`);
    aExporter = {
      version: SCHEMA_VERSION, updatedAt: maintenantISO(),
      projets: [projet], catalogue: store.catalogue || [],
    };
  } else {
    aExporter = store;
  }
  return JSON.stringify(aExporter, null, 2);
}

function importerJSON(texteJSON, { mode = 'ajouter', force = false } = {}) {
  let donnees;
  try { donnees = JSON.parse(texteJSON); }
  catch (e) { throw new Error(`Fichier JSON illisible : ${e.message}`); }

  donnees = migrerStore(donnees);
  validerStore(donnees);

  const storeActuel = chargerStore();
  const idsExistants = new Set(storeActuel.projets.map((p) => p.id));
  const conflits = donnees.projets.map((p) => p.id).filter((id) => idsExistants.has(id));

  let nouveauStore;
  switch (mode) {
    case 'ajouter': {
      const projetsAjoutes = donnees.projets.map((p) => ({ ...p, id: genererId('p'), updatedAt: maintenantISO() }));
      nouveauStore = { ...storeActuel, projets: [...storeActuel.projets, ...projetsAjoutes] };
      // Catalogue : on fusionne SANS écraser (nouveaux IDs)
      const nouveauxItemsCat = (donnees.catalogue || []).map((c) => ({ ...c, id: genererId('c') }));
      nouveauStore.catalogue = [...(storeActuel.catalogue || []), ...nouveauxItemsCat];
      break;
    }
    case 'remplacer': {
      if (!force) throw new Error(`Mode "remplacer" : ${conflits.length} projet(s) seraient écrasés. Passer { force: true }.`);
      const idsImportes = new Set(donnees.projets.map((p) => p.id));
      nouveauStore = {
        ...storeActuel,
        projets: [...storeActuel.projets.filter((p) => !idsImportes.has(p.id)), ...donnees.projets],
      };
      // Catalogue : on fusionne également sans écraser
      const nouveauxItemsCat = (donnees.catalogue || []).map((c) => ({ ...c, id: genererId('c') }));
      nouveauStore.catalogue = [...(storeActuel.catalogue || []), ...nouveauxItemsCat];
      break;
    }
    case 'ecraser': {
      if (!force) throw new Error('Mode "ecraser" : tout le contenu actuel sera perdu. Passer { force: true }.');
      nouveauStore = {
        version: SCHEMA_VERSION, updatedAt: maintenantISO(),
        projets: donnees.projets, catalogue: donnees.catalogue || [],
      };
      break;
    }
    default: throw new Error(`Mode d'import inconnu : "${mode}".`);
  }

  sauvegarderStore(nouveauStore);
  return { store: nouveauStore, projetsImportes: donnees.projets.length, conflits };
}

// =========================================================================
// 11) EXPORT DU MODULE
// =========================================================================

window.BatiCalc = window.BatiCalc || {};
window.BatiCalc.storage = {
  STORAGE_KEY, SCHEMA_VERSION, VERSIONS_SUPPORTEES,
  TYPES_ELEMENT, UNITES_LONGUEUR, UNITES_MATERIAU,
  genererId, storeVide, migrerStore,
  validerProjet, validerOuvrage, validerElement, validerMateriau, validerCatalogueItem, validerStore,
  chargerStore, sauvegarderStore, effacerStore,
  listerProjets, obtenirProjet, creerProjet, mettreAJourProjet, supprimerProjet,
  obtenirOuvrage, creerOuvrage, mettreAJourOuvrage, supprimerOuvrage,
  obtenirElement, creerElement, mettreAJourElement, supprimerElement,
  obtenirMateriau, creerMateriau, mettreAJourMateriau, supprimerMateriau,
  listerCatalogue, obtenirCatalogueItem, creerCatalogueItem, mettreAJourCatalogueItem, supprimerCatalogueItem,
  exporterJSON, importerJSON,
};

})();
