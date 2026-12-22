import { z } from 'zod';

import { isoDate, isoTime } from '../../lib/schemas.js';
import { T as SOCLE } from '../../textes.js';
import { serviceConnu } from './reglagesPush.js';
import { T } from './textes.js';

const title = z
  .string()
  .trim()
  .min(1, T.schemas.intituleRequis)
  .max(160, T.schemas.intituleTropLong);

/** Rythmes proposés. `null` = tâche à faire une seule fois. */
export const RECURRENCES = ['daily', 'weekly', 'monthly', 'quarterly', 'biannual', 'yearly'];

const recurrence = z
  .enum(RECURRENCES, { message: T.schemas.rythmeInconnu })
  .nullable();

const note = z.string().trim().max(500, T.schemas.noteTropLongue).nullable();
const assigneeId = z.number().int().positive().nullable();
const listId = z.number().int().positive().nullable();

/**
 * Les sous-tâches d'une tâche, dans l'ordre. Celles qui portent un `id` sont
 * gardées, les autres créées, les absentes supprimées. L'état coché a sa propre
 * route, pour qu'enregistrer un formulaire ouvert depuis un moment ne décoche
 * pas ce que l'autre vient de faire ; `done` ne sert ici qu'à annuler, quand il
 * faut rendre d'un coup les étapes d'une tâche récurrente repartie trop tôt.
 */
const subtasks = z
  .array(
    z.object({
      id: z.number().int().positive().optional(),
      title,
      done: z.boolean().optional(),
    }),
  )
  .max(50, T.schemas.tropDeSousTaches);

export const createTaskSchema = z
  .object({
    title,
    dueOn: isoDate.nullable().default(null),
    dueTime: isoTime.nullable().default(null),
    recurrence: recurrence.default(null),
    assigneeId: assigneeId.default(null),
    note: note.default(null),
    listId: listId.default(null),
    flagged: z.boolean().default(false),
    subtasks: subtasks.default([]),
  })
  /*
   * Une tâche qui revient a besoin d'un point de départ : sans échéance, on ne
   * saurait pas à quelle date la replanifier une fois cochée. Le refuser ici
   * évite une tâche récurrente qui ne reviendrait jamais.
   */
  .refine((valeur) => !valeur.recurrence || valeur.dueOn, {
    path: ['dueOn'],
    message: T.schemas.echeanceDeDepart,
  });

export const updateTaskSchema = z
  .object({
    title: title.optional(),
    done: z.boolean().optional(),
    dueOn: isoDate.nullable().optional(),
    dueTime: isoTime.nullable().optional(),
    anchorOn: isoDate.nullable().optional(),
    recurrence: recurrence.optional(),
    assigneeId: assigneeId.optional(),
    note: note.optional(),
    listId: listId.optional(),
    flagged: z.boolean().optional(),
    subtasks: subtasks.optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: SOCLE.erreurs.aucuneModification,
  });

export const listQuerySchema = z.object({
  status: z.enum(['pending', 'done', 'all']).default('all'),
});

export const taskParamsSchema = z.object({
  id: z.coerce.number().int().positive(),
});

export const subtaskParamsSchema = z.object({
  id: z.coerce.number().int().positive(),
  subtaskId: z.coerce.number().int().positive(),
});

export const updateSubtaskSchema = z.object({ done: z.boolean() });

/**
 * Ce que vise la purge. Sans paramètre, toutes les tâches faites.
 *
 * « none » désigne les tâches sans liste : une absence de paramètre voudrait
 * dire « peu importe », et viderait bien plus que ce que l'écran montre.
 */
export const purgeQuerySchema = z.object({
  listId: z.union([z.literal('none'), z.coerce.number().int().positive()]).optional(),
  assigneeId: z.coerce.number().int().positive().optional(),
});

/**
 * L'ordre d'une liste, de haut en bas. Vide, il rend la liste au tri par date.
 * `listId: null` = les tâches sans liste.
 */
export const orderSchema = z.object({
  listId,
  ids: z.array(z.number().int().positive()).max(1000),
});

// --- Rappels -----------------------------------------------------------------

/** Une clé de `n` octets, en base64 d'adresse : sinon le chiffrement échouerait. */
const cle = (n) =>
  z.string().refine((valeur) => Buffer.from(valeur, 'base64url').length === n, {
    message: T.schemas.appareilInvalide,
  });

const endpoint = z.string().max(2000).refine(serviceConnu, { message: T.schemas.appareilInvalide });

export const deviceSchema = z.object({
  endpoint,
  keys: z.object({ p256dh: cle(65), auth: cle(16) }),
  // À l'activation seulement : l'appareil se réinscrit ensuite en silence.
  welcome: z.boolean().default(false),
});

export const forgetDeviceSchema = z.object({ endpoint });

// --- Listes ------------------------------------------------------------------

/** Teintes proposées : des noms que l'interface traduit en couleurs. */
export const COULEURS = ['brand', 'sky', 'violet', 'peche', 'teal', 'amber'];

const name = z.string().trim().min(1, T.schemas.nomRequis).max(40, T.schemas.nomTropLong);
const color = z.enum(COULEURS, { message: T.schemas.couleurInconnue });
// Seize unités : un emoji composé (famille, drapeau, teinte de peau) en compte
// facilement une dizaine, alors qu'il ne fait qu'un signe à l'écran.
const emoji = z.string().trim().min(1).max(16).nullable();

export const createListSchema = z.object({
  name,
  color: color.default('brand'),
  emoji: emoji.default(null),
});

/** Où ranger les tâches sans liste. */
export const moveUnlistedSchema = z.object({ listId: z.number().int().positive() });

export const updateListSchema = z
  .object({ name: name.optional(), color: color.optional(), emoji: emoji.optional() })
  .refine((value) => Object.keys(value).length > 0, {
    message: SOCLE.erreurs.aucuneModification,
  });
