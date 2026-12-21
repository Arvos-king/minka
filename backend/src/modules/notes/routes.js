import { Router } from 'express';

import { AppError } from '../../middleware/errorHandler.js';
import { validate } from '../../middleware/validate.js';
import {
  changeLabels,
  checkLines,
  createNote,
  deleteForever,
  emptyTrash,
  getNote,
  listNotes,
  listTrash,
  restoreNote,
  trashNote,
  updateNote,
} from './service.js';
import {
  changeLabelsSchema,
  checkLinesSchema,
  createNoteSchema,
  noteParamsSchema,
  updateNoteSchema,
} from './schemas.js';
import { T } from './textes.js';

export const router = Router();

const noteNotFound = () => new AppError(404, 'NOTE_NOT_FOUND', T.introuvable);

router.get('/items', (req, res) => {
  res.json({ notes: listNotes(req.user.id) });
});

router.post('/items', validate({ body: createNoteSchema }), (req, res) => {
  res.status(201).json({ note: createNote(req.valid.body, req.user.id) });
});

router.get('/items/:id', validate({ params: noteParamsSchema }), (req, res) => {
  const note = getNote(req.valid.params.id, req.user.id);
  if (!note) throw noteNotFound();

  res.json({ note });
});

router.patch(
  '/items/:id',
  validate({ params: noteParamsSchema, body: updateNoteSchema }),
  (req, res) => {
    const { id } = req.valid.params;
    const { expectedVersion, ...fields } = req.valid.body;

    // Une note privée de l'autre répond comme une note qui n'existe pas : un
    // refus dirait qu'il y a quelque chose à cacher.
    const actuelle = getNote(id, req.user.id);
    if (!actuelle) throw noteNotFound();

    // Sans quoi chacun pourrait retirer à l'autre une note qu'il a écrite.
    if (fields.private !== undefined && !actuelle.mine) {
      throw new AppError(403, 'NOT_NOTE_AUTHOR', T.pasLAuteur);
    }

    /*
     * Un corps envoyé vers une liste, sans dire qu'elle redevient un texte :
     * c'est une interface d'avant les listes, restée ouverte sur un téléphone.
     * Une liste n'ayant pas de corps, ce texte serait perdu en silence.
     */
    if (fields.body && fields.kind === undefined && actuelle.kind === 'list') {
      throw new AppError(400, 'NOTE_IS_LIST', T.devenueListe);
    }

    const note = updateNote(id, fields, { userId: req.user.id, versionAttendue: expectedVersion });
    if (note) return res.json({ note });

    /*
     * La note est là, mais rien n'a été modifié : l'autre est passé avant.
     *
     * 409 plutôt qu'un écrasement silencieux. C'est le seul endroit de
     * l'application où deux personnes peuvent se marcher dessus sur le même
     * texte, et perdre trois lignes sans le savoir serait pire que de devoir
     * choisir.
     */
    throw new AppError(409, 'NOTE_CONFLICT', T.conflit);
  },
);

/** Cocher : sans version, chacun coche ses lignes sans gêner l'autre. */
router.patch(
  '/items/:id/checks',
  validate({ params: noteParamsSchema, body: checkLinesSchema }),
  (req, res) => {
    const { id } = req.valid.params;
    const { lineIds, checked } = req.valid.body;

    const note = checkLines(id, lineIds, checked, req.user.id);
    if (!note) throw noteNotFound();

    res.json({ note });
  },
);

/** Étiqueter : sans version non plus, et par différences. */
router.patch(
  '/items/:id/labels',
  validate({ params: noteParamsSchema, body: changeLabelsSchema }),
  (req, res) => {
    const note = changeLabels(req.valid.params.id, req.valid.body, req.user.id);
    if (!note) throw noteNotFound();

    res.json({ note });
  },
);

router.delete('/items/:id', validate({ params: noteParamsSchema }), (req, res) => {
  if (trashNote(req.valid.params.id, req.user.id) === 0) throw noteNotFound();

  res.json({ ok: true });
});

// --- Corbeille ---------------------------------------------------------------

router.get('/trash', (req, res) => {
  res.json({ notes: listTrash(req.user.id) });
});

router.post('/trash/:id/restore', validate({ params: noteParamsSchema }), (req, res) => {
  const note = restoreNote(req.valid.params.id, req.user.id);
  if (!note) throw noteNotFound();

  res.json({ note });
});

router.delete('/trash', (req, res) => {
  res.json({ deleted: emptyTrash(req.user.id) });
});

router.delete('/trash/:id', validate({ params: noteParamsSchema }), (req, res) => {
  if (deleteForever(req.valid.params.id, req.user.id) === 0) throw noteNotFound();

  res.json({ ok: true });
});
