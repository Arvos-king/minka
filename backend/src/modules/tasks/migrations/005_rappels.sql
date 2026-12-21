-- Une heure sur l'échéance, et de quoi la rappeler sur les téléphones.

-- « HH:MM », dans le fuseau du serveur. NULL = dans la journée, sans rappel.
ALTER TABLE tasks ADD COLUMN due_time TEXT;

-- Le moment déjà rappelé, « AAAA-MM-JJTHH:MM », et non un simple oui/non :
-- reporter la tâche ou la voir revenir change son moment, et la rend d'elle-même
-- de nouveau à rappeler. Aucune remise à zéro à ne pas oublier.
ALTER TABLE tasks ADD COLUMN reminded_for TEXT;

-- Les appareils où quelqu'un a activé les rappels.
CREATE TABLE push_subscriptions (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  -- Adresse donnée par le navigateur, chez Apple, Google, Mozilla ou Microsoft.
  -- Une par appareil : si l'autre s'y connecte, l'appareil change de main.
  endpoint   TEXT    NOT NULL UNIQUE,
  -- Clés de l'appareil : le contenu est chiffré pour lui seul.
  p256dh     TEXT    NOT NULL,
  auth       TEXT    NOT NULL,
  created_at TEXT    NOT NULL DEFAULT (datetime('now'))
);
