# Guide d'utilisation de BatiCalc

Ce document décrit étape par étape comment utiliser BatiCalc pour chiffrer
un projet de construction.

---

## 1. Créer un projet

1. Dans le tableau de bord, cliquez sur **« Nouveau projet »** (bouton
   orange en haut à droite).
2. Saisissez un nom (ex. « Maison Dupont — RDC »).
3. Cliquez **« Créer »**. Vous êtes automatiquement dirigé vers la vue
   détail du projet.

Le projet est sauvegardé immédiatement dans votre navigateur.

---

## 2. Créer un ouvrage

Un **ouvrage** regroupe les éléments de métré d'une même nature (un lot).
Exemples typiques :

- Terrassement
- Fondations
- Maçonnerie
- Cloisons et doublages
- Revêtements de sols
- Peinture
- Électricité
- Plomberie

Dans la vue détail du projet, cliquez **« Nouvel ouvrage »**, saisissez un
nom et une description optionnelle (ex. « Lot 03 — murs et planchers »).

---

## 3. Ajouter un élément de métré

1. Dépliez un ouvrage en cliquant sur son en-tête.
2. Cliquez **« Ajouter un élément »**.
3. Choisissez un **type** :
   - **Longueur** — pour une plinthe, un câble, un linéaire de corniche
   - **Surface** — pour un mur, un plancher, un carrelage (L × l)
   - **Volume** — pour une dalle, un béton, un remblai (L × l × h)
   - **Périmètre** — le tour d'une pièce rectangulaire
   - **Quantité** — pour un nombre d'éléments (fenêtres, prises, luminaires)
4. Saisissez les dimensions. **Chaque dimension a son propre sélecteur
   d'unité** (m, cm, mm). La quantité calculée s'affiche en direct en
   dessous.

Exemple : un mur en placo de 5,50 m de long par 280 cm de haut →
surface = 15,40 m² (calcul automatique).

---

## 4. Associer des matériaux à un élément

Dans la ligne d'un élément, cliquez sur le bouton **« Matériaux »** (ou
« N matériaux » si vous en avez déjà).

### Ajouter un matériau

Dans le panneau qui s'ouvre, cliquez **« Ajouter un matériau »**.

Deux options :

1. **Depuis le catalogue** — sélectionnez un matériau pré-enregistré. Ses
   valeurs (nom, unité, prix, consommation par défaut) se pré-remplissent
   automatiquement. Vous pouvez ensuite les ajuster.
2. **À la main** — saisissez directement les champs.

### Les 5 champs à renseigner

| Champ         | Description                                                 | Exemple        |
|---------------|-------------------------------------------------------------|----------------|
| Nom           | Libellé du matériau                                         | Plaque BA13    |
| Unité         | Comment le matériau est vendu                               | m²             |
| Consommation  | Quantité de matériau par unité d'élément                    | 1,05 (pour 1 m² de mur) |
| % Pertes      | Marge de sécurité en pourcentage                            | 5              |
| Prix HT (€)   | Prix unitaire hors taxes                                    | 8              |

### Les 3 calculs automatiques

À la validation, BatiCalc calcule :

```
Quantité de base    = quantité élément × consommation
                    = 15,40 m² × 1,05 = 16,17 m²

Quantité commandée  = quantité de base × (1 + pertes / 100)
                    = 16,17 × 1,05 = 16,98 m²

Total HT            = quantité commandée × prix unitaire
                    = 16,98 × 8 € = 135,83 €
```

Un aperçu en direct s'affiche dans le formulaire pendant que vous saisissez.

---

## 5. Gérer le catalogue de matériaux

Le catalogue est accessible via **« Catalogue matériaux »** dans la sidebar.

Il permet d'enregistrer vos matériaux fréquemment utilisés une seule fois,
puis de les réutiliser dans n'importe quel projet.

Pour chaque item du catalogue, vous pouvez définir :

- Nom
- Catégorie (optionnelle, ex. « Cloisons », « Gros œuvre »)
- Unité
- Prix unitaire HT
- Consommation par défaut (optionnelle, pré-remplira ce champ)
- % Pertes par défaut (optionnel)

> ⚠️ **Important** : si vous modifiez le prix d'un item du catalogue, les
> matériaux déjà ajoutés aux éléments de vos projets **ne sont pas
> modifiés**. BatiCalc copie les valeurs du catalogue au moment où vous
> ajoutez le matériau à un élément. Vos anciens devis restent donc stables
> dans le temps.

---

## 6. Exporter

Dans l'en-tête de la vue détail projet, 3 boutons d'export :

### JSON

Télécharge le projet au format JSON. Sert à :

- **Faire des sauvegardes** régulières (le LocalStorage peut se vider).
- **Partager un projet** avec quelqu'un d'autre qui utilise BatiCalc.
- **Transférer** un projet entre deux navigateurs ou ordinateurs.

Pour réimporter : bouton **« Importer »** sur le tableau de bord ou la vue
projets.

### CSV

Télécharge un fichier `.csv` avec une ligne par matériau. Compatible Excel
et LibreOffice (BOM UTF-8, séparateur `;`, décimales à virgule).

Colonnes : Ouvrage, Élément, Type, Dimensions, Quantité, Unité, Matériau,
Unité matériau, Consommation, Qté base, Pertes %, Qté commandée, PU HT,
Total HT.

### Rapport PDF

Ouvre un nouvel onglet contenant un **rapport imprimable** du projet
complet :

- Page de garde avec le nom du projet, la date, les compteurs et le
  total HT en gros
- Synthèse : stats globales + tableau récapitulatif par ouvrage
- Une section par ouvrage avec : description, stats, puis chaque élément
  avec ses dimensions, sa quantité, son tableau de matériaux, et le total
  HT de l'élément
- Chaque ouvrage sur sa propre page à l'impression

Pour enregistrer en PDF : **Ctrl+P** (ou bouton « Imprimer » en bas à
droite) puis choisissez **« Enregistrer au format PDF »** comme
destination dans le dialogue d'impression du navigateur.

Marche sur Chrome, Edge, Firefox, Safari, Brave.

---

## 7. Thème et préférences

### Mode sombre

Cliquez sur **« Thème »** en bas de la sidebar pour basculer entre clair et
sombre. Votre choix est mémorisé.

À la première visite, BatiCalc détecte automatiquement la préférence de
votre système d'exploitation.

### Où sont stockées mes données ?

Dans votre navigateur, dans un emplacement appelé **LocalStorage**. Les
données ne quittent jamais votre machine (sauf si vous les exportez
vous-même).

Conséquences :

- Vos projets sont **privés** et ne sont visibles que de vous.
- Ils sont **liés à ce navigateur**. Si vous changez de machine ou de
  navigateur, vous ne les verrez pas.
- Si vous **videz le cache** ou les données de site, vos projets seront
  perdus.

👉 **Pensez à exporter en JSON régulièrement** si vous tenez à vos
projets. C'est la seule manière de les sauvegarder.

---

## FAQ rapide

### Puis-je utiliser BatiCalc hors ligne ?

Oui. Une fois `index.html` chargé la première fois, tout fonctionne hors
ligne. Vous pouvez même le sauvegarder sur une clé USB et l'ouvrir sur un
autre poste.

### Mes projets sont-ils envoyés quelque part ?

Non. BatiCalc n'a pas de serveur. Rien n'est envoyé. Vos données restent
dans votre navigateur.

### Combien de projets puis-je créer ?

Le LocalStorage est limité à ~5 Mo par site. En pratique vous pouvez
créer des **centaines de projets** sans problème. Si vous arrivez à
saturation, un message s'affiche et vous propose d'exporter en JSON pour
libérer de la place.

### Puis-je partager un projet avec un collègue ?

Oui : exportez-le en JSON, envoyez-lui le fichier par mail ou via un drive.
Il l'importera dans son BatiCalc en cliquant **« Importer »** sur le
tableau de bord.

### BatiCalc remplace-t-il Excel ou mon logiciel métier ?

Non. BatiCalc est un outil léger pour les petits métrés, les études de
BTS MEC, les devis rapides d'artisans. Pour un vrai projet de construction
suivi en production, utilisez Batigest, Multidevis, BatiPrix, ou équivalent.

### Y a-t-il une version mobile ?

L'interface est responsive et fonctionne sur tablette et téléphone, mais
les écrans étroits restent moins confortables pour la saisie de métrés
denses. Le navigateur du téléphone (Chrome, Firefox) ouvre `index.html`
normalement.
