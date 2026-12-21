/**
 * Accès aux tâches, et logique de replanification.
 */

import { stmt } from '../../db/index.js';
import { prochaineEcheance } from '../../lib/recurrence.js';

function toPublicTask(row) {
  if (!row) return null;
  return {
    id: row.id,
    title: row.title,
    done: row.done === 1,
    dueOn: row.due_on,
    recurrence: row.recurrence,
    assigneeId: row.assignee_id,
    note: row.note,
    completedAt: row.completed_at,
    listId: row.list_id,
    flagged: row.flagged === 1,
  };
}

// --- Lecture -----------------------------------------------------------------

/**
 * Tâches triées : d'abord ce qui reste à faire, par échéance la plus proche,
 * les tâches sans date fermant la marche ; puis ce qui est terminé, du plus
 * récemment coché au plus ancien.
 */
export function listTasks(status) {
  if (status === 'pending') {
    return stmt(
      'SELECT * FROM tasks WHERE done = 0 ORDER BY due_on IS NULL, due_on, created_at, id',
    )
      .all()
      .map(toPublicTask);
  }
  if (status === 'done') {
    return stmt('SELECT * FROM tasks WHERE done = 1 ORDER BY completed_at DESC, id DESC')
      .all()
      .map(toPublicTask);
  }
  return stmt(`
    SELECT * FROM tasks
    ORDER BY done,
             CASE WHEN done = 0 THEN due_on IS NULL END,
             CASE WHEN done = 0 THEN due_on END,
             CASE WHEN done = 1 THEN completed_at END DESC,
             id
  `)
    .all()
    .map(toPublicTask);
}

export function getTask(id) {
  return toPublicTask(stmt('SELECT * FROM tasks WHERE id = ?').get(id));
}

export function countTasks() {
  const row = stmt(`
    SELECT
      SUM(CASE WHEN done = 0 THEN 1 ELSE 0 END) AS pending,
      SUM(CASE WHEN done = 1 THEN 1 ELSE 0 END) AS done
    FROM tasks
  `).get();
  return { pending: row.pending ?? 0, done: row.done ?? 0 };
}

// --- Écriture ----------------------------------------------------------------

export function createTask(task, userId) {
  const result = stmt(`
    INSERT INTO tasks (title, due_on, recurrence, assignee_id, note, list_id, flagged, created_by)
    VALUES (:title, :dueOn, :recurrence, :assigneeId, :note, :listId, :flagged, :createdBy)
  `).run({ ...task, flagged: task.flagged ? 1 : 0, createdBy: userId });

  return getTask(result.lastInsertRowid);
}

const COLONNES = {
  title: 'title',
  dueOn: 'due_on',
  recurrence: 'recurrence',
  assigneeId: 'assignee_id',
  note: 'note',
  listId: 'list_id',
};

/**
 * @returns {{ task: object, rescheduled: boolean }}
 *   `rescheduled` signale une tâche récurrente qui, cochée, est repartie pour
 *   un tour au lieu d'être terminée. L'interface s'en sert pour l'annoncer,
 *   sans quoi la tâche semblerait n'avoir pas réagi.
 */
export function updateTask(id, fields) {
  const actuelle = getTask(id);
  const assignments = [];
  const values = [];

  for (const [champ, colonne] of Object.entries(COLONNES)) {
    // `undefined` = ne touche pas au champ ; `null` = vide-le.
    if (fields[champ] !== undefined) {
      assignments.push(`${colonne} = ?`);
      values.push(fields[champ]);
    }
  }

  // À part : SQLite n'a pas de booléen, et le pilote refuse les nôtres.
  if (fields.flagged !== undefined) {
    assignments.push('flagged = ?');
    values.push(fields.flagged ? 1 : 0);
  }

  let rescheduled = false;

  if (fields.done !== undefined) {
    const recurrence = fields.recurrence !== undefined ? fields.recurrence : actuelle.recurrence;
    const dueOn = fields.dueOn !== undefined ? fields.dueOn : actuelle.dueOn;

    if (fields.done && recurrence && dueOn) {
      // Une tâche qui revient ne se termine pas : elle se replanifie.
      assignments.push('done = 0', 'due_on = ?', "completed_at = datetime('now')");
      values.push(prochaineEcheance(dueOn, recurrence));
      rescheduled = true;
    } else if (fields.done) {
      assignments.push('done = 1', "completed_at = datetime('now')");
    } else {
      assignments.push('done = 0', 'completed_at = NULL');
    }
  }

  values.push(id);
  stmt(`UPDATE tasks SET ${assignments.join(', ')} WHERE id = ?`).run(...values);

  return { task: getTask(id), rescheduled };
}

export function deleteTask(id) {
  return stmt('DELETE FROM tasks WHERE id = ?').run(id).changes;
}

/**
 * Purge des tâches faites, restreinte à ce que l'écran montrait.
 *
 * @param {{ listId?: number|'none', assigneeId?: number }} [cible]
 */
export function deleteCompleted({ listId, assigneeId } = {}) {
  const conditions = ['done = 1'];
  const values = [];

  if (listId === 'none') {
    conditions.push('list_id IS NULL');
  } else if (listId !== undefined) {
    conditions.push('list_id = ?');
    values.push(listId);
  }
  if (assigneeId !== undefined) {
    conditions.push('assignee_id = ?');
    values.push(assigneeId);
  }

  return stmt(`DELETE FROM tasks WHERE ${conditions.join(' AND ')}`).run(...values).changes;
}

// --- Listes ------------------------------------------------------------------

function toPublicList(row) {
  if (!row) return null;
  return { id: row.id, name: row.name, color: row.color, emoji: row.emoji };
}

/** Dans l'ordre de création : une liste garde sa place d'un jour à l'autre. */
export function listLists() {
  return stmt('SELECT * FROM task_lists ORDER BY id').all().map(toPublicList);
}

export function getList(id) {
  return toPublicList(stmt('SELECT * FROM task_lists WHERE id = ?').get(id));
}

export function createList(list, userId) {
  const result = stmt(`
    INSERT INTO task_lists (name, color, emoji, created_by)
    VALUES (:name, :color, :emoji, :createdBy)
  `).run({ ...list, createdBy: userId });

  return getList(result.lastInsertRowid);
}

export function updateList(id, fields) {
  const nouvelle = { ...getList(id), ...fields };
  stmt('UPDATE task_lists SET name = ?, color = ?, emoji = ? WHERE id = ?').run(
    nouvelle.name,
    nouvelle.color,
    nouvelle.emoji,
    id,
  );
  return getList(id);
}

/** Ses tâches ne disparaissent pas : elles se retrouvent sans liste. */
export function deleteList(id) {
  return stmt('DELETE FROM task_lists WHERE id = ?').run(id).changes;
}
