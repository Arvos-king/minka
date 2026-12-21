import { useEffect, useRef } from 'react';

import { PlusIcon, TrashIcon } from '../../../components/icons.jsx';
import { T } from '../textes.js';

let compteur = 0;

/**
 * Ligne de saisie. La `cle` sert à React et à la mise au point : une sous-tâche
 * qu'on vient d'ajouter n'a pas encore d'identifiant.
 */
export function ligneDeSaisie({ id, title = '' } = {}) {
  compteur += 1;
  return { cle: compteur, id, title };
}

/**
 * Écriture des sous-tâches, dans le panneau d'une tâche.
 *
 * On les y écrit seulement : elles se cochent sur la ligne de la tâche, sans
 * ouvrir le panneau. « Entrée » passe à la suivante, comme dans Rappels — le
 * laisser enregistrer le formulaire couperait l'élan au premier élément.
 */
export function SousTachesChamp({ lignes, onChange }) {
  const champs = useRef(new Map());
  const aViser = useRef(null);

  // Le champ n'existe qu'une fois la ligne rendue.
  useEffect(() => {
    if (aViser.current === null) return;
    champs.current.get(aViser.current)?.focus();
    aViser.current = null;
  }, [lignes]);

  function inserer(position) {
    const nouvelle = ligneDeSaisie();
    aViser.current = nouvelle.cle;
    onChange([...lignes.slice(0, position), nouvelle, ...lignes.slice(position)]);
  }

  function retirer(position) {
    aViser.current = lignes[position - 1]?.cle ?? null;
    onChange(lignes.filter((_, i) => i !== position));
  }

  function surTouche(evenement, position) {
    // Une composition en cours (accent, clavier asiatique) se valide aussi par
    // « Entrée » : elle ne demande pas une nouvelle ligne.
    if (evenement.nativeEvent.isComposing) return;

    if (evenement.key === 'Enter') {
      evenement.preventDefault();
      if (lignes[position].title.trim() !== '') inserer(position + 1);
    } else if (evenement.key === 'Backspace' && lignes[position].title === '') {
      evenement.preventDefault();
      retirer(position);
    }
  }

  return (
    <div className="rounded-xl bg-surface p-3 ring-1 ring-sand-200">
      <p className="text-sm font-medium text-sand-700">{T.sousTaches.titre}</p>

      {lignes.length > 0 && (
        <ul className="mt-1">
          {lignes.map((ligne, position) => (
            <li key={ligne.cle} className="flex items-center gap-2 border-b border-sand-100">
              <span className="size-4 shrink-0 rounded-full border-2 border-sand-300" aria-hidden="true" />
              <input
                ref={(champ) => {
                  if (champ) champs.current.set(ligne.cle, champ);
                  else champs.current.delete(ligne.cle);
                }}
                value={ligne.title}
                onChange={(e) =>
                  onChange(
                    lignes.map((l) => (l.cle === ligne.cle ? { ...l, title: e.target.value } : l)),
                  )
                }
                onKeyDown={(e) => surTouche(e, position)}
                enterKeyHint="next"
                placeholder={T.sousTaches.placeholder}
                aria-label={T.sousTaches.numero(position + 1)}
                maxLength={160}
                className="min-h-11 min-w-0 flex-1 rounded-lg bg-transparent px-1 outline-none placeholder:text-sand-400 focus:bg-sand-50"
              />
              <button
                type="button"
                onClick={() => retirer(position)}
                aria-label={T.sousTaches.retirer(position + 1)}
                className="grid size-11 shrink-0 place-items-center rounded-lg text-sand-400 active:bg-sand-100"
              >
                <TrashIcon className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <button
        type="button"
        onClick={() => inserer(lignes.length)}
        className="mt-1 flex min-h-11 items-center gap-2 text-sm font-medium text-accent"
      >
        <PlusIcon className="size-4" />
        {T.sousTaches.ajouter}
      </button>
    </div>
  );
}
