/**
 * Envoyer une note hors de Minka : à la nounou, à un artisan, à soi-même.
 *
 * C'est une copie du texte, prise à cet instant : ni lien, ni accès ouvert à
 * qui que ce soit. La note reste où elle est.
 */

import { lignesEnTexte } from './liste.js';

/** Le titre, puis le contenu — cases comprises pour une liste entamée. */
export function texteAEnvoyer({ kind, title, body, lines }) {
  const contenu = kind === 'list' ? lignesEnTexte(lines) : body.trim();
  return [title.trim(), contenu].filter((partie) => partie !== '').join('\n\n');
}

/**
 * `navigator.clipboard` n'existe qu'en HTTPS ; Minka s'ouvre aussi par l'adresse
 * locale du serveur, en HTTP, où seule l'ancienne méthode fonctionne.
 */
async function copier(texte) {
  if (navigator.clipboard) {
    await navigator.clipboard.writeText(texte);
    return;
  }
  const actif = document.activeElement;
  const champ = document.createElement('textarea');
  champ.value = texte;
  champ.style.position = 'fixed';
  champ.style.opacity = '0';
  document.body.append(champ);
  champ.select();
  const copie = document.execCommand('copy');
  champ.remove();
  actif?.focus?.();
  if (!copie) throw new Error('copie refusée');
}

/**
 * Le menu de partage du téléphone ; à défaut, le presse-papiers.
 *
 * Pas de `title` séparé : certaines applications le collent devant le texte, où
 * il figure déjà.
 *
 * @returns {Promise<'envoye' | 'copie' | 'annule' | 'echec'>}
 */
export async function envoyer(texte) {
  if (navigator.share) {
    try {
      await navigator.share({ text: texte });
      return 'envoye';
    } catch (erreur) {
      // Menu refermé sans rien choisir : ce n'est pas un échec, et copier à la
      // place écraserait le presse-papiers sans qu'on l'ait demandé.
      if (erreur.name === 'AbortError') return 'annule';
    }
  }
  try {
    await copier(texte);
    return 'copie';
  } catch {
    return 'echec';
  }
}
