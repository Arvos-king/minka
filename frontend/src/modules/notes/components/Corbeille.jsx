import { useCallback, useEffect, useState } from 'react';

import { ArrowLeftIcon, TrashIcon } from '../../../components/icons.jsx';
import { Button } from '../../../components/ui/Button.jsx';
import { T as SOCLE } from '../../../textes.js';
import { joursRestants, titreAffiche } from '../apercu.js';
import { notesApi } from '../api.js';
import { CadenasIcon } from '../NotesIcon.jsx';
import { T } from '../textes.js';

/**
 * Les notes supprimées depuis moins de trente jours.
 *
 * Restaurer se fait d'un tap ; effacer pour de bon se confirme — c'est le seul
 * geste du module sur lequel on ne revient pas.
 *
 * @param {object} p
 * @param {() => void} p.onRestauree  la liste des notes est à recharger
 */
export function Corbeille({ onRestauree, onClose }) {
  const [notes, setNotes] = useState(null); // null = chargement
  const [erreur, setErreur] = useState(null);
  // null | l'identifiant d'une note | 'tout'
  const [aConfirmer, setAConfirmer] = useState(null);

  const charger = useCallback(
    () =>
      notesApi
        .trash()
        .then((data) => setNotes(data.notes))
        .catch((e) => setErreur(e.message)),
    [],
  );

  useEffect(() => {
    charger();
  }, [charger]);

  useEffect(() => {
    const surTouche = (evenement) => {
      if (evenement.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', surTouche);
    return () => window.removeEventListener('keydown', surTouche);
  }, [onClose]);

  /** Fait le geste, puis relit : la corbeille est partagée, l'autre a pu y passer. */
  async function agir(geste) {
    setErreur(null);
    setAConfirmer(null);
    try {
      await geste();
    } catch (e) {
      setErreur(e.message);
    }
    await charger();
  }

  return (
    <div
      className="fixed inset-0 z-40 flex flex-col bg-fond"
      role="dialog"
      aria-modal="true"
      aria-label={T.corbeille.titre}
    >
      <header className="pt-safe shrink-0 bg-entete text-white shadow-sm">
        <div className="mx-auto flex h-14 max-w-2xl items-center gap-1 px-2">
          <button
            type="button"
            onClick={onClose}
            aria-label={T.corbeille.fermer}
            className="grid size-11 place-items-center rounded-full transition-colors hover:bg-white/10 focus-visible:outline-white active:bg-white/20"
          >
            <ArrowLeftIcon className="size-5" />
          </button>
          <h2 className="font-titre text-xl font-medium">{T.corbeille.titre}</h2>
        </div>
      </header>

      <div className="pb-safe mx-auto w-full max-w-2xl flex-1 overflow-y-auto px-4 pt-4">
        {erreur && (
          <p role="alert" className="mb-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-danger">
            {erreur}
          </p>
        )}

        {notes === null && !erreur && (
          <p className="py-10 text-center text-sm text-sand-500">{SOCLE.chargement}</p>
        )}

        {notes?.length === 0 && (
          <div className="rounded-2xl border border-dashed border-brand-300 bg-linear-to-b from-brand-50 to-peche-50 px-6 py-12 text-center">
            <TrashIcon className="mx-auto size-8 text-brand-500" />
            <p className="mt-3 text-sm font-medium text-sand-700">{T.corbeille.vide}</p>
            <p className="mt-1 text-sm text-sand-500">{T.corbeille.aide}</p>
          </div>
        )}

        {notes?.length > 0 && (
          <>
            <p className="mb-3 text-sm text-sand-500">{T.corbeille.aide}</p>
            <ul className="space-y-2">
              {notes.map((note) => (
                <li key={note.id} className="rounded-2xl bg-surface px-4 py-3 ring-1 ring-sand-200">
                  <p className="flex items-center gap-1.5 font-medium text-sand-900">
                    {note.private && (
                      <CadenasIcon className="size-4 shrink-0 text-sand-500" />
                    )}
                    <span className="min-w-0 break-words">
                      {titreAffiche(note) || <span className="text-sand-400">{T.sansTitre}</span>}
                    </span>
                  </p>
                  <p className="mt-0.5 text-xs text-sand-500">
                    {T.corbeille.effaceeDans(joursRestants(note.expiresAt))}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {aConfirmer === note.id ? (
                      <>
                        <Button
                          size="sm"
                          variant="danger"
                          onClick={() => agir(() => notesApi.removeForever(note.id))}
                        >
                          {T.corbeille.confirmer}
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => setAConfirmer(null)}>
                          {SOCLE.commun.annuler}
                        </Button>
                      </>
                    ) : (
                      <>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() =>
                            agir(async () => {
                              await notesApi.restore(note.id);
                              onRestauree();
                            })
                          }
                        >
                          {T.corbeille.restaurer}
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setAConfirmer(note.id)}
                          className="text-danger"
                        >
                          {T.corbeille.effacer}
                        </Button>
                      </>
                    )}
                  </div>
                </li>
              ))}
            </ul>

            <div className="mt-6 flex flex-wrap gap-2">
              {aConfirmer === 'tout' ? (
                <>
                  <Button size="sm" variant="danger" onClick={() => agir(notesApi.emptyTrash)}>
                    {T.corbeille.confirmerTout(notes.length)}
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setAConfirmer(null)}>
                    {SOCLE.commun.annuler}
                  </Button>
                </>
              ) : (
                <Button size="sm" variant="ghost" onClick={() => setAConfirmer('tout')}>
                  {T.corbeille.vider}
                </Button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
