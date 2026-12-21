/**
 * Réglages des rappels, lus dans l'environnement.
 *
 * Même principe que le connecteur Claude : facultatifs, éteints sans aucune
 * variable, et refus de démarrer à moitié remplis. Un rappel qui ne part pas ne
 * se remarque pas — on croit seulement avoir oublié.
 *
 * Fonctions pures, pour les tests.
 */

import crypto from 'node:crypto';

import { T } from './textes.js';

/** La clé publique se calcule : une seule variable à renseigner, pas deux. */
function lireCle(brut) {
  const octets = Buffer.from(brut, 'base64');
  const courbe = crypto.createECDH('prime256v1');
  try {
    if (octets.length !== 32) throw new Error();
    courbe.setPrivateKey(octets);
  } catch {
    // Sans répéter la valeur reçue : ce message part dans le journal.
    throw new Error(T.reglages.cleInvalide);
  }
  return {
    clePublique: courbe.getPublicKey('base64url'),
    clePrivee: octets.toString('base64url'),
  };
}

/** Apple refuse les envois dont le contact n'est pas une vraie adresse. */
function lireContact(brut) {
  const adresse = URL.canParse(brut) ? new URL(brut) : null;
  if (!['https:', 'mailto:'].includes(adresse?.protocol) || adresse.hostname === 'localhost') {
    throw new Error(T.reglages.contactInvalide(brut));
  }
  return brut;
}

/**
 * @param {Record<string, string|undefined>} env
 * @returns {{ actif: false } | { actif: true, clePublique: string, clePrivee: string, contact: string }}
 */
export function lireReglages(env) {
  const cle = (env.PUSH_PRIVATE_KEY ?? '').trim();
  const contact = (env.PUSH_CONTACT ?? '').trim();

  if (cle === '' && contact === '') return { actif: false };
  if (cle === '') throw new Error(T.reglages.aMoitie('PUSH_PRIVATE_KEY'));
  if (contact === '') throw new Error(T.reglages.aMoitie('PUSH_CONTACT'));

  return { actif: true, ...lireCle(cle), contact: lireContact(contact) };
}

const SERVICES = [
  'fcm.googleapis.com', // Chrome, Android
  '.push.apple.com', // Safari, iPhone
  '.push.services.mozilla.com', // Firefox
  '.notify.windows.com', // Edge
];

/**
 * L'adresse vient du navigateur, et c'est le serveur qui l'appellera : sans
 * cette liste, une requête forgée le ferait frapper à n'importe quelle porte
 * du réseau de la maison.
 */
export function serviceConnu(endpoint) {
  if (!URL.canParse(endpoint)) return false;
  const { protocol, hostname, port } = new URL(endpoint);
  return (
    protocol === 'https:' &&
    port === '' &&
    SERVICES.some((s) => (s.startsWith('.') ? hostname.endsWith(s) : hostname === s))
  );
}
