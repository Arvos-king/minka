import { useEffect, useRef, useState } from 'react';

import { Button } from '../../../components/ui/Button.jsx';
import { PoigneeIcon } from '../icones.jsx';
import { T } from '../textes.js';
import { placer } from '../vues.js';

/** Bandes, en haut et en bas de l'écran, où la page défile d'elle-même. */
const BANDE = 110;
const VITESSE = 9;

/**
 * Ranger une liste à la main, par la poignée ou par Alt + flèches.
 *
 * Un mode à part plutôt que des poignées à demeure : elles prendraient la place
 * du texte toute l'année pour un geste d'une fois par mois, et se disputeraient
 * le doigt avec le balayage.
 *
 * Pendant le geste, les lignes changent de place par la propriété CSS `order`
 * et non dans le document : déplacer dans le DOM l'élément que le doigt tient
 * interromprait le geste sur certains téléphones.
 *
 * @param {(ids: number[]) => void} onRanger  l'ordre entier, à chaque dépôt
 */
export function Rangement({ tasks, onRanger, onTrierParDate, onTerminer }) {
  const conteneur = useRef(null);
  const [glisse, setGlisse] = useState(null); // { id, ids } — tel qu'on le poserait
  const detacher = useRef(null);

  // Quitter l'écran en plein geste : rien ne doit continuer d'écouter.
  useEffect(() => () => detacher.current?.(), []);

  const ids = tasks.map((task) => task.id);
  const ordre = glisse?.ids ?? ids;

  function saisir(evenement, id) {
    if (evenement.button !== 0 || detacher.current) return;
    const { pointerId } = evenement;
    let y = evenement.clientY;
    let vise = ids;
    let image = null;

    const viser = () => {
      const rang = [...conteneur.current.children]
        .filter((ligne) => Number(ligne.dataset.id) !== id)
        .filter((ligne) => {
          const { top, height } = ligne.getBoundingClientRect();
          return top + height / 2 < y;
        }).length;
      vise = placer(ids, id, rang);
      setGlisse({ id, ids: vise });
    };

    const defiler = () => {
      const pas = y < BANDE ? -VITESSE : y > window.innerHeight - BANDE ? VITESSE : 0;
      if (pas !== 0) {
        window.scrollBy(0, pas);
        // La page a bougé sous un doigt immobile : la place visée aussi.
        viser();
      }
      image = requestAnimationFrame(defiler);
    };

    const terminer = (deposer) => {
      detacher.current?.();
      setGlisse(null);
      if (deposer && vise.some((autre, i) => autre !== ids[i])) onRanger(vise);
    };

    const surMouvement = (e) => {
      if (e.pointerId !== pointerId) return;
      y = e.clientY;
      viser();
    };
    const surLacher = (e) => e.pointerId === pointerId && terminer(true);
    const surAbandon = () => terminer(false);

    window.addEventListener('pointermove', surMouvement);
    window.addEventListener('pointerup', surLacher);
    window.addEventListener('pointercancel', surAbandon);
    window.addEventListener('blur', surAbandon);
    detacher.current = () => {
      window.removeEventListener('pointermove', surMouvement);
      window.removeEventListener('pointerup', surLacher);
      window.removeEventListener('pointercancel', surAbandon);
      window.removeEventListener('blur', surAbandon);
      cancelAnimationFrame(image);
      detacher.current = null;
    };

    setGlisse({ id, ids });
    image = requestAnimationFrame(defiler);
  }

  function surTouche(evenement, id) {
    const pas = { ArrowUp: -1, ArrowDown: 1 }[evenement.key];
    if (!pas || !evenement.altKey) return;
    evenement.preventDefault();
    const rang = ids.indexOf(id) + pas;
    if (rang >= 0 && rang < ids.length) onRanger(placer(ids, id, rang));
  }

  return (
    <>
      <p className="mb-3 text-sm text-sand-500">{T.rangement.aide}</p>

      <ul ref={conteneur} className="flex flex-col gap-2">
        {tasks.map((task) => (
          <li
            key={task.id}
            data-id={task.id}
            style={{ order: ordre.indexOf(task.id) }}
            className={[
              'flex items-center rounded-2xl bg-surface ring-1',
              glisse?.id === task.id ? 'shadow-lg ring-brand-600' : 'ring-sand-200',
            ].join(' ')}
          >
            <span className="min-w-0 flex-1 truncate py-3 pl-4 text-sand-900">{task.title}</span>
            <button
              type="button"
              aria-label={T.rangement.deplacer(task.title)}
              aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown"
              onPointerDown={(e) => saisir(e, task.id)}
              onKeyDown={(e) => surTouche(e, task.id)}
              onContextMenu={(e) => e.preventDefault()}
              className="grid size-12 shrink-0 cursor-grab touch-none place-items-center text-sand-400 select-none"
            >
              <PoigneeIcon className="size-5" />
            </button>
          </li>
        ))}
      </ul>

      <div className="mt-4 flex items-center gap-2">
        <Button size="sm" onClick={onTerminer}>
          {T.rangement.terminer}
        </Button>
        {tasks.some((task) => task.position !== null) && (
          <Button size="sm" variant="ghost" onClick={onTrierParDate}>
            {T.rangement.parDate}
          </Button>
        )}
      </div>
    </>
  );
}
