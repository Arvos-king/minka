/**
 * Accès aux tâches, et logique de replanification.
 */

import { db, stmt } from '../../db/index.js';
import { prochaineEcheance } from '../../lib/recurrence.js';

function toPublicTask(row, subtasks = []) {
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
    subtasks,
  };
}

const toPublicSubtask = (row) => ({ id: row.id, title: row.title, done: row.done === 1 });

// --- Lecture -----------------------------------------------------------------

/** Joint leurs sous-tâches à des tâches, en une requête et non une par tâche. */
function avecSousTaches(rows) {
  const parTache = new Map();
  for (const row of stmt('SELECT * FROM subtasks ORDER BY task_id, position, id').all()) {
    if (!parTache.has(row.task_id)) parTache.set(row.task_id, []);
    parTache.get(row.task_id).push(toPublicSubtask(row));
  }
  return rows.map((row) => toPublicTask(row, parTache.get(row.id)));
}

/**
 * Tâches triées : d'abord ce qui reste à faire, par échéance la plus proche,
 * les tâches sans date fermant la marche ; puis ce qui est terminé, du plus
 * récemment coché au plus ancien.
 */
export function listTasks(status) {
  if (status === 'pending') {
    return avecSousTaches(
      stmt(
        'SELECT * FROM tasks WHERE done = 0 ORDER BY due_on IS NULL, due_on, created_at, id',
      ).all(),
    );
  }
  if (status === 'done') {
    return avecSousTaches(
      stmt('SELECT * FROM tasks WHERE done = 1 ORDER BY completed_at DESC, id DESC').all(),
    );
  }
  return avecSousTaches(
    stmt(`
      SELECT * FROM tasks
      ORDER BY done,
               CASE WHEN done = 0 THEN due_on IS NULL END,
               CASE WHEN done = 0 THEN due_on END,
               CASE WHEN done = 1 THEN completed_at END DESC,
               id
    `).all(),
  );
}

export function getTask(id) {
  const row = stmt('SELECT * FROM tasks WHERE id = ?').get(id);
  if (!row) return null;
  return toPublicTask(
    row,
    stmt('SELECT * FROM subtasks WHERE task_id = ? ORDER BY position, id')
      .all(id)
      .map(toPublicSubtask),
  );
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

/**
 * Aligne les sous-tâches d'une tâche sur la liste reçue.
 *
 * Un `id` inconnu de cette tâche — l'autre l'a supprimée entre-temps — donne
 * une nouvelle ligne : on ne perd pas ce qui était sous les yeux.
 */
function enregistrerSousTaches(taskId, subtasks) {
  const restantes = new Set(
    stmt('SELECT id FROM subtasks WHERE task_id = ?').all(taskId).map((row) => row.id),
  );

  subtasks.forEach(({ id, title }, position) => {
    if (restantes.delete(id)) {
      stmt('UPDATE subtasks SET title = ?, position = ? WHERE id = ?').run(title, position, id);
    } else {
      stmt('INSERT INTO subtasks (task_id, title, position) VALUES (?, ?, ?)').run(
        taskId,
        title,
        position,
      );
    }
  });

  for (const id of restantes) stmt('DELETE FROM subtasks WHERE id = ?').run(id);
}

/** @returns {number} 0 si cette sous-tâche n'existe pas, ou pas dans cette tâche. */
export function setSubtaskDone(taskId, subtaskId, done) {
  return stmt('UPDATE subtasks SET done = ? WHERE id = ? AND task_id = ?').run(
    done ? 1 : 0,
    subtaskId,
    taskId,
  ).changes;
}

// En transaction : une tâche sans ses sous-tâches serait à moitié enregistrée.
export function createTask({ subtasks = [], ...task }, userId) {
  return db.transaction(() => {
    const result = stmt(`
      INSERT INTO tasks (title, due_on, recurrence, assignee_id, note, list_id, flagged, created_by)
      VALUES (:title, :dueOn, :recurrence, :assigneeId, :note, :listId, :flagged, :createdBy)
    `).run({ ...task, flagged: task.flagged ? 1 : 0, createdBy: userId });

    enregistrerSousTaches(result.lastInsertRowid, subtasks);
    return getTask(result.lastInsertRowid);
  })();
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

  return db.transaction(() => {
    // Rien à écrire dans `tasks` quand seules les sous-tâches ont changé.
    if (assignments.length > 0) {
      stmt(`UPDATE tasks SET ${assignments.join(', ')} WHERE id = ?`).run(...values, id);
    }
    if (fields.subtasks !== undefined) enregistrerSousTaches(id, fields.subtasks);
    // La tâche repart pour un tour : ses étapes aussi sont à refaire.
    if (rescheduled) stmt('UPDATE subtasks SET done = 0 WHERE task_id = ?').run(id);

    return { task: getTask(id), rescheduled };
  })();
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
