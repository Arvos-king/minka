-- Listes de tâches — « Maison », « École », « Jardin » — et drapeau.
--
-- Une tâche peut n'appartenir à aucune liste : celles d'avant restent où elles
-- étaient, sans qu'il faille inventer une liste par défaut dont le nom, écrit
-- ici, ignorerait la langue de l'instance.
--
-- `color` est un nom de teinte de l'interface, pas un code : la palette peut
-- changer, et le mode sombre a la sienne. `emoji` est facultatif.

CREATE TABLE task_lists (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  name       TEXT    NOT NULL,
  color      TEXT    NOT NULL DEFAULT 'brand',
  emoji      TEXT,
  created_at TEXT    NOT NULL DEFAULT (datetime('now')),
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL
);

-- SET NULL et non CASCADE : ranger autrement ne doit pas faire oublier ce
-- qu'il restait à faire. Les tâches d'une liste supprimée se retrouvent sans
-- liste, toujours visibles.
ALTER TABLE tasks ADD COLUMN list_id INTEGER REFERENCES task_lists(id) ON DELETE SET NULL;

ALTER TABLE tasks ADD COLUMN flagged INTEGER NOT NULL DEFAULT 0;

CREATE INDEX idx_tasks_list ON tasks (list_id);
