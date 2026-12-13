/**
 * BatiCalc - Module de calculs
 * ============================
 *
 * Ce fichier contient TOUTES les fonctions de calcul de l'application.
 *
 * Règles importantes :
 * - Ces fonctions sont "pures" : même entrée => même sortie, pas de "surprise".
 *   Elles ne touchent jamais à l'interface (pas de document.getElementById, etc.).
 *   C'est ce qui permet de les tester facilement et d'être sûr qu'elles marchent.
 * - On travaille TOUJOURS en interne en mètres (m).
 *   Les saisies en cm ou mm sont converties AVANT tout calcul.
 *   Cela évite les erreurs classiques du type "j'ai mélangé des cm et des m".
 * - Les arrondis ne se font qu'à l'AFFICHAGE, jamais pendant les calculs
 *   intermédiaires (sinon on accumule les erreurs).
 *
 * Note d'implémentation : tout le module est encapsulé dans une IIFE pour
 * isoler ses constantes top-level (UNITES_LONGUEUR notamment) du scope
 * global du document. Sans cela, un autre script déclarant la même
 * constante au top-level ferait planter le navigateur avec une
 * SyntaxError. Les 5 modules BatiCalc suivent tous ce pattern.
 */

(function () {
  'use strict';

// =========================================================================
// 1) CONVERSIONS D'UNITÉS
// =========================================================================

/**
 * Unités de longueur acceptées en entrée.
 * On utilise les symboles standards du BTP.
 */
const UNITES_LONGUEUR = ['m', 'cm', 'mm'];

/**
 * Convertit une valeur depuis une unité donnée vers des mètres.
 *
 * Pourquoi tout ramener en mètres ?
 * Parce que les surfaces se mesurent en m², les volumes en m³,
 * et les prix unitaires au bâtiment sont généralement au m, m² ou m³.
 * Un seul système interne = zéro erreur de conversion.
 *
 * @param {number} valeur - Nombre à convertir (ex : 250)
 * @param {string} unite  - 'm', 'cm' ou 'mm'
 * @returns {number} Valeur en mètres (ex : 2.5)
 */
function versMetres(valeur, unite) {
  if (typeof valeur !== 'number' || !isFinite(valeur)) {
    throw new Error(`Valeur invalide : ${valeur}`);
  }
  if (valeur < 0) {
    throw new Error(`Une longueur ne peut pas être négative : ${valeur}`);
  }
  switch (unite) {
    case 'm':  return valeur;
    case 'cm': return valeur / 100;
    case 'mm': return valeur / 1000;
    default:
      throw new Error(`Unité inconnue : "${unite}". Utiliser 'm', 'cm' ou 'mm'.`);
  }
}

/**
 * Convertit une valeur en mètres vers une autre unité (pour l'affichage).
 * @param {number} valeurM - Valeur en mètres
 * @param {string} unite   - 'm', 'cm' ou 'mm'
 * @returns {number}
 */
function depuisMetres(valeurM, unite) {
  switch (unite) {
    case 'm':  return valeurM;
    case 'cm': return valeurM * 100;
    case 'mm': return valeurM * 1000;
    default:
      throw new Error(`Unité inconnue : "${unite}".`);
  }
}

// =========================================================================
// 2) ARRONDIS
// =========================================================================

/**
 * Arrondi "comptable" (half away from zero) avec un nombre de décimales choisi.
 *
 * Pourquoi pas Math.round() directement ?
 * Parce que Math.round(2.5) === 3 mais Math.round(-2.5) === -2 (bizarre).
 * Et surtout, Math.round() ne gère pas les décimales.
 * Ici on garantit un arrondi cohérent, type "feuille Excel".
 *
 * @param {number} valeur
 * @param {number} decimales - Nombre de chiffres après la virgule (défaut : 2)
 * @returns {number}
 */
function arrondir(valeur, decimales = 2) {
  if (!isFinite(valeur)) return valeur;
  const facteur = Math.pow(10, decimales);
  // Le +Number.EPSILON règle les cas pénibles type 1.005 => 1.00 au lieu de 1.01
  return Math.round((valeur + Number.EPSILON) * facteur) / facteur;
}

/**
 * Formate un nombre pour l'affichage FR : espace fine entre milliers, virgule décimale.
 * Exemple : 12345.678 => "12 345,68"
 * Utilisé par l'interface, pas par les calculs.
 */
function formaterNombre(valeur, decimales = 2) {
  if (!isFinite(valeur)) return '—';
  return valeur.toLocaleString('fr-FR', {
    minimumFractionDigits: decimales,
    maximumFractionDigits: decimales,
  });
}

/**
 * Formate un montant en euros : "1 234,56 €"
 */
function formaterEuros(valeur) {
  if (!isFinite(valeur)) return '—';
  return valeur.toLocaleString('fr-FR', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

// =========================================================================
// 3) CALCULS GÉOMÉTRIQUES DE BASE
// =========================================================================

/**
 * Chaque fonction accepte des couples {valeur, unite} pour éviter les erreurs
 * d'unité. L'appelant n'a jamais à faire les conversions lui-même.
 *
 * Exemple d'appel :
 *   surface({valeur: 5, unite: 'm'}, {valeur: 300, unite: 'cm'})
 *   => 15 (m²)
 */

/**
 * Longueur simple : retourne juste la longueur convertie en mètres.
 * Utile pour un élément linéaire (plinthe, câble, etc.).
 */
function longueur(l) {
  return versMetres(l.valeur, l.unite);
}

/**
 * Surface rectangulaire : L × l
 * @returns {number} Surface en m²
 */
function surface(longueurMes, largeurMes) {
  const L = versMetres(longueurMes.valeur, longueurMes.unite);
  const l = versMetres(largeurMes.valeur, largeurMes.unite);
  return L * l;
}

/**
 * Volume rectangulaire : L × l × h
 * @returns {number} Volume en m³
 */
function volume(longueurMes, largeurMes, hauteurMes) {
  const L = versMetres(longueurMes.valeur, longueurMes.unite);
  const l = versMetres(largeurMes.valeur, largeurMes.unite);
  const h = versMetres(hauteurMes.valeur, hauteurMes.unite);
  return L * l * h;
}

/**
 * Périmètre d'un rectangle : 2 × (L + l)
 * @returns {number} Périmètre en m
 */
function perimetreRectangle(longueurMes, largeurMes) {
  const L = versMetres(longueurMes.valeur, longueurMes.unite);
  const l = versMetres(largeurMes.valeur, largeurMes.unite);
  return 2 * (L + l);
}

// =========================================================================
// 4) CALCULS MÉTIER : QUANTITÉS, PERTES, COÛTS
// =========================================================================

/**
 * Applique un pourcentage de pertes à une quantité.
 *
 * Convention BTP : "10% de pertes" veut dire qu'il faut commander
 * la quantité nette MULTIPLIÉE par 1,10 (et non pas "diminuée de 10%").
 * C'est une erreur fréquente chez les débutants.
 *
 * @param {number} quantiteNette - Quantité calculée au métré
 * @param {number} pourcentagePertes - En pourcentage (ex : 10 pour 10%)
 * @returns {number} Quantité à commander
 */
function appliquerPertes(quantiteNette, pourcentagePertes = 0) {
  if (!isFinite(quantiteNette) || quantiteNette < 0) {
    throw new Error(`Quantité invalide : ${quantiteNette}`);
  }
  if (!isFinite(pourcentagePertes) || pourcentagePertes < 0) {
    throw new Error(`Pourcentage de pertes invalide : ${pourcentagePertes}`);
  }
  return quantiteNette * (1 + pourcentagePertes / 100);
}

/**
 * Calcule un coût total : quantité × prix unitaire.
 * Le prix est en €, la quantité dans l'unité du matériau (m, m², m³…).
 *
 * @returns {number} Montant HT en euros (non arrondi)
 */
function coutTotal(quantite, prixUnitaire) {
  if (!isFinite(quantite) || quantite < 0) {
    throw new Error(`Quantité invalide : ${quantite}`);
  }
  if (!isFinite(prixUnitaire) || prixUnitaire < 0) {
    throw new Error(`Prix unitaire invalide : ${prixUnitaire}`);
  }
  return quantite * prixUnitaire;
}

/**
 * Calcul complet d'une ligne de matériau pour un élément du métré.
 *
 * Retourne un objet détaillé pour que l'interface puisse tout afficher
 * (quantité nette, quantité commandée avec pertes, montant HT).
 *
 * @param {object} params
 * @param {number} params.quantiteNette  - Issue du métré (m, m², m³…)
 * @param {number} params.pourcentagePertes - Défaut 0
 * @param {number} params.prixUnitaire   - En € par unité
 * @returns {{
 *   quantiteNette: number,
 *   quantiteCommande: number,
 *   montantHT: number
 * }}
 */
function calculerLigneMateriau({ quantiteNette, pourcentagePertes = 0, prixUnitaire = 0 }) {
  const quantiteCommande = appliquerPertes(quantiteNette, pourcentagePertes);
  const montantHT = coutTotal(quantiteCommande, prixUnitaire);
  return {
    quantiteNette,
    quantiteCommande,
    montantHT,
  };
}

/**
 * Totalise plusieurs lignes de matériaux (pour un projet ou un élément).
 * Renvoie juste la somme des montants HT, non arrondie.
 */
function totaliserMontants(lignes) {
  if (!Array.isArray(lignes)) {
    throw new Error('Un tableau de lignes est attendu.');
  }
  return lignes.reduce((total, ligne) => {
    if (typeof ligne.montantHT !== 'number' || !isFinite(ligne.montantHT)) {
      throw new Error('Ligne invalide : montantHT manquant ou non numérique.');
    }
    return total + ligne.montantHT;
  }, 0);
}

// =========================================================================
// 5) EXPORT DU MODULE
// =========================================================================
// On expose l'ensemble sur window.BatiCalc pour que les autres fichiers JS
// (et les tests) puissent appeler ces fonctions sans système de modules ES.
// Simple, direct, lisible : exactement ce qu'il faut pour une v1.

window.BatiCalc = window.BatiCalc || {};
window.BatiCalc.calculs = {
  UNITES_LONGUEUR,
  versMetres,
  depuisMetres,
  arrondir,
  formaterNombre,
  formaterEuros,
  longueur,
  surface,
  volume,
  perimetreRectangle,
  appliquerPertes,
  coutTotal,
  calculerLigneMateriau,
  totaliserMontants,
};

})();
