# Changelog

Toutes les évolutions notables de BatiCalc sont consignées ici.

Le format suit [Keep a Changelog](https://keepachangelog.com/fr/1.1.0/) et le
projet respecte le [versionnement sémantique](https://semver.org/lang/fr/).

---

## [1.5.1] — 2026-12-13

### Corrigé
- **Bug critique** : la création d'un projet échouait avec l'erreur
  `Cannot read properties of undefined (reading 'creerProjet')`. Cause :
  `calculs.js` et `storage.js` déclaraient tous deux
  `const UNITES_LONGUEUR` au top-level, ce qui provoquait une
  `SyntaxError` au chargement de `storage.js` dans le navigateur. Résultat :
  `window.BatiCalc.storage` restait undefined, et l'application plantait à
  la première action utilisateur.

### Modifié
- `js/calculs.js` et `js/storage.js` sont désormais encapsulés dans une
  IIFE, comme les 3 autres modules (`projets.js`, `export.js`, `ui.js`),
  pour isoler leurs constantes top-level du scope global du document.

### Tests
- `tests/node-runner.mjs` n'ajoute plus de wrapper IIFE artificiel lors du
  chargement — chaque module doit maintenant se charger proprement dans
  un scope partagé, comme dans le navigateur. Ce changement **reproduit
  les conditions de production** et empêche la réapparition du bug.
- **3 nouveaux tests d'intégration** ajoutés : exposition de
  `window.BatiCalc.{calculs,storage,projets,export}`, présence effective
  de `storage.creerProjet` comme fonction, et test de chargement
  concaténé (comme dans un bundle) sans collision de constantes.

### Note
Aucune nouvelle fonctionnalité, aucun changement du schéma de données,
aucune modification de comportement. Uniquement la correction du bug
critique et le renforcement du harnais de test.

---

## [1.5.0] — 2026-12-06

### Ajouté
- `CODE_OF_CONDUCT.md` — Contributor Covenant 2.1 adapté en français.
- `SECURITY.md` — politique de signalement de vulnérabilités.
- `.github/ISSUE_TEMPLATE/` — templates bug, feature, config.yml.
- `.github/PULL_REQUEST_TEMPLATE.md` — checklist contributeur.
- `.github/workflows/tests.yml` — intégration continue GitHub Actions.
- `tests/node-runner.mjs` — runner Node de la suite de tests (86 tests
  condensés, lancé par la CI à chaque push et chaque PR).
- `docs/ROADMAP.md` — feuille de route transparente, sans promesse.

### Modifié
- `README.md` : ajout en tête d'une section « Pourquoi / À qui / Ce qui
  le distingue » plus explicite ; badges licence, tests, version ;
  mention explicite de l'état réel du projet (âge, absence de communauté,
  non-validation en production) ; liens enrichis vers tous les nouveaux
  documents.

### Note
Aucune modification du code applicatif dans cette version — uniquement
préparation du dépôt pour la publication Open Source.

---

## [1.4.0] — 2026-12-06

### Ajouté
- Documentation complète : `README.md`, `LICENSE` (MIT), `CONTRIBUTING.md`,
  `docs/architecture.md`, `docs/utilisation.md`, `docs/tests.md`.
- Captures d'écran dans `docs/img/`.

### Corrigé
- Modales matériau : lorsqu'on annule l'ajout ou l'édition d'un matériau
  (ESC, clic sur le backdrop, bouton Annuler), le panneau parent des
  matériaux de l'élément se rouvre automatiquement au lieu de laisser
  l'utilisateur sur la vue détail sans rien d'ouvert.
- Même correction pour la confirmation de suppression de matériau.
- Reset propre du contexte matériau quand l'utilisateur ferme le panneau.

### Modifié
- Numéro de version affiché en sidebar : `v1.4`.

---

## [1.3.0] — 2026-12-06

### Ajouté
- **Export CSV** complet du métré d'un projet, compatible Excel et
  LibreOffice (BOM UTF-8, séparateur `;`, virgule décimale). Une ligne par
  matériau, avec dimensions, consommations, pertes, quantités commandées,
  prix unitaires et totaux HT.
- **Rapport imprimable** : document HTML autonome généré pour le projet,
  ouvert dans un nouvel onglet, imprimable en PDF via `Ctrl+P`. Format A4
  avec `@page` et `@media print` dédiés, page de garde, synthèse, un
  ouvrage par section, détail élément + matériaux, sous-totaux et total
  général.
- Boutons **JSON / CSV / Rapport PDF** dans l'en-tête de la vue détail
  projet.
- Nouveau module `js/export.js` (fonctions pures).
- Nouveau fichier de tests `tests/export.test.html`.

### Tests
- 21 nouveaux tests sur l'export CSV (contenu, échappement, cohérence
  des totaux).
- 13 nouveaux tests sur la génération du rapport HTML (structure,
  échappement anti-XSS, montants).
- 1 test de cohérence bout-en-bout entre calcul interne, CSV et rapport.
- **Total : 118 tests au vert**.

---

## [1.2.0] — 2026-12-01

### Ajouté
- **Matériaux par élément** avec nouveau champ `consommation` (quantité de
  matériau par unité d'élément) et champ `unite` (m, ml, m², m³, u, kg,
  sac, l).
- Calcul détaillé par matériau : quantité de base, quantité commandée avec
  pertes, total HT.
- **Catalogue de matériaux** réutilisable entre projets (nom, catégorie,
  unité, prix, consommation et pertes par défaut).
- Vue dédiée `#catalogue` dans la sidebar (remplace le placeholder
  « Matériaux » → devient « Catalogue matériaux »).
- Panneau modale « Matériaux de l'élément » avec CRUD complet et aperçu
  des calculs en direct.
- Pré-remplissage depuis le catalogue dans le formulaire d'ajout matériau.

### Modifié
- Schéma de données bumpé à **v1.2**. Migration automatique depuis
  v1.1 : les matériaux existants reçoivent `unite` (renommé depuis
  `uniteFacturation`) et `consommation: 1` (comportement v1.1 préservé).
- Montant HT remonte automatiquement du matériau → élément → ouvrage →
  projet → dashboard global.

### Important
- **Les prix du catalogue n'affectent pas** les matériaux déjà attribués
  (copie au moment de l'ajout, pas de lien vivant). Un test automatique
  le vérifie.

---

## [1.1.0] — 2026-11-30

### Ajouté
- **Ouvrages** : couche intermédiaire entre projet et éléments (ex.
  Terrassement, Maçonnerie, Peinture). Chaque projet contient maintenant
  une liste d'ouvrages, chaque ouvrage contient ses éléments.
- **Vue détail projet** accessible via `#projet/<id>` avec en-tête,
  4 cartes stats, accordéon d'ouvrages dépliables.
- **Cinq types d'éléments** : longueur, surface, volume, périmètre
  rectangulaire, et **quantité** (nombre d'unités, nouveau).
- Formulaire d'ajout d'élément **dynamique** selon le type (dimensions
  requises différentes).
- Sélecteur d'unité par dimension (m, cm, mm).
- Aperçu du calcul en direct pendant la saisie.
- Modales de suppression avec confirmation pour ouvrages et éléments.
- Lien « Retour à la liste » dans la vue détail.
- Clic sur une ligne de projet dans la liste → ouvre son détail (support
  clavier Entrée / Espace).

### Modifié
- Schéma de données bumpé à **v1.1**. Migration automatique depuis
  v1.0 : les éléments existants d'un projet sont regroupés dans un
  ouvrage « Général » créé automatiquement.

---

## [1.0.0] — 2026-11-29

### Ajouté
- Première version fonctionnelle.
- **Projets** : création, renommage, suppression, recherche.
- **Éléments de métré** (surface, volume, longueur, périmètre) avec
  dimensions en m, cm ou mm. Conversion automatique en interne.
- **Calculs** : surface, volume, périmètre rectangulaire, application
  de pertes en pourcentage, totalisation.
- **Persistance LocalStorage** avec validation stricte à la lecture et
  à l'écriture.
- **Import / Export JSON** avec 3 modes (ajouter, remplacer, écraser).
- **Tableau de bord** avec statistiques globales (nombre de projets,
  volume cumulé, montant total HT).
- **Interface** : sidebar + dashboard moderne, modales natives `<dialog>`,
  toasts, mode clair / sombre basculable avec préférence persistée,
  responsive mobile.
- **Palette** : bleu ardoise `#263746`, orange chantier `#E68A45`, gris
  clair `#F3F5F7`.
- **Tests** : 60 tests au vert répartis sur calculs.js et storage.js.

### Architecture
- 100 % côté navigateur, aucune dépendance, aucun build.
- Séparation stricte : `calculs.js` (pur), `storage.js` (persistance),
  `projets.js` (métier/agrégats), `ui.js` (DOM/événements).
