import { useRef, useState } from 'react';

/** En deçà, on ne sait pas encore si le doigt balaie ou fait défiler. */
const SEUIL = 8;
export const LARGEUR_ACTION = 76;

/**
 * Une rangée qu'on glisse vers la gauche pour découvrir ses actions.
 *
 * Le glissement découvre, il n'exécute pas : supprimer reste un appui voulu.
 * Le défilement vertical est laissé au navigateur (`touch-pan-y`), qui ne nous
 * envoie alors que les mouvements horizontaux.
 *
 * Fermées, les actions sont `inert` : ni le clavier ni un lecteur d'écran ne
 * tombent sur des boutons invisibles. Rien ne s'y trouve qui ne soit aussi dans
 * le panneau de la tâche.
 *
 * @param {Array<{ cle, libelle, Icone, classe, onClick }>} actions
 */
export function Balayable({ actions, ouverte, onOuvrir, onFermer, children }) {
  const largeur = actions.length * LARGEUR_ACTION;
  // null = au repos ; un nombre = le doigt tient la rangée.
  const [decalage, setDecalage] = useState(null);
  const geste = useRef(null);
  // Le navigateur envoie un clic après le lâcher : il ouvrirait la tâche.
  const aBalaye = useRef(false);

  function surAppui(e) {
    aBalaye.current = false;
    if (e.button !== 0 || actions.length === 0) return;
    geste.current = { id: e.pointerId, x: e.clientX, y: e.clientY, actif: false };
  }

  function surMouvement(e) {
    const g = geste.current;
    if (!g || e.pointerId !== g.id) return;
    // Bouton de la souris relâché hors de la rangée : le lâcher nous a échappé.
    if (e.buttons === 0) {
      terminer(true);
      return;
    }

    const dx = e.clientX - g.x;
    if (!g.actif) {
      const dy = e.clientY - g.y;
      if (Math.hypot(dx, dy) < SEUIL) return;
      if (Math.abs(dy) > Math.abs(dx)) {
        geste.current = null;
        return;
      }
      g.actif = true;
      aBalaye.current = true;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    g.position = Math.min(0, Math.max(-largeur, dx + (ouverte ? -largeur : 0)));
    setDecalage(g.position);
  }

  function terminer(abandon) {
    const g = geste.current;
    geste.current = null;
    setDecalage(null);
    if (!g?.actif || abandon) return;
    // Un tiers du chemin suffit, dans un sens comme dans l'autre.
    const ouvrir = ouverte ? g.position < (-largeur * 2) / 3 : g.position < -largeur / 3;
    if (ouvrir) onOuvrir();
    else onFermer();
  }

  const x = decalage ?? (ouverte ? -largeur : 0);

  return (
    <div className="relative overflow-hidden rounded-2xl">
      <div className="absolute inset-y-0 right-0 flex" inert={!ouverte}>
        {/* Rien de peint au repos : leur couleur percerait aux coins arrondis. */}
        {x !== 0 &&
          actions.map(({ cle, libelle, Icone, classe, onClick }) => (
            <button
              key={cle}
              type="button"
              onClick={() => {
                onFermer();
                onClick();
              }}
              style={{ width: LARGEUR_ACTION }}
              className={`flex flex-col items-center justify-center gap-1 px-1 text-xs font-medium ${classe}`}
            >
              <Icone className="size-5" />
              {libelle}
            </button>
          ))}
      </div>

      <div
        onPointerDown={surAppui}
        onPointerMove={surMouvement}
        onPointerUp={() => terminer(false)}
        onPointerCancel={() => terminer(true)}
        onClickCapture={(e) => {
          if (aBalaye.current) {
            aBalaye.current = false;
            e.stopPropagation();
            e.preventDefault();
          } else if (ouverte) {
            // Toucher une rangée ouverte la referme, sans rien faire d'autre.
            e.stopPropagation();
            e.preventDefault();
            onFermer();
          }
        }}
        style={{ transform: x === 0 ? undefined : `translateX(${x}px)` }}
        className={`relative touch-pan-y bg-surface ${decalage === null ? 'transition-transform' : ''}`}
      >
        {children}
      </div>
    </div>
  );
}
