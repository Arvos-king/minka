import { useCallback, useEffect, useRef, useState } from 'react';

import { ArrowLeftIcon, TrashIcon } from '../../../components/icons.jsx';
import { Button } from '../../../components/ui/Button.jsx';
import { T as SOCLE } from '../../../textes.js';
import { envoyer, texteAEnvoyer } from '../envoi.js';
import { lignesEnTexte, texteEnLignes } from '../liste.js';
import { CadenasIcon, EnvoyerIcon, ListeIcon, PinIcon, TexteIcon } from '../NotesIcon.jsx';
import { T } from '../textes.js';
import { useEdition } from '../useEdition.js';
import { Etiquettes } from './Etiquettes.jsx';
import { Liens } from './Liens.jsx';
import { ListeEditor } from './ListeEditor.jsx';

/**
 * Édition d'une note, en plein écran — un texte, ou une liste à cocher.
 *
 * Pas de bouton « Enregistrer » : le texte part tout seul après une pause dans
 * la frappe, et un indicateur discret dit où en est l'envoi. C'est l'idiome du
 * reste de l'application, où rien n'attend jamais une confirmation.
 *
 * Le cas délicat est l'écriture à deux. Le serveur refuse d'écraser un texte
 * modifié entre-temps, et l'éditeur pose alors la question plutôt que de
 * trancher : perdre trois lignes sans le savoir serait pire que de devoir
 * choisir.
 *
 * @param {object} p
 * @param {object} p.note  une note, ou `{ kind, labels }` pour une note neuve
 * @param {string[]} p.etiquettesConnues  celles déjà en usage, à proposer
 */
export function NoteEditor({
  note,
  etiquettesConnues,
  onEnregistree,
  onEpingler,
  onSupprimer,
  onClose,
}) {
  const {
    contenu,
    id,
    etat,
    messageErreur,
    modifier,
    enregistrer,
    reprendreLAutre,
    garderLaMienne,
  } = useEdition(note, onEnregistree);
  const { title, body, lines } = contenu;
  const enListe = contenu.kind === 'list';
  const privee = contenu.private;
  // Seul l'auteur tient le cadenas : l'autre retirerait sinon la note à qui l'a écrite.
  const cadenas = !note.id || note.mine;

  const [pinned, setPinned] = useState(note.pinned ?? false);

  // Ce que l'envoi a donné, quand l'écran ne le montre pas de lui-même.
  const [retour, setRetour] = useState(null);

  useEffect(() => {
    if (retour === null) return undefined;
    const minuteur = setTimeout(() => setRetour(null), 4000);
    return () => clearTimeout(minuteur);
  }, [retour]);

  const champCorps = useRef(null);
  const champTitre = useRef(null);

  useEffect(() => {
    // Une note vierge s'ouvre sur le titre ; un texte existant sur son corps,
    // qu'on vient presque toujours compléter. Une liste existante, sur rien :
    // on vient la cocher, et le clavier en cacherait la moitié.
    if (!note.id) champTitre.current?.focus();
    else if (note.kind === 'text') champCorps.current?.focus();
  }, [note.id, note.kind]);

  const fermer = useCallback(async () => {
    // Ce qui n'est pas encore parti part maintenant : fermer ne doit jamais
    // perdre les derniers mots tapés. S'ils ne passent pas, on reste — le
    // bandeau d'erreur offre de partir quand même.
    if (etat === 'conflit' || (await enregistrer())) onClose();
  }, [enregistrer, etat, onClose]);

  useEffect(() => {
    const surTouche = (evenement) => {
      if (evenement.key === 'Escape') fermer();
    };
    window.addEventListener('keydown', surTouche);
    return () => window.removeEventListener('keydown', surTouche);
  }, [fermer]);

  /** À la corbeille, derniers mots compris : ils doivent s'y retrouver. */
  async function supprimer() {
    if (etat !== 'conflit' && !(await enregistrer())) return;
    await onSupprimer(id);
    onClose();
  }

  /** Sans attendre l'enregistrement : le téléphone n'ouvre son menu que sur le geste. */
  async function envoyerAilleurs() {
    const resultat = await envoyer(texteAEnvoyer(contenu));
    if (resultat === 'copie') setRetour(T.editeur.copiee);
    if (resultat === 'echec') setRetour(T.editeur.envoiImpossible);
  }

  function basculerEpingle() {
    setPinned((precedent) => !precedent);
    onEpingler({ id, pinned });
  }

  /** Texte ou liste : le contenu passe de l'un à l'autre, cases comprises. */
  function changerDeForme() {
    modifier((c) =>
      c.kind === 'list'
        ? { ...c, kind: 'text', body: lignesEnTexte(c.lines) }
        : { ...c, kind: 'list', lines: texteEnLignes(c.body) },
    );
  }

  const INDICATEURS = {
    attente: T.editeur.enAttente,
    envoi: T.editeur.envoi,
    enregistre: T.editeur.enregistre,
  };

  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-fond" role="dialog" aria-modal="true" aria-label={T.editeur.note}>
      <header className="pt-safe shrink-0 bg-entete text-white shadow-sm">
        <div className="mx-auto flex h-14 max-w-2xl items-center gap-1 px-2">
          <button
            type="button"
            onClick={fermer}
            aria-label={T.editeur.fermer}
            className="grid size-11 place-items-center rounded-full transition-colors hover:bg-white/10 focus-visible:outline-white active:bg-white/20"
          >
            <ArrowLeftIcon className="size-5" />
          </button>

          <p className="flex-1 truncate text-sm text-white" role="status">
            {INDICATEURS[etat] ?? ''}
          </p>

          {cadenas && (
            <button
              type="button"
              onClick={() => modifier((c) => ({ ...c, private: !c.private }), { aussitot: true })}
              aria-pressed={privee}
              aria-label={privee ? T.editeur.partager : T.editeur.rendrePrivee}
              title={privee ? T.editeur.partager : T.editeur.rendrePrivee}
              className="grid size-11 place-items-center rounded-full transition-colors hover:bg-white/10 focus-visible:outline-white active:bg-white/20"
            >
              <CadenasIcon className="size-5" ouvert={!privee} />
            </button>
          )}

          <button
            type="button"
            onClick={changerDeForme}
            aria-label={enListe ? T.editeur.enTexte : T.editeur.enListe}
            title={enListe ? T.editeur.enTexte : T.editeur.enListe}
            className="grid size-11 place-items-center rounded-full transition-colors hover:bg-white/10 focus-visible:outline-white active:bg-white/20"
          >
            {enListe ? <TexteIcon className="size-5" /> : <ListeIcon className="size-5" />}
          </button>

          {id !== null && (
            <button
              type="button"
              onClick={basculerEpingle}
              aria-pressed={pinned}
              aria-label={pinned ? T.editeur.detacher : T.editeur.epingler}
              className="grid size-11 place-items-center rounded-full transition-colors hover:bg-white/10 focus-visible:outline-white active:bg-white/20"
            >
              <PinIcon className="size-5" rempli={pinned} />
            </button>
          )}
        </div>
      </header>

      {etat === 'conflit' && (
        <div role="alert" className="bg-amber-100 px-4 py-3 text-amber-900">
          <p className="mx-auto max-w-2xl text-sm font-medium">{T.editeur.conflit}</p>
          <div className="mx-auto mt-2 flex max-w-2xl flex-wrap gap-2">
            <Button size="sm" variant="secondary" onClick={reprendreLAutre}>
              {T.editeur.voirLeurVersion}
            </Button>
            <Button size="sm" onClick={garderLaMienne}>
              {T.editeur.garderLaMienne}
            </Button>
          </div>
        </div>
      )}

      {etat === 'erreur' && messageErreur && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-center gap-x-3 bg-red-50 px-4 py-2 text-sm text-danger"
        >
          <p>{messageErreur}</p>
          <button type="button" onClick={onClose} className="font-medium underline">
            {T.editeur.fermerSansEnregistrer}
          </button>
        </div>
      )}

      <div
        data-defilement
        className="mx-auto flex w-full max-w-2xl flex-1 flex-col overflow-y-auto px-4 pt-4"
      >
        {privee && (
          <p className="mb-2 flex shrink-0 items-center gap-1.5 text-sm text-sand-500">
            <CadenasIcon className="size-4" />
            {T.privee}
          </p>
        )}

        <input
          ref={champTitre}
          value={title}
          onChange={(e) => {
            const { value } = e.target;
            modifier((c) => ({ ...c, title: value }));
          }}
          onKeyDown={(e) => {
            // `isComposing` : Entrée valide alors un mot proposé par le clavier.
            if (e.key !== 'Enter' || e.nativeEvent.isComposing) return;
            e.preventDefault();
            champCorps.current?.focus();
          }}
          placeholder={T.editeur.titrePlaceholder}
          aria-label={T.editeur.titre}
          maxLength={120}
          className="w-full shrink-0 bg-transparent text-lg font-medium text-sand-900 outline-none placeholder:font-normal placeholder:text-sand-400"
        />

        {enListe ? (
          <ListeEditor
            ref={champCorps}
            lignes={lines}
            onModifier={(changement, options) =>
              modifier((c) => ({ ...c, lines: changement(c.lines) }), options)
            }
          />
        ) : (
          <textarea
            ref={champCorps}
            value={body}
            onChange={(e) => {
              const { value } = e.target;
              modifier((c) => ({ ...c, body: value }));
            }}
            placeholder={T.editeur.corpsPlaceholder}
            aria-label={T.editeur.corps}
            maxLength={20000}
            className="mt-3 min-h-64 w-full flex-1 resize-none bg-transparent leading-relaxed text-sand-800 outline-none placeholder:text-sand-400"
          />
        )}

        <Liens contenu={contenu} />

        <Etiquettes
          etiquettes={contenu.labels}
          connues={etiquettesConnues}
          onModifier={(changement) =>
            modifier((c) => ({ ...c, labels: changement(c.labels) }), { aussitot: true })
          }
        />

        {id !== null && (
          <div className="pb-safe flex shrink-0 flex-wrap items-center gap-2 py-4">
            <Button size="sm" variant="secondary" onClick={envoyerAilleurs}>
              <EnvoyerIcon className="size-4" />
              {T.editeur.envoyer}
            </Button>
            {/* Sans confirmation : la note part à la corbeille, et l'écran des
                notes propose aussitôt d'annuler. */}
            <Button size="sm" variant="ghost" onClick={supprimer} className="text-danger">
              <TrashIcon className="size-4" />
              {SOCLE.commun.supprimer}
            </Button>
            <p role="status" className="text-sm text-sand-600">
              {retour}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
