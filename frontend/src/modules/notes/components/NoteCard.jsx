import { extrait, libelleModification, titreAffiche } from '../apercu.js';
import { apercuListe } from '../liste.js';
import { CadenasIcon, PinIcon } from '../NotesIcon.jsx';
import { T } from '../textes.js';

/**
 * Les premières lignes à faire d'une liste. Les cases sont des dessins : la
 * carte entière est un bouton, qui ouvre la note — c'est là qu'on coche.
 */
function ApercuListe({ note }) {
  const { lignes, autres, cochees } = apercuListe(note.lines);
  const reste = [autres > 0 && T.enPlus(autres), cochees > 0 && T.coches(cochees)].filter(Boolean);

  return (
    <span className="mt-1 block space-y-0.5 text-sm text-sand-600">
      {lignes.map((ligne) => (
        <span
          key={ligne.id}
          className={`flex items-center gap-2 ${ligne.level === 1 ? 'pl-5' : ''}`}
        >
          <span
            className="size-3.5 shrink-0 rounded-sm border-[1.5px] border-sand-300"
            aria-hidden="true"
          />
          <span className="truncate">{ligne.text}</span>
        </span>
      ))}
      {reste.length > 0 && <span className="block text-xs text-sand-500">{reste.join(' · ')}</span>}
    </span>
  );
}

/**
 * Une note dans la liste.
 *
 * Toucher la carte ouvre l'éditeur ; la punaise reste à part, comme la
 * corbeille d'un article de courses — viser « épingler » ne doit pas ouvrir la
 * note par mégarde.
 *
 * @param {string[]} [p.passages]  les lignes trouvées par la recherche ; elles
 *   prennent la place de l'aperçu, qui ne dirait pas pourquoi la note est là
 */
export function NoteCard({ note, passages = [], onOuvrir, onEpingler }) {
  const titre = titreAffiche(note);
  const listeRemplie = note.kind === 'list' && note.lines.length > 0;
  // Une liste sans titre se passe d'en-tête : sa première ligne suit, avec sa case.
  const sansEntete = listeRemplie && note.title === null;
  const apercu = extrait(note);
  const quand = libelleModification(note.updatedAt);

  return (
    <li
      className={[
        'flex items-start rounded-2xl bg-surface ring-1 transition',
        note.pinned ? 'ring-brand-300' : 'ring-sand-200',
      ].join(' ')}
    >
      <button
        type="button"
        onClick={() => onOuvrir(note)}
        className="min-h-14 min-w-0 flex-1 rounded-l-2xl px-4 py-3 text-left active:bg-sand-50"
      >
        {!sansEntete && (
          <span className="block font-medium break-words text-sand-900">
            {titre === '' ? <span className="text-sand-400">{T.sansTitre}</span> : titre}
          </span>
        )}

        {passages.map((passage, rang) => (
          <span key={rang} className="mt-0.5 block text-sm break-words text-sand-600">
            {passage}
          </span>
        ))}

        {passages.length === 0 && listeRemplie && <ApercuListe note={note} />}

        {passages.length === 0 && apercu !== '' && (
          <span className="mt-0.5 block truncate text-sm text-sand-500">{apercu}</span>
        )}

        {note.labels.length > 0 && (
          <span className="mt-1.5 flex flex-wrap gap-1">
            {note.labels.map((etiquette) => (
              <span
                key={etiquette}
                className="rounded-full bg-brand-100 px-2 py-0.5 text-xs text-accent"
              >
                {etiquette}
              </span>
            ))}
          </span>
        )}

        <span className="mt-1 block text-xs text-sand-400">
          {note.private && (
            <CadenasIcon
              className="mr-1 inline size-3.5 align-[-2px]"
              role="img"
              aria-hidden="false"
              aria-label={T.privee}
            />
          )}
          {quand}
          {note.updatedByName && ` · ${note.updatedByName}`}
        </span>
      </button>

      <button
        type="button"
        onClick={() => onEpingler(note)}
        aria-pressed={note.pinned}
        aria-label={note.pinned ? T.detacher(titre || T.cetteNote) : T.epingler(titre || T.cetteNote)}
        className={[
          'grid min-h-14 w-14 shrink-0 place-items-center rounded-r-2xl active:bg-sand-100',
          note.pinned ? 'text-accent' : 'text-sand-400',
        ].join(' ')}
      >
        <PinIcon className="size-5" rempli={note.pinned} />
      </button>
    </li>
  );
}
