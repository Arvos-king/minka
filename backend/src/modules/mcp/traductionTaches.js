/**
 * Les tâches, dans les mots de Claude — voir `traduction.js` pour le principe.
 *
 * Les personnes et les listes se disent par leur nom, et non par un numéro :
 * c'est ainsi qu'on en parle, et un nom faux se remarque là où un mauvais
 * numéro confierait la tâche à quelqu'un d'autre sans que personne le voie.
 *
 * Fonctions pures, sans réseau ni base.
 */

import { LANGUE } from '../../lib/langue.js';
import { nomDuJour } from './traduction.js';

/** Les rythmes de Minka, comme on les dit : « chaque semaine ». */
const RYTHMES = {
  jour: 'daily',
  semaine: 'weekly',
  mois: 'monthly',
  trimestre: 'quarterly',
  semestre: 'biannual',
  an: 'yearly',
};

export const NOMS_DES_RYTHMES = Object.keys(RYTHMES);

const rythmeLisible = (recurrence) =>
  NOMS_DES_RYTHMES.find((nom) => RYTHMES[nom] === recurrence) ?? null;

const deux = (n) => String(n).padStart(2, '0');

/** L'heure du conteneur, celle des rappels : « HH:MM ». */
export const heureLocale = (maintenant = new Date()) =>
  `${deux(maintenant.getHours())}:${deux(maintenant.getMinutes())}`;

/**
 * Une tâche telle que Claude la lit. `enRetard` est calculé ici : lui le
 * demander supposerait qu'il compare dates et heures sans se tromper.
 */
export function tacheLisible(tache, { listes, personnes, aujourdhui, heure, langue = LANGUE }) {
  const enRetard =
    !tache.done &&
    tache.dueOn !== null &&
    (tache.dueOn < aujourdhui ||
      (tache.dueOn === aujourdhui && tache.dueTime !== null && tache.dueTime < heure));

  return {
    id: tache.id,
    titre: tache.title,
    faite: tache.done,
    date: tache.dueOn,
    jour: tache.dueOn === null ? null : nomDuJour(tache.dueOn, langue),
    heure: tache.dueTime,
    enRetard,
    rythme: rythmeLisible(tache.recurrence),
    pour: personnes.find((p) => p.id === tache.assigneeId)?.displayName ?? null,
    liste: listes.find((l) => l.id === tache.listId)?.name ?? null,
    importante: tache.flagged,
    note: tache.note,
    sousTaches: tache.subtasks.map((s) => ({ titre: s.title, faite: s.done })),
  };
}

const simplifier = (nom) =>
  nom
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .trim()
    .toLowerCase();

/**
 * Retrouve une personne ou une liste par son nom, sans s'arrêter à la casse ni
 * aux accents.
 *
 * @returns {object|null} null si aucune ne porte ce nom — ou si plusieurs le
 *   portent : choisir à la place de la personne serait une erreur invisible.
 */
export function trouverParNom(nom, elements, champ) {
  const trouves = elements.filter((element) => simplifier(element[champ]) === simplifier(nom));
  return trouves.length === 1 ? trouves[0] : null;
}

/**
 * Les noms cités qui ne mènent à rien, à rendre avant d'écrire quoi que ce soit.
 *
 * @returns {{ personnes: string[], listes: string[] }}
 */
export function nomsInconnus(demandes, { listes, personnes }) {
  const introuvables = (cle, elements, champ) => [
    ...new Set(
      demandes
        .map((demande) => demande[cle])
        .filter((nom) => typeof nom === 'string' && !trouverParNom(nom, elements, champ)),
    ),
  ];
  return {
    personnes: introuvables('pour', personnes, 'displayName'),
    listes: introuvables('liste', listes, 'name'),
  };
}

/**
 * Des sous-tâches telles que Claude les écrit. Celles qui existent déjà sous le
 * même titre gardent leur identifiant, et donc leur coche : ajouter une étape à
 * une valise à moitié faite ne la remet pas à zéro.
 */
function sousTachesPourMinka(sousTaches, actuelles = []) {
  const restantes = [...actuelles];
  return sousTaches.map(({ titre, faite }) => {
    const rang = restantes.findIndex((s) => simplifier(s.title) === simplifier(titre));
    const [existante] = rang === -1 ? [] : restantes.splice(rang, 1);
    return {
      ...(existante ? { id: existante.id } : {}),
      title: titre,
      ...(faite === undefined ? {} : { done: faite }),
    };
  });
}

/**
 * Seuls les champs fournis, traduits pour l'API des tâches. `null` vide un
 * champ, son absence n'y touche pas. Les noms ont été vérifiés avant.
 *
 * @param {object} [actuelle]  la tâche modifiée ; absente pour une création
 */
export function tachePourMinka(champs, { listes, personnes }, actuelle) {
  const tache = {};
  const poser = (cle, colonne, traduire = (valeur) => valeur) => {
    if (champs[cle] !== undefined) {
      tache[colonne] = champs[cle] === null ? null : traduire(champs[cle]);
    }
  };

  poser('titre', 'title');
  poser('date', 'dueOn');
  poser('heure', 'dueTime');
  poser('rythme', 'recurrence', (nom) => RYTHMES[nom]);
  poser('pour', 'assigneeId', (nom) => trouverParNom(nom, personnes, 'displayName').id);
  poser('liste', 'listId', (nom) => trouverParNom(nom, listes, 'name').id);
  poser('importante', 'flagged');
  poser('note', 'note');
  poser('sousTaches', 'subtasks', (s) => sousTachesPourMinka(s, actuelle?.subtasks));

  /*
   * Changer la date d'une tâche qui se répète, c'est d'ordinaire la reporter
   * une fois : les poubelles de mardi remises à mercredi reviennent mardi.
   * Même geste que « Demain » dans l'interface.
   */
  if (
    actuelle?.recurrence &&
    tache.dueOn &&
    tache.dueOn !== actuelle.dueOn &&
    tache.recurrence === undefined &&
    !champs.decalerLaSuite
  ) {
    tache.anchorOn = actuelle.anchorOn ?? actuelle.dueOn;
  }

  return tache;
}

/** Les titres qui sont déjà à faire : un appel rejoué après une coupure, souvent. */
export function dejaAFaire(titres, taches) {
  const connus = new Set(taches.filter((t) => !t.done).map((t) => simplifier(t.title)));
  return titres.filter((titre) => connus.has(simplifier(titre)));
}
