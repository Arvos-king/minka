/**
 * Rappels : prévenir les téléphones quand l'heure d'une tâche arrive.
 */

import { sendNotification } from 'web-push';

import { db, stmt } from '../../db/index.js';
import { lireReglages } from './reglagesPush.js';
import { T } from './textes.js';

export const reglages = lireReglages(process.env);

/**
 * Au-delà, on se tait : un serveur rallumé le soir n'a pas à égrener toute la
 * journée. En deçà, mieux vaut un rappel en retard que pas de rappel.
 */
const RETARD_MAX = 2 * 60 * 60 * 1000;

/** Un téléphone éteint reçoit le rappel en se rallumant, mais pas le lendemain. */
const VALIDITE_SECONDES = 6 * 60 * 60;

const deux = (n) => String(n).padStart(2, '0');

/**
 * « AAAA-MM-JJTHH:MM » à l'heure du serveur, comme les échéances : elles se
 * comparent alors en toutes lettres, changement d'heure compris.
 */
export function moment(date) {
  return (
    `${date.getFullYear()}-${deux(date.getMonth() + 1)}-${deux(date.getDate())}` +
    `T${deux(date.getHours())}:${deux(date.getMinutes())}`
  );
}

// --- Appareils ---------------------------------------------------------------

export function enregistrerAppareil({ endpoint, keys }, userId) {
  stmt(`
    INSERT INTO push_subscriptions (user_id, endpoint, p256dh, auth) VALUES (?, ?, ?, ?)
    ON CONFLICT (endpoint) DO UPDATE
      SET user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth
  `).run(userId, endpoint, keys.p256dh, keys.auth);
}

export function oublierAppareil(endpoint) {
  stmt('DELETE FROM push_subscriptions WHERE endpoint = ?').run(endpoint);
}

/**
 * Les appareils à prévenir : ceux de la personne à qui la tâche revient. Sans
 * personne, ou si elle n'a pas de compte — un enfant —, toute la maison.
 */
function appareilsPour(assigneeId) {
  const compte = stmt('SELECT user_id FROM people WHERE id = ?').get(assigneeId)?.user_id;
  return compte
    ? stmt('SELECT * FROM push_subscriptions WHERE user_id = ?').all(compte)
    : stmt('SELECT * FROM push_subscriptions').all();
}

// --- Envoi -------------------------------------------------------------------

/**
 * @param {{ endpoint: string, p256dh: string, auth: string }} appareil
 * @param {{ titre: string, corps: string, url: string, etiquette: string }} message
 * @returns {Promise<'parti'|'perdu'|'echec'>} « perdu » : inutile de réessayer
 */
export async function envoyer({ endpoint, p256dh, auth }, message) {
  try {
    await sendNotification({ endpoint, keys: { p256dh, auth } }, JSON.stringify(message), {
      vapidDetails: {
        subject: reglages.contact,
        publicKey: reglages.clePublique,
        privateKey: reglages.clePrivee,
      },
      TTL: VALIDITE_SECONDES,
      urgency: 'high',
      // Un rappel plus récent de la même tâche remplace celui qui attend encore.
      topic: message.etiquette,
      timeout: 10_000,
    });
    return 'parti';
  } catch (error) {
    // L'application a été désinstallée, ou l'autorisation retirée.
    if (error.statusCode === 404 || error.statusCode === 410) {
      oublierAppareil(endpoint);
      return 'perdu';
    }
    // Le service seulement, jamais l'adresse entière : elle suffit à écrire à
    // l'appareil.
    console.error(
      T.rappels.echec(new URL(endpoint).hostname),
      error.statusCode ?? '',
      error.body || error.message,
    );
    const passager = !error.statusCode || error.statusCode === 429 || error.statusCode >= 500;
    return passager ? 'echec' : 'perdu';
  }
}

/**
 * Envoie les rappels dont l'heure est venue.
 *
 * Une tâche n'est notée rappelée qu'une fois l'envoi tranché : si tout a échoué
 * faute de réseau, le passage suivant réessaiera.
 */
export async function passerLesRappels({ maintenant = new Date(), envoi = envoyer } = {}) {
  const dues = stmt(`
    SELECT tasks.id, title, assignee_id, due_time, due_on || 'T' || due_time AS moment,
           task_lists.name AS liste
    FROM tasks LEFT JOIN task_lists ON task_lists.id = tasks.list_id
    WHERE done = 0 AND deleted_at IS NULL
      AND due_on || 'T' || due_time BETWEEN ? AND ?
      AND reminded_for IS NOT due_on || 'T' || due_time
    ORDER BY moment, tasks.id
  `).all(moment(new Date(maintenant - RETARD_MAX)), moment(maintenant));

  for (const tache of dues) {
    const message = {
      titre: tache.title,
      corps: [T.rappels.prevue(tache.due_time), tache.liste].filter(Boolean).join(' · '),
      url: '/taches?vue=aujourdhui',
      etiquette: `tache-${tache.id}`,
    };
    const issues = await Promise.all(
      appareilsPour(tache.assignee_id).map((appareil) => envoi(appareil, message)),
    );
    if (issues.includes('echec') && !issues.includes('parti')) continue;
    stmt('UPDATE tasks SET reminded_for = ? WHERE id = ?').run(tache.moment, tache.id);
  }
}

export const souhaiterLaBienvenue = (appareil) =>
  envoyer(appareil, {
    titre: T.rappels.bienvenue,
    corps: T.rappels.bienvenueCorps,
    url: '/taches',
    etiquette: 'bienvenue',
  });

// --- Planification -----------------------------------------------------------

/** À chaque début de minute, et jamais deux passages à la fois. */
function programmer() {
  setTimeout(async () => {
    // Un arrêt peut avoir fermé la base entre deux passages.
    if (!db.open) return;
    try {
      await passerLesRappels();
    } catch (error) {
      console.error(T.rappels.passage, error.message);
    }
    programmer();
  }, 60_000 - (Date.now() % 60_000)).unref();
}

export function demarrerRappels() {
  if (reglages.actif) programmer();
  console.log(reglages.actif ? T.rappels.actifs : T.rappels.eteints);
}
