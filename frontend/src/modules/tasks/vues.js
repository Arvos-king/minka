/**
 * Les vues de l'écran des tâches, et leur découpage en sections.
 *
 * Tout se calcule ici, à partir de la liste entière déjà chargée : passer
 * d'« Aujourd'hui » à « Programmées » ne demande rien au réseau, et c'est la
 * date du téléphone qui fait foi — le serveur, lui, vit en UTC.
 *
 * Une vue est soit l'une des quatre vues d'ensemble, `{ type: 'aujourdhui' }`,
 * soit une liste, `{ type: 'liste', id }` — `id: null` pour les tâches qui n'en
 * ont pas.
 */

import { aujourdhui, decalerJours, joursEntre } from '../../lib/dates.js';
import { LANGUE, formateurDate, textes } from '../../lib/langue.js';
import { TEXTES } from './textes.js';

export const VUES = ['aujourdhui', 'programmees', 'toutes', 'importantes'];

/** Au-delà d'une semaine, un titre par jour ferait plus de titres que de tâches. */
const JOURS_DETAILLES = 7;

// --- Adresse -----------------------------------------------------------------

/*
 * La vue est dans l'adresse, et non dans un état : le geste « retour » du
 * téléphone ramène alors à l'accueil des tâches au lieu de quitter le module.
 */

/** @returns {object|null} `null` = l'accueil des tâches. */
export function lireVue(parametres) {
  const type = parametres.get('vue');
  if (VUES.includes(type)) return { type };

  const liste = parametres.get('liste');
  if (liste === 'aucune') return { type: 'liste', id: null };
  if (/^[1-9]\d*$/.test(liste ?? '')) return { type: 'liste', id: Number(liste) };

  return null;
}

export function adresseVue(vue) {
  return vue.type === 'liste' ? `?liste=${vue.id ?? 'aucune'}` : `?vue=${vue.type}`;
}

// --- Contenu -----------------------------------------------------------------

/**
 * Jour local d'un horodatage SQLite (« 2026-12-21 23:30:00 », en UTC).
 *
 * Une tâche cochée à 0 h 30 en France porte la date de la veille en UTC.
 */
function jourLocal(horodatage) {
  const instant = new Date(`${horodatage.replace(' ', 'T')}Z`);
  return new Date(instant.getTime() - instant.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 10);
}

/** La tâche appartient-elle à la vue ? */
export function retient(task, vue, jour = aujourdhui()) {
  switch (vue.type) {
    case 'aujourdhui':
      // Côté fait, on montre la journée, de quoi rattraper une case cochée par
      // mégarde — pas tout l'historique. Sans horodatage, la case vient d'être
      // cochée et la réponse du serveur n'est pas encore là.
      if (task.done) return !task.completedAt || jourLocal(task.completedAt) === jour;
      // Le retard en fait partie : c'est aujourd'hui qu'il faut s'en occuper.
      return Boolean(task.dueOn) && task.dueOn <= jour;
    case 'programmees':
      return Boolean(task.dueOn);
    case 'importantes':
      return Boolean(task.flagged);
    case 'liste':
      return (task.listId ?? null) === vue.id;
    default:
      return true;
  }
}

// Une tâche en cours d'envoi porte un identifiant négatif : elle vient d'être
// écrite, sa place est à la fin, pas au début.
const rangCreation = (task) => (task.id < 0 ? Number.MAX_SAFE_INTEGER : task.id);

const parEcheance = (a, b) => {
  if (a.dueOn === b.dueOn) {
    const [heureA, heureB] = [a.dueTime ?? null, b.dueTime ?? null];
    if (heureA === heureB) return rangCreation(a) - rangCreation(b);
    // Ce qui a une heure d'abord : le reste se case autour.
    if (heureA === null) return 1;
    if (heureB === null) return -1;
    return heureA < heureB ? -1 : 1;
  }
  if (!a.dueOn) return 1;
  if (!b.dueOn) return -1;
  return a.dueOn < b.dueOn ? -1 : 1;
};

/** Les tâches rangées à la main d'abord, puis les autres par échéance. */
const parRang = (a, b) => {
  const [rangA, rangB] = [a.position ?? null, b.position ?? null];
  if (rangA === rangB) return parEcheance(a, b);
  if (rangA === null) return 1;
  if (rangB === null) return -1;
  return rangA - rangB;
};

/**
 * Les tâches de la vue, à faire puis faites.
 *
 * L'ordre donné à la main ne vaut que dans la liste où on l'a donné : ailleurs,
 * les listes se mêlent et leurs rangs ne se comparent pas.
 *
 * Triées ici, et pas seulement par le serveur : décocher une tâche la remet
 * aussitôt à son rang, sans attendre un rechargement.
 */
export function contenu(tasks, vue, jour = aujourdhui()) {
  const retenues = tasks.filter((task) => retient(task, vue, jour));
  return {
    aFaire: retenues.filter((task) => !task.done).sort(vue.type === 'liste' ? parRang : parEcheance),
    faites: retenues
      .filter((task) => task.done)
      .sort((a, b) => (b.completedAt ?? '').localeCompare(a.completedAt ?? '') || b.id - a.id),
  };
}

/** Combien de tâches restent à faire dans la vue. */
export function compter(tasks, vue, jour = aujourdhui()) {
  return tasks.filter((task) => !task.done && retient(task, vue, jour)).length;
}

/** Déplace un identifiant au rang voulu, compté sans lui. */
export function placer(ids, id, rang) {
  const autres = ids.filter((autre) => autre !== id);
  return [...autres.slice(0, rang), id, ...autres.slice(rang)];
}

/**
 * L'échéance d'une tâche qu'on remet à plus tard : demain si elle est due, en
 * retard ou sans date, un jour de plus si elle était déjà pour plus tard.
 */
export function reportee(task, jour = aujourdhui()) {
  return decalerJours(task.dueOn && task.dueOn > jour ? task.dueOn : jour, 1);
}

// --- Sections ----------------------------------------------------------------

const majuscule = (texte) => texte.charAt(0).toUpperCase() + texte.slice(1);

function sectionDate(dueOn, jour, langue) {
  const t = textes(TEXTES, langue);
  const ecart = joursEntre(jour, dueOn);

  if (ecart < 0) return { cle: 'retard', titre: t.sections.retard };
  if (ecart === 0) return { cle: dueOn, titre: t.echeance.aujourdhui, jourPrecis: true };
  if (ecart === 1) return { cle: dueOn, titre: t.echeance.demain, jourPrecis: true };

  const objet = new Date(`${dueOn}T12:00:00`);
  const format = (options) => majuscule(formateurDate(options, langue).format(objet));

  if (ecart <= JOURS_DETAILLES) {
    return {
      cle: dueOn,
      titre: format({ weekday: 'long', day: 'numeric', month: 'long' }),
      jourPrecis: true,
    };
  }

  const autreAnnee = dueOn.slice(0, 4) !== jour.slice(0, 4);
  return {
    cle: dueOn.slice(0, 7),
    titre: format({ month: 'long', ...(autreAnnee ? { year: 'numeric' } : {}) }),
  };
}

/**
 * Découpe des tâches déjà triées en sections titrées.
 *
 * `jourPrecis` signale une section qui dit déjà la date : la répéter sur chaque
 * ligne n'apprendrait rien. `titre: null` = une seule suite, sans titre.
 *
 * @returns {Array<{ cle: string, titre: string|null, liste?: object, jourPrecis?: boolean, tasks: Array }>}
 */
export function sectionner(tasks, vue, lists, { jour = aujourdhui(), langue = LANGUE } = {}) {
  if (tasks.length === 0) return [];

  if (vue.type === 'aujourdhui' || vue.type === 'programmees') {
    const sections = new Map();
    for (const task of tasks) {
      const entete = sectionDate(task.dueOn, jour, langue);
      if (!sections.has(entete.cle)) sections.set(entete.cle, { ...entete, tasks: [] });
      sections.get(entete.cle).tasks.push(task);
    }
    return [...sections.values()];
  }

  if (vue.type === 'toutes' && lists.length > 0) {
    const connues = new Set(lists.map((liste) => liste.id));
    return [
      ...lists.map((liste) => ({
        cle: `liste-${liste.id}`,
        titre: liste.name,
        liste,
        tasks: tasks.filter((task) => task.listId === liste.id),
      })),
      {
        cle: 'sans-liste',
        titre: textes(TEXTES, langue).listes.aucune,
        // Tout ce qui n'entre dans aucune liste connue, et pas seulement les
        // `null` : aucune tâche ne doit pouvoir disparaître de « Toutes ».
        tasks: tasks.filter((task) => !connues.has(task.listId)),
      },
    ].filter((section) => section.tasks.length > 0);
  }

  return [{ cle: 'tout', titre: null, tasks }];
}

/**
 * Ce qu'une tâche ajoutée depuis cette vue doit porter pour y apparaître.
 *
 * Ajouter depuis « Aujourd'hui » une tâche qui n'y serait pas la ferait
 * disparaître sous les yeux de celui qui vient de l'écrire.
 */
export function valeursInitiales(vue, assigneeId = null, jour = aujourdhui()) {
  const echeances = { aujourdhui: jour, programmees: decalerJours(jour, 1) };
  return {
    assigneeId,
    dueOn: echeances[vue?.type] ?? null,
    listId: vue?.type === 'liste' ? vue.id : null,
    flagged: vue?.type === 'importantes',
  };
}
