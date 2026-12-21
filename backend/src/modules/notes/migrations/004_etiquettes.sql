-- Étiquettes : « Maison », « Vacances », « Santé »…
--
-- Pas de table des étiquettes : une étiquette existe tant qu'une note la porte,
-- et disparaît avec la dernière. Rien à créer d'avance, rien à nettoyer — et
-- rien qui trahirait le nom d'une étiquette posée sur une note privée.
--
-- NOCASE : « maison » et « Maison » ne font pas deux étiquettes d'une même note.
CREATE TABLE note_labels (
  note_id INTEGER NOT NULL REFERENCES notes(id) ON DELETE CASCADE,
  label   TEXT    NOT NULL COLLATE NOCASE,
  PRIMARY KEY (note_id, label)
);
