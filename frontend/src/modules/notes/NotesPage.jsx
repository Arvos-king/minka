import { useEffect, useMemo, useState } from 'react';

import { PlusIcon, TrashIcon } from '../../components/icons.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { T as SOCLE } from '../../textes.js';
import { Corbeille } from './components/Corbeille.jsx';
import { NoteCard } from './components/NoteCard.jsx';
import { NoteEditor } from './components/NoteEditor.jsx';
import { etiquettesDe, memeEtiquette, porte } from './etiquettes.js';
import { ListeIcon, NotesIcon } from './NotesIcon.jsx';
import { chercherNotes } from './recherche.js';
import { T } from './textes.js';
import { useNotes } from './useNotes.js';

/** Le temps de s'apercevoir qu'on n'a pas supprimé la bonne. */
const DUREE_ANNULATION = 8000;

export function NotesPage() {
  const {
    notes,
    status,
    error,
    dismissError,
    epingler,
    supprimer,
    restaurer,
    noteEnregistree,
    recharger,
  } = useNotes();

  // `{ kind, labels }` = note vierge, un objet = note existante, `null` = éditeur fermé.
  const [edition, setEdition] = useState(null);
  const [corbeilleOuverte, setCorbeilleOuverte] = useState(false);
  const [terme, setTerme] = useState('');
  const [filtre, setFiltre] = useState(null); // une étiquette
  const [supprimee, setSupprimee] = useState(null); // la note qu'on peut encore rappeler

  useEffect(() => {
    if (supprimee === null) return undefined;
    const minuteur = setTimeout(() => setSupprimee(null), DUREE_ANNULATION);
    return () => clearTimeout(minuteur);
  }, [supprimee]);

  const enRecherche = notes.length > 0 && terme.trim() !== '';
  const etiquettes = useMemo(() => etiquettesDe(notes), [notes]);
  // La dernière note qui la portait a pu la perdre : filtrer sur une étiquette
  // disparue viderait l'écran, sans plus de bouton pour en sortir.
  const active = etiquettes.find((e) => filtre !== null && memeEtiquette(e, filtre)) ?? null;
  const retenues = active === null ? notes : notes.filter((note) => porte(note, active));

  const resultats = enRecherche ? chercherNotes(retenues, terme) : [];
  const epinglees = retenues.filter((note) => note.pinned);
  const autres = retenues.filter((note) => !note.pinned);

  // Écrire pendant qu'on regarde « Vacances », c'est écrire pour les vacances.
  const nouvelle = (kind) => setEdition({ kind, labels: active === null ? [] : [active] });

  const proprietes = { onOuvrir: setEdition, onEpingler: epingler };

  return (
    <div className="pb-40">
      {error && (
        <div role="alert" className="mb-4 flex items-start gap-3 rounded-xl bg-red-50 px-4 py-3">
          <p className="flex-1 text-sm text-danger">{error}</p>
          <button type="button" onClick={dismissError} className="text-sm font-medium text-danger underline">
            {SOCLE.commun.fermer}
          </button>
        </div>
      )}

      {status === 'loading' && <p className="py-10 text-center text-sm text-sand-500">{SOCLE.chargement}</p>}

      {status === 'ready' && (
        <>
          {notes.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-brand-300 bg-linear-to-b from-brand-50 to-peche-50 px-6 py-12 text-center">
              <NotesIcon className="mx-auto size-8 text-brand-500" />
              <p className="mt-3 text-sm font-medium text-sand-700">{T.aucuneNote}</p>
              <p className="mt-1 text-sm text-sand-500">{T.aideVide}</p>
            </div>
          ) : (
            <input
              type="search"
              value={terme}
              onChange={(e) => setTerme(e.target.value)}
              placeholder={T.chercher}
              aria-label={T.chercher}
              className="mb-4 min-h-12 w-full rounded-xl bg-surface px-4 ring-1 ring-sand-300 outline-none placeholder:text-sand-400 focus:ring-2 focus:ring-brand-600"
            />
          )}

          {etiquettes.length > 0 && (
            // Une rangée qui défile, comme dans les recettes : sa hauteur ne
            // change pas, et la liste dessous ne bouge pas quand on filtre.
            <ul
              aria-label={T.etiquettes.filtrer}
              className="-mx-4 mb-3 flex gap-1.5 overflow-x-auto px-4 py-0.5 pb-1"
            >
              {etiquettes.map((etiquette) => (
                <li key={etiquette} className="shrink-0">
                  <button
                    type="button"
                    onClick={() => setFiltre(etiquette === active ? null : etiquette)}
                    aria-pressed={etiquette === active}
                    className={[
                      'min-h-9 rounded-full px-3 text-sm transition',
                      etiquette === active
                        ? 'bg-brand-600 text-sur-marque'
                        : 'bg-surface text-sand-600 ring-1 ring-sand-300 active:bg-sand-100',
                    ].join(' ')}
                  >
                    {etiquette}
                  </button>
                </li>
              ))}
            </ul>
          )}

          {enRecherche && (
            // Une seule suite : épinglées ou non, on cherche une note, pas un rang.
            <section>
              <p role="status" className="mb-2 text-sm font-medium text-sand-600">
                {resultats.length === 0 ? T.rienTrouve : T.trouvees(resultats.length)}
              </p>
              <ul className="space-y-2">
                {resultats.map(({ note, passages }) => (
                  <NoteCard key={note.id} note={note} passages={passages} {...proprietes} />
                ))}
              </ul>
            </section>
          )}

          {!enRecherche && (
            <>
              {epinglees.length > 0 && (
                <section className="mb-6">
                  <h2 className="mb-2 text-sm font-medium text-sand-600">{T.epinglees}</h2>
                  <ul className="space-y-2">
                    {epinglees.map((note) => (
                      <NoteCard key={note.id} note={note} {...proprietes} />
                    ))}
                  </ul>
                </section>
              )}

              {autres.length > 0 && (
                <section>
                  {epinglees.length > 0 && (
                    <h2 className="mb-2 text-sm font-medium text-sand-600">{T.lesAutres}</h2>
                  )}
                  <ul className="space-y-2">
                    {autres.map((note) => (
                      <NoteCard key={note.id} note={note} {...proprietes} />
                    ))}
                  </ul>
                </section>
              )}

              <button
                type="button"
                onClick={() => setCorbeilleOuverte(true)}
                className="mt-6 flex min-h-11 items-center gap-2 text-sm font-medium text-sand-500"
              >
                <TrashIcon className="size-4" />
                {T.corbeille.titre}
              </button>
            </>
          )}
        </>
      )}

      {supprimee && (
        // À gauche des boutons d'ajout, qui restent à portée.
        <div className="bottom-onglets fixed inset-x-0 z-20 mb-4 pr-22 pl-3">
          <div className="mx-auto flex max-w-2xl items-center gap-3 rounded-2xl bg-sand-900 px-4 py-3 text-fond shadow-lg">
            <p role="status" className="min-w-0 flex-1 text-sm">
              {T.miseALaCorbeille}
            </p>
            <Button
              size="sm"
              onClick={() => {
                restaurer(supprimee);
                setSupprimee(null);
              }}
              className="shrink-0"
            >
              {SOCLE.commun.annuler}
            </Button>
          </div>
        </div>
      )}

      {/* La liste a son propre bouton, plus discret : une valise ou un
          pique-nique se commence en liste, sans passer par une note. */}
      <button
        type="button"
        onClick={() => nouvelle('list')}
        aria-label={T.nouvelleListe}
        title={T.nouvelleListe}
        className="bottom-onglets fixed right-5 z-20 mb-21 grid size-12 place-items-center rounded-full bg-surface-haute text-accent shadow-lg ring-1 ring-sand-200 transition-colors hover:bg-sand-50 active:bg-sand-100"
      >
        <ListeIcon className="size-6" />
      </button>

      <button
        type="button"
        onClick={() => nouvelle('text')}
        aria-label={T.nouvelle}
        title={T.nouvelle}
        className="bottom-onglets fixed right-4 z-20 mb-4 grid size-14 place-items-center rounded-full bg-brand-600 text-sur-marque shadow-lg transition-colors hover:bg-brand-700 active:bg-brand-800"
      >
        <PlusIcon className="size-7" />
      </button>

      {edition && (
        <NoteEditor
          note={edition}
          etiquettesConnues={etiquettes}
          onEnregistree={noteEnregistree}
          onEpingler={(note) => epingler(notes.find((n) => n.id === note.id) ?? note)}
          onSupprimer={async (id) => {
            // Attendue : recharger la liste avant la réponse y remettrait la note.
            if (await supprimer(notes.find((n) => n.id === id) ?? { id })) setSupprimee(id);
          }}
          onClose={() => {
            setEdition(null);
            recharger();
          }}
        />
      )}

      {corbeilleOuverte && (
        <Corbeille onRestauree={recharger} onClose={() => setCorbeilleOuverte(false)} />
      )}
    </div>
  );
}
