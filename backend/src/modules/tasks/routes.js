import { Router } from 'express';

import { personExists } from '../../lib/people.js';
import { AppError } from '../../middleware/errorHandler.js';
import { validate } from '../../middleware/validate.js';
import { T as SOCLE } from '../../textes.js';
import {
  createListSchema,
  createTaskSchema,
  listQuerySchema,
  orderSchema,
  purgeQuerySchema,
  subtaskParamsSchema,
  taskParamsSchema,
  updateListSchema,
  updateSubtaskSchema,
  updateTaskSchema,
} from './schemas.js';
import {
  countTasks,
  createList,
  createTask,
  deleteCompleted,
  deleteList,
  deleteTask,
  getList,
  getTask,
  listLists,
  listTasks,
  reorderTasks,
  restoreTask,
  setSubtaskDone,
  updateList,
  updateTask,
} from './service.js';
import { T } from './textes.js';

export const router = Router();

const taskNotFound = () => new AppError(404, 'TASK_NOT_FOUND', T.introuvable);
const listNotFound = () => new AppError(404, 'LIST_NOT_FOUND', T.listeIntrouvable);

function verifierPersonne(assigneeId) {
  if (assigneeId !== undefined && assigneeId !== null && !personExists(assigneeId)) {
    throw new AppError(400, 'UNKNOWN_PERSON', SOCLE.erreurs.membreInconnu);
  }
}

/** L'autre a pu supprimer la liste pendant qu'on remplissait le formulaire. */
function verifierListe(listId) {
  if (listId !== undefined && listId !== null && !getList(listId)) {
    throw new AppError(400, 'UNKNOWN_LIST', T.listeIntrouvable);
  }
}

// Les listes accompagnent les tâches : l'écran a toujours besoin des deux, et
// deux appels pourraient rapporter une tâche rangée dans une liste absente.
router.get('/items', validate({ query: listQuerySchema }), (req, res) => {
  res.json({
    tasks: listTasks(req.valid.query.status),
    lists: listLists(),
    counts: countTasks(),
  });
});

router.post('/items', validate({ body: createTaskSchema }), (req, res) => {
  verifierPersonne(req.valid.body.assigneeId);
  verifierListe(req.valid.body.listId);
  res.status(201).json({ task: createTask(req.valid.body, req.user.id), counts: countTasks() });
});

/*
 * Déclarée avant `/items/:id` : Express essaie les routes dans l'ordre, et
 * « completed » serait sinon capturé comme un identifiant.
 */
router.delete('/items/completed', validate({ query: purgeQuerySchema }), (req, res) => {
  res.json({ deleted: deleteCompleted(req.valid.query), counts: countTasks() });
});

router.patch(
  '/items/:id',
  validate({ params: taskParamsSchema, body: updateTaskSchema }),
  (req, res) => {
    const { id } = req.valid.params;
    const existante = getTask(id);
    if (!existante) throw taskNotFound();

    verifierPersonne(req.valid.body.assigneeId);
    verifierListe(req.valid.body.listId);

    // Même règle qu'à la création : une tâche qui se répète a besoin d'une
    // échéance, sinon elle ne reviendrait jamais. On vérifie l'état résultant.
    const resultante = { ...existante, ...req.valid.body };
    if (resultante.recurrence && !resultante.dueOn) {
      throw new AppError(400, 'VALIDATION_ERROR', SOCLE.erreurs.donneesInvalides, [
        { champ: 'dueOn', message: T.echeanceRequise },
      ]);
    }

    const { task, rescheduled } = updateTask(id, req.valid.body);
    res.json({ task, rescheduled, counts: countTasks() });
  },
);

router.delete('/items/:id', validate({ params: taskParamsSchema }), (req, res) => {
  if (deleteTask(req.valid.params.id) === 0) throw taskNotFound();

  res.json({ ok: true, counts: countTasks() });
});

/** Annule une suppression, tant qu'elle n'a pas été rendue définitive. */
router.post('/items/:id/restore', validate({ params: taskParamsSchema }), (req, res) => {
  const { id } = req.valid.params;
  if (restoreTask(id) === 0) throw taskNotFound();

  res.json({ task: getTask(id), counts: countTasks() });
});

router.put('/order', validate({ body: orderSchema }), (req, res) => {
  const { listId, ids } = req.valid.body;
  verifierListe(listId);
  reorderTasks(listId, ids);
  res.json({ ok: true });
});

router.patch(
  '/items/:id/subtasks/:subtaskId',
  validate({ params: subtaskParamsSchema, body: updateSubtaskSchema }),
  (req, res) => {
    const { id, subtaskId } = req.valid.params;
    if (setSubtaskDone(id, subtaskId, req.valid.body.done) === 0) {
      throw new AppError(404, 'SUBTASK_NOT_FOUND', T.sousTacheIntrouvable);
    }
    res.json({ task: getTask(id) });
  },
);

// --- Listes ------------------------------------------------------------------

router.post('/lists', validate({ body: createListSchema }), (req, res) => {
  res.status(201).json({ list: createList(req.valid.body, req.user.id) });
});

router.patch(
  '/lists/:id',
  validate({ params: taskParamsSchema, body: updateListSchema }),
  (req, res) => {
    const { id } = req.valid.params;
    if (!getList(id)) throw listNotFound();

    res.json({ list: updateList(id, req.valid.body) });
  },
);

router.delete('/lists/:id', validate({ params: taskParamsSchema }), (req, res) => {
  if (deleteList(req.valid.params.id) === 0) throw listNotFound();

  res.json({ ok: true });
});
