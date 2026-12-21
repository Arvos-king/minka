-- De quoi reporter, ranger à la main, et se raviser.

-- Date à partir de laquelle compter la prochaine échéance d'une tâche qui se
-- répète, quand ce n'est pas l'échéance elle-même : NULL le reste du temps.
-- Les poubelles du mardi reportées au mercredi doivent revenir mardi, et le
-- loyer du 31, ramené au 28 par février, retrouver le 31 en mars.
ALTER TABLE tasks ADD COLUMN anchor_on TEXT;

-- Rang dans sa liste, donné à la main. NULL = à sa place par échéance, après
-- les tâches rangées. Une liste où tout est NULL est donc triée par date.
ALTER TABLE tasks ADD COLUMN position INTEGER;

-- Une tâche supprimée attend un jour avant de disparaître : le temps d'annuler.
-- Pas une corbeille — rien ne la montre —, seulement un filet.
ALTER TABLE tasks ADD COLUMN deleted_at TEXT;
