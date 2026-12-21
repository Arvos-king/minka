import { useEffect } from 'react';

import { Button } from '../../../components/ui/Button.jsx';
import { T as SOCLE } from '../../../textes.js';

/** Le temps de s'apercevoir qu'on a visé la mauvaise ligne. */
const DUREE = 7000;

/**
 * Dit ce qui vient de se passer, et permet de revenir dessus.
 *
 * @param {{ message: string, annuler: () => void }} geste
 * @param {boolean} relevee  vrai si la barre d'ajout occupe le bas de l'écran
 */
export function BarreAnnulation({ geste, relevee, onFermer }) {
  // Chaque geste repart pour sa propre durée, même si la barre est déjà là.
  useEffect(() => {
    const minuteur = setTimeout(onFermer, DUREE);
    return () => clearTimeout(minuteur);
  }, [geste, onFermer]);

  return (
    <div
      className={`bottom-onglets pointer-events-none fixed inset-x-0 z-20 px-3 ${relevee ? 'mb-32' : 'mb-4 pr-22'}`}
    >
      <div className="pointer-events-auto mx-auto flex max-w-2xl items-center gap-3 rounded-2xl bg-sand-900 px-4 py-3 text-fond shadow-lg">
        <p role="status" className="line-clamp-2 min-w-0 flex-1 text-sm break-words">
          {geste.message}
        </p>
        <Button
          size="sm"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            onFermer();
            geste.annuler();
          }}
          className="shrink-0"
        >
          {SOCLE.commun.annuler}
        </Button>
      </div>
    </div>
  );
}
