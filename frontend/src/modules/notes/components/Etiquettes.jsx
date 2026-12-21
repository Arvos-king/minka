import { useRef, useState } from 'react';

import { ajouterEtiquette, LONGUEUR_ETIQUETTE, suggestions } from '../etiquettes.js';
import { T } from '../textes.js';

/**
 * Les étiquettes de la note en cours, et de quoi en ajouter.
 *
 * Le champ ne s'ouvre qu'à la demande : la plupart des notes n'en porteront
 * aucune, et la place revient au texte.
 *
 * @param {string[]} p.connues  celles des autres notes, à proposer
 * @param {(changement: (etiquettes: string[]) => string[]) => void} p.onModifier
 */
export function Etiquettes({ etiquettes, connues, onModifier }) {
  // null = champ fermé. La référence suit : perdre le focus et cliquer
  // ailleurs arrivent dans le même geste, avant tout nouvel affichage.
  const [saisie, setSaisie] = useState(null);
  const enCours = useRef(null);

  function saisir(valeur) {
    enCours.current = valeur;
    setSaisie(valeur);
  }

  function ajouter(valeur) {
    onModifier((precedentes) => ajouterEtiquette(precedentes, valeur, connues));
  }

  function surTouche(evenement) {
    if (evenement.nativeEvent.isComposing) return;
    if (evenement.key === 'Enter' || evenement.key === ',') {
      evenement.preventDefault();
      // Entrée sur un champ vide : on a fini d'étiqueter.
      if (saisie.trim() === '') return saisir(null);
      ajouter(saisie);
      saisir('');
    } else if (evenement.key === 'Backspace' && saisie === '') {
      onModifier((precedentes) => precedentes.slice(0, -1));
    } else if (evenement.key === 'Escape') {
      // Referme le champ, pas la note.
      evenement.stopPropagation();
      saisir(null);
    }
  }

  const proposees = saisie === null ? [] : suggestions(etiquettes, saisie, connues);

  return (
    <div className="mt-3 shrink-0">
      <ul aria-label={T.etiquettes.titre} className="flex flex-wrap items-center gap-1.5 p-0.5">
        {etiquettes.map((etiquette) => (
          <li key={etiquette}>
            <button
              type="button"
              onClick={() => onModifier((precedentes) => precedentes.filter((e) => e !== etiquette))}
              aria-label={T.etiquettes.retirer(etiquette)}
              className="flex min-h-9 items-center gap-1.5 rounded-full bg-brand-100 pr-2.5 pl-3 text-sm text-accent ring-1 ring-brand-300"
            >
              {etiquette}
              <span aria-hidden="true" className="text-base leading-none">
                ×
              </span>
            </button>
          </li>
        ))}
        <li>
          {saisie === null ? (
            <button
              type="button"
              onClick={() => saisir('')}
              className="min-h-9 rounded-full px-3 text-sm text-sand-600 ring-1 ring-sand-300 active:bg-sand-100"
            >
              + {T.etiquettes.ajouter}
            </button>
          ) : (
            <input
              autoFocus
              value={saisie}
              onChange={(e) => saisir(e.target.value)}
              onKeyDown={surTouche}
              onBlur={() => {
                // Ce qui reste dans le champ compte : on tape, puis on ferme la note.
                if (enCours.current) ajouter(enCours.current);
                saisir(null);
              }}
              placeholder={T.etiquettes.exemple}
              aria-label={T.etiquettes.ajouter}
              maxLength={LONGUEUR_ETIQUETTE}
              enterKeyHint="done"
              className="min-h-9 w-44 rounded-full bg-surface px-3 text-base ring-1 ring-sand-300 outline-none placeholder:text-sand-400 focus:ring-2 focus:ring-brand-600"
            />
          )}
        </li>
      </ul>

      {proposees.length > 0 && (
        <ul
          aria-label={T.etiquettes.connues}
          className="mt-1 flex gap-1.5 overflow-x-auto p-0.5 pb-1"
        >
          {proposees.map((connue) => (
            <li key={connue} className="shrink-0">
              <button
                type="button"
                // Le champ garde le focus : le perdre y ajouterait le début du
                // mot qu'on tapait, en plus de l'étiquette choisie.
                onPointerDown={(e) => e.preventDefault()}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  ajouter(connue);
                  saisir('');
                }}
                className="min-h-9 rounded-full bg-surface px-3 text-sm text-sand-600 ring-1 ring-sand-300 active:bg-sand-100"
              >
                + {connue}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
