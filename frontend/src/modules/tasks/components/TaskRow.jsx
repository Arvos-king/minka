import { useState } from 'react';

import { CheckIcon, ChevronDownIcon, TrashIcon } from '../../../components/icons.jsx';
import { aujourdhui } from '../../../lib/dates.js';
import { couleurPersonne, nomPersonne } from '../../../lib/people.js';
import { T as SOCLE } from '../../../textes.js';
import { STYLES_ECHEANCE, libelleRythme, statutTache } from '../echeance.js';
import { DrapeauIcon, ReporterIcon } from '../icones.jsx';
import { teinteListe } from '../listes.js';
import { T } from '../textes.js';
import { Balayable } from './Balayable.jsx';

/**
 * Une tâche.
 *
 * La case et l'intitulé forment une seule cible, large, pour cocher d'un
 * pouce ; le reste de la ligne ouvre le formulaire de modification.
 * Les sous-tâches restent repliées derrière leur avancement : une valise de
 * vingt étapes ne doit pas repousser tout le reste hors de l'écran.
 * Glissée vers la gauche, elle découvre de quoi la reporter, la marquer ou la
 * supprimer.
 *
 * @param {object} [liste]          sa liste, quand la vue ne la dit pas déjà
 * @param {boolean} [sansEcheance]  vrai si le titre de section donne la date
 */
export function TaskRow({
  task,
  people,
  liste,
  sansEcheance = false,
  onToggle,
  onToggleSubtask,
  onEdit,
  onPostpone,
  onFlag,
  onDelete,
  balayee,
  onBalayer,
}) {
  const [deplie, setDeplie] = useState(false);
  const sousTaches = task.subtasks ?? [];
  const sousTachesFaites = sousTaches.filter((s) => s.done).length;
  const echeance = statutTache(task);
  // La section dit déjà le jour : il ne reste que l'heure à donner.
  const quand = sansEcheance ? task.dueTime : echeance.libelle;
  const couleur = couleurPersonne(task.assigneeId);
  const rythme = libelleRythme(task.recurrence);

  const supprimer = {
    cle: 'supprimer',
    libelle: T.actions.supprimer,
    Icone: TrashIcon,
    classe: 'bg-red-600 text-white',
    onClick: () => onDelete(task),
  };
  const actions = task.done
    ? [supprimer]
    : [
        {
          cle: 'reporter',
          libelle: task.dueOn > aujourdhui() ? T.actions.unJour : T.actions.demain,
          Icone: ReporterIcon,
          classe: 'bg-brand-600 text-sur-marque',
          onClick: () => onPostpone(task),
        },
        {
          cle: 'drapeau',
          libelle: task.flagged ? T.actions.sansDrapeau : T.actions.drapeau,
          Icone: DrapeauIcon,
          classe: 'bg-amber-100 text-amber-800',
          onClick: () => onFlag(task),
        },
        supprimer,
      ];

  return (
    <li
      className={[
        'rounded-2xl bg-surface ring-1 transition',
        !task.done && echeance.niveau === 'retard' ? 'ring-red-200' : 'ring-sand-200',
        // Pas encore d'identifiant : aucun geste n'aurait de destinataire.
        task.pending ? 'pointer-events-none opacity-60' : '',
      ].join(' ')}
    >
      <Balayable
        actions={actions}
        ouverte={balayee}
        onOuvrir={() => onBalayer(task.id)}
        onFermer={() => onBalayer(null)}
      >
        <div className="flex items-center">
          <button
            type="button"
            onClick={() => onToggle(task)}
            aria-pressed={task.done}
            aria-label={task.done ? T.decocher(task.title) : T.cocher(task.title)}
            className="grid min-h-14 w-12 shrink-0 place-items-center rounded-l-2xl active:bg-sand-50"
          >
            <span
              className={[
                'grid size-6 place-items-center rounded-full border-2 transition',
                task.done ? 'border-brand-600 bg-brand-600 text-sur-marque' : 'border-sand-300',
              ].join(' ')}
              aria-hidden="true"
            >
              {task.done && <CheckIcon className="size-4" strokeWidth={3} />}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onEdit(task)}
            className="min-h-14 min-w-0 flex-1 rounded-r-2xl py-2 pr-3 text-left active:bg-sand-50"
          >
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span
                className={[
                  'min-w-0 break-words',
                  task.done ? 'text-sand-400 line-through' : 'text-sand-900',
                ].join(' ')}
              >
                {task.title}
              </span>

              {!task.done && quand && (
                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${STYLES_ECHEANCE[echeance.niveau]}`}
                >
                  {quand}
                </span>
              )}
            </span>

            {task.note && !task.done && (
              <span className="mt-0.5 line-clamp-2 text-sm break-words text-sand-500">{task.note}</span>
            )}

            <span className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-sm text-sand-500">
              <span className={`size-2 rounded-full ${couleur.pastille}`} aria-hidden="true" />
              {nomPersonne(task.assigneeId, people, SOCLE.membres.toutLeMonde)}
              {rythme && task.recurrence && <span>· {rythme.toLowerCase()}</span>}
              {liste && <span className={teinteListe(liste).texte}>· {liste.name}</span>}
            </span>
          </button>

          {task.flagged && (
            <span className="shrink-0 self-start pt-3.5 pr-3 text-amber-500">
              <DrapeauIcon plein className="size-5" />
              <span className="sr-only">{T.feuille.importante}</span>
            </span>
          )}

          {sousTaches.length > 0 && (
            <button
              type="button"
              onClick={() => setDeplie((v) => !v)}
              aria-expanded={deplie}
              aria-label={T.sousTaches.avancement(sousTachesFaites, sousTaches.length)}
              className="flex min-h-14 shrink-0 items-center gap-1 rounded-r-2xl px-3 text-sm font-medium text-sand-500 active:bg-sand-50"
            >
              {sousTachesFaites}/{sousTaches.length}
              <ChevronDownIcon
                className={`size-4 transition-transform ${deplie ? '' : '-rotate-90'}`}
              />
            </button>
          )}
        </div>
      </Balayable>

      {deplie && sousTaches.length > 0 && (
        <ul className="border-t border-sand-100 py-1 pl-9">
          {sousTaches.map((sousTache) => (
            <li key={sousTache.id}>
              <button
                type="button"
                onClick={() => onToggleSubtask(task, sousTache)}
                aria-pressed={sousTache.done}
                className="flex min-h-11 w-full items-center gap-2.5 rounded-lg px-3 text-left active:bg-sand-50"
              >
                <span
                  className={[
                    'grid size-5 shrink-0 place-items-center rounded-full border-2 transition',
                    sousTache.done ? 'border-brand-600 bg-brand-600 text-sur-marque' : 'border-sand-300',
                  ].join(' ')}
                  aria-hidden="true"
                >
                  {sousTache.done && <CheckIcon className="size-3" strokeWidth={3.5} />}
                </span>
                <span
                  className={[
                    'min-w-0 break-words',
                    sousTache.done ? 'text-sand-400 line-through' : 'text-sand-800',
                  ].join(' ')}
                >
                  {sousTache.title}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}
