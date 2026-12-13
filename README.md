# BatiCalc

[![Licence MIT](https://img.shields.io/badge/licence-MIT-blue.svg)](LICENSE)
[![tests](https://github.com/damiennnnn666/baticalc/actions/workflows/tests.yml/badge.svg)](https://github.com/damiennnnn666/baticalc/actions/workflows/tests.yml)
![version](https://img.shields.io/badge/version-1.5.1-brightgreen)

> Application web gratuite de métrés et de chiffrage pour l'économie de la construction.

## Pourquoi BatiCalc ?

**Le problème.** Dans l'économie de la construction, un chiffrage simple se
fait soit avec un logiciel métier payant (parfois cher et surdimensionné
pour un petit projet ou un étudiant), soit avec un tableur Excel bricolé
(sans contrôles d'unités, sans structure, avec des formules qui se cassent).

**La solution.** BatiCalc propose une structure claire **projet → ouvrage
→ élément → matériau** avec conversions d'unités automatiques, calcul des
pertes et des coûts, et exports propres (CSV, rapport imprimable). Tout
fonctionne **100 % côté navigateur** : aucun serveur, aucune base de
données, aucune inscription. Les données restent dans le navigateur de
l'utilisateur et sont exportables en JSON pour sauvegarde ou partage.

**Ce qui le distingue.** BatiCalc est **centré sur l'ouvrage** : un projet
est une liste d'ouvrages qui regroupent leurs éléments et leurs matériaux.
Cette hiérarchie correspond à la façon dont un économiste de la
construction raisonne. Les totaux remontent automatiquement à chaque
niveau, et le catalogue de matériaux est **découplé** des matériaux déjà
attribués (un changement de tarif ne corrompt jamais un ancien devis).

> **État actuel.** BatiCalc en est à la version 1.4 (décembre 2026). Le
> projet est récent, maintenu par un seul contributeur, et n'a pas encore
> été validé en production par un professionnel du bâtiment. Il est
> cependant fonctionnel et couvert par 118+ tests automatiques.

![Aperçu du tableau de bord](docs/img/dashboard.png)

---

## À qui s'adresse BatiCalc ?

- **Étudiants en BTS MEC** (Management Économique de la Construction) — pour
  les exercices de métrés, les descriptifs quantitatifs et les analyses
  d'offres.
- **Apprentis en bureau d'études** — pour s'entraîner sur des cas réels
  sans monopoliser un poste équipé d'un logiciel métier.
- **Artisans et petits bureaux** — pour un devis matière rapide sans
  installer de logiciel.
- **Formateurs** — pour enseigner le métré avec un outil libre que les
  élèves peuvent utiliser chez eux.

BatiCalc **ne prétend pas remplacer** un logiciel métier complet pour un
chantier suivi en production. Il remplit l'écart entre Excel et les
outils pros.

---

## Fonctionnalités (v1.4)

### Projets
- Créer, renommer, supprimer des projets (avec confirmation)
- Recherche par nom
- Export JSON (sauvegarde complète d'un projet ou de tout le store)
- Import JSON avec 3 modes : ajouter (recommandé), remplacer les projets de
  même ID, ou écraser tout le store

### Ouvrages (par projet)
- Organisation des métrés par lot : Terrassement, Fondations, Maçonnerie,
  Cloisons, Revêtements, Peinture, etc.
- Nom + description libre
- Accordéon dépliable avec statistiques par ouvrage

### Éléments (par ouvrage)
- Cinq types de métré : **longueur**, **surface**, **volume**, **périmètre**
  rectangulaire, **quantité** (nombre d'unités)
- Dimensions avec **sélecteur d'unité par dimension** : m, cm ou mm
- **Conversion automatique en interne** vers des mètres : impossible de se
  tromper en mélangeant les unités
- Aperçu du calcul en direct pendant la saisie

### Matériaux (par élément)
- Nom, unité (m, ml, m², m³, u, kg, sac, l), consommation par unité
  d'élément, pourcentage de pertes, prix unitaire HT
- Calcul automatique en 3 étapes :
  - **Quantité de base** = quantité élément × consommation
  - **Quantité commandée** = quantité de base × (1 + pertes / 100)
  - **Total HT** = quantité commandée × prix unitaire
- Pré-remplissage depuis un **catalogue de matériaux** réutilisables

### Catalogue de matériaux
- Catalogue commun à tous les projets (nom, catégorie, unité, prix, conso et
  pertes par défaut)
- **Les prix d'un matériau du catalogue NE MODIFIENT PAS** les matériaux
  déjà attribués aux éléments (copie, pas de lien vivant) → un prix qui
  évolue dans le catalogue ne corrompt pas vos anciens devis

### Exports
- **CSV** compatible Excel et LibreOffice (BOM UTF-8, séparateur `;`,
  décimales à virgule — standards français). Une ligne par matériau, avec
  dimensions, quantités, pertes, prix et total HT. Les éléments sans
  matériau apparaissent quand même.
- **Rapport imprimable PDF** : document HTML autonome avec page de garde,
  synthèse, récapitulatif par ouvrage, détail par élément et matériaux,
  sous-totaux et total général. `@media print` pour un rendu A4 propre
  avec pagination correcte des tableaux. L'enregistrement en PDF se fait
  via le dialogue d'impression du navigateur (Ctrl+P).

### Interface
- Design professionnel, moderne, sobre, inspiré des outils SaaS
- Palette identitaire : **bleu ardoise** `#263746`, **orange chantier**
  `#E68A45`
- **Mode sombre** avec basculement manuel ou détection de la préférence
  système, préférence persistée
- Responsive : sidebar fixe sur desktop, barre horizontale sur tablette et
  mobile

![Aperçu mode sombre](docs/img/dashboard-dark.png)

### Rapport imprimable

![Rapport PDF — page de garde](docs/img/rapport-garde.png)

![Rapport PDF — synthèse et détail](docs/img/rapport-synthese.png)

---

## Installation

BatiCalc n'a **aucune dépendance** à installer. Trois options :

### Option 1 : ouvrir directement depuis votre disque

1. [Téléchargez le projet](https://github.com/damiennnnn666/baticalc) (ou
   `git clone`).
2. Double-cliquez sur `index.html`. Ça s'ouvre dans votre navigateur et c'est
   tout.

### Option 2 : servir en local (recommandé pour développer)

```bash
# Avec Python 3 (préinstallé partout)
python3 -m http.server 8000

# Puis ouvrir dans le navigateur :
# http://localhost:8000
```

### Option 3 : héberger sur un serveur statique

N'importe quel hébergeur de fichiers statiques fait l'affaire : GitHub Pages,
Netlify, Vercel, Infomaniak… Il suffit de pousser le dossier.

---

## Utilisation rapide

1. Ouvrez `index.html`.
2. Cliquez **« Nouveau projet »** en haut à droite et nommez-le.
3. Dans le détail du projet, cliquez **« Nouvel ouvrage »** (ex. Maçonnerie).
4. Dans l'ouvrage, cliquez **« Ajouter un élément »** et choisissez un type
   (surface, volume…). Saisissez les dimensions.
5. Dans la ligne de l'élément, cliquez **« Matériaux »** pour lui associer
   un ou plusieurs matériaux (depuis le catalogue ou à la main).
6. Tous les totaux se calculent et remontent automatiquement sur le
   tableau de bord.
7. Pour exporter : boutons **JSON** / **CSV** / **Rapport PDF** dans l'en-tête
   du projet.

Les données sont sauvegardées dans votre navigateur. **Pensez à exporter en
JSON régulièrement** pour ne pas les perdre si vous videz le cache.

---

## Architecture

```
baticalc/
├── index.html              # Point d'entrée unique (SPA légère)
├── css/
│   ├── style.css           # Thème (variables CSS), layout, sidebar, dashboard
│   └── components.css      # Boutons, champs, tableaux, modales, toasts, etc.
├── js/
│   ├── calculs.js          # Fonctions pures de calcul (m²/m³/pertes/arrondis)
│   ├── storage.js          # Persistance LocalStorage + migration de schéma
│   ├── projets.js          # Agrégats (stats projet, ouvrage, montants)
│   ├── export.js           # Export CSV + génération HTML du rapport
│   └── ui.js               # Routage, rendu DOM, modales, événements
├── tests/
│   ├── calculs.test.html   # Tests manuels à ouvrir dans un navigateur
│   ├── storage.test.html
│   ├── projets.test.html
│   └── export.test.html
├── docs/
│   └── img/                # Captures d'écran
├── README.md
├── LICENSE
├── CONTRIBUTING.md
└── CHANGELOG.md
```

Voir [`docs/architecture.md`](docs/architecture.md) pour les détails :
responsabilités de chaque module, schéma des données, règle de migration,
flux d'un calcul complet.

---

## Technologies

- **HTML5**, **CSS3** (variables, grid, flexbox, `@media print`, `@page`)
- **JavaScript vanilla** (ES2020+) — zéro framework, zéro build, zéro dépendance
- **LocalStorage** pour la persistance côté client
- **Élément natif `<dialog>`** pour les modales (piège à focus, ESC, backdrop
  gérés par le navigateur)

Aucune bibliothèque externe, aucune transpilation. Chaque fichier est lisible
par un débutant qui connaît un peu de JavaScript.

---

## Tests

4 fichiers de tests sont inclus. Chacun s'ouvre directement dans le
navigateur et affiche un tableau vert / rouge :

```bash
# Depuis la racine du projet, servir en local :
python3 -m http.server 8000

# Puis ouvrir dans le navigateur :
# http://localhost:8000/tests/calculs.test.html
# http://localhost:8000/tests/storage.test.html
# http://localhost:8000/tests/projets.test.html
# http://localhost:8000/tests/export.test.html
```

**118+ tests automatiques au total.** Ils couvrent :
- Conversions m / cm / mm, arrondis, calculs géométriques, pertes
- CRUD projets, ouvrages, éléments, matériaux, catalogue
- Validation stricte des entrées (unités inconnues, valeurs négatives,
  schémas incomplets)
- Migrations de schéma v1.0 → v1.1 → v1.2
- Import / export JSON (avec fichiers d'anciennes versions)
- Export CSV (contenu, échappement, encodage)
- Génération du rapport HTML (structure, échappement anti-XSS, cohérence
  des totaux)
- **Cohérence bout-en-bout** entre calcul interne, CSV et rapport

Un **runner Node** (`tests/node-runner.mjs`) exécute la même suite depuis
la ligne de commande et sert à l'intégration continue :

```bash
node tests/node-runner.mjs
```

Voir [`docs/tests.md`](docs/tests.md) pour la stratégie de test.

---

## Limites actuelles

Pour être honnête, BatiCalc v1.4 a encore des limites :

- **Métré stocké localement** — si vous changez de navigateur ou videz le
  cache, vos données sont perdues (à moins d'exporter en JSON avant).
  Pas de synchronisation cloud.
- **LocalStorage** est limité à environ 5 Mo par navigateur. Largement
  suffisant pour des centaines de projets, mais pas infini.
- **Rapport PDF** : généré par le dialogue d'impression du navigateur, pas
  par une bibliothèque PDF native. Résultat propre et universel, mais vous
  devez faire Ctrl+P après ouverture du rapport.
- **Pas d'export .xlsx** (Excel natif) — seulement CSV (qui s'ouvre
  très bien dans Excel grâce au BOM UTF-8).
- **Pas de multi-utilisateurs** ni de collaboration en temps réel.
- **Pas de bibliothèque de prix pré-remplie** — le catalogue est vide au
  départ, à vous de le remplir avec vos prix.
- **Pas testé en production par un professionnel du bâtiment à ce jour.**
  Le logiciel est utilisable mais sa fiabilité en usage réel reste à
  valider.

---

## Licence

[MIT](LICENSE) — vous pouvez utiliser, modifier et redistribuer librement,
y compris à des fins commerciales, à condition de conserver la mention
de copyright.

---

## Contribuer

Les contributions sont bienvenues ! Lisez d'abord :

- [`CONTRIBUTING.md`](CONTRIBUTING.md) — conventions et marche à suivre
- [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md) — code de conduite
- [`SECURITY.md`](SECURITY.md) — comment signaler une faille

Pour vous orienter :

- [`docs/architecture.md`](docs/architecture.md) — organisation du code
- [`docs/utilisation.md`](docs/utilisation.md) — guide utilisateur
- [`docs/tests.md`](docs/tests.md) — stratégie de test
- [`docs/ROADMAP.md`](docs/ROADMAP.md) — pistes envisagées

---

## Changelog

Voir [`CHANGELOG.md`](CHANGELOG.md) pour l'historique des versions.
