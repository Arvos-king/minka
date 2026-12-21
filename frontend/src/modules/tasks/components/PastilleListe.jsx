import { ListeIcon } from '../icones.jsx';
import { teinteListe } from '../listes.js';

/** Le rond de couleur d'une liste, avec son symbole ou, à défaut, trois lignes. */
export function PastilleListe({ liste, className = 'size-9' }) {
  const teinte = teinteListe(liste);
  return (
    <span
      className={`grid shrink-0 place-items-center rounded-full ${teinte.fond} ${teinte.signe} ${className}`}
      aria-hidden="true"
    >
      {liste?.emoji ? (
        <span className="text-lg leading-none">{liste.emoji}</span>
      ) : (
        <ListeIcon className="size-5" />
      )}
    </span>
  );
}
