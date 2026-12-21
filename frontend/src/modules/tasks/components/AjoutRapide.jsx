import { useEffect, useRef, useState } from 'react';

import { MoreIcon, PlusIcon } from '../../../components/icons.jsx';
import { aujourdhui, decalerJours } from '../../../lib/dates.js';
import { T as SOCLE } from '../../../textes.js';
import { DrapeauIcon } from '../icones.jsx';
import { T } from '../textes.js';

/** Toucher un bouton de la barre ne doit pas fermer le clavier du téléphone. */
const garderLaSaisie = (evenement) => evenement.preventDefault();

function Bascule({ actif, onClick, children }) {
  return (
    <button
      type="button"
      aria-pressed={actif}
      onMouseDown={garderLaSaisie}
      onClick={onClick}
      className={[
        'inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 text-sm font-medium transition-colors',
        actif ? 'bg-brand-600 text-sur-marque' : 'bg-surface text-sand-600 ring-1 ring-sand-300',
      ].join(' ')}
    >
      {children}
    </button>
  );
}

/**
 * Ajout au fil de la plume, au-dessus de la barre d'onglets.
 *
 * Le champ garde la main après l'envoi, comme dans les courses : cinq tâches
 * s'écrivent en cinq lignes. Date et drapeau restent posés d'une tâche à
 * l'autre — on dicte rarement une tâche pour demain, puis une sans date.
 *
 * @param {object} valeurs  ce que la vue ouverte permet de préremplir
 * @param {(task: object) => void} onDetails  passe la saisie au panneau complet
 */
export function AjoutRapide({ valeurs, onAjouter, onDetails, onFermer }) {
  const [title, setTitle] = useState('');
  const [dueOn, setDueOn] = useState(valeurs.dueOn);
  const [flagged, setFlagged] = useState(valeurs.flagged);
  const champ = useRef(null);

  useEffect(() => {
    champ.current?.focus();
  }, []);

  const jour = aujourdhui();
  const demain = decalerJours(jour, 1);
  const task = { ...valeurs, title: title.trim(), dueOn, flagged };

  async function soumettre(evenement) {
    evenement.preventDefault();
    if (task.title === '') {
      onFermer();
      return;
    }

    setTitle('');
    champ.current?.focus();
    try {
      await onAjouter(task);
    } catch {
      // Refusée : on rend la saisie — sauf si la suivante est déjà entamée.
      setTitle((enCours) => enCours || task.title);
    }
  }

  return (
    <div className="bottom-onglets fixed inset-x-0 z-20 border-t border-sand-200 bg-fond/95 px-4 py-3 backdrop-blur">
      <form
        onSubmit={soumettre}
        onKeyDown={(e) => e.key === 'Escape' && onFermer()}
        onBlur={(e) => {
          // On est parti ailleurs sans rien écrire : la barre n'a plus d'objet.
          if (title.trim() === '' && !e.currentTarget.contains(e.relatedTarget)) onFermer();
        }}
        className="mx-auto max-w-2xl"
      >
        <div className="mb-2 flex items-center gap-1.5">
          <Bascule actif={dueOn === jour} onClick={() => setDueOn(dueOn === jour ? null : jour)}>
            {T.echeance.aujourdhui}
          </Bascule>
          <Bascule
            actif={dueOn === demain}
            onClick={() => setDueOn(dueOn === demain ? null : demain)}
          >
            {T.echeance.demain}
          </Bascule>
          <Bascule actif={flagged} onClick={() => setFlagged(!flagged)}>
            <DrapeauIcon plein={flagged} className="size-4" />
            <span className="sr-only">{T.feuille.importante}</span>
          </Bascule>
          <button
            type="button"
            onMouseDown={garderLaSaisie}
            onClick={() => onDetails(task)}
            className="ml-auto inline-flex min-h-9 items-center gap-1 pl-2 text-sm font-medium text-accent"
          >
            <MoreIcon className="size-5" />
            {T.ajout.details}
          </button>
        </div>

        <div className="flex items-center gap-2">
          <input
            ref={champ}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={T.feuille.placeholder}
            aria-label={T.feuille.intitule}
            maxLength={160}
            enterKeyHint="done"
            autoCapitalize="sentences"
            autoComplete="off"
            className="min-h-12 min-w-0 flex-1 rounded-xl bg-surface px-4 ring-1 ring-sand-300 outline-none placeholder:text-sand-400 focus:ring-2 focus:ring-brand-600"
          />
          <button
            type="submit"
            onMouseDown={garderLaSaisie}
            disabled={task.title === ''}
            aria-label={SOCLE.commun.ajouter}
            className="grid size-12 shrink-0 place-items-center rounded-full bg-brand-600 text-sur-marque shadow-xs transition-colors hover:bg-brand-700 active:bg-brand-800 disabled:bg-brand-300 disabled:shadow-none"
          >
            <PlusIcon className="size-6" />
          </button>
        </div>
      </form>
    </div>
  );
}
