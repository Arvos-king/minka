-- Corbeille et notes privées.

-- NULL = la note est vivante. Sinon, l'instant de sa suppression : elle reste
-- récupérable trente jours, puis l'API l'efface.
ALTER TABLE notes ADD COLUMN deleted_at TEXT;

-- 1 = visible de son seul auteur (`created_by`). Une note privée dont le compte
-- aurait disparu ne devient pas publique pour autant : elle n'est plus à personne.
ALTER TABLE notes ADD COLUMN private INTEGER NOT NULL DEFAULT 0;
