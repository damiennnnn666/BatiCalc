# Feuille de route

Ce document présente les directions possibles pour BatiCalc, **sans
engagement** sur les dates ni sur le fait que chaque idée sera
effectivement développée. Les choix dépendront des retours utilisateurs,
des contributions reçues et du temps disponible.

L'historique des versions publiées se trouve dans [`CHANGELOG.md`](../CHANGELOG.md).

---

## État actuel

BatiCalc en est à la version **1.4**. Les fonctionnalités de base sont
en place et couvertes par des tests automatiques :

- Gestion projets → ouvrages → éléments → matériaux
- Conversions d'unités automatiques
- Calculs de pertes et de coûts
- Catalogue de matériaux réutilisables
- Export JSON / CSV
- Rapport imprimable
- Mode clair et sombre

Le projet est utilisable en l'état pour des métrés simples. Il **n'a pas
encore été validé en production** par un professionnel du bâtiment.

---

## Pistes envisagées

Les idées suivantes sont des pistes, pas des promesses. Elles ne sont ni
priorisées ni datées.

### Améliorations mineures

- Sous-totaux par ouvrage dans l'export CSV
- Duplication d'un projet, d'un ouvrage ou d'un élément
- Recherche et filtre par catégorie dans la vue Catalogue
- Tri des colonnes dans les tableaux de projets et de matériaux
- Impression directe du rapport sans passer par un nouvel onglet

### Pistes plus structurantes (nécessitent une discussion préalable)

- Bibliothèque de matériaux pré-remplie (béton, BA13, carrelage…) sous
  forme de fichier JSON téléchargeable
- Export au format Excel natif (.xlsx) — impliquerait une petite
  bibliothèque interne, à évaluer vis-à-vis de la règle "zéro dépendance"
- Variantes TVA : chiffrage HT + TTC
- Support de modes de métré complémentaires (triangle, trapèze, cercle,
  cylindre…)
- Traductions (anglais en priorité)

### Pistes explorées mais pas retenues à ce stade

- Backend et synchronisation cloud → va à l'encontre du principe
  "100 % local, zéro inscription"
- Framework JavaScript (React, Vue, Svelte…) → va à l'encontre du
  principe "zéro dépendance, zéro build"
- Génération de PDF via bibliothèque dédiée → le flux Ctrl+P actuel
  suffit et reste universel

---

## Comment contribuer à la feuille de route

- Ouvrez une issue pour **proposer** une idée (voir `.github/ISSUE_TEMPLATE/`)
- Participez aux discussions sur les issues existantes
- Lisez [`CONTRIBUTING.md`](../CONTRIBUTING.md) avant d'envoyer une
  pull request

Les contributions qui respectent la philosophie du projet (zéro
dépendance, séparation DOM / métier, tests automatiques) seront
examinées en priorité.
