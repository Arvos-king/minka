/**
 * Ce qu'une note contient d'actionnable : sites, téléphones, courriels.
 *
 * Un champ de saisie n'affiche que du texte : rien ne peut y être cliquable.
 * On relève donc ces éléments pour les proposer en boutons sous la note, sans
 * mode « lecture » qui coûterait un geste de plus avant d'écrire.
 */

/**
 * `http(s)://` ou `www.` seulement. Reconnaître « exemple.fr » tout nu ferait
 * un lien de chaque phrase où manque une espace après le point.
 */
const SITE = /(?:https?:\/\/|www\.)[^\s<>"«»]+/giu;
/** 64 : le maximum permis avant l'arobase, et de quoi ne pas ramer sur un mot sans fin. */
const COURRIEL = /[\w.+-]{1,64}@[\w-]+(?:\.[\w-]+)+/gu;

/** Une suite de chiffres, séparés tout au plus d'une espace, d'un point ou d'un tiret. */
const CHIFFRES = /(?<![\p{L}\d+])\+?\d(?:(?:[ \u00a0\u202f.-]|[ \u00a0\u202f]?\(0\)[ \u00a0\u202f]?)?\d)+(?![\p{L}\d])/gu;

const CONTEXTE_MAX = 40;

/** La ponctuation qui suit une adresse appartient à la phrase, pas à elle. */
function sansPonctuationFinale(adresse) {
  let propre = adresse.replace(/[.,;:!?'’*_]+$/u, '');
  // Une parenthèse fermante n'est gardée que si l'adresse l'a ouverte.
  while (propre.endsWith(')') && !propre.includes('(')) {
    propre = propre.slice(0, -1).replace(/[.,;:!?]+$/u, '');
  }
  return propre;
}

/**
 * Le numéro à composer, ou `null` si ces chiffres n'en sont pas un.
 *
 * Les notes sont pleines de codes, de dates et de références : on n'accepte
 * que ce qui a la forme d'un numéro complet, national ou international.
 */
function numero(texte) {
  // « +33 (0)6 » : le zéro entre parenthèses ne se compose pas.
  const compact = texte.replace(/\(0\)/, '').replace(/[^\d+]/g, '');
  const valide =
    /^\+[1-9]\d{7,14}$/.test(compact) || // international
    /^00[1-9]\d{7,14}$/.test(compact) || // idem, à l'ancienne
    /^0[1-9]\d{8,9}$/.test(compact); // national : 10 chiffres, 11 au Royaume-Uni
  return valide ? compact : null;
}

/** « Nounou : 06… » → « Nounou » : ce qui dit à qui est le numéro. */
function contexteDe(ligne, extrait) {
  const reste = ligne
    .replace(extrait, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[\s:;,.–—•*-]+|[\s:;,–—•*-]+$/gu, '');
  return reste.length <= CONTEXTE_MAX ? reste : `${reste.slice(0, CONTEXTE_MAX - 1).trimEnd()}…`;
}

function site(extrait) {
  const adresse = sansPonctuationFinale(extrait);
  try {
    const url = new URL(/^www\./i.test(adresse) ? `https://${adresse}` : adresse);
    const chemin = url.pathname === '/' ? '' : url.pathname;
    return { href: url.href, libelle: url.hostname.replace(/^www\./, '') + chemin };
  } catch {
    return null; // « http:// » tout seul, pendant qu'on tape la suite
  }
}

const RECONNUS = [
  // Dans cet ordre : une adresse peut contenir un « @ » ou dix chiffres.
  { type: 'site', motif: SITE, lire: site },
  {
    type: 'courriel',
    motif: COURRIEL,
    lire: (extrait) => ({ href: `mailto:${extrait}`, libelle: extrait }),
  },
  {
    type: 'telephone',
    motif: CHIFFRES,
    lire: (extrait) => {
      const compose = numero(extrait);
      return compose && { href: `tel:${compose}`, libelle: extrait };
    },
  },
];

/**
 * @param {string[]} lignes
 * @returns {Array<{ type: string, href: string, libelle: string, contexte: string }>}
 *   dans l'ordre des lignes, chaque destination une seule fois
 */
export function liensDe(lignes) {
  const trouves = new Map();

  for (const ligne of lignes) {
    let restant = ligne;
    for (const { type, motif, lire } of RECONNUS) {
      restant = restant.replace(motif, (extrait) => {
        const lien = lire(extrait);
        if (!lien) return extrait;
        if (!trouves.has(lien.href)) {
          trouves.set(lien.href, { type, ...lien, contexte: contexteDe(ligne, extrait) });
        }
        // Retiré de la ligne : les motifs suivants n'ont pas à le relire.
        return '\n';
      });
    }
  }

  return [...trouves.values()];
}
