import { useEffect, useRef, useState } from 'react';

import { deplacer } from './liste.js';

/** En deçà, le doigt a touché la poignée ; au-delà, il emporte la ligne. */
const SEUIL = 6;
/** Écart horizontal qui fait changer de niveau : la largeur du retrait, à peu près. */
const CRAN = 24;
/** Bande, en haut et en bas de la zone, où la liste défile d'elle-même. */
const BANDE = 72;
const VITESSE = 8;

/**
 * Glisser une ligne par sa poignée : de haut en bas pour la ranger, de côté
 * pour en faire un sous-élément.
 *
 * Tout se calcule depuis la liste d'origine et la position du pointeur, jamais
 * d'un mouvement à l'autre : un élément qui traverse un groupe y entre comme
 * sous-élément, puis redevient lui-même en ressortant.
 *
 * Pendant le geste, les lignes changent de place par la propriété CSS `order`
 * et non dans le document : déplacer dans le DOM l'élément que le doigt tient
 * interromprait le geste sur certains téléphones.
 *
 * @param {object} p
 * @param {{ current: HTMLElement }} p.conteneur  la liste, dont les lignes
 *   portent `data-ligne`, dans une zone défilante marquée `data-defilement`
 * @param {Array} p.lignes  les lignes affichées, dans l'ordre
 * @param {(id: string, apres: string|null, niveau: 0|1) => void} p.onDeposer
 */
export function useGlisserLigne({ conteneur, lignes, onDeposer }) {
  // null | { id, lignes } — la liste telle qu'elle serait si on lâchait.
  const [glisse, setGlisse] = useState(null);
  const geste = useRef(null);
  const rappel = useRef(onDeposer);
  useEffect(() => {
    rappel.current = onDeposer;
  });

  // L'éditeur fermé en plein geste : rien ne doit continuer d'écouter.
  useEffect(() => () => geste.current?.detacher(), []);

  function saisir(evenement, ligne) {
    if (evenement.button !== 0 || geste.current) return;

    const { pointerId, clientX, clientY } = evenement;
    const zone = conteneur.current.closest('[data-defilement]');
    // La ligne emporte ses sous-éléments : ils ne comptent pas parmi les places.
    const rang = lignes.findIndex((l) => l.id === ligne.id);
    let fin = rang + 1;
    if (ligne.level === 0) while (lignes[fin]?.level === 1) fin += 1;
    const emportees = new Set(lignes.slice(rang, fin).map((l) => l.id));

    let x = clientX;
    let y = clientY;
    let actif = false;
    let cible = null;
    let image = null;

    const viser = () => {
      const audessus = [...conteneur.current.querySelectorAll('[data-ligne]')]
        .filter((element) => !emportees.has(element.dataset.ligne))
        .map((element) => ({ id: element.dataset.ligne, boite: element.getBoundingClientRect() }))
        .filter(({ boite }) => boite.top + boite.height / 2 < y)
        .sort((a, b) => a.boite.top - b.boite.top);

      const apres = audessus.at(-1)?.id ?? null;
      const ecart = x - clientX;
      const niveau = ecart > CRAN ? 1 : ecart < -CRAN ? 0 : ligne.level;
      if (cible && cible.apres === apres && cible.niveau === niveau) return;

      cible = { apres, niveau };
      setGlisse({ id: ligne.id, lignes: deplacer(lignes, ligne.id, apres, niveau) });
    };

    const defiler = () => {
      const { top, bottom } = zone.getBoundingClientRect();
      const pas = y < top + BANDE ? -VITESSE : y > bottom - BANDE ? VITESSE : 0;
      if (pas !== 0) {
        zone.scrollTop += pas;
        // La liste a bougé sous un pointeur immobile : la place visée aussi.
        viser();
      }
      image = requestAnimationFrame(defiler);
    };

    const terminer = (deposer) => {
      geste.current?.detacher();
      geste.current = null;
      setGlisse(null);
      if (deposer && cible) rappel.current(ligne.id, cible.apres, cible.niveau);
    };

    const surMouvement = (e) => {
      if (e.pointerId !== pointerId) return;
      x = e.clientX;
      y = e.clientY;
      if (!actif) {
        if (Math.hypot(x - clientX, y - clientY) < SEUIL) return;
        actif = true;
        image = requestAnimationFrame(defiler);
      }
      viser();
    };
    const surLacher = (e) => {
      if (e.pointerId === pointerId) terminer(true);
    };
    const surAnnulation = (e) => {
      if (e.pointerId === pointerId) terminer(false);
    };
    // Quitter l'application en plein geste : le lâcher ne nous parviendra pas.
    const surAbandon = () => terminer(false);
    const surTouche = (e) => {
      if (e.key !== 'Escape') return;
      // Échap ferme aussi l'éditeur : ici, il n'abandonne que le geste.
      e.stopImmediatePropagation();
      terminer(false);
    };

    geste.current = {
      detacher() {
        window.removeEventListener('pointermove', surMouvement);
        window.removeEventListener('pointerup', surLacher);
        window.removeEventListener('pointercancel', surAnnulation);
        window.removeEventListener('blur', surAbandon);
        window.removeEventListener('keydown', surTouche, true);
        cancelAnimationFrame(image);
      },
    };
    window.addEventListener('pointermove', surMouvement);
    window.addEventListener('pointerup', surLacher);
    window.addEventListener('pointercancel', surAnnulation);
    window.addEventListener('blur', surAbandon);
    window.addEventListener('keydown', surTouche, true);
  }

  return { glisse, saisir };
}
