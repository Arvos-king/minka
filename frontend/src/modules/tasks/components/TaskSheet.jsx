import { useEffect, useRef, useState } from 'react';

import { Button } from '../../../components/ui/Button.jsx';
import { aujourdhui, decalerJours } from '../../../lib/dates.js';
import { couleurPersonne } from '../../../lib/people.js';
import { T as SOCLE } from '../../../textes.js';
import { RYTHMES } from '../echeance.js';
import { DrapeauIcon } from '../icones.jsx';
import { teinteListe } from '../listes.js';
import { T } from '../textes.js';
import { SousTachesChamp, ligneDeSaisie } from './SousTachesChamp.jsx';

const RACCOURCIS_DATE = [
  { libelle: T.feuille.raccourcis.sansDate, jours: null },
  { libelle: T.feuille.raccourcis.aujourdhui, jours: 0 },
  { libelle: T.feuille.raccourcis.demain, jours: 1 },
  { libelle: T.feuille.raccourcis.semaine, jours: 7 },
];

/**
 * Saisie d'une tâche, dans un panneau glissé depuis le bas.
 *
 * @param {object} task  tâche à modifier ; sans `id`, une création, avec ce que
 *   la vue d'où elle part permet de préremplir
 * @param {string|null} rappels  l'état des rappels ici — voir `useRappels.js`
 */
export function TaskSheet({ task, people, lists, rappels, onSave, onDelete, onClose }) {
  const enEdition = Boolean(task.id);

  const [title, setTitle] = useState(task.title ?? '');
  const [dueOn, setDueOn] = useState(task.dueOn ?? null);
  const [dueTime, setDueTime] = useState(task.dueTime ?? null);
  const [recurrence, setRecurrence] = useState(task.recurrence ?? null);
  const [assigneeId, setAssigneeId] = useState(task.assigneeId ?? null);
  const [note, setNote] = useState(task.note ?? '');
  const [listId, setListId] = useState(task.listId ?? null);
  const [flagged, setFlagged] = useState(task.flagged ?? false);
  const [lignes, setLignes] = useState(() => (task.subtasks ?? []).map(ligneDeSaisie));
  const [lignesTouchees, setLignesTouchees] = useState(false);

  const [enregistrement, setEnregistrement] = useState(false);
  const [erreur, setErreur] = useState(null);
  const champTitre = useRef(null);

  useEffect(() => {
    champTitre.current?.focus();
  }, []);

  useEffect(() => {
    const surTouche = (evenement) => {
      if (evenement.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', surTouche);
    return () => window.removeEventListener('keydown', surTouche);
  }, [onClose]);

  /*
   * Une tâche qui se répète a besoin d'une échéance de départ, sinon elle ne
   * reviendrait jamais. Plutôt que de laisser le serveur refuser, on donne
   * la date du jour dès que l'utilisateur choisit un rythme.
   */
  function choisirRythme(valeur) {
    setRecurrence(valeur);
    if (valeur && !dueOn) setDueOn(aujourdhui());
  }

  async function soumettre(evenement) {
    evenement.preventDefault();
    setErreur(null);
    setEnregistrement(true);

    try {
      await onSave({
        ...(enEdition ? { id: task.id } : {}),
        title: title.trim(),
        dueOn,
        dueTime: dueOn ? dueTime : null,
        recurrence,
        assigneeId,
        note: note.trim() || null,
        listId,
        flagged,
        // Seulement si on les a touchées : renvoyer la liste telle qu'elle était
        // à l'ouverture effacerait une étape ajoutée par l'autre entre-temps.
        ...(lignesTouchees
          ? {
              subtasks: lignes
                .map((ligne) => ({ id: ligne.id, title: ligne.title.trim() }))
                .filter((ligne) => ligne.title !== ''),
            }
          : {}),
      });
      onClose();
    } catch (apiError) {
      setErreur(apiError.details?.[0]?.message ?? apiError.message);
      setEnregistrement(false);
    }
  }

  const choixPersonnes = [{ id: null, displayName: SOCLE.membres.toutLeMonde }, ...people];

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-voile" role="presentation">
      <button
        type="button"
        className="absolute inset-0 cursor-default"
        aria-label={SOCLE.commun.fermer}
        onClick={onClose}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label={enEdition ? T.feuille.modifier : T.feuille.nouvelle}
        className="pb-safe relative max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-t-3xl bg-surface-haute px-4 pt-5"
      >
        <h2 className="font-titre text-xl font-medium text-sand-900">
          {enEdition ? T.feuille.modifier : T.feuille.nouvelle}
        </h2>

        <form onSubmit={soumettre} className="mt-4 space-y-4 pb-4">
          <input
            ref={champTitre}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={T.feuille.placeholder}
            aria-label={T.feuille.intitule}
            required
            maxLength={160}
            className="min-h-12 w-full rounded-xl bg-surface px-4 ring-1 ring-sand-300 outline-none placeholder:text-sand-400 focus:ring-2 focus:ring-brand-600"
          />

          <SousTachesChamp
            lignes={lignes}
            onChange={(suivantes) => {
              setLignes(suivantes);
              setLignesTouchees(true);
            }}
          />

          <button
            type="button"
            onClick={() => setFlagged((v) => !v)}
            aria-pressed={flagged}
            className={[
              'inline-flex min-h-10 items-center gap-2 rounded-full px-3 text-sm font-medium ring-1 transition',
              flagged
                ? 'bg-amber-50 text-amber-800 ring-amber-200'
                : 'bg-surface text-sand-600 ring-sand-300',
            ].join(' ')}
          >
            <DrapeauIcon plein={flagged} className={`size-4 ${flagged ? 'text-amber-500' : ''}`} />
            {T.feuille.importante}
          </button>

          {lists.length > 0 && (
            <div>
              <p className="mb-2 text-sm font-medium text-sand-700">{T.feuille.liste}</p>
              <div className="flex flex-wrap gap-2">
                {[...lists, { id: null, name: T.listes.aucune }].map((liste) => {
                  const actif = listId === liste.id;
                  const teinte = teinteListe(liste);
                  return (
                    <button
                      key={liste.id ?? 'aucune'}
                      type="button"
                      onClick={() => setListId(liste.id)}
                      aria-pressed={actif}
                      className={[
                        'inline-flex min-h-10 max-w-full items-center gap-2 rounded-full bg-surface px-3 text-sm font-medium transition',
                        actif
                          ? `ring-2 ${teinte.texte} ${teinte.anneau}`
                          : 'text-sand-600 ring-1 ring-sand-300',
                      ].join(' ')}
                    >
                      {liste.emoji ? (
                        <span aria-hidden="true">{liste.emoji}</span>
                      ) : (
                        <span
                          className={`size-2.5 shrink-0 rounded-full ${teinte.fond}`}
                          aria-hidden="true"
                        />
                      )}
                      <span className="truncate">{liste.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="rounded-xl bg-surface p-3 ring-1 ring-sand-200">
            <p className="text-sm font-medium text-sand-700">{T.feuille.aFairePour}</p>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {RACCOURCIS_DATE.map(({ libelle, jours }) => {
                const valeur = jours === null ? null : decalerJours(aujourdhui(), jours);
                const actif = dueOn === valeur;
                return (
                  <button
                    key={libelle}
                    type="button"
                    // Retirer l'échéance d'une tâche qui se répète la rendrait
                    // impossible à replanifier.
                    disabled={valeur === null && recurrence !== null}
                    onClick={() => setDueOn(valeur)}
                    className={[
                      'rounded-full px-3 py-1.5 text-sm font-medium transition-colors',
                      actif ? 'bg-brand-600 text-sur-marque' : 'bg-sand-50 text-sand-600 ring-1 ring-sand-300',
                      'disabled:opacity-40',
                    ].join(' ')}
                  >
                    {libelle}
                  </button>
                );
              })}
              <input
                type="date"
                value={dueOn ?? ''}
                onChange={(e) => setDueOn(e.target.value || null)}
                aria-label={T.feuille.echeancePrecise}
                className="rounded-full bg-sand-50 px-3 py-1 text-sm text-sand-600 ring-1 ring-sand-300 outline-none focus:ring-2 focus:ring-brand-600"
              />
            </div>

            {dueOn && (
              <div className="mt-3 flex items-center gap-3 border-t border-sand-100 pt-3">
                <label htmlFor="heure-tache" className="text-sm font-medium text-sand-700">
                  {T.feuille.heure}
                </label>
                <input
                  id="heure-tache"
                  type="time"
                  value={dueTime ?? ''}
                  onChange={(e) => setDueTime(e.target.value || null)}
                  className="min-h-10 min-w-28 rounded-lg bg-sand-50 px-3 text-sand-800 ring-1 ring-sand-300 outline-none focus:ring-2 focus:ring-brand-600"
                />
                {/* L'iPhone n'offre pas toujours d'effacer une heure choisie. */}
                {dueTime && (
                  <button
                    type="button"
                    onClick={() => setDueTime(null)}
                    className="min-h-10 text-sm font-medium text-accent"
                  >
                    {T.feuille.sansHeure}
                  </button>
                )}
              </div>
            )}
            {dueOn && dueTime && rappels !== null && (
              <p className="mt-2 text-xs text-sand-500">
                {rappels === 'actif' ? T.feuille.rappelPrevu : T.feuille.rappelAilleurs}
              </p>
            )}

            <p className="mt-4 border-t border-sand-100 pt-3 text-sm font-medium text-sand-700">
              {T.feuille.seRepete}
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {RYTHMES.map(({ valeur, libelle }) => {
                const actif = recurrence === valeur;
                return (
                  <button
                    key={libelle}
                    type="button"
                    onClick={() => choisirRythme(valeur)}
                    aria-pressed={actif}
                    className={[
                      'rounded-full px-3 py-1.5 text-sm font-medium transition-colors',
                      actif ? 'bg-brand-600 text-sur-marque' : 'bg-sand-50 text-sand-600 ring-1 ring-sand-300',
                    ].join(' ')}
                  >
                    {libelle}
                  </button>
                );
              })}
            </div>
            {recurrence && (
              <p className="mt-2 text-xs text-sand-500">
                {T.feuille.explicationRythme}
              </p>
            )}
          </div>

          <div>
            <p className="mb-2 text-sm font-medium text-sand-700">{T.feuille.pourQui}</p>
            <div className="flex flex-wrap gap-2">
              {choixPersonnes.map((personne) => {
                const actif = assigneeId === personne.id;
                const couleur = couleurPersonne(personne.id);
                return (
                  <button
                    key={personne.id ?? 'tous'}
                    type="button"
                    onClick={() => setAssigneeId(personne.id)}
                    aria-pressed={actif}
                    className={[
                      'inline-flex min-h-10 items-center gap-2 rounded-full px-3 text-sm font-medium ring-1 transition',
                      actif
                        ? `${couleur.fond} ${couleur.texte} ${couleur.bordure}`
                        : 'bg-surface text-sand-600 ring-sand-300',
                    ].join(' ')}
                  >
                    <span className={`size-2.5 rounded-full ${couleur.pastille}`} aria-hidden="true" />
                    {personne.displayName}
                  </button>
                );
              })}
            </div>
          </div>

          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={SOCLE.commun.noteFacultative}
            aria-label={SOCLE.commun.note}
            rows={2}
            maxLength={500}
            className="w-full rounded-xl bg-surface px-4 py-3 ring-1 ring-sand-300 outline-none placeholder:text-sand-400 focus:ring-2 focus:ring-brand-600"
          />

          {erreur && (
            <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-danger">
              {erreur}
            </p>
          )}

          <div className="flex gap-2">
            <Button type="button" variant="secondary" onClick={onClose} className="flex-1">
              {SOCLE.commun.annuler}
            </Button>
            <Button type="submit" loading={enregistrement} className="flex-1">
              {SOCLE.commun.enregistrer}
            </Button>
          </div>

          {enEdition && (
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                onDelete(task.id);
                onClose();
              }}
              className="w-full text-danger"
            >
              {T.feuille.supprimer}
            </Button>
          )}
        </form>
      </div>
    </div>
  );
}
