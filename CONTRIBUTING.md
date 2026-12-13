# Contribuer à BatiCalc

Merci de l'intérêt que vous portez à ce projet ! BatiCalc est un outil
communautaire : toute contribution (bug, suggestion, correction, nouvelle
fonctionnalité) est la bienvenue.

---

## Avant de commencer

1. **Ouvrez une issue** sur GitHub pour décrire ce que vous voulez faire,
   avant de coder. Ça évite les doublons et permet d'en discuter.
2. **Testez l'application** dans son état actuel en servant le projet en
   local (`python3 -m http.server 8000`) pour comprendre le fonctionnement.
3. **Lisez** `docs/architecture.md` pour comprendre la répartition des
   responsabilités entre les modules.

---

## Règles du projet

### Zéro dépendance

BatiCalc tourne **sans aucune bibliothèque externe, sans build, sans
transpilation**. C'est délibéré : on veut qu'un débutant puisse ouvrir le
code source et comprendre chaque ligne. Toute PR qui introduit une
dépendance (npm, CDN, framework) sera refusée sauf raison impérieuse
clairement justifiée.

### Séparation des responsabilités

Les modules JavaScript ont des rôles bien définis à ne pas mélanger :

| Module        | Rôle                                                     | Peut toucher au DOM ? |
|---------------|----------------------------------------------------------|-----------------------|
| `calculs.js`  | Mathématiques pures (conversions, pertes, arrondis)      | **Non**               |
| `storage.js`  | Persistance LocalStorage, validation, CRUD               | **Non**               |
| `projets.js`  | Agrégats métier (stats ouvrages/projets)                 | **Non**               |
| `export.js`   | Génération de chaînes CSV et HTML                        | **Non**               |
| `ui.js`       | Rendu DOM, routage, modales, événements                  | **Oui**               |

Si une fonction peut être pure, elle doit l'être : ça la rend testable sans
navigateur (en Node, ou dans les fichiers `tests/*.test.html`).

### Palette de couleurs

Toute nouvelle couleur doit passer par une variable CSS dans `css/style.css`,
dans le bloc `:root` et son équivalent `[data-theme="dark"]`. Pas de couleur
en dur dans les composants.

La palette identitaire est :

- **Bleu ardoise** : `#263746` (marque, sidebar, texte principal)
- **Orange chantier** : `#E68A45` (actions importantes, accents)
- **Gris clair** : `#F3F5F7` (fonds d'application)
- **Blanc** : `#FFFFFF` (cartes, tableaux)

### Accessibilité

Toute PR doit maintenir :
- Navigation clavier complète (tabulation, Entrée, Espace, ESC)
- Attributs `aria-label` sur les boutons sans texte
- `role` et `aria-*` cohérents sur les composants interactifs
- Contrastes WCAG AA minimum (en clair et en sombre)
- Focus visible sur tout élément interactif

### Mode sombre

Chaque nouveau composant doit fonctionner en clair **et** en sombre. Vous
pouvez tester en cliquant sur le bouton « Thème » en bas de la sidebar.

### Tests

Toute PR qui modifie ou ajoute une fonction de `calculs.js`, `storage.js`,
`projets.js` ou `export.js` doit :

1. Faire passer **tous les tests existants** sans modification.
2. Ajouter des tests pour la nouvelle fonctionnalité.

Pour exécuter les tests, servez le projet en local puis ouvrez chaque
fichier `tests/*.test.html` dans le navigateur. Un tableau vert / rouge
s'affiche en haut.

Pour une exécution rapide depuis la ligne de commande, les mêmes tests
peuvent être lancés en Node avec un shim localStorage minimal (voir
`docs/tests.md`).

### Commits

- Messages de commit **en français**, à l'impératif.
- Un commit = une modification logique.
- Référencez l'issue concernée : `fix: corrige le calcul des pertes (#42)`.

Exemples :

```
feat: ajoute l'export CSV du métré complet
fix: calcul des pertes refusait 0% comme valeur
docs: ajoute une section Installation au README
refactor: extrait le rendu de la modale matériau dans sa propre fonction
```

### Pull Requests

- Une PR = une fonctionnalité ou un fix, pas plusieurs choses non liées.
- Décrivez ce que la PR change et pourquoi.
- Ajoutez une entrée dans `CHANGELOG.md` sous une section `[Non publié]`
  si elle n'existe pas déjà.
- Vérifiez que tous les tests passent.
- Si vous changez l'interface, joignez une capture d'écran.

---

## Évolution du schéma de données

Si vous modifiez la structure des données stockées en LocalStorage :

1. Bumpez `SCHEMA_VERSION` dans `js/storage.js` (ex. `'1.2'` → `'1.3'`).
2. Ajoutez-la à `VERSIONS_SUPPORTEES`.
3. Ajoutez une étape de migration dans `migrerStore()` qui transforme la
   version précédente vers la nouvelle, **sans perte de données**.
4. Ajoutez un test qui charge un store de l'ancienne version et vérifie que
   la migration se fait correctement.
5. Documentez le changement dans `CHANGELOG.md` et `docs/architecture.md`.

---

## Idées de contributions bienvenues

Pour vous lancer si vous ne savez pas par où commencer :

- Sous-totaux par ouvrage dans l'export CSV.
- Export réellement .xlsx (nécessiterait une petite bibliothèque interne).
- Bibliothèque de prix pré-remplie (béton standard, BA13, carrelage, etc.).
- Tri / filtre / catégorie dans la vue Catalogue quand il grandit.
- Duplication de projet ou d'ouvrage.
- Traductions (anglais, espagnol).
- Mode « plein écran » du rapport PDF pour aperçu avant impression.

---

## Code de conduite

Soyez respectueux, bienveillant et constructif dans les échanges. Les
remarques techniques sont faites sur le code, pas sur les personnes. Les
questions de débutants sont les bienvenues — tout le monde a commencé
quelque part.
