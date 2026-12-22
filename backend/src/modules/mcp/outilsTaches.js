/**
 * Les outils des tâches : lire, ajouter, modifier, cocher, supprimer.
 *
 * Chaque écriture relit d'abord les tâches et vérifie tout ce qu'on lui cite —
 * numéros, noms — avant de toucher à quoi que ce soit. L'API ne traite qu'une
 * tâche à la fois : sans cette lecture, la troisième sur cinq échouerait une
 * fois les deux premières écrites.
 */

import { z } from 'zod';

import { isoDate, isoTime } from '../../lib/schemas.js';
import { ErreurMinka } from './interne.js';
import { T } from './textes.js';
import { aujourdhuiLocal } from './traduction.js';
import {
  NOMS_DES_RYTHMES,
  dejaAFaire,
  heureLocale,
  nomsInconnus,
  tacheLisible,
  tachePourMinka,
  trouverParNom,
} from './traductionTaches.js';

/** Les tâches faites s'accumulent : les plus récentes suffisent à retrouver un geste. */
const FAITES_MAX = 50;

/** Ce qu'une tâche peut porter. Les bornes sont celles du module tâches. */
const t = T.champsDeTache;
const champs = {
  titre: z.string().trim().min(1).max(160),
  date: isoDate.nullable().describe(t.date),
  heure: isoTime.nullable().describe(t.heure),
  rythme: z.enum(NOMS_DES_RYTHMES).nullable().describe(t.rythme),
  pour: z.string().trim().min(1).max(60).nullable().describe(t.pour),
  liste: z.string().trim().min(1).max(40).nullable().describe(t.liste),
  importante: z.boolean().describe(t.importante),
  note: z.string().trim().max(500).nullable().describe(t.note),
  sousTaches: z
    .array(
      z.object({
        titre: z.string().trim().min(1).max(160),
        faite: z.boolean().optional(),
      }),
    )
    .max(50)
    .describe(t.sousTaches),
};

/** Tous les champs, facultatifs : ce qui n'est pas dit n'est pas envoyé. */
const facultatifs = Object.fromEntries(
  Object.entries(champs).map(([nom, schema]) => [nom, schema.optional()]),
);

const id = z.number().int().positive().describe(t.id);
const ids = z.array(id).min(1).max(20);

const ECRITURE = { readOnlyHint: false, openWorldHint: false };

/**
 * @param {object} p
 * @param {Function} p.outil     enregistre un outil, refus de Minka compris
 * @param {Function} p.appeler   appelle une route de Minka au nom de la personne
 * @param {Function} p.reussite
 * @param {Function} p.echec
 * @param {object} p.lecture     les annotations d'un outil de lecture
 * @param {{display_name: string}} p.compte
 */
export function enregistrerOutilsTaches({ outil, appeler, reussite, echec, lecture, compte }) {
  const { lireTaches, ajouterTaches, modifierTache, cocherTaches, supprimerTaches } = T.outils;

  /** Les tâches, et de quoi traduire leurs numéros en noms. */
  async function toutLire() {
    const [{ tasks, lists }, { people }] = await Promise.all([
      appeler('GET', '/tasks/items'),
      appeler('GET', '/people'),
    ]);
    const contexte = {
      listes: lists,
      personnes: people,
      aujourdhui: aujourdhuiLocal(),
      heure: heureLocale(),
    };
    return { taches: tasks, contexte, lisible: (tache) => tacheLisible(tache, contexte) };
  }

  /** Le refus à rendre si un nom ne mène à rien, ou null. */
  function refusDesNoms(demandes, contexte) {
    const inconnus = nomsInconnus(demandes, contexte);
    const noms = (elements, champ) => elements.map((e) => e[champ]).join(', ') || '—';
    if (inconnus.personnes.length > 0) {
      return T.refus.personneInconnue(
        inconnus.personnes.join(', '),
        noms(contexte.personnes, 'displayName'),
      );
    }
    if (inconnus.listes.length > 0) {
      return T.refus.listeInconnue(inconnus.listes.join(', '), noms(contexte.listes, 'name'));
    }
    return null;
  }

  /** Les identifiants qui ne désignent aucune tâche. */
  const absents = (demandes, taches) =>
    demandes.filter((demande) => !taches.some((tache) => tache.id === demande));

  /**
   * Fait passer les éléments un à un. Une panne en route ne doit pas cacher ce
   * qui est déjà écrit : Claude recommencerait tout.
   */
  async function unParUn(elements, action, nommer) {
    const resultats = [];
    for (const element of elements) {
      try {
        resultats.push(await action(element));
      } catch (erreur) {
        if (!(erreur instanceof ErreurMinka) || resultats.length === 0) throw erreur;
        return { resultats, arret: T.refus.arretEnRoute(nommer(element), erreur.message) };
      }
    }
    return { resultats };
  }

  // --- Lire -------------------------------------------------------------------

  outil(
    lireTaches.nom,
    {
      title: lireTaches.titre,
      description: lireTaches.description,
      inputSchema: z.object({
        faites: z.boolean().default(false).describe(lireTaches.faites(FAITES_MAX)),
      }),
      annotations: lecture,
    },
    async ({ faites }) => {
      const { taches, contexte, lisible } = await toutLire();
      const retenues = taches.filter((tache) => tache.done === faites);
      return reussite({
        aujourdhui: contexte.aujourdhui,
        heure: contexte.heure,
        moi: trouverParNom(compte.display_name, contexte.personnes, 'displayName')?.displayName ?? null,
        personnes: contexte.personnes.map((personne) => personne.displayName),
        listes: contexte.listes.map((liste) => liste.name),
        taches: (faites ? retenues.slice(0, FAITES_MAX) : retenues).map(lisible),
      });
    },
  );

  // --- Écrire -----------------------------------------------------------------

  outil(
    ajouterTaches.nom,
    {
      title: ajouterTaches.titre,
      description: ajouterTaches.description,
      inputSchema: z.object({
        taches: z
          .array(
            z
              .object({ ...facultatifs, titre: champs.titre })
              .refine((tache) => tache.date || (!tache.rythme && !tache.heure), {
                message: T.refus.dateRequise,
              }),
          )
          .min(1)
          .max(20),
      }),
      annotations: { ...ECRITURE, destructiveHint: false, idempotentHint: false },
    },
    async ({ taches: demandees }) => {
      const { taches, contexte, lisible } = await toutLire();
      const refus = refusDesNoms(demandees, contexte);
      if (refus) return echec(refus);

      const doublons = dejaAFaire(
        demandees.map((demande) => demande.titre),
        taches,
      );
      const { resultats, arret } = await unParUn(
        demandees,
        async (demande) =>
          (await appeler('POST', '/tasks/items', tachePourMinka(demande, contexte))).task,
        (demande) => demande.titre,
      );

      const avertissements = [
        ...(doublons.length > 0 ? [T.bilan.doublons(doublons.join(', '))] : []),
        ...(arret ? [arret] : []),
      ];
      return reussite({
        ajoutees: resultats.map(lisible),
        ...(avertissements.length > 0 ? { avertissements } : {}),
      });
    },
  );

  outil(
    modifierTache.nom,
    {
      title: modifierTache.titre,
      description: modifierTache.description,
      inputSchema: z
        .object({
          id,
          ...facultatifs,
          decalerLaSuite: z.boolean().optional().describe(modifierTache.decalerLaSuite),
        })
        .refine(
          ({ id: _, decalerLaSuite: __, ...reste }) =>
            Object.values(reste).some((valeur) => valeur !== undefined),
          { message: T.refus.aucuneModification },
        ),
      annotations: { ...ECRITURE, destructiveHint: true, idempotentHint: true },
    },
    async ({ id: demandee, ...modification }) => {
      const { taches, contexte, lisible } = await toutLire();
      const actuelle = taches.find((tache) => tache.id === demandee);
      if (!actuelle) return echec(T.refus.tacheInconnue(demandee));

      const refus = refusDesNoms([modification], contexte);
      if (refus) return echec(refus);
      // L'API laisserait tomber l'heure en silence : mieux vaut le dire.
      const date = modification.date === undefined ? actuelle.dueOn : modification.date;
      if (modification.heure && !date) return echec(T.refus.dateRequise);

      const { task } = await appeler(
        'PATCH',
        `/tasks/items/${demandee}`,
        tachePourMinka(modification, contexte, actuelle),
      );
      return reussite(lisible(task));
    },
  );

  outil(
    cocherTaches.nom,
    {
      title: cocherTaches.titre,
      description: cocherTaches.description,
      inputSchema: z.object({
        ids,
        faites: z.boolean().default(true).describe(cocherTaches.faites),
      }),
      // Rejoué, il ferait avancer une tâche récurrente d'un tour de trop.
      annotations: { ...ECRITURE, destructiveHint: false, idempotentHint: false },
    },
    async ({ ids: demandes, faites }) => {
      const { taches, lisible } = await toutLire();
      const inconnus = absents(demandes, taches);
      if (inconnus.length > 0) return echec(T.refus.tacheInconnue(inconnus.join(', ')));

      const { resultats, arret } = await unParUn(
        [...new Set(demandes)],
        async (demande) => {
          const { task, rescheduled } = await appeler('PATCH', `/tasks/items/${demande}`, {
            done: faites,
          });
          return {
            ...lisible(task),
            ...(rescheduled ? { revientLe: task.dueOn } : {}),
          };
        },
        (demande) => taches.find((tache) => tache.id === demande).title,
      );
      return reussite({ taches: resultats, ...(arret ? { avertissements: [arret] } : {}) });
    },
  );

  outil(
    supprimerTaches.nom,
    {
      title: supprimerTaches.titre,
      description: supprimerTaches.description,
      inputSchema: z.object({
        ids,
        annuler: z.boolean().default(false).describe(supprimerTaches.annuler),
      }),
      annotations: { ...ECRITURE, destructiveHint: true, idempotentHint: true },
    },
    async ({ ids: demandes, annuler }) => {
      const { taches, lisible } = await toutLire();
      const uniques = [...new Set(demandes)];

      if (annuler) {
        const { resultats, arret } = await unParUn(
          uniques,
          async (demande) => (await appeler('POST', `/tasks/items/${demande}/restore`)).task,
          String,
        );
        return reussite({
          rendues: resultats.map(lisible),
          ...(arret ? { avertissements: [arret] } : {}),
        });
      }

      const inconnus = absents(uniques, taches);
      if (inconnus.length > 0) return echec(T.refus.tacheInconnue(inconnus.join(', ')));

      const { resultats, arret } = await unParUn(
        uniques.map((demande) => taches.find((tache) => tache.id === demande)),
        async (tache) => {
          await appeler('DELETE', `/tasks/items/${tache.id}`);
          return { id: tache.id, titre: tache.title };
        },
        (tache) => tache.title,
      );
      return reussite({ supprimees: resultats, ...(arret ? { avertissements: [arret] } : {}) });
    },
  );
}
