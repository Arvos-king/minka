/**
 * Accès aux tâches, et logique de replanification.
 */

import { db, stmt } from '../../db/index.js';
import { prochaineEcheance } from '../../lib/recurrence.js';
import { moment } from './rappels.js';

function toPublicTask(row, subtasks = []) {
  if (!row) return null;
  return {
    id: row.id,
    title: row.title,
    done: row.done === 1,
    dueOn: row.due_on,
    dueTime: row.due_time,
    recurrence: row.recurrence,
    assigneeId: row.assignee_id,
    note: row.note,
    completedAt: row.completed_at,
    listId: row.list_id,
    flagged: row.flagged === 1,
    anchorOn: row.anchor_on,
    position: row.position,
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
        `SELECT * FROM tasks WHERE done = 0 AND deleted_at IS NULL
         ORDER BY due_on IS NULL, due_on, created_at, id`,
      ).all(),
    );
  }
  if (status === 'done') {
    return avecSousTaches(
      stmt(
        `SELECT * FROM tasks WHERE done = 1 AND deleted_at IS NULL
         ORDER BY completed_at DESC, id DESC`,
      ).all(),
    );
  }
  return avecSousTaches(
    stmt(`
      SELECT * FROM tasks
      WHERE deleted_at IS NULL
      ORDER BY done,
               CASE WHEN done = 0 THEN due_on IS NULL END,
               CASE WHEN done = 0 THEN due_on END,
               CASE WHEN done = 1 THEN completed_at END DESC,
               id
    `).all(),
  );
}

export function getTask(id) {
  const row = stmt('SELECT * FROM tasks WHERE id = ? AND deleted_at IS NULL').get(id);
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
    WHERE deleted_at IS NULL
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

  subtasks.forEach(({ id, title, done }, position) => {
    const coche = done === undefined ? null : Number(done);
    if (restantes.delete(id)) {
      stmt(`
        UPDATE subtasks SET title = ?, position = ?, done = COALESCE(?, done) WHERE id = ?
      `).run(title, position, coche, id);
    } else {
      stmt(`
        INSERT INTO subtasks (task_id, title, position, done) VALUES (?, ?, ?, COALESCE(?, 0))
      `).run(taskId, title, position, coche);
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

/**
 * Une heure déjà passée quand on l'écrit n'est pas un rappel à envoyer : on
 * vient de la taper, on le sait.
 */
function taireLePasse(id) {
  stmt(`
    UPDATE tasks SET reminded_for = due_on || 'T' || due_time
    WHERE id = ? AND due_on || 'T' || due_time < ?
  `).run(id, moment(new Date()));
}

// En transaction : une tâche sans ses sous-tâches serait à moitié enregistrée.
export function createTask({ subtasks = [], ...task }, userId) {
  return db.transaction(() => {
    const result = stmt(`
      INSERT INTO tasks (title, due_on, due_time, recurrence, assignee_id, note, list_id, flagged, created_by)
      VALUES (:title, :dueOn, :dueTime, :recurrence, :assigneeId, :note, :listId, :flagged, :createdBy)
    `).run({
      ...task,
      // Une heure sans jour ne voudrait rien dire.
      dueTime: task.dueOn ? task.dueTime : null,
      flagged: task.flagged ? 1 : 0,
      createdBy: userId,
    });
    taireLePasse(result.lastInsertRowid);

    enregistrerSousTaches(result.lastInsertRowid, subtasks);
    return getTask(result.lastInsertRowid);
  })();
}

const COLONNES = {
  title: 'title',
  dueOn: 'due_on',
  dueTime: 'due_time',
  anchorOn: 'anchor_on',
  recurrence: 'recurrence',
  assigneeId: 'assignee_id',
  note: 'note',
  listId: 'list_id',
};

const plusTardive = (a, b) => (a > b ? a : b);

/**
 * Échéance suivante d'une tâche qu'on vient de cocher.
 *
 * On compte depuis l'origine, mais on cherche au-delà de l'échéance en cours :
 * le loyer du 31, dû le 28 février et payé le 10, revient le 31 mars, et non le
 * 28 février qu'on vient de régler.
 *
 * L'origine n'est retenue que pour les fins de mois, seules à dériver. Ailleurs
 * l'échéance suffit, et une tâche quotidienne ancrée à jamais finirait par
 * dépasser `PERIODES_MAX`.
 */
export function replanifier({ dueOn, anchorOn, recurrence }, aujourdhui) {
  const origine = anchorOn ?? dueOn;
  const auJour = recurrence === 'daily' || recurrence === 'weekly';
  return {
    dueOn: prochaineEcheance(origine, recurrence, plusTardive(aujourdhui, dueOn)),
    anchorOn: !auJour && Number(origine.slice(8)) > 28 ? origine : null,
  };
}

/**
 * @returns {{ task: object, rescheduled: boolean }}
 *   `rescheduled` signale une tâche récurrente qui, cochée, est repartie pour
 *   un tour au lieu d'être terminée. L'interface s'en sert pour l'annoncer,
 *   sans quoi la tâche semblerait n'avoir pas réagi.
 */
export function updateTask(id, changements) {
  const actuelle = getTask(id);
  const change = (champ) =>
    changements[champ] !== undefined && changements[champ] !== actuelle[champ];

  const fields = { ...changements };
  // Une échéance ou un rythme choisis à la main redéfinissent l'origine — sauf
  // report, où l'interface l'envoie elle-même.
  if (fields.anchorOn === undefined && (change('dueOn') || change('recurrence'))) {
    fields.anchorOn = null;
  }
  if (fields.dueOn === null) fields.dueTime = null;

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

  // Son rang ne voulait dire quelque chose que dans la liste qu'elle quitte.
  if (change('listId')) assignments.push('position = NULL');

  let rescheduled = false;

  if (fields.done !== undefined) {
    const resultante = { ...actuelle, ...fields };

    if (fields.done && resultante.recurrence && resultante.dueOn) {
      // Une tâche qui revient ne se termine pas : elle se replanifie.
      const suite = replanifier(resultante, new Date().toISOString().slice(0, 10));
      assignments.push(
        'done = 0',
        'due_on = ?',
        'anchor_on = ?',
        "completed_at = datetime('now')",
      );
      values.push(suite.dueOn, suite.anchorOn);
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
    if (change('dueOn') || change('dueTime')) taireLePasse(id);
    if (fields.subtasks !== undefined) enregistrerSousTaches(id, fields.subtasks);
    // La tâche repart pour un tour : ses étapes aussi sont à refaire.
    if (rescheduled) stmt('UPDATE subtasks SET done = 0 WHERE task_id = ?').run(id);

    return { task: getTask(id), rescheduled };
  })();
}

const oublierAnciennesSuppressions = () =>
  stmt("DELETE FROM tasks WHERE deleted_at < datetime('now', '-1 day')").run();

/**
 * Met la tâche de côté. Les suppressions de plus d'un jour deviennent
 * définitives au passage : pas besoin d'une tâche de fond pour si peu.
 */
export function deleteTask(id) {
  oublierAnciennesSuppressions();
  return stmt(
    "UPDATE tasks SET deleted_at = datetime('now') WHERE id = ? AND deleted_at IS NULL",
  ).run(id).changes;
}

export function restoreTask(id) {
  return stmt(
    'UPDATE tasks SET deleted_at = NULL WHERE id = ? AND deleted_at IS NOT NULL',
  ).run(id).changes;
}

/**
 * Range une liste dans l'ordre donné. Les tâches absentes de `ids` — ajoutées
 * par l'autre pendant qu'on rangeait — perdent leur rang et passent à la fin.
 */
export function reorderTasks(listId, ids) {
  db.transaction(() => {
    // `IS` et non `=` : il compare aussi NULL, les tâches sans liste.
    stmt('UPDATE tasks SET position = NULL WHERE list_id IS ?').run(listId);
    ids.forEach((id, position) => {
      stmt('UPDATE tasks SET position = ? WHERE id = ? AND list_id IS ?').run(position, id, listId);
    });
  })();
}

/**
 * Purge des tâches faites, restreinte à ce que l'écran montrait.
 *
 * @param {{ listId?: number|'none', assigneeId?: number }} [cible]
 */
export function deleteCompleted({ listId, assigneeId } = {}) {
  const conditions = ['done = 1', 'deleted_at IS NULL'];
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

// --- Tâches sans liste -------------------------------------------------------

/*
 * Les deux rendent les identifiants touchés : c'est ce qui permet d'annuler,
 * alors que l'autre a pu ajouter une tâche sans liste entre-temps.
 */

const SANS_LISTE = 'list_id IS NULL AND deleted_at IS NULL';

/** Range toutes les tâches sans liste, faites comprises, à la fin d'une liste. */
export function moveUnlisted(listId) {
  return stmt(`UPDATE tasks SET list_id = ?, position = NULL WHERE ${SANS_LISTE} RETURNING id`)
    .all(listId)
    .map((row) => row.id);
}

/** Les met de côté, comme une suppression à l'unité. */
export function deleteUnlisted() {
  oublierAnciennesSuppressions();
  return stmt(`UPDATE tasks SET deleted_at = datetime('now') WHERE ${SANS_LISTE} RETURNING id`)
    .all()
    .map((row) => row.id);
}
