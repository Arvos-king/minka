import { useEffect, useState } from 'react';

import { PlusIcon } from '../../../components/icons.jsx';
import { Button } from '../../../components/ui/Button.jsx';
import { T as SOCLE } from '../../../textes.js';
import { T } from '../textes.js';
import { PastilleListe } from './PastilleListe.jsx';

/**
 * Que faire des tâches sans liste : les ranger, ou les supprimer.
 *
 * « Sans liste » n'est pas une liste, seulement ce qui n'en a pas : elle n'a ni
 * nom ni couleur à changer. La vider est la seule façon de la faire disparaître
 * — et passer par une nouvelle liste revient à lui donner un nom.
 *
 * @param {number} nombre  les tâches concernées, faites comprises
 */
export function SansListeSheet({ nombre, lists, onRanger, onNouvelleListe, onSupprimer, onClose }) {
  const [enCours, setEnCours] = useState(false);
  const [confirmation, setConfirmation] = useState(false);
  const [erreur, setErreur] = useState(null);

  useEffect(() => {
    const surTouche = (evenement) => {
      if (evenement.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', surTouche);
    return () => window.removeEventListener('keydown', surTouche);
  }, [onClose]);

  /** Le panneau se referme de l'extérieur en cas de succès ; sinon il explique. */
  async function executer(action) {
    setErreur(null);
    setEnCours(true);
    try {
      await action();
    } catch (apiError) {
      setErreur(apiError.message);
      setEnCours(false);
    }
  }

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
        aria-label={T.listes.aucune}
        className="pb-safe relative max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-t-3xl bg-surface-haute px-4 pt-5"
      >
        <h2 className="font-titre text-xl font-medium text-sand-900">{T.listes.aucune}</h2>
        <p className="mt-1 text-sm text-sand-500">{T.sansListe.explication(nombre)}</p>

        <div className="mt-4 space-y-4 pb-4">
          <ul className="divide-y divide-sand-200 overflow-hidden rounded-2xl bg-surface ring-1 ring-sand-200">
            {lists.map((liste) => (
              <li key={liste.id}>
                <button
                  type="button"
                  disabled={enCours}
                  onClick={() => executer(() => onRanger(liste))}
                  className="flex min-h-14 w-full items-center gap-3 px-3 text-left active:bg-sand-50 disabled:opacity-60"
                >
                  <PastilleListe liste={liste} />
                  <span className="min-w-0 flex-1 truncate text-sand-900">{liste.name}</span>
                </button>
              </li>
            ))}
            <li>
              <button
                type="button"
                disabled={enCours}
                onClick={onNouvelleListe}
                className="flex min-h-14 w-full items-center gap-3 px-3 text-left font-medium text-accent active:bg-sand-50 disabled:opacity-60"
              >
                <span className="grid size-9 place-items-center" aria-hidden="true">
                  <PlusIcon className="size-5" />
                </span>
                {T.listes.nouvelle}
              </button>
            </li>
          </ul>

          {erreur && (
            <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-danger">
              {erreur}
            </p>
          )}

          <Button variant="secondary" onClick={onClose} className="w-full">
            {SOCLE.commun.annuler}
          </Button>

          {confirmation ? (
            <div className="rounded-xl bg-red-50 p-3">
              <p className="text-sm text-danger">{T.sansListe.avertissement(nombre)}</p>
              <div className="mt-3 flex gap-2">
                <Button
                  size="sm"
                  variant="danger"
                  disabled={enCours}
                  onClick={() => executer(onSupprimer)}
                >
                  {T.supprimerFaites(nombre)}
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setConfirmation(false)}>
                  {SOCLE.commun.annuler}
                </Button>
              </div>
            </div>
          ) : (
            <Button
              variant="ghost"
              onClick={() => setConfirmation(true)}
              className="w-full text-danger"
            >
              {T.supprimerFaites(nombre)}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
