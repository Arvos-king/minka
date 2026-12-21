/**
 * Accès aux notes partagées.
 */

import { db, stmt } from '../../db/index.js';

/**
 * SQLite écrit ses dates « 2026-08-18 14:00:00 », en UTC et sans le dire.
 * `new Date()` interprète cette forme différemment selon le navigateur : on
 * rend donc un instant sans ambiguïté, que le client peut comparer à l'heure
 * du téléphone.
 */
const enInstant = (valeur) => (valeur ? `${valeur.replace(' ', 'T')}Z` : null);

function toPublicLine(row) {
  return { id: row.id, text: row.text, checked: row.checked === 1, level: row.level };
}

function toPublicNote(row, lines) {
  if (!row) return null;
  return {
    id: row.id,
    title: row.title,
    kind: row.kind,
    body: row.body,
    lines: lines.map(toPublicLine),
    pinned: row.pinned === 1,
    version: row.version,
    createdAt: enInstant(row.created_at),
    updatedAt: enInstant(row.updated_at),
    updatedBy: row.updated_by,
    updatedByName: row.updated_by_name ?? null,
  };
}

/** Le nom de l'auteur vient d'une jointure : la liste l'affiche sans requête de plus. */
const SELECTION = `
  SELECT n.*, u.display_name AS updated_by_name
  FROM notes n
  LEFT JOIN users u ON u.id = n.updated_by
`;

/**
 * Les épinglées d'abord, puis les plus récemment modifiées.
 *
 * `updated_at` plutôt que `created_at` : une note qu'on vient de compléter est
 * celle qu'on cherche, quelle que soit son ancienneté.
 */
export function listNotes() {
  // Toutes les lignes d'un coup, réparties ensuite : une requête par note en
  // ferait autant que de notes à chaque ouverture de l'écran.
  const parNote = new Map();
  for (const ligne of stmt('SELECT * FROM note_lines ORDER BY note_id, position').all()) {
    if (!parNote.has(ligne.note_id)) parNote.set(ligne.note_id, []);
    parNote.get(ligne.note_id).push(ligne);
  }

  return stmt(`${SELECTION} ORDER BY n.pinned DESC, n.updated_at DESC, n.id DESC`)
    .all()
    .map((row) => toPublicNote(row, parNote.get(row.id) ?? []));
}

export function getNote(id) {
  return toPublicNote(
    stmt(`${SELECTION} WHERE n.id = ?`).get(id),
    stmt('SELECT * FROM note_lines WHERE note_id = ? ORDER BY position').all(id),
  );
}

/**
 * Réécrit les lignes d'une note, **sans toucher aux cases déjà connues**.
 *
 * L'éditeur envoie sa liste entière quand il en change le texte ou l'ordre ;
 * l'état des cases qu'il y joint peut dater. Le reprendre décocherait ce que
 * l'autre vient de cocher : seule une ligne nouvelle apporte le sien, les
 * autres se cochent par `checkLines`.
 */
function ecrireLignes(noteId, lines) {
  const cochees = new Map(
    stmt('SELECT id, checked FROM note_lines WHERE note_id = ?')
      .all(noteId)
      .map((ligne) => [ligne.id, ligne.checked]),
  );

  stmt('DELETE FROM note_lines WHERE note_id = ?').run(noteId);
  lines.forEach((ligne, position) => {
    stmt(`
      INSERT INTO note_lines (note_id, id, position, text, checked, level)
      VALUES (:noteId, :id, :position, :text, :checked, :level)
    `).run({
      noteId,
      id: ligne.id,
      position,
      text: ligne.text,
      checked: cochees.get(ligne.id) ?? (ligne.checked ? 1 : 0),
      // Un sous-élément sans élément au-dessus de lui n'est le sous-élément de rien.
      level: position === 0 ? 0 : ligne.level,
    });
  });
}

export function createNote({ title, kind, body, lines, pinned }, userId) {
  const enListe = kind === 'list';

  const id = db.transaction(() => {
    const { lastInsertRowid } = stmt(`
      INSERT INTO notes (title, kind, body, pinned, created_by, updated_by)
      VALUES (:title, :kind, :body, :pinned, :userId, :userId)
    `).run({ title, kind, body: enListe ? '' : body, pinned: pinned ? 1 : 0, userId });

    if (enListe) ecrireLignes(lastInsertRowid, lines);
    return lastInsertRowid;
  })();

  return getNote(id);
}

const COLONNES = {
  title: 'title',
  kind: 'kind',
  body: 'body',
};

/**
 * Modifie une note, si personne ne l'a touchée entre-temps.
 *
 * @param {object} options
 * @param {number} options.userId  qui écrit.
 * @param {number} [options.versionAttendue]
 *   Version que l'appelant croit modifier. Fournie et dépassée, rien n'est
 *   écrit et la fonction renvoie `null` : c'est à l'interface de proposer un
 *   choix. Omise, l'écriture passe — ce qui sert à l'épinglage, geste qui ne
 *   touche pas au texte et n'a donc rien à écraser.
 *
 * @returns {object|null} la note à jour, ou `null` si rien n'a été modifié —
 *   note disparue ou version dépassée, deux cas que l'appelant distingue.
 */
export function updateNote(id, fields, { userId, versionAttendue }) {
  // Texte ou liste, jamais les deux : changer de forme vide l'autre.
  if (fields.kind === 'list') fields = { ...fields, body: '' };
  if (fields.kind === 'text') fields = { ...fields, lines: [] };

  const assignments = [];
  const values = [];

  for (const [champ, colonne] of Object.entries(COLONNES)) {
    // `undefined` = ne touche pas au champ ; `null` = vide-le.
    if (fields[champ] !== undefined) {
      assignments.push(`${colonne} = ?`);
      values.push(fields[champ]);
    }
  }
  if (fields.pinned !== undefined) {
    assignments.push('pinned = ?');
    values.push(fields.pinned ? 1 : 0);
  }

  /*
   * La version ne garde que le texte, et l'horodatage ne date que lui.
   *
   * Épingler n'est pas modifier : compter ce geste ferait échouer la
   * sauvegarde automatique de celui qui écrit au même moment — un conflit
   * annoncé alors que personne n'a touché à une lettre — et afficherait
   * « modifiée à l'instant » sur une note qu'on vient seulement de ranger.
   */
  const toucheAuTexte = ['title', 'kind', 'body', 'lines'].some(
    (champ) => fields[champ] !== undefined,
  );
  if (toucheAuTexte) {
    assignments.push('version = version + 1', "updated_at = datetime('now')", 'updated_by = ?');
    values.push(userId);
  }

  values.push(id);

  /*
   * La vérification de version est dans la clause WHERE, et non lue puis
   * comparée en JavaScript : entre une lecture et une écriture séparées, l'autre
   * a le temps de s'intercaler. Ici, c'est SQLite qui tranche, en une opération.
   */
  const conditionVersion = versionAttendue === undefined ? '' : ' AND version = ?';
  if (versionAttendue !== undefined) values.push(versionAttendue);

  return db.transaction(() => {
    const modifiees = stmt(
      `UPDATE notes SET ${assignments.join(', ')} WHERE id = ?${conditionVersion}`,
    ).run(...values).changes;
    if (modifiees === 0) return null;

    if (fields.lines !== undefined) ecrireLignes(id, fields.lines);
    return getNote(id);
  })();
}

/**
 * Coche ou décoche des lignes.
 *
 * Ni version, ni horodatage, comme l'épinglage : cocher n'est pas réécrire.
 * Une ligne disparue entre-temps est ignorée — l'autre l'a retirée, il n'y a
 * plus rien à cocher.
 *
 * @returns {object|null} la note à jour, `null` si elle n'existe plus.
 */
export function checkLines(id, lineIds, checked) {
  db.transaction(() => {
    for (const lineId of lineIds) {
      stmt('UPDATE note_lines SET checked = ? WHERE note_id = ? AND id = ?').run(
        checked ? 1 : 0,
        id,
        lineId,
      );
    }
  })();

  return getNote(id);
}

export function deleteNote(id) {
  return stmt('DELETE FROM notes WHERE id = ?').run(id).changes;
}
