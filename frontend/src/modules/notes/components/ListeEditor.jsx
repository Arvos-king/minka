import { useImperativeHandle, useLayoutEffect, useRef, useState } from 'react';

import { CheckIcon, ChevronDownIcon, PlusIcon } from '../../../components/icons.jsx';
import { Button } from '../../../components/ui/Button.jsx';
import { T as SOCLE } from '../../../textes.js';
import {
  cocher,
  decaler,
  deplacer,
  desindenter,
  fusionner,
  indenter,
  nouvelleLigne,
  peutIndenter,
  repartir,
  retirer,
  retirerCochees,
  scinder,
  toutDecocher,
} from '../liste.js';
import { CroixIcon, NiveauIcon, PoigneeIcon } from '../NotesIcon.jsx';
import { T } from '../textes.js';
import { useGlisserLigne } from '../useGlisserLigne.js';

/** `field-sizing` suffit là où il existe ; ailleurs, la hauteur se mesure. */
const HAUTEUR_AUTOMATIQUE = globalThis.CSS?.supports?.('field-sizing', 'content') ?? false;

/** Garde la saisie — et le clavier du téléphone — quand on touche un bouton de la ligne. */
const garderLaSaisie = (evenement) => evenement.preventDefault();

function Case({ ligne, onCocher }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={ligne.checked}
      aria-label={T.liste.cocher(ligne.text)}
      disabled={ligne.text.trim() === ''}
      onMouseDown={garderLaSaisie}
      onClick={() => onCocher(ligne.id, !ligne.checked)}
      className="grid h-11 w-10 shrink-0 place-items-center disabled:opacity-40"
    >
      <span
        className={[
          'grid size-5 place-items-center rounded-md border-2 transition',
          ligne.checked ? 'border-brand-600 bg-brand-600 text-sur-marque' : 'border-sand-300',
        ].join(' ')}
        aria-hidden="true"
      >
        {ligne.checked && <CheckIcon className="size-3.5" strokeWidth={3} />}
      </span>
    </button>
  );
}

function BoutonLigne({ libelle, onClick, children }) {
  return (
    <button
      type="button"
      aria-label={libelle}
      title={libelle}
      onMouseDown={garderLaSaisie}
      onClick={onClick}
      className="grid h-11 w-9 shrink-0 place-items-center rounded-lg text-sand-500 active:bg-sand-100"
    >
      {children}
    </button>
  );
}

/**
 * Une ligne à faire.
 *
 * Les boutons de niveau et de retrait ne paraissent que sur la ligne en cours
 * de saisie : répétés partout, ils prendraient au texte le quart de l'écran
 * d'un téléphone.
 */
function Ligne({ ligne, ordre, niveau, saisie, indentable, actions, onSaisir }) {
  const champ = useRef(null);
  const [active, setActive] = useState(false);

  useLayoutEffect(() => {
    if (HAUTEUR_AUTOMATIQUE) return;
    champ.current.style.height = 'auto';
    champ.current.style.height = `${champ.current.scrollHeight}px`;
  }, [ligne.text, active, niveau]);

  function surTouche(evenement) {
    const { key, altKey, shiftKey, currentTarget } = evenement;
    const position = currentTarget.selectionStart;
    const auDebut = position === 0 && currentTarget.selectionEnd === 0;

    if (key === 'Tab' && (shiftKey ? ligne.level === 1 : ligne.level === 0 && indentable)) {
      // Sans effet possible, Tab garde son rôle : passer au bouton suivant.
      evenement.preventDefault();
      actions.changerNiveau(ligne, position);
    } else if (altKey && (key === 'ArrowUp' || key === 'ArrowDown')) {
      evenement.preventDefault();
      actions.decaler(ligne.id, key === 'ArrowUp' ? -1 : 1, position);
    } else if (key === 'Backspace' && auDebut) {
      if (actions.fusionner(ligne.id)) evenement.preventDefault();
    }
  }

  return (
    <li
      data-ligne={ligne.id}
      style={{ order: ordre }}
      onFocus={() => setActive(true)}
      onBlur={(e) => {
        // Passer du texte aux boutons de la ligne n'est pas la quitter.
        if (!e.currentTarget.contains(e.relatedTarget)) setActive(false);
      }}
      className={[
        'flex items-start rounded-lg transition-[margin,background-color]',
        niveau === 1 ? 'ml-8' : '',
        saisie ? 'bg-surface shadow-md' : '',
      ].join(' ')}
    >
      {/* Hors du parcours au clavier : Alt + flèches y fait la même chose. */}
      <button
        type="button"
        tabIndex={-1}
        aria-label={T.liste.deplacer(ligne.text)}
        onPointerDown={(e) => onSaisir(e, ligne)}
        onContextMenu={(e) => e.preventDefault()}
        className="grid h-11 w-7 shrink-0 cursor-grab touch-none place-items-center text-sand-400"
      >
        <PoigneeIcon className="size-5" />
      </button>

      <Case ligne={ligne} onCocher={actions.cocher} />

      <textarea
        ref={champ}
        rows={1}
        value={ligne.text}
        onChange={(e) => actions.taper(ligne.id, e.target.value)}
        onKeyDown={surTouche}
        placeholder={ligne.level === 1 ? T.liste.sousElement : T.liste.element}
        aria-label={ligne.level === 1 ? T.liste.sousElement : T.liste.element}
        aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown Tab Shift+Tab"
        className={[
          'field-sizing-content min-w-0 flex-1 resize-none overflow-hidden bg-transparent py-2.5 leading-6 outline-none placeholder:text-sand-400',
          ligne.checked ? 'text-sand-400 line-through' : 'text-sand-800',
        ].join(' ')}
      />

      {active && (ligne.level === 1 || indentable) && (
        <BoutonLigne
          libelle={ligne.level === 1 ? T.liste.enElement : T.liste.enSousElement}
          onClick={() => actions.changerNiveau(ligne, champ.current.selectionStart)}
        >
          <NiveauIcon className="size-5" versLaGauche={ligne.level === 1} />
        </BoutonLigne>
      )}
      {active && (
        <BoutonLigne
          libelle={T.liste.retirer(ligne.text)}
          onClick={() => actions.retirer(ligne.id)}
        >
          <CroixIcon className="size-5" />
        </BoutonLigne>
      )}
    </li>
  );
}

/**
 * Le corps d'une note en liste : des lignes à cocher, sur deux niveaux.
 *
 * @param {object} p
 * @param {Array} p.lignes
 * @param {(changement: (lignes: Array) => Array, options?: object) => void} p.onModifier
 * @param {object} p.ref  `ref.current.focus()` met la saisie sur la première ligne
 */
export function ListeEditor({ lignes, onModifier, ref }) {
  const conteneur = useRef(null);
  const [terminesVisibles, setTerminesVisibles] = useState(true);
  const [confirmation, setConfirmation] = useState(false);

  const { ouvertes, terminees } = repartir(lignes);
  const nbCochees = lignes.filter((l) => l.checked).length;

  /*
   * Où placer le curseur une fois la liste redessinée : la ligne visée
   * n'existe pas encore au moment où l'on tape « Entrée ».
   */
  const curseur = useRef(null);
  useLayoutEffect(() => {
    if (!curseur.current) return;
    const { id, position } = curseur.current;
    curseur.current = null;
    const champ = conteneur.current.querySelector(`[data-ligne="${id}"] textarea`);
    champ?.focus();
    champ?.setSelectionRange(position, position);
  });

  useImperativeHandle(ref, () => ({
    focus: () => conteneur.current?.querySelector('textarea')?.focus(),
  }));

  const { glisse, saisir } = useGlisserLigne({
    conteneur,
    lignes: ouvertes,
    onDeposer: (id, apres, niveau) => onModifier((l) => deplacer(l, id, apres, niveau)),
  });

  const actions = {
    cocher: (id, checked) => onModifier((l) => cocher(l, id, checked), { aussitot: true }),

    taper(id, valeur) {
      if (!valeur.includes('\n')) {
        onModifier((l) => l.map((ligne) => (ligne.id === id ? { ...ligne, text: valeur } : ligne)));
        return;
      }
      const { lignes: suivantes, focus } = scinder(lignes, id, valeur);
      curseur.current = focus;
      onModifier(() => suivantes);
    },

    fusionner(id) {
      const resultat = fusionner(lignes, id);
      if (!resultat) return false;
      curseur.current = resultat.focus;
      onModifier(() => resultat.lignes);
      return true;
    },

    changerNiveau(ligne, position) {
      curseur.current = { id: ligne.id, position };
      onModifier((l) => (ligne.level === 1 ? desindenter(l, ligne.id) : indenter(l, ligne.id)));
    },

    decaler(id, sens, position) {
      const suivantes = decaler(lignes, id, sens);
      if (suivantes === lignes) return;
      curseur.current = { id, position };
      onModifier(() => suivantes);
    },

    retirer(id) {
      const rang = ouvertes.findIndex((l) => l.id === id);
      const voisine = ouvertes[rang - 1] ?? ouvertes[rang + 1];
      if (voisine) curseur.current = { id: voisine.id, position: voisine.text.length };
      onModifier((l) => retirer(l, id));
    },
  };

  function ajouter() {
    // Une ligne vide attend déjà : on y retourne, plutôt que d'en empiler une autre.
    const derniere = ouvertes.at(-1);
    if (derniere?.text.trim() === '') {
      conteneur.current.querySelector(`[data-ligne="${derniere.id}"] textarea`)?.focus();
      return;
    }
    const ligne = nouvelleLigne();
    curseur.current = { id: ligne.id, position: 0 };
    onModifier((l) => [...l, ligne]);
  }

  // Pendant un glisser, les lignes gardent leur place dans le document et
  // prennent à l'écran celle qu'elles auraient si on lâchait maintenant.
  const visees = new Map((glisse?.lignes ?? ouvertes).map((l, ordre) => [l.id, { ...l, ordre }]));

  return (
    <div className="mt-2 flex-1">
      <ul ref={conteneur} className="flex flex-col">
        {ouvertes.map((ligne) => (
          <Ligne
            key={ligne.id}
            ligne={ligne}
            ordre={visees.get(ligne.id)?.ordre}
            niveau={visees.get(ligne.id)?.level ?? ligne.level}
            saisie={glisse?.id === ligne.id}
            indentable={peutIndenter(lignes, ligne.id)}
            actions={actions}
            onSaisir={saisir}
          />
        ))}
      </ul>

      <button
        type="button"
        onClick={ajouter}
        className="flex min-h-11 w-full items-center gap-2.5 pl-9.5 text-left text-sand-500"
      >
        <PlusIcon className="size-5" />
        {T.liste.ajouter}
      </button>

      {nbCochees > 0 && (
        <section className="mt-3 border-t border-sand-200 pt-2">
          {terminees.length > 0 && (
            <>
              <button
                type="button"
                onClick={() => setTerminesVisibles((v) => !v)}
                aria-expanded={terminesVisibles}
                className="flex min-h-11 w-full items-center gap-2 text-sm font-medium text-sand-600"
              >
                <ChevronDownIcon
                  className={`size-4 transition-transform ${terminesVisibles ? '' : '-rotate-90'}`}
                />
                {T.liste.termines(terminees.length)}
              </button>

              {terminesVisibles && (
                <ul>
                  {terminees.map((ligne) => (
                    <li
                      key={ligne.id}
                      className={`flex items-start pl-7 ${ligne.level === 1 ? 'ml-8' : ''}`}
                    >
                      <Case ligne={ligne} onCocher={actions.cocher} />
                      <span className="min-w-0 flex-1 py-2.5 leading-6 break-words text-sand-400 line-through">
                        {ligne.text}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}

          <div className="mt-2 flex flex-wrap items-center gap-2">
            {confirmation ? (
              <>
                <Button
                  size="sm"
                  variant="danger"
                  onClick={() => {
                    onModifier(retirerCochees);
                    setConfirmation(false);
                  }}
                >
                  {T.liste.confirmerRetrait(nbCochees)}
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setConfirmation(false)}>
                  {SOCLE.commun.annuler}
                </Button>
              </>
            ) : (
              <>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => onModifier(toutDecocher, { aussitot: true })}
                >
                  {T.liste.toutDecocher}
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setConfirmation(true)}>
                  {T.liste.retirerCoches}
                </Button>
              </>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
