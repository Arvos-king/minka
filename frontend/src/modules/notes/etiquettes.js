/**
 * Étiquettes des notes : du texte libre, sans nomenclature ni écran de gestion.
 *
 * Une étiquette existe tant qu'une note la porte. Le seul risque est
 * l'orthographe — « Santé » et « sante » feraient deux filtres pour une idée —,
 * et il se règle à la saisie : une étiquette déjà connue garde sa forme.
 *
 * Ici plutôt que sur le serveur, comme les recettes : on ne connaît ainsi que
 * les étiquettes des notes qu'on voit. Le serveur, lui, trahirait par une
 * majuscule corrigée le nom d'une étiquette posée sur une note privée.
 */

import { LANGUE } from '../../lib/langue.js';
import { normaliser } from './recherche.js';

export const LONGUEUR_ETIQUETTE = 30;

const nettoyer = (texte) => texte.replace(/\s+/g, ' ').trim();

export const memeEtiquette = (a, b) => normaliser(a) === normaliser(b);

const contient = (etiquettes, cherchee) => etiquettes.some((e) => memeEtiquette(e, cherchee));

/** Toutes celles des notes, une fois chacune, par ordre alphabétique. */
export function etiquettesDe(notes) {
  const uniques = new Map();
  for (const etiquette of notes.flatMap((note) => note.labels)) {
    const cle = normaliser(etiquette);
    if (!uniques.has(cle)) uniques.set(cle, etiquette);
  }
  return [...uniques.values()].sort((a, b) => a.localeCompare(b, LANGUE));
}

export const porte = (note, etiquette) => contient(note.labels, etiquette);

/** Ajoute une étiquette saisie, sous l'orthographe déjà en usage s'il y en a une. */
export function ajouterEtiquette(etiquettes, saisie, connues) {
  const propre = nettoyer(saisie);
  if (propre === '' || contient(etiquettes, propre)) return etiquettes;
  return [...etiquettes, connues.find((connue) => memeEtiquette(connue, propre)) ?? propre];
}

/** Les étiquettes connues qui manquent à la note, et vont avec ce qu'on tape. */
export function suggestions(etiquettes, saisie, connues) {
  const debut = normaliser(saisie);
  return connues.filter((c) => !contient(etiquettes, c) && normaliser(c).includes(debut));
}

// --- Enregistrer -------------------------------------------------------------

/** Ce qui a changé depuis `base` : seules les différences partent. */
export const ecart = (etiquettes, base) => ({
  add: etiquettes.filter((e) => !base.includes(e)),
  remove: base.filter((e) => !etiquettes.includes(e)),
});

/** Mes changements depuis `base`, reportés sur les étiquettes de l'autre. */
export function fusionnerEtiquettes(etiquettes, base, autres) {
  const { add, remove } = ecart(etiquettes, base);
  return [...new Set([...autres.filter((e) => !remove.includes(e)), ...add])];
}
