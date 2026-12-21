/**
 * Chercher dans les notes.
 *
 * Dans le navigateur, sur la liste déjà chargée, comme pour les recettes : une
 * réponse à chaque lettre, et une recherche qui marche hors ligne — le code du
 * portail se cherche devant le portail.
 */

const PASSAGES_MAX = 3;

/** Sans casse, ni accents, ni ligatures : « oeufs » trouve « Œufs ». */
export const normaliser = (texte) =>
  (texte ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/œ/g, 'oe')
    .replace(/æ/g, 'ae')
    .trim();

/** Les lignes d'une note, qu'elle soit texte ou liste — cochées comprises. */
const lignesDe = (note) =>
  note.kind === 'list' ? note.lines.map((l) => l.text) : note.body.split('\n');

/**
 * Les notes qui contiennent **tous** les mots, où qu'ils soient : « wifi
 * mamie » trouve la note « Codes » qui parle des deux sur des lignes
 * différentes.
 *
 * @returns {Array<{ note: object, passages: string[] }>}
 *   `passages` dit pourquoi la note est là ; vide quand titre et étiquettes suffisent.
 */
export function chercherNotes(notes, terme) {
  const mots = normaliser(terme).split(/\s+/).filter(Boolean);
  if (mots.length === 0) return notes.map((note) => ({ note, passages: [] }));

  const resultats = [];
  for (const note of notes) {
    // Le titre et les étiquettes se lisent sur la carte, pas les lignes.
    const visible = normaliser([note.title ?? '', ...note.labels].join('\n'));
    const lignes = lignesDe(note);
    const tout = normaliser([visible, ...lignes].join('\n'));
    if (!mots.every((mot) => tout.includes(mot))) continue;

    // Seuls les mots qu'on n'y voit pas demandent une explication.
    const aMontrer = mots.filter((mot) => !visible.includes(mot));
    resultats.push({
      note,
      passages: lignes
        .filter((ligne) => aMontrer.some((mot) => normaliser(ligne).includes(mot)))
        .slice(0, PASSAGES_MAX)
        .map((ligne) => ligne.trim()),
    });
  }
  return resultats;
}
