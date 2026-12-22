import { useState } from 'react';

import { ChevronDownIcon } from '../../../components/icons.jsx';
import { Button } from '../../../components/ui/Button.jsx';
import { T as SOCLE } from '../../../textes.js';
import { ChevronGaucheIcon } from '../icones.jsx';
import { teinteListe } from '../listes.js';
import { TasksIcon } from '../TasksIcon.jsx';
import { T } from '../textes.js';
import { contenu, sectionner } from '../vues.js';
import { Rangement } from './Rangement.jsx';
import { TaskRow } from './TaskRow.jsx';

/**
 * Une vue ouverte : son titre, ses sections, et ce qui y a été fait.
 *
 * @param {Array} tasks      déjà restreintes à la personne choisie, s'il y en a une
 * @param {boolean} filtree  vrai si une personne est choisie
 */
export function VueTaches({
  vue,
  tasks,
  lists,
  people,
  filtree,
  onRetour,
  onModifierListe,
  onModifierSansListe,
  onToggle,
  onToggleSubtask,
  onEdit,
  onPostpone,
  onFlag,
  onDelete,
  onReorder,
  onPurger,
}) {
  const [afficherFaites, setAfficherFaites] = useState(false);
  const [confirmationPurge, setConfirmationPurge] = useState(false);

  const [balayee, setBalayee] = useState(null); // la seule ligne dont les actions sont découvertes
  const [enRangement, setEnRangement] = useState(false);

  const liste = vue.type === 'liste' ? lists.find((l) => l.id === vue.id) : null;
  const titre = vue.type === 'liste' ? (liste?.name ?? T.listes.aucune) : T.vues[vue.type];

  const { aFaire, faites } = contenu(tasks, vue);
  const sections = sectionner(aFaire, vue, lists);

  // Avec un filtre par personne, on ne rangerait qu'une partie de la liste sans
  // voir où tombe le reste.
  const rangeable = vue.type === 'liste' && !filtree && aFaire.length > 1;
  const rangement = enRangement && rangeable;

  // Même réserve : « tout ranger » dépasserait ce que le filtre montre.
  const sansListe = vue.type === 'liste' && vue.id === null && !filtree;
  const aRegler = liste || (sansListe && aFaire.length + faites.length > 0);

  // Les autres vues sont des regards transversaux : y vider les tâches faites
  // en effacerait dans des listes qu'on n'a pas sous les yeux.
  const purgeable = vue.type === 'liste' || vue.type === 'toutes';

  const ligne = (task, { sansEcheance = false, montrerListe = vue.type !== 'liste' } = {}) => (
    <TaskRow
      key={task.id}
      task={task}
      people={people}
      liste={montrerListe ? lists.find((l) => l.id === task.listId) : undefined}
      sansEcheance={sansEcheance}
      onToggle={onToggle}
      onToggleSubtask={onToggleSubtask}
      onEdit={onEdit}
      onPostpone={onPostpone}
      onFlag={onFlag}
      onDelete={onDelete}
      balayee={balayee === task.id}
      onBalayer={setBalayee}
    />
  );

  return (
    <>
      <div className="mb-1 flex items-center justify-between">
        <button
          type="button"
          onClick={onRetour}
          className="-ml-2 flex min-h-11 items-center gap-0.5 pr-3 font-medium text-accent"
        >
          <ChevronGaucheIcon className="size-5" />
          {T.listes.retour}
        </button>
        <div className="flex gap-4">
          {rangeable && !rangement && (
            <button
              type="button"
              onClick={() => setEnRangement(true)}
              className="min-h-11 text-sm font-medium text-accent"
            >
              {T.rangement.reordonner}
            </button>
          )}
          {aRegler && (
            <button
              type="button"
              onClick={() => (liste ? onModifierListe(liste) : onModifierSansListe())}
              className="min-h-11 text-sm font-medium text-accent"
            >
              {T.listes.modifier}
            </button>
          )}
        </div>
      </div>

      <h2
        className={`font-titre text-3xl font-medium break-words ${liste ? teinteListe(liste).texte : 'text-sand-900'}`}
      >
        {liste?.emoji && <span className="mr-2 text-2xl">{liste.emoji}</span>}
        {titre}
      </h2>
      <p className="mt-1 mb-4 text-sm font-medium text-sand-600">
        {aFaire.length === 0 ? T.rienAFaire : T.aFaire(aFaire.length)}
      </p>

      {aFaire.length === 0 && (
        <div className="rounded-2xl border border-dashed border-brand-300 bg-linear-to-b from-brand-50 to-peche-50 px-6 py-12 text-center">
          <TasksIcon className="mx-auto size-8 text-brand-500" />
          <p className="mt-3 text-sm font-medium text-sand-700">
            {filtree ? T.rienPourCettePersonne : T.vides[vue.type]}
          </p>
          <p className="mt-1 text-sm text-sand-500">{T.aideAjout}</p>
        </div>
      )}

      {rangement && (
        <Rangement
          tasks={aFaire}
          onRanger={onReorder}
          onTrierParDate={() => {
            onReorder([]);
            setEnRangement(false);
          }}
          onTerminer={() => setEnRangement(false)}
        />
      )}

      {!rangement &&
        sections.map((section) => (
          <section key={section.cle} className="mb-6">
            {section.titre && (
              <h3
                className={[
                  'mb-2 text-sm font-semibold',
                  section.cle === 'retard'
                    ? 'text-danger'
                    : section.liste
                      ? teinteListe(section.liste).texte
                      : 'text-sand-600',
                ].join(' ')}
              >
                {section.titre}
              </h3>
            )}
            <ul className="space-y-2">
              {section.tasks.map((task) =>
                ligne(task, {
                  sansEcheance: section.jourPrecis,
                  // Dans « Toutes », c'est le titre de la section qui la nomme.
                  ...(vue.type === 'toutes' ? { montrerListe: false } : {}),
                }),
              )}
            </ul>
          </section>
        ))}

      {faites.length > 0 && !rangement && (
        <section className="mt-8">
          <button
            type="button"
            onClick={() => setAfficherFaites((v) => !v)}
            className="flex min-h-11 w-full items-center gap-2 text-sm font-medium text-sand-600"
            aria-expanded={afficherFaites}
          >
            <ChevronDownIcon
              className={`size-4 transition-transform ${afficherFaites ? '' : '-rotate-90'}`}
            />
            {vue.type === 'aujourdhui' ? T.faitesAujourdhui(faites.length) : T.faites(faites.length)}
          </button>

          {afficherFaites && (
            <>
              <ul className="mt-2 space-y-2">{faites.map((task) => ligne(task))}</ul>

              {purgeable && (
                <div className="mt-4">
                  {confirmationPurge ? (
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={() => {
                          onPurger();
                          setConfirmationPurge(false);
                          setAfficherFaites(false);
                        }}
                      >
                        {T.supprimerFaites(faites.length)}
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setConfirmationPurge(false)}>
                        {SOCLE.commun.annuler}
                      </Button>
                    </div>
                  ) : (
                    <Button size="sm" variant="secondary" onClick={() => setConfirmationPurge(true)}>
                      {T.viderFaites}
                    </Button>
                  )}
                </div>
              )}
            </>
          )}
        </section>
      )}
    </>
  );
}
