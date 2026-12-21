import { z } from 'zod';

import { T as SOCLE } from '../../textes.js';
import { T } from './textes.js';

/** `null` = pas de titre : il sera déduit de la première ligne du corps. */
const title = z.string().trim().max(120, T.schemas.titreTropLong).nullable();

/**
 * Le corps d'une note. Généreux mais borné : le plafond de charge utile de
 * l'API est à 100 ko, et une note qui l'approcherait serait refusée par une
 * erreur bien moins claire que celle-ci.
 */
const body = z.string().max(20_000, T.schemas.noteTropLongue);

const pinned = z.boolean();

/** `true` : visible de son seul auteur. */
const isPrivate = z.boolean();

/** Une note est un texte ou une liste à cocher, jamais les deux. */
const kind = z.enum(['text', 'list']);

const lineId = z.string().regex(/^[A-Za-z0-9_-]{1,40}$/);

/**
 * Les lignes d'une liste, dans l'ordre.
 *
 * Bornées en nombre **et** en longueur totale, pour la même raison que le
 * corps : rester sous le plafond de 100 ko avec un message clair. Pas de
 * limite par ligne, en revanche — un texte transformé en liste peut porter un
 * long paragraphe, qu'il serait absurde de refuser.
 */
const lines = z
  .array(
    z.object({
      id: lineId,
      text: z.string().trim().min(1),
      checked: z.boolean().default(false),
      level: z.union([z.literal(0), z.literal(1)]).default(0),
    }),
  )
  .max(300, T.schemas.tropDeLignes)
  .refine((liste) => liste.reduce((total, ligne) => total + ligne.text.length, 0) <= 20_000, {
    message: T.schemas.noteTropLongue,
  })
  .refine((liste) => new Set(liste.map((ligne) => ligne.id)).size === liste.length, {
    message: T.schemas.lignesEnDouble,
  });

/** Espaces ramenés à un seul : « Santé  Léa » et « Santé Léa » sont la même. */
const label = z
  .string()
  .transform((texte) => texte.replace(/\s+/g, ' ').trim())
  .pipe(z.string().min(1).max(30, T.schemas.etiquetteTropLongue));

const labels = z.array(label).max(20, T.schemas.tropDEtiquettes);

export const createNoteSchema = z.object({
  title: title.default(null),
  kind: kind.default('text'),
  body: body.default(''),
  lines: lines.default([]),
  labels: labels.default([]),
  pinned: pinned.default(false),
  private: isPrivate.default(false),
});

export const updateNoteSchema = z
  .object({
    title: title.optional(),
    kind: kind.optional(),
    body: body.optional(),
    lines: lines.optional(),
    pinned: pinned.optional(),
    private: isPrivate.optional(),
    /**
     * Version que le client croit modifier.
     *
     * Facultative à dessein : l'épinglage ne touche pas au texte et n'a donc
     * rien à écraser, tandis qu'une sauvegarde de l'éditeur la fournit
     * toujours. Exiger la version partout obligerait l'interface à la connaître
     * même là où elle n'a aucun sens.
     */
    expectedVersion: z.number().int().positive().optional(),
  })
  .refine(
    (value) => Object.keys(value).some((cle) => cle !== 'expectedVersion'),
    { message: SOCLE.erreurs.aucuneModification },
  );

/**
 * Cocher ou décocher des lignes.
 *
 * L'interface nomme toutes les lignes concernées — un élément et ses
 * sous-éléments, ou la liste entière pour « Tout décocher » : le serveur n'a
 * pas à rejouer la règle, et refaire le même appel donne le même résultat.
 */
export const checkLinesSchema = z.object({
  lineIds: z.array(lineId).min(1).max(300),
  checked: z.boolean(),
});

export const changeLabelsSchema = z
  .object({ add: labels.default([]), remove: labels.default([]) })
  .refine(({ add, remove }) => add.length + remove.length > 0, {
    message: SOCLE.erreurs.aucuneModification,
  });

export const noteParamsSchema = z.object({
  id: z.coerce.number().int().positive(),
});
