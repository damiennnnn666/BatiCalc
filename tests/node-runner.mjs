/**
 * Runner Node des tests BatiCalc
 * ==============================
 *
 * Reproduit en Node les assertions des fichiers tests/*.test.html (qui
 * tournent dans un navigateur). On utilise un shim minimal de localStorage
 * et un faux `window` global. Les modules métier n'ont aucune dépendance au
 * DOM, donc tout fonctionne hors navigateur.
 *
 * Utilisation :
 *   node tests/node-runner.mjs
 *
 * Code de sortie : 0 si tous les tests passent, 1 sinon.
 * Utilisé par le workflow GitHub Actions `.github/workflows/tests.yml`.
 *
 * Ce runner n'exécute PAS les tests UI de ui.js (qui exige un vrai
 * navigateur). Pour ceux-ci, ouvrez les fichiers tests/*.test.html dans
 * votre navigateur.
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import vm from 'node:vm';

const __dirname = dirname(fileURLToPath(import.meta.url));
const racine = join(__dirname, '..');

// Shim navigateur minimal
const _store = {};
const contexte = vm.createContext({
  window: {},
  localStorage: {
    getItem: (k) => (k in _store ? _store[k] : null),
    setItem: (k, v) => { _store[k] = String(v); },
    removeItem: (k) => { delete _store[k]; },
  },
  console,
  Date,
  Math,
  Number,
  JSON,
  isFinite,
  Array,
  Object,
  Error,
  parseFloat,
  parseInt,
  Set,
  Blob: class {},
  URL: { createObjectURL: () => '', revokeObjectURL: () => {} },
});

// Les 4 fichiers sont chargés dans le MÊME contexte VM, SANS wrapper IIFE
// artificiel. C'est la configuration la plus proche de ce qu'un navigateur
// voit : 4 balises <script> partageant le même scope global pour leurs
// const / let top-level. Toute collision de constantes (comme un
// `const UNITES_LONGUEUR` déclaré dans deux fichiers) fait planter le
// runner ici — exactement comme le navigateur planterait, ce qui empêche
// la régression du bug qui avait fait tomber la v1.5 en production.
//
// Chaque module expose son API via `window.BatiCalc.<module>` à la fin
// de sa propre IIFE. Si l'un d'eux n'exécute pas sa fin (crash top-level),
// `window.BatiCalc.<module>` reste undefined et le test de chargement
// ci-dessous le détecte.
for (const fichier of ['js/calculs.js', 'js/storage.js', 'js/projets.js', 'js/export.js']) {
  const code = readFileSync(join(racine, fichier), 'utf8');
  vm.runInContext(code, contexte, { filename: fichier });
}

// Garde-fou anti-régression : chaque module doit avoir correctement
// exposé son API. Si l'un manque, c'est que son fichier a planté au
// chargement (typiquement, une const redéclarée au top-level).
for (const nom of ['calculs', 'storage', 'projets', 'export']) {
  if (!contexte.window.BatiCalc || typeof contexte.window.BatiCalc[nom] !== 'object') {
    throw new Error(
      `window.BatiCalc.${nom} non exposé : le script ${nom}.js a planté au ` +
      `chargement, probablement à cause d'un conflit de scope global ` +
      `(cf. bug v1.5 — const UNITES_LONGUEUR redéclarée).`
    );
  }
}

const B = contexte.window.BatiCalc;
const { calculs: C, storage: S, projets: P, export: E } = B;

// Mini framework d'assertion
let nbOk = 0, nbTotal = 0;
const echecs = [];
function suite(nom) { console.log('\n=== ' + nom + ' ==='); }
function test(nom, fn) {
  nbTotal++;
  try { fn(); nbOk++; console.log('  ✓', nom); }
  catch (e) { echecs.push({ nom, msg: e.message }); console.log('  ✗', nom, '-', e.message); }
}
function ass(cond, msg = 'FAIL') { if (!cond) throw new Error(msg); }
function thr(fn, msg = 'erreur attendue') {
  try { fn(); } catch (e) { return; }
  throw new Error(msg);
}
function proche(a, b, tol = 1e-9) { return Math.abs(a - b) <= tol; }
function reset() { contexte.localStorage.removeItem('baticalc.v1'); }

// =========================================================================
// Garde-fous d'intégration (anti-régression du bug v1.5)
// =========================================================================
suite('intégration des modules');
test('window.BatiCalc exposé par les 4 modules', () => {
  ass(contexte.window.BatiCalc, 'BatiCalc namespace manquant');
  ass(contexte.window.BatiCalc.calculs, 'calculs non exposé');
  ass(contexte.window.BatiCalc.storage, 'storage non exposé');
  ass(contexte.window.BatiCalc.projets, 'projets non exposé');
  ass(contexte.window.BatiCalc.export, 'export non exposé');
});
test('API storage.creerProjet est bien une fonction (régression v1.5 — bug "Cannot read properties of undefined (reading \'creerProjet\')")', () => {
  ass(typeof contexte.window.BatiCalc.storage.creerProjet === 'function', 'creerProjet absent');
  ass(typeof contexte.window.BatiCalc.storage.creerOuvrage === 'function', 'creerOuvrage absent');
  ass(typeof contexte.window.BatiCalc.storage.creerElement === 'function', 'creerElement absent');
  ass(typeof contexte.window.BatiCalc.storage.creerMateriau === 'function', 'creerMateriau absent');
});
test('chargement concaténé (comme bundle preview) — pas de collision de const top-level', () => {
  // Reproduit le scénario qui a échoué en production : les 4 scripts sont
  // concaténés dans un seul bloc, comme dans un bundle ou un seul <script>.
  // Si une const est redéclarée au top-level, SyntaxError immédiate.
  const _s = {};
  const ctxConcat = vm.createContext({
    window: {},
    localStorage: { getItem: (k) => (k in _s ? _s[k] : null), setItem: (k, v) => { _s[k] = String(v); }, removeItem: (k) => { delete _s[k]; } },
    console, Date, Math, Number, JSON, isFinite, Array, Object, Error, parseFloat, parseInt, Set,
    Blob: class {}, URL: { createObjectURL: () => '', revokeObjectURL: () => {} },
  });
  const concat = ['js/calculs.js', 'js/storage.js', 'js/projets.js', 'js/export.js']
    .map((f) => readFileSync(join(racine, f), 'utf8')).join('\n');
  vm.runInContext(concat, ctxConcat, { filename: 'concat-bundle' });
  ass(typeof ctxConcat.window.BatiCalc?.storage?.creerProjet === 'function', 'bundle concaténé : creerProjet absent');
});

// =========================================================================
// calculs.js
// =========================================================================
suite('calculs.js');
test('versMetres m/cm/mm', () => ass(C.versMetres(2.5, 'm') === 2.5 && C.versMetres(250, 'cm') === 2.5 && proche(C.versMetres(2500, 'mm'), 2.5)));
test('depuisMetres', () => ass(C.depuisMetres(2.5, 'cm') === 250));
test('versMetres refuse km/négatif/NaN', () => { thr(() => C.versMetres(1, 'km')); thr(() => C.versMetres(-1, 'm')); thr(() => C.versMetres(NaN, 'm')); });
test('arrondir 1.005 → 1.01', () => ass(C.arrondir(1.005, 2) === 1.01));
test('arrondir 2.345 → 2.35', () => ass(C.arrondir(2.345, 2) === 2.35));
test('arrondir 10/3', () => ass(C.arrondir(10 / 3, 2) === 3.33 && C.arrondir(10 / 3, 4) === 3.3333));
test('arrondir entier', () => ass(C.arrondir(5, 2) === 5));
test('surface m×m', () => ass(C.surface({ valeur: 5, unite: 'm' }, { valeur: 2.5, unite: 'm' }) === 12.5));
test('surface mélange m/cm', () => ass(C.surface({ valeur: 5, unite: 'm' }, { valeur: 250, unite: 'cm' }) === 12.5));
test('volume dalle = 16 m³', () => ass(C.volume({ valeur: 10, unite: 'm' }, { valeur: 8, unite: 'm' }, { valeur: 20, unite: 'cm' }) === 16));
test('périmètre 4×3 = 14', () => ass(C.perimetreRectangle({ valeur: 4, unite: 'm' }, { valeur: 3, unite: 'm' }) === 14));
test('longueur 2500 mm = 2,5 m', () => ass(proche(C.longueur({ valeur: 2500, unite: 'mm' }), 2.5)));
test('pertes 100+10% = 110', () => ass(proche(C.appliquerPertes(100, 10), 110)));
test('pertes 50+0% = 50', () => ass(C.appliquerPertes(50, 0) === 50));
test('pertes 100+7,5% = 107,5', () => ass(proche(C.appliquerPertes(100, 7.5), 107.5)));
test('pertes refuse négatif', () => thr(() => C.appliquerPertes(100, -5)));
test('coutTotal 110×25 = 2750', () => ass(C.coutTotal(110, 25) === 2750));
test('ligneMateriau 2750', () => ass(proche(C.calculerLigneMateriau({ quantiteNette: 100, pourcentagePertes: 10, prixUnitaire: 25 }).montantHT, 2750)));
test('totaliser 3 lignes', () => ass(proche(C.totaliserMontants([{ montantHT: 2750 }, { montantHT: 500 }, { montantHT: 1234.56 }]), 4484.56)));
test('scénario béton 1712,8125', () => ass(proche(C.calculerLigneMateriau({ quantiteNette: 11.25, pourcentagePertes: 5, prixUnitaire: 145 }).montantHT, 1712.8125)));

// =========================================================================
// storage.js
// =========================================================================
suite('storage.js');
const matValide = () => ({ id: S.genererId('m'), nom: 'B', unite: 'm3', consommation: 1, pourcentagePertes: 5, prixUnitaire: 145 });
const projetValide = (nom = 'T') => ({
  id: S.genererId('p'), nom,
  createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
  ouvrages: [{
    id: S.genererId('o'), nom: 'GO', description: '',
    elements: [{
      id: S.genererId('e'), nom: 'D', type: 'volume',
      dimensions: { longueur: { valeur: 10, unite: 'm' }, largeur: { valeur: 8, unite: 'm' }, hauteur: { valeur: 20, unite: 'cm' } },
      materiaux: [matValide()],
    }],
  }],
});

test('genererId unicité', () => ass(S.genererId('p') !== S.genererId('p')));
test('storeVide v1.2 + catalogue', () => { const v = S.storeVide(); ass(v.version === '1.2' && Array.isArray(v.catalogue)); });
test('chargerStore vide si LS vide', () => { reset(); ass(S.chargerStore().projets.length === 0); });
test('corrompu → vide', () => { contexte.localStorage.setItem('baticalc.v1', 'xxx'); ass(S.chargerStore().projets.length === 0); });
test('creerProjet refuse nom vide', () => { reset(); thr(() => S.creerProjet('')); });
test('creerProjet ouvrages=[]', () => { reset(); ass(S.creerProjet('X').ouvrages.length === 0); });
test('obtenirProjet trouve/undef', () => { reset(); const p = S.creerProjet('X'); ass(S.obtenirProjet(p.id).nom === 'X' && S.obtenirProjet('z') === undefined); });
test('mettreAJourProjet', () => { reset(); const p = S.creerProjet('A'); p.nom = 'B'; S.mettreAJourProjet(p); ass(S.obtenirProjet(p.id).nom === 'B'); });
test('supprimerProjet exige force', () => { reset(); const p = S.creerProjet('X'); thr(() => S.supprimerProjet(p.id)); S.supprimerProjet(p.id, { force: true }); ass(S.listerProjets().length === 0); });
test('effacerStore exige force', () => { reset(); S.creerProjet('X'); thr(() => S.effacerStore()); S.effacerStore({ force: true }); ass(S.listerProjets().length === 0); });
test('validerProjet accepte valide', () => S.validerProjet(projetValide()));
test('validerProjet refuse nom vide', () => { const p = projetValide(); p.nom = ''; thr(() => S.validerProjet(p)); });
test('validerOuvrage refuse nom vide', () => { const p = projetValide(); p.ouvrages[0].nom = ''; thr(() => S.validerProjet(p)); });
test('validerElement refuse type inconnu', () => { const p = projetValide(); p.ouvrages[0].elements[0].type = 'sphere'; thr(() => S.validerProjet(p)); });
test('validerElement refuse unité km', () => { const p = projetValide(); p.ouvrages[0].elements[0].dimensions.longueur.unite = 'km'; thr(() => S.validerProjet(p)); });
test('validerElement volume exige hauteur', () => { const p = projetValide(); delete p.ouvrages[0].elements[0].dimensions.hauteur; thr(() => S.validerProjet(p)); });
test('validerElement quantite ok (nombre >= 0)', () => { const p = projetValide(); p.ouvrages[0].elements[0] = { id: 'e', nom: 'F', type: 'quantite', dimensions: { nombre: 12 }, materiaux: [] }; S.validerProjet(p); });
test('validerElement quantite refuse négatif', () => { const p = projetValide(); p.ouvrages[0].elements[0] = { id: 'e', nom: 'F', type: 'quantite', dimensions: { nombre: -1 }, materiaux: [] }; thr(() => S.validerProjet(p)); });
test('validerMateriau refuse unité invalide', () => { const m = matValide(); m.unite = 'km'; thr(() => S.validerMateriau(m, 0, 'ctx')); });
test('validerMateriau refuse consommation négative', () => { const m = matValide(); m.consommation = -1; thr(() => S.validerMateriau(m, 0, 'ctx')); });
test('validerMateriau refuse prix négatif', () => { const m = matValide(); m.prixUnitaire = -5; thr(() => S.validerMateriau(m, 0, 'ctx')); });
test('validerMateriau refuse pertes négatives', () => { const m = matValide(); m.pourcentagePertes = -1; thr(() => S.validerMateriau(m, 0, 'ctx')); });

test('migration v1.0 → v1.2 (chaînée)', () => {
  reset();
  const v = { version: '1.0', projets: [{ id: 'p1', nom: 'V', createdAt: '2025-01-01T00:00:00Z', updatedAt: '2025-01-01T00:00:00Z', elements: [{ id: 'e1', nom: 'M', type: 'surface', dimensions: { longueur: { valeur: 5, unite: 'm' }, largeur: { valeur: 2.5, unite: 'm' } }, materiaux: [{ id: 'm1', nom: 'Carrelage', uniteFacturation: 'm2', pourcentagePertes: 10, prixUnitaire: 25 }] }] }] };
  contexte.localStorage.setItem('baticalc.v1', JSON.stringify(v));
  const s = S.chargerStore();
  ass(s.version === '1.2' && s.projets[0].ouvrages.length === 1 && s.projets[0].ouvrages[0].nom === 'Général' && s.projets[0].ouvrages[0].elements[0].materiaux[0].unite === 'm2' && s.projets[0].ouvrages[0].elements[0].materiaux[0].consommation === 1);
});
test('migration v1.1 → v1.2', () => {
  reset();
  const v = { version: '1.1', projets: [{ id: 'p', nom: 'X', createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z', ouvrages: [{ id: 'o', nom: 'G', description: '', elements: [{ id: 'e', nom: 'E', type: 'longueur', dimensions: { longueur: { valeur: 5, unite: 'm' } }, materiaux: [{ id: 'm', nom: 'Câble', uniteFacturation: 'm', pourcentagePertes: 0, prixUnitaire: 2 }] }] }] }] };
  contexte.localStorage.setItem('baticalc.v1', JSON.stringify(v));
  const s = S.chargerStore();
  const m = s.projets[0].ouvrages[0].elements[0].materiaux[0];
  ass(s.version === '1.2' && m.unite === 'm' && m.consommation === 1);
});

test('CRUD ouvrage', () => { reset(); const p = S.creerProjet('P'); const o = S.creerOuvrage(p.id, { nom: 'A' }); o.nom = 'B'; S.mettreAJourOuvrage(p.id, o); ass(S.obtenirOuvrage(p.id, o.id).nom === 'B'); thr(() => S.supprimerOuvrage(p.id, o.id)); S.supprimerOuvrage(p.id, o.id, { force: true }); });
test('creerOuvrage refuse nom vide', () => { reset(); const p = S.creerProjet('P'); thr(() => S.creerOuvrage(p.id, { nom: '' })); });
test('CRUD élément (surface + quantite)', () => {
  reset(); const p = S.creerProjet('P'); const o = S.creerOuvrage(p.id, { nom: 'X' });
  const e = S.creerElement(p.id, o.id, { nom: 'E', type: 'surface', dimensions: { longueur: { valeur: 5, unite: 'm' }, largeur: { valeur: 2.8, unite: 'm' } } });
  ass(e.id.startsWith('e_'));
  const f = S.creerElement(p.id, o.id, { nom: 'F', type: 'quantite', dimensions: { nombre: 12 } });
  ass(f.dimensions.nombre === 12);
  thr(() => S.supprimerElement(p.id, o.id, e.id));
  S.supprimerElement(p.id, o.id, e.id, { force: true });
});
test('creerElement refuse dims invalides', () => { reset(); const p = S.creerProjet('P'); const o = S.creerOuvrage(p.id, { nom: 'X' }); thr(() => S.creerElement(p.id, o.id, { nom: 'X', type: 'surface', dimensions: { longueur: { valeur: -5, unite: 'm' }, largeur: { valeur: 2, unite: 'm' } } })); });
test('CRUD matériau', () => {
  reset(); const p = S.creerProjet('P'); const o = S.creerOuvrage(p.id, { nom: 'X' });
  const e = S.creerElement(p.id, o.id, { nom: 'E', type: 'surface', dimensions: { longueur: { valeur: 10, unite: 'm' }, largeur: { valeur: 10, unite: 'm' } } });
  const m = S.creerMateriau(p.id, o.id, e.id, { nom: 'C', unite: 'm2', consommation: 1.05, pourcentagePertes: 10, prixUnitaire: 25 });
  ass(m.id.startsWith('m_'));
  m.prixUnitaire = 30;
  S.mettreAJourMateriau(p.id, o.id, e.id, m);
  ass(S.obtenirMateriau(p.id, o.id, e.id, m.id).prixUnitaire === 30);
  thr(() => S.supprimerMateriau(p.id, o.id, e.id, m.id));
  S.supprimerMateriau(p.id, o.id, e.id, m.id, { force: true });
});
test('creerMateriau refuse données invalides (rien écrit)', () => {
  reset(); const p = S.creerProjet('P'); const o = S.creerOuvrage(p.id, { nom: 'X' });
  const e = S.creerElement(p.id, o.id, { nom: 'E', type: 'longueur', dimensions: { longueur: { valeur: 5, unite: 'm' } } });
  thr(() => S.creerMateriau(p.id, o.id, e.id, { nom: 'X', unite: 'km', consommation: 1, pourcentagePertes: 0, prixUnitaire: 10 }));
  ass(S.obtenirElement(p.id, o.id, e.id).materiaux.length === 0);
});
test('CRUD catalogue', () => {
  reset();
  const it = S.creerCatalogueItem({ nom: 'BA13', unite: 'm2', prixUnitaire: 8 });
  it.prixUnitaire = 10;
  S.mettreAJourCatalogueItem(it);
  ass(S.obtenirCatalogueItem(it.id).prixUnitaire === 10);
  thr(() => S.supprimerCatalogueItem(it.id));
  S.supprimerCatalogueItem(it.id, { force: true });
});
test('catalogue : prix du catalogue indépendant du matériau projet', () => {
  reset();
  const it = S.creerCatalogueItem({ nom: 'BA13', unite: 'm2', prixUnitaire: 8 });
  const p = S.creerProjet('P'); const o = S.creerOuvrage(p.id, { nom: 'X' });
  const e = S.creerElement(p.id, o.id, { nom: 'M', type: 'surface', dimensions: { longueur: { valeur: 5, unite: 'm' }, largeur: { valeur: 2.8, unite: 'm' } } });
  S.creerMateriau(p.id, o.id, e.id, { nom: it.nom, unite: it.unite, consommation: 1, pourcentagePertes: 5, prixUnitaire: it.prixUnitaire, catalogueId: it.id });
  it.prixUnitaire = 99;
  S.mettreAJourCatalogueItem(it);
  ass(S.obtenirElement(p.id, o.id, e.id).materiaux[0].prixUnitaire === 8);
});
test('exporterJSON inclut le catalogue', () => { reset(); S.creerProjet('A'); S.creerCatalogueItem({ nom: 'X', unite: 'u', prixUnitaire: 1 }); const obj = JSON.parse(S.exporterJSON()); ass(obj.version === '1.2' && obj.catalogue.length === 1); });
test('importerJSON refuse non-JSON', () => thr(() => S.importerJSON('xxx')));
test('importerJSON refuse version inconnue', () => thr(() => S.importerJSON(JSON.stringify({ version: '9.9', projets: [] }))));
test('importerJSON accepte v1.0 (migration)', () => { reset(); S.importerJSON(JSON.stringify({ version: '1.0', projets: [{ id: 'p', nom: 'L', createdAt: '2025-01-01T00:00:00Z', updatedAt: '2025-01-01T00:00:00Z', elements: [] }] }), { mode: 'ajouter' }); ass(S.listerProjets().find((p) => p.nom === 'L')); });
test('importerJSON refuse projet corrompu (rien d\'importé)', () => { reset(); const p = projetValide(); p.ouvrages[0].elements[0].dimensions.longueur.valeur = 'abc'; thr(() => S.importerJSON(JSON.stringify({ version: '1.2', projets: [p] }))); ass(S.listerProjets().length === 0); });
test('cycle export/import complet', () => {
  reset();
  const p = S.creerProjet('P'); const o = S.creerOuvrage(p.id, { nom: 'X' });
  const e = S.creerElement(p.id, o.id, { nom: 'E', type: 'surface', dimensions: { longueur: { valeur: 5, unite: 'm' }, largeur: { valeur: 2, unite: 'm' } } });
  S.creerMateriau(p.id, o.id, e.id, { nom: 'X', unite: 'm2', consommation: 1.05, pourcentagePertes: 5, prixUnitaire: 10 });
  S.creerCatalogueItem({ nom: 'C1', unite: 'u', prixUnitaire: 5 });
  const t = S.exporterJSON();
  S.effacerStore({ force: true });
  S.importerJSON(t, { mode: 'ecraser', force: true });
  ass(S.listerProjets().length === 1 && S.listerProjets()[0].ouvrages[0].elements[0].materiaux.length === 1 && S.listerCatalogue().length === 1);
});

// =========================================================================
// projets.js
// =========================================================================
suite('projets.js');
const _el = (ty, d, m = []) => ({ id: 'e', nom: 'T', type: ty, dimensions: d, materiaux: m });
const _m = (n, u, c, pt, pr) => ({ id: 'm', nom: n, unite: u, consommation: c, pourcentagePertes: pt, prixUnitaire: pr });
const _ouv = (es) => ({ id: 'o', nom: 'X', description: '', elements: es });
const _proj = (os) => ({ id: 'p', nom: 'P', ouvrages: os });

test('quantiteElement surface/volume/quantite/périmètre/longueur mm', () => {
  ass(P.quantiteElement(_el('surface', { longueur: { valeur: 5, unite: 'm' }, largeur: { valeur: 2.5, unite: 'm' } })).valeur === 12.5);
  ass(P.quantiteElement(_el('volume', { longueur: { valeur: 10, unite: 'm' }, largeur: { valeur: 8, unite: 'm' }, hauteur: { valeur: 20, unite: 'cm' } })).valeur === 16);
  ass(P.quantiteElement(_el('quantite', { nombre: 42 })).valeur === 42);
  ass(P.quantiteElement(_el('perimetre', { longueur: { valeur: 4, unite: 'm' }, largeur: { valeur: 3, unite: 'm' } })).valeur === 14);
  ass(proche(P.quantiteElement(_el('longueur', { longueur: { valeur: 2500, unite: 'mm' } })).valeur, 2.5));
});
test('libelleType + libelleUniteMateriau', () => ass(P.libelleType('quantite') === 'Quantité' && P.libelleUniteMateriau('m2') === 'm²' && P.libelleUniteMateriau('m3') === 'm³'));
test('calculerMateriau BA13 (conso 1,05 ; pertes 5% ; 8€)', () => { const r = P.calculerMateriau(15.4, { consommation: 1.05, pourcentagePertes: 5, prixUnitaire: 8 }); ass(proche(r.quantiteBase, 16.17) && proche(r.quantiteCommande, 16.9785) && proche(r.montantHT, 135.828)); });
test('calculerMateriau : consommation 0 → 0', () => ass(P.calculerMateriau(100, { consommation: 0, pourcentagePertes: 10, prixUnitaire: 20 }).montantHT === 0));
test('calculerMateriau : consommation négative → 0', () => ass(P.calculerMateriau(10, { consommation: -1, pourcentagePertes: 5, prixUnitaire: 10 }).montantHT === 0));
test('calculerMateriau : fenêtres vis', () => { const r = P.calculerMateriau(12, { consommation: 4, pourcentagePertes: 10, prixUnitaire: 0.05 }); ass(proche(r.montantHT, 2.64, 1e-6)); });
test('montantElement sans matériau = 0', () => ass(P.montantElement(_el('surface', { longueur: { valeur: 1, unite: 'm' }, largeur: { valeur: 1, unite: 'm' } })) === 0));
test('montantElement BA13 15,40 m² = 135,828 €', () => ass(proche(P.montantElement(_el('surface', { longueur: { valeur: 5.5, unite: 'm' }, largeur: { valeur: 2.8, unite: 'm' } }, [_m('BA13', 'm2', 1.05, 5, 8)])), 135.828)));
test('montantElement 3 matériaux cumulés = 230', () => ass(proche(P.montantElement(_el('surface', { longueur: { valeur: 5, unite: 'm' }, largeur: { valeur: 2, unite: 'm' } }, [_m('A', 'm2', 1, 0, 10), _m('B', 'm2', 0.5, 0, 20), _m('C', 'u', 1, 0, 3)])), 230)));
test('calculerStatsOuvrage : nbMateriaux + montantHT', () => { const s = P.calculerStatsOuvrage(_ouv([_el('surface', { longueur: { valeur: 10, unite: 'm' }, largeur: { valeur: 10, unite: 'm' } }, [_m('X', 'm2', 1, 0, 10)]), _el('quantite', { nombre: 5 }, [_m('Y', 'u', 2, 0, 15)])])); ass(s.nbMateriaux === 2 && s.montantHT === 1150); });
test('calculerStatsProjet : agrège ouvrages', () => { const s = P.calculerStatsProjet(_proj([_ouv([_el('surface', { longueur: { valeur: 10, unite: 'm' }, largeur: { valeur: 10, unite: 'm' } }, [_m('X', 'm2', 1, 0, 10)])]), _ouv([_el('surface', { longueur: { valeur: 5, unite: 'm' }, largeur: { valeur: 5, unite: 'm' } }, [_m('Y', 'm2', 1, 0, 20)])])])); ass(s.montantHT === 1500); });
test('calculerStatsGlobales multi', () => { const g = P.calculerStatsGlobales([_proj([_ouv([_el('volume', { longueur: { valeur: 10, unite: 'm' }, largeur: { valeur: 8, unite: 'm' }, hauteur: { valeur: 20, unite: 'cm' } }, [_m('B', 'm3', 1, 0, 145)])])]), _proj([_ouv([_el('surface', { longueur: { valeur: 5, unite: 'm' }, largeur: { valeur: 5, unite: 'm' } }, [_m('X', 'm2', 1, 10, 10)])])])]); ass(proche(g.montantHT, 2595)); });
test('trierParDateMaj', () => ass(P.trierParDateMaj([{ id: 'a', updatedAt: '2026-01-01T10:00:00Z' }, { id: 'b', updatedAt: '2026-11-01T10:00:00Z' }])[0].id === 'b'));
test('filtrerParNom insensible casse', () => ass(P.filtrerParNom([{ nom: 'Maison' }, { nom: 'Hangar' }], 'maison').length === 1));

// =========================================================================
// export.js
// =========================================================================
suite('export.js');
const projetReel = () => ({
  id: 'p1', nom: 'Maison Dupont', createdAt: '2026-12-01T10:00:00Z', updatedAt: '2026-12-06T10:00:00Z',
  ouvrages: [
    { id: 'o1', nom: 'Maçonnerie', description: 'Lot 03', elements: [
      { id: 'e1', nom: 'Dalle béton RDC', type: 'volume', dimensions: { longueur: { valeur: 10, unite: 'm' }, largeur: { valeur: 8, unite: 'm' }, hauteur: { valeur: 20, unite: 'cm' } },
        materiaux: [{ id: 'm1', nom: 'Béton C25/30', unite: 'm3', consommation: 1, pourcentagePertes: 5, prixUnitaire: 145 }, { id: 'm2', nom: 'Treillis ST25C', unite: 'm2', consommation: 1.05, pourcentagePertes: 5, prixUnitaire: 4.5 }] },
      { id: 'e2', nom: 'Mur refend ouest', type: 'surface', dimensions: { longueur: { valeur: 5.5, unite: 'm' }, largeur: { valeur: 2.8, unite: 'm' } }, materiaux: [] },
    ] },
    { id: 'o2', nom: 'Cloisons', description: '', elements: [
      { id: 'e3', nom: 'Cloison BA13', type: 'surface', dimensions: { longueur: { valeur: 5.5, unite: 'm' }, largeur: { valeur: 2.8, unite: 'm' } },
        materiaux: [{ id: 'm3', nom: 'Plaque BA13', unite: 'm2', consommation: 1.05, pourcentagePertes: 5, prixUnitaire: 8 }, { id: 'm4', nom: 'Rail', unite: 'ml', consommation: 0.5, pourcentagePertes: 5, prixUnitaire: 3 }, { id: 'm5', nom: 'Vis', unite: 'u', consommation: 12, pourcentagePertes: 10, prixUnitaire: 0.05 }] },
      { id: 'e4', nom: 'Fenêtres', type: 'quantite', dimensions: { nombre: 12 }, materiaux: [{ id: 'm6', nom: 'Fenêtre', unite: 'u', consommation: 1, pourcentagePertes: 0, prixUnitaire: 450 }] },
    ] },
  ],
});

const int = E._internal;
test('csvEscape simple/spéciaux', () => ass(int.csvEscape('Hello') === 'Hello' && int.csvEscape('a;b') === '"a;b"' && int.csvEscape('a"b') === '"a""b"' && int.csvEscape(null) === ''));
test('csvNum : décimales à virgule', () => ass(int.csvNum(1.5) === '1,50' && int.csvNum(100, 0) === '100' && int.csvNum(NaN) === ''));
test('csvLine : séparateur ;', () => ass(int.csvLine(['A', 'B', 'C']) === 'A;B;C'));

const csv = E.genererCSV(projetReel());
test('CSV commence par BOM UTF-8', () => ass(csv.charCodeAt(0) === 0xFEFF));
test('CSV contient nom projet + ouvrages', () => ass(csv.includes('Maison Dupont') && csv.includes('Maçonnerie') && csv.includes('Cloisons')));
test('CSV en-têtes du tableau', () => ass(csv.includes('Ouvrage;Élément;Type;Dimensions;Quantité;Unité;Matériau;')));
test('CSV élément sans matériau produit ligne vide', () => { const l = csv.split('\r\n').find((l) => l.includes('Mur refend')); ass(l && l.endsWith(';;;;;;;;')); });
test('CSV total général présent', () => ass(csv.includes('Total général HT') && csv.includes('8085,63')));

const html = E.genererRapportHTML(projetReel());
test('Rapport HTML5 + charset + @media print + A4', () => ass(/^<!DOCTYPE html>/i.test(html) && html.includes('charset="UTF-8"') && html.includes('@media print') && html.includes('A4')));
test('Rapport : ouvrages + matériaux + total', () => ass(html.includes('Ouvrage — Maçonnerie') && html.includes('Plaque BA13') && html.includes('Total général HT')));
test('Rapport : échappement HTML (XSS)', () => { const h = E.genererRapportHTML({ id: 'x', nom: '<script>x</script>', ouvrages: [] }); ass(!h.includes('<script>x</script>') && h.includes('&lt;script&gt;')); });
test('Rapport : projet vide ne casse pas', () => { const h = E.genererRapportHTML({ id: 'x', nom: 'Vide', ouvrages: [] }); ass(h.includes('Vide') && h.includes('aucun ouvrage')); });
test('Rapport : élément sans matériau mentionné', () => ass(html.includes('Aucun matériau')));

// Cohérence bout-en-bout : CSV / rapport / calcul interne
suite('cohérence bout-en-bout');
test('CSV / rapport / calcul interne : même montant à 2 décimales', () => {
  const p = projetReel();
  const calcul = P.calculerStatsProjet(p).montantHT;
  ass(proche(calcul, 8085.627, 1e-6), 'calcul: ' + calcul);
  ass(csv.includes('8085,63'), 'CSV arrondi');
  ass(html.includes('8 085,63') || html.includes('8 085,63'), 'rapport formaté');
});

// =========================================================================
// Bilan
// =========================================================================
console.log('\n==============================');
console.log(`TOTAL : ${nbOk} / ${nbTotal} tests réussis`);
if (echecs.length) {
  console.log('\nÉchecs :');
  echecs.forEach((e) => console.log(' - ' + e.nom + ' : ' + e.msg));
}
console.log('==============================');
process.exit(nbOk === nbTotal ? 0 : 1);
