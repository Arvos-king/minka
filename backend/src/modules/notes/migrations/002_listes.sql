-- Listes à cocher, à deux niveaux.
--
-- Une note est soit un texte, soit une liste, jamais les deux : `kind` tranche.
-- Les notes existantes sont des textes, et le restent.
--
-- Des lignes en table plutôt qu'un corps en « - [ ] » : cocher touche ainsi une
-- ligne, et une seule. Dans un texte commun, deux personnes qui préparent la
-- même valise réécriraient chacune toute la note, et chaque case cochée
-- annoncerait un conflit.

ALTER TABLE notes ADD COLUMN kind TEXT NOT NULL DEFAULT 'text' CHECK (kind IN ('text', 'list'));

CREATE TABLE note_lines (
  note_id  INTEGER NOT NULL REFERENCES notes(id) ON DELETE CASCADE,
  -- Choisi par l'interface, et propre à la note : une ligne se coche dès
  -- qu'elle est tapée, sans attendre que le serveur lui ait donné un numéro.
  id       TEXT    NOT NULL,
  position INTEGER NOT NULL,
  text     TEXT    NOT NULL,
  checked  INTEGER NOT NULL DEFAULT 0,
  -- 0 = élément, 1 = sous-élément du dernier élément qui le précède. L'ordre
  -- et le niveau suffisent à dire la hiérarchie : un `parent_id` devrait être
  -- tenu d'accord avec la position à chaque déplacement.
  level    INTEGER NOT NULL DEFAULT 0 CHECK (level IN (0, 1)),
  PRIMARY KEY (note_id, id)
);
