# Politique de sécurité

## Portée

BatiCalc est une application 100 % côté navigateur, sans serveur, sans
backend, sans collecte de données. Les données utilisateur restent dans
le LocalStorage du navigateur de chaque personne.

En conséquence, la surface d'attaque est limitée à :

- Des failles côté client qui exposeraient les données locales de
  l'utilisateur (XSS notamment).
- Des problèmes dans l'import JSON qui corrompraient le stockage local.

## Signaler une vulnérabilité

Si vous découvrez une faille de sécurité :

1. **Ne l'ouvrez pas en issue publique** si elle peut être exploitée.
2. Ouvrez à la place une **issue privée** via le menu *Report a
   vulnerability* de GitHub (onglet *Security* du dépôt), ou contactez
   directement un mainteneur.
3. Décrivez le problème et, si possible, un moyen de le reproduire.

Nous nous engageons à accuser réception sous quelques jours et à
investiguer. Si la faille est confirmée, nous publierons un correctif et
créditerons la personne qui l'a signalée (sauf si elle préfère rester
anonyme).

## Versions supportées

Seule la dernière version mineure publiée est maintenue pour les
correctifs de sécurité.

| Version | Supportée    |
|---------|--------------|
| 1.4.x   | ✓            |
| < 1.4   | Mettez à jour |
