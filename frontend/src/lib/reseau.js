/**
 * État du réseau, et fraîcheur des données affichées.
 *
 * Le service worker sert les lectures de l'API depuis son cache quand le réseau
 * manque (voir `vite.config.js`). L'appel réussit donc, et rien dans la réponse
 * ne dit qu'elle vient du cache : c'est l'application qui doit prévenir, sans
 * quoi une liste de courses vieille de deux jours se lirait comme à jour.
 *
 * On retient donc l'heure de la dernière lecture **faite en ligne**, et on
 * l'affiche quand la connexion est perdue.
 */

import { useEffect, useState } from 'react';

import { TEXTES } from '../textes.js';
import { LANGUE, textes } from './langue.js';

const CLE = 'minka:derniere-synchro';

/**
 * `navigator.onLine` ment dans un sens : il est vrai dès qu'une carte réseau
 * est active, même sans accès à Internet. Il ne ment pas dans l'autre — faux
 * signifie bien « pas de réseau ». On ne s'en sert donc que pour ça.
 */
export const enLigne = () => navigator.onLine !== false;

/** Note l'heure d'une lecture réussie, si elle vient bien du réseau. */
export function marquerSynchro(maintenant = Date.now()) {
  if (!enLigne()) return;
  try {
    localStorage.setItem(CLE, String(maintenant));
  } catch {
    // Navigation privée, quota plein : l'indicateur disparaît, rien de plus.
  }
}

/** @returns {number|null} horodatage de la dernière lecture en ligne. */
export function derniereSynchro() {
  try {
    const brut = localStorage.getItem(CLE);
    const valeur = brut === null ? Number.NaN : Number(brut);
    return Number.isFinite(valeur) ? valeur : null;
  } catch {
    return null;
  }
}

/**
 * « à l'instant », « il y a 5 min », « il y a 2 h », « hier », « il y a 3 j ».
 *
 * Volontairement approximatif : ce qu'on veut savoir dans un rayon, c'est si
 * l'information date de la matinée ou de la semaine dernière, pas à la minute
 * près.
 */
export function libelleAnciennete(horodatage, maintenant = Date.now(), langue = LANGUE) {
  if (horodatage === null || horodatage === undefined) return null;

  const t = textes(TEXTES, langue).anciennete;

  const minutes = Math.floor((maintenant - horodatage) / 60_000);
  if (minutes < 0) return t.instant; // horloge reculée : rien de mieux à dire
  if (minutes < 2) return t.instant;
  if (minutes < 60) return t.minutes(minutes);

  const heures = Math.floor(minutes / 60);
  if (heures < 24) return t.heures(heures);

  const jours = Math.floor(heures / 24);
  if (jours === 1) return t.hier;
  return t.jours(jours);
}

/** Suit l'état de la connexion, pour l'afficher. */
export function useEnLigne() {
  const [present, setPresent] = useState(enLigne);

  useEffect(() => {
    const majOnline = () => setPresent(true);
    const majOffline = () => setPresent(false);

    window.addEventListener('online', majOnline);
    window.addEventListener('offline', majOffline);
    return () => {
      window.removeEventListener('online', majOnline);
      window.removeEventListener('offline', majOffline);
    };
  }, []);

  return present;
}

/**
 * Oublie les réponses de l'API gardées pour le hors-ligne.
 *
 * Le cache du service worker ne sait pas à qui il répond : sur un appareil
 * partagé, les notes privées de l'un seraient resservies à l'autre dès que le
 * réseau faiblit. Il se vide donc à chaque changement de session.
 *
 * `caches` n'existe qu'en HTTPS, comme le service worker qui le remplit.
 */
export async function oublierReponses() {
  try {
    await globalThis.caches?.delete('minka-api');
  } catch {
    // Stockage refusé par le navigateur : il n'y avait alors rien à oublier.
  }
}
