# Tests de BatiCalc

BatiCalc est livré avec **118 tests automatiques** organisés en 4 suites,
une par module métier. Zéro framework, zéro installation : les tests
tournent soit directement dans un navigateur, soit en Node avec un shim
minimal.

---

## Lancer les tests dans un navigateur

C'est la méthode principale. Chaque suite est un fichier HTML autonome
dans `tests/`. Pour le lancer :

```bash
# Depuis la racine du projet, servez en local :
python3 -m http.server 8000

# Puis ouvrez dans votre navigateur :
# http://localhost:8000/tests/calculs.test.html
# http://localhost:8000/tests/storage.test.html
# http://localhost:8000/tests/projets.test.html
# http://localhost:8000/tests/export.test.html
```

Un tableau vert / rouge s'affiche en haut avec le nombre de tests réussis
et échoués. Chaque ligne est détaillée dans le tableau du bas.

> ⚠️ `tests/storage.test.html` utilise une clé LocalStorage de test
> (`baticalc.test`) distincte de l'application. **Vos vrais projets ne sont
> jamais touchés** par les tests.

---

## Compteurs par suite

| Fichier                        | Nombre de tests | Ce qui est couvert                                           |
|--------------------------------|-----------------|--------------------------------------------------------------|
| `tests/calculs.test.html`      | 28              | Conversions m/cm/mm, arrondis, surfaces, volumes, pertes     |
| `tests/storage.test.html`      | 55              | CRUD complet (projets, ouvrages, éléments, matériaux, catalogue), validation, migrations v1.0→v1.2, import/export |
| `tests/projets.test.html`      | 22              | Agrégats par ouvrage et projet, formule matériau, tri/filtre |
| `tests/export.test.html`       | 34              | CSV (format FR, échappement), rapport HTML (structure, XSS), cohérence |
| **Total**                      | **~118+**       |                                                              |

Les compteurs peuvent varier légèrement selon les regroupements. La
dernière exécution annoncée en v1.3 : **118 / 118 au vert**.

---

## Que couvrent les tests ?

### Calculs (`calculs.js`)
- Conversion vers / depuis les mètres pour m, cm, mm
- Refus des unités inconnues, valeurs négatives et NaN
- Arrondi half-away-from-zero (gère `1.005 → 1.01`, `2.345 → 2.35`)
- Surfaces, volumes, périmètres avec mélange d'unités
- Application de pertes en pourcentage (refuse les pourcentages négatifs)
- Calcul d'une ligne matériau et totalisation

### Stockage (`storage.js`)
- Store vide, store corrompu
- CRUD projets / ouvrages / éléments / matériaux / catalogue
- Toutes les validations (nom vide, type invalide, unité inconnue, valeurs
  négatives, champs manquants)
- Suppressions qui exigent `{ force: true }`
- Migrations automatiques v1.0 → v1.1 → v1.2 (sans perte de données)
- Import JSON refuse les fichiers invalides sans modifier l'état
- Trois modes d'import (ajouter, remplacer, écraser)
- Cycle complet export → effacer → import → données identiques
- **Prix du catalogue indépendants des prix des matériaux attribués aux
  projets** (test critique du modèle de données)

### Agrégats (`projets.js`)
- `quantiteElement` pour chaque type (surface, volume, longueur,
  périmètre, quantité)
- `calculerMateriau` avec consommation, pertes, prix (exemple BA13 vérifié
  au centime)
- `montantElement` avec un ou plusieurs matériaux
- `calculerStatsOuvrage`, `calculerStatsProjet`,
  `calculerStatsGlobales` (remontée correcte des totaux à travers la
  hiérarchie)
- Tri et filtre par nom, dates relatives

### Exports (`export.js`)
- Échappement CSV (séparateur, guillemets, retours ligne)
- Format numérique français (virgule décimale, BOM UTF-8)
- CSV complet : BOM, nom projet, en-têtes, un élément sans matériau
  donne quand même sa ligne, total général en pied
- Rapport HTML : DOCTYPE, charset, @media print, @page A4
- Rapport HTML : échappement anti-XSS confirmé (un `<script>` dans le nom
  de projet n'est pas exécuté)
- **Cohérence bout-en-bout** : le total affiché dans le CSV correspond au
  total du rapport HTML et au calcul interne de `projets.js`, au centime

---

## Lancer les tests en Node (ligne de commande)

Pour une exécution rapide en CI ou avant commit, un shim minimal de
`localStorage` suffit :

```js
// test-node.js
const _store = {};
global.localStorage = {
  getItem:    (k) => k in _store ? _store[k] : null,
  setItem:    (k, v) => { _store[k] = String(v); },
  removeItem: (k) => { delete _store[k]; },
};
global.window = {};

require('./js/calculs.js');
require('./js/storage.js');
require('./js/projets.js');
require('./js/export.js');

const S = window.BatiCalc.storage;
const P = window.BatiCalc.projets;
// ... écrivez vos assertions ...
```

```bash
node test-node.js
```

Les modules n'ont pas de dépendance à `document`, donc tout fonctionne
en Node. Seul `ui.js` nécessite un vrai navigateur.

---

## Ajouter un test

Chaque fichier `tests/*.test.html` suit la même structure :

```html
<script src="../js/calculs.js"></script>
<script src="../js/storage.js"></script>
<!-- ... -->
<script>
  const resultats = [];
  function test(nom, fn) {
    try { fn(); resultats.push({ nom, ok: true }); }
    catch (e) { resultats.push({ nom, ok: false, msg: e.message }); }
  }
  function assert(cond, msg) { if (!cond) throw new Error(msg || 'FAIL'); }

  test('mon nouveau test', () => {
    const resultat = maFonction(42);
    assert(resultat === 'attendu', 'résultat inattendu');
  });

  // Affichage dans le tableau ...
</script>
```

Ajoutez votre test dans la suite correspondant au module concerné et
vérifiez qu'il apparaît en vert dans le tableau.

---

## Qu'est-ce qui N'EST PAS testé automatiquement ?

- Le rendu visuel de l'UI (`ui.js` est testé à la main dans le navigateur)
- L'ouverture de la boîte d'impression du navigateur pour le PDF (dépend
  du navigateur)
- Le téléchargement effectif d'un fichier (le blob est généré correctement,
  mais le click sur le lien `<a download>` dépend du navigateur)

Pour ces aspects, faites un **test manuel** avant une release :

1. Créez un projet avec plusieurs ouvrages et plusieurs matériaux.
2. Vérifiez que les totaux remontent correctement sur le dashboard.
3. Exportez en JSON, videz le store, réimportez → les données doivent
   être identiques.
4. Exportez en CSV, ouvrez dans Excel ou LibreOffice → vérifiez qu'il n'y
   a pas de caractères cassés et que les décimales sont correctes.
5. Ouvrez le rapport PDF dans un nouvel onglet, faites Ctrl+P →
   l'aperçu d'impression doit montrer un document A4 propre avec la bonne
   pagination.
6. Basculez en mode sombre → tout doit rester lisible.
7. Redimensionnez la fenêtre pour tester le responsive (desktop, tablette,
   téléphone).
