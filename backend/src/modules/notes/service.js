/**
 * Accès aux notes du foyer.
 *
 * Toute lecture demande **qui regarde** : une note privée n'existe que pour
 * son auteur, et une note à la corbeille n'existe plus que là. Les deux règles
 * tiennent dans `VISIBLE`, que chaque requête reprend.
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

function toPublicNote(row, lines, labels, userId) {
  if (!row) return null;
  return {
    id: row.id,
    title: row.title,
    kind: row.kind,
    body: row.body,
    lines: lines.map(toPublicLine),
    labels: labels.map((l) => l.label),
    pinned: row.pinned === 1,
    private: row.private === 1,
    mine: row.created_by === userId,
    version: row.version,
    createdAt: enInstant(row.created_at),
    updatedAt: enInstant(row.updated_at),
    updatedBy: row.updated_by,
    updatedByName: row.updated_by_name ?? null,
    // Le jour où la corbeille l'effacera ; `null` pour une note vivante.
    expiresAt: enInstant(row.expires_at),
  };
}

/** Durée de la corbeille : un mois, le temps de s'apercevoir qu'il manque un code. */
const CONSERVATION = '+30 days';

const ACCESSIBLE = '(private = 0 OR created_by = :userId)';
const VISIBLE = `deleted_at IS NULL AND ${ACCESSIBLE}`;
const A_LA_CORBEILLE = `deleted_at IS NOT NULL AND ${ACCESSIBLE}`;

/** Le nom de l'auteur vient d'une jointure : la liste l'affiche sans requête de plus. */
const SELECTION = `
  SELECT n.*, u.display_name AS updated_by_name,
         datetime(n.deleted_at, '${CONSERVATION}') AS expires_at
  FROM notes n
  LEFT JOIN users u ON u.id = n.updated_by
`;

function parNote(rangees) {
  const groupes = new Map();
  for (const rangee of rangees) {
    if (!groupes.has(rangee.note_id)) groupes.set(rangee.note_id, []);
    groupes.get(rangee.note_id).push(rangee);
  }
  return groupes;
}

function lister(condition, ordre, userId) {
  // Lignes et étiquettes d'un coup, réparties ensuite : une requête par note en
  // ferait autant que de notes à chaque ouverture de l'écran.
  const lignes = parNote(stmt('SELECT * FROM note_lines ORDER BY note_id, position').all());
  const etiquettes = parNote(stmt('SELECT * FROM note_labels ORDER BY note_id, label').all());

  return stmt(`${SELECTION} WHERE ${condition} ORDER BY ${ordre}`)
    .all({ userId })
    .map((row) =>
      toPublicNote(row, lignes.get(row.id) ?? [], etiquettes.get(row.id) ?? [], userId),
    );
}

/**
 * Les épinglées d'abord, puis les plus récemment modifiées.
 *
 * `updated_at` plutôt que `created_at` : une note qu'on vient de compléter est
 * celle qu'on cherche, quelle que soit son ancienneté.
 */
export function listNotes(userId) {
  return lister(VISIBLE, 'n.pinned DESC, n.updated_at DESC, n.id DESC', userId);
}

/** @returns {object|null} `null` si la note n'existe pas **pour cette personne**. */
export function getNote(id, userId) {
  return toPublicNote(
    stmt(`${SELECTION} WHERE n.id = :id AND ${VISIBLE}`).get({ id, userId }),
    stmt('SELECT * FROM note_lines WHERE note_id = ? ORDER BY position').all(id),
    stmt('SELECT * FROM note_labels WHERE note_id = ? ORDER BY label').all(id),
    userId,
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

/** `OR IGNORE` : l'autre a pu poser la même au même moment. */
function poserEtiquettes(noteId, labels) {
  for (const label of labels) {
    stmt('INSERT OR IGNORE INTO note_labels (note_id, label) VALUES (?, ?)').run(noteId, label);
  }
}

export function createNote(note, userId) {
  const { title, kind, body, lines, labels, pinned } = note;
  const enListe = kind === 'list';

  const id = db.transaction(() => {
    const { lastInsertRowid } = stmt(`
      INSERT INTO notes (title, kind, body, pinned, private, created_by, updated_by)
      VALUES (:title, :kind, :body, :pinned, :prive, :userId, :userId)
    `).run({
      title,
      kind,
      body: enListe ? '' : body,
      pinned: pinned ? 1 : 0,
      prive: note.private ? 1 : 0,
      userId,
    });

    if (enListe) ecrireLignes(lastInsertRowid, lines);
    poserEtiquettes(lastInsertRowid, labels);
    return lastInsertRowid;
  })();

  return getNote(id, userId);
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
  for (const drapeau of ['pinned', 'private']) {
    if (fields[drapeau] !== undefined) {
      assignments.push(`${drapeau} = ?`);
      values.push(fields[drapeau] ? 1 : 0);
    }
  }

  /*
   * La version ne garde que le texte, et l'horodatage ne date que lui.
   *
   * Épingler ou rendre privée n'est pas modifier : compter ce geste ferait échouer la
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
    if (!getNote(id, userId)) return null;

    const modifiees = stmt(
      `UPDATE notes SET ${assignments.join(', ')} WHERE id = ?${conditionVersion}`,
    ).run(...values).changes;
    if (modifiees === 0) return null;

    if (fields.lines !== undefined) ecrireLignes(id, fields.lines);
    return getNote(id, userId);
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
export function checkLines(id, lineIds, checked, userId) {
  if (!getNote(id, userId)) return null;

  db.transaction(() => {
    for (const lineId of lineIds) {
      stmt('UPDATE note_lines SET checked = ? WHERE note_id = ? AND id = ?').run(
        checked ? 1 : 0,
        id,
        lineId,
      );
    }
  })();

  return getNote(id, userId);
}

/**
 * Pose et retire des étiquettes.
 *
 * Par différences, et non en remplaçant tout : chacun peut ranger la note de
 * son côté sans effacer l'étiquette que l'autre vient d'y mettre. Ni version,
 * ni horodatage — ranger n'est pas réécrire.
 *
 * @returns {object|null} la note à jour, `null` si elle n'existe plus.
 */
export function changeLabels(id, { add, remove }, userId) {
  if (!getNote(id, userId)) return null;

  db.transaction(() => {
    for (const label of remove) {
      stmt('DELETE FROM note_labels WHERE note_id = ? AND label = ?').run(id, label);
    }
    poserEtiquettes(id, add);
  })();

  return getNote(id, userId);
}

// --- Corbeille ---------------------------------------------------------------

/**
 * Met une note à la corbeille. Chaque passage en profite pour effacer ce qui a
 * fait son temps, comme le démarrage de l'API : pas besoin d'un planificateur.
 */
export function trashNote(id, userId) {
  purgerCorbeille();
  return stmt(`UPDATE notes SET deleted_at = datetime('now') WHERE id = :id AND ${VISIBLE}`).run({
    id,
    userId,
  }).changes;
}

/** La dernière supprimée d'abord : c'est presque toujours celle qu'on vient chercher. */
export function listTrash(userId) {
  // Une note échue mais pas encore effacée ne se montre plus.
  return lister(
    `${A_LA_CORBEILLE} AND datetime(deleted_at, '${CONSERVATION}') > datetime('now')`,
    'n.deleted_at DESC, n.id DESC',
    userId,
  );
}

/** @returns {object|null} la note rendue à la liste, épingle et version comprises. */
export function restoreNote(id, userId) {
  const { changes } = stmt(
    `UPDATE notes SET deleted_at = NULL WHERE id = :id AND ${A_LA_CORBEILLE}`,
  ).run({ id, userId });
  return changes === 0 ? null : getNote(id, userId);
}

/** Efface pour de bon — depuis la corbeille seulement, jamais une note vivante. */
export function deleteForever(id, userId) {
  return stmt(`DELETE FROM notes WHERE id = :id AND ${A_LA_CORBEILLE}`).run({ id, userId }).changes;
}

/** Vide ce que cette personne voit : les notes privées de l'autre y restent. */
export function emptyTrash(userId) {
  return stmt(`DELETE FROM notes WHERE ${A_LA_CORBEILLE}`).run({ userId }).changes;
}

export function purgerCorbeille() {
  stmt(`DELETE FROM notes WHERE datetime(deleted_at, '${CONSERVATION}') <= datetime('now')`).run();
}
