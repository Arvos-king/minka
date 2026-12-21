-- Sous-tâches : les étapes d'une tâche, à cocher une à une.
--
-- Une table à part plutôt que des tâches rattachées à une autre : une étape n'a
-- ni échéance, ni personne, ni rythme, et ne doit paraître ni dans les vues ni
-- dans les compteurs. Un seul niveau, donc.
--
-- Une ligne par étape, et non un texte commun : à deux sur la même tâche,
-- chacun coche la sienne sans écraser celle de l'autre.

CREATE TABLE subtasks (
  id       INTEGER PRIMARY KEY AUTOINCREMENT,
  task_id  INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  title    TEXT    NOT NULL,
  done     INTEGER NOT NULL DEFAULT 0,
  position INTEGER NOT NULL
);

CREATE INDEX idx_subtasks_task ON subtasks (task_id, position);
