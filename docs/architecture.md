# Architecture de BatiCalc

Ce document décrit l'organisation du code, le modèle de données et les
grandes règles d'architecture.

---

## Vue d'ensemble

BatiCalc est une **SPA (Single Page Application) légère** servie depuis
un unique `index.html` et quatre modules JavaScript, sans dépendance
externe ni étape de build.

```
┌─────────────────────────────────────────────────────────────────┐
│                         Navigateur                               │
│                                                                   │
│   ┌──────────────────────────┐    ┌───────────────────────┐     │
│   │  index.html + CSS        │    │  LocalStorage         │     │
│   │  ─ sidebar + vues        │◄──►│  clé: baticalc.v1     │     │
│   │  ─ modales <dialog>      │    │  JSON sérialisé       │     │
│   └──────────┬───────────────┘    └───────────▲───────────┘     │
│              │                                 │                 │
│              ▼                                 │                 │
│   ┌──────────────────────────────────────────────────────┐     │
│   │  ui.js  (rendu DOM, routage, événements, modales)    │     │
│   └──────────┬───────────────────────────────────────────┘     │
│              │                                                   │
│              ▼                                                   │
│   ┌──────────┐  ┌──────────┐  ┌───────────┐  ┌──────────┐     │
│   │ projets  │  │ storage  │  │ calculs   │  │ export   │     │
│   │ (agrégat)│◄►│ (CRUD)   │  │ (pur math)│  │ (CSV/HTML)     │
│   └──────────┘  └──────────┘  └───────────┘  └──────────┘     │
│                                                                   │
└─────────────────────────────────────────────────────────────────┘
```

---

## Responsabilités par module

### `js/calculs.js` — Mathématiques pures

**Zéro effet de bord, zéro DOM, zéro LocalStorage.** Toutes les fonctions
prennent des entrées, renvoient des sorties. C'est ce qui permet de les
tester sans navigateur.

Contient :
- Conversions d'unités : `versMetres()`, `depuisMetres()`
- Arrondis : `arrondir()` (half-away-from-zero avec epsilon pour gérer
  `1.005 → 1.01`), `formaterNombre()`, `formaterEuros()`
- Géométrie : `longueur()`, `surface()`, `volume()`, `perimetreRectangle()`
- Métier : `appliquerPertes()`, `coutTotal()`, `calculerLigneMateriau()`,
  `totaliserMontants()`

**Règle d'or interne** : on calcule toujours en mètres (conversion à
l'entrée), on garde la précision maximale pendant les calculs intermédiaires,
on n'arrondit qu'à **l'affichage**.

### `js/storage.js` — Persistance et validation

Point unique d'accès à LocalStorage. Rien d'autre n'écrit dans la clé
`baticalc.v1`.

Contient :
- Constantes de schéma : `SCHEMA_VERSION`, `VERSIONS_SUPPORTEES`,
  `TYPES_ELEMENT`, `UNITES_LONGUEUR`, `UNITES_MATERIAU`
- Génération d'IDs : `genererId(prefixe)` → `'p_lk3f2x'`
- Migration : `migrerStore()` qui enchaîne v1.0 → v1.1 → v1.2 selon la
  version détectée
- Validation : `validerProjet()`, `validerOuvrage()`, `validerElement()`,
  `validerMateriau()`, `validerCatalogueItem()`, `validerStore()`
- CRUD : projets, ouvrages, éléments, matériaux, catalogue
- Import / Export JSON

**Règle d'or** : toute écriture passe par `validerStore()`. Si invalide,
rien n'est écrit. Toutes les actions destructrices (supprimer, écraser)
exigent `{ force: true }` — l'UI doit avoir demandé confirmation avant.

### `js/projets.js` — Agrégats métier

Fonctions pures qui traversent la hiérarchie **projet → ouvrages →
éléments → matériaux** pour produire des statistiques.

Contient :
- `quantiteElement(element)` → `{ valeur, unite }` selon le type
- `calculerMateriau(qElement, materiau)` →
  `{ quantiteBase, quantiteCommande, montantHT }`
- `montantElement(element)` — somme des matériaux de l'élément
- `calculerStatsOuvrage(ouvrage)` — nombre d'éléments et de matériaux,
  volume / surface / longueur / quantité / montant HT cumulés
- `calculerStatsProjet(projet)`, `calculerStatsGlobales(projets)`
- Tri, filtre, formatage de dates

### `js/export.js` — Exports CSV et HTML

Fonctions pures qui produisent des chaînes. Pas de téléchargement ici :
l'UI s'occupe de créer le `<a download>`.

Contient :
- `genererCSV(projet)` — BOM UTF-8, séparateur `;`, échappement correct,
  compatible Excel et LibreOffice français
- `genererRapportHTML(projet)` — document HTML complet autonome, avec CSS
  inliné, page de garde, synthèse et détail par ouvrage, format A4 à
  l'impression

### `js/ui.js` — Interface

**Le seul module autorisé à toucher au DOM.** Contient tout le reste :

- Routage par hash : `#dashboard`, `#projets`, `#projet/<id>`, `#catalogue`
- Rendu des vues (dashboard, liste projets, détail projet, catalogue)
- Modales natives `<dialog>` avec gestion du focus
- CRUD complet (ouvrages, éléments, matériaux, catalogue)
- Système de toasts
- Bascule thème clair / sombre
- Téléchargement de fichiers

---

## Modèle de données (schéma v1.2)

```
store = {
  version: "1.2",
  updatedAt: "2026-12-06T22:00:00.000Z",
  projets: [
    {
      id: "p_lk3f2x",
      nom: "Maison Dupont — RDC",
      createdAt: "2026-11-15T10:00:00.000Z",
      updatedAt: "2026-12-06T22:00:00.000Z",
      ouvrages: [
        {
          id: "o_a9b2c",
          nom: "Maçonnerie",
          description: "Lot 03 — murs et planchers",
          elements: [
            {
              id: "e_xy12",
              nom: "Dalle béton RDC",
              type: "volume",                          // longueur | surface | volume | perimetre | quantite
              dimensions: {
                longueur: { valeur: 10, unite: "m" },  // unite: m | cm | mm
                largeur:  { valeur: 8,  unite: "m" },
                hauteur:  { valeur: 20, unite: "cm" }
                // type "quantite" : { nombre: 12 }
              },
              materiaux: [
                {
                  id: "m_az09",
                  nom: "Béton C25/30",
                  unite: "m3",                          // m | ml | m2 | m3 | u | kg | sac | l
                  consommation: 1,                       // qté matériau par unité d'élément
                  pourcentagePertes: 5,
                  prixUnitaire: 145,
                  catalogueId: "c_xx"                   // optionnel, référence au catalogue
                }
              ]
            }
          ]
        }
      ]
    }
  ],
  catalogue: [
    {
      id: "c_xx",
      nom: "Béton C25/30",
      unite: "m3",
      categorie: "Gros œuvre",                          // optionnel
      prixUnitaire: 145,
      consommationDefaut: 1,                            // optionnel
      pourcentagePertesDefaut: 5                        // optionnel
    }
  ]
}
```

### Règle cruciale sur le catalogue

Quand un matériau du catalogue est ajouté à un élément, ses valeurs sont
**copiées** dans le matériau de l'élément. Modifier le prix d'un item du
catalogue **ne change pas** les matériaux déjà attribués aux projets.

Le champ `catalogueId` sur un matériau de projet n'est qu'une référence
d'origine : il permet d'afficher un badge « catalogue » dans l'UI, mais
il n'est jamais déréférencé pour relire les valeurs du catalogue.

---

## Flux d'un calcul complet (exemple)

Pour afficher le montant HT total d'un projet dans le tableau de bord :

```
1. ui.js:rendreDashboard()
   └─► P.calculerStatsGlobales(projets)
         └─► pour chaque projet :
               P.calculerStatsProjet(projet)
                 └─► pour chaque ouvrage :
                       P.calculerStatsOuvrage(ouvrage)
                         └─► pour chaque élément :
                               q = P.quantiteElement(el)
                                 └─► C.volume(d.longueur, d.largeur, d.hauteur)
                                       └─► C.versMetres(…, …) × 3
                               m = P.montantElement(el)
                                 └─► pour chaque matériau :
                                       P.calculerMateriau(q, mat)
                                         └─► C.appliquerPertes(q × conso, pertes)
                                         └─► C.coutTotal(…, prix)
                               stats.montantHT += m
```

Les calculs ne sont **jamais stockés** : ils sont recalculés à la volée
chaque fois qu'une vue est rendue. Avantage : impossible d'avoir une
désynchronisation entre dimensions et totaux. Inconvénient : léger coût CPU
sur des gros projets (acceptable jusqu'à plusieurs milliers d'éléments).

---

## Migration de schéma

La fonction `migrerStore(data)` dans `storage.js` applique les migrations
en cascade selon la version détectée :

- **v1.0 → v1.1** : les éléments directement rattachés au projet
  (`projet.elements`) sont regroupés dans un ouvrage « Général » créé
  automatiquement (`projet.ouvrages = [{ nom: 'Général', elements: [...] }]`).
- **v1.1 → v1.2** : chaque matériau reçoit le champ `unite` (renommé depuis
  `uniteFacturation`) et `consommation: 1` par défaut (préserve le
  comportement v1.1 où consommation était implicitement 1). Un tableau
  `catalogue: []` est ajouté au store.

Après migration, la version est bumpée. Le store écrit sur disque est
toujours dans la version courante.

Tout import JSON passe aussi par `migrerStore()` avant validation, donc
un fichier exporté sur une ancienne version reste importable.

---

## Sécurité

- **XSS** : tout texte utilisateur passé au DOM est échappé via la
  fonction `esc()` de `ui.js` (pour les valeurs injectées via
  `innerHTML`). Pour le rapport HTML généré, la fonction `esc()`
  locale à `export.js` fait la même chose.
- **Validation stricte à la lecture** : un store LocalStorage corrompu
  n'est jamais affiché — on retombe sur un store vide, et le contenu
  corrompu est préservé (l'utilisateur peut aller le voir dans la
  console du navigateur).
- **Pas d'`eval` ni de `new Function`** : aucun code n'est généré ni
  exécuté depuis les données.
- **Actions destructrices verrouillées** : impossible de supprimer par
  accident, le flag `{ force: true }` doit être passé explicitement par
  l'UI après confirmation utilisateur.

---

## Routage

Géré par hash dans `ui.js:vueCourante()`. Les routes supportées :

| Hash              | Vue                                        |
|-------------------|--------------------------------------------|
| `#dashboard`      | Tableau de bord                            |
| `#projets`        | Liste des projets                          |
| `#projet/<id>`    | Détail d'un projet                         |
| `#catalogue`      | Catalogue matériaux                        |
| `#metres`         | Placeholder (vue future)                   |

Un hash inconnu renvoie vers `#dashboard`. Le changement de hash déclenche
`naviguer()` qui affiche la bonne section et met à jour l'état actif de
la sidebar.
