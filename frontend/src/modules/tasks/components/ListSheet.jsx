import { useEffect, useRef, useState } from 'react';

import { Button } from '../../../components/ui/Button.jsx';
import { T as SOCLE } from '../../../textes.js';
import { COULEURS, EMOJIS, teinteListe } from '../listes.js';
import { T } from '../textes.js';
import { PastilleListe } from './PastilleListe.jsx';

/**
 * Création ou réglage d'une liste, dans un panneau glissé depuis le bas.
 *
 * @param {object|null} liste  liste à modifier, ou null pour une création
 */
export function ListSheet({ liste, onSave, onDelete, onClose }) {
  const enEdition = Boolean(liste);

  const [name, setName] = useState(liste?.name ?? '');
  const [color, setColor] = useState(liste?.color ?? 'brand');
  const [emoji, setEmoji] = useState(liste?.emoji ?? null);

  const [enregistrement, setEnregistrement] = useState(false);
  const [confirmation, setConfirmation] = useState(false);
  const [erreur, setErreur] = useState(null);
  const champNom = useRef(null);

  // En réglage, on vient souvent changer la couleur : inutile de faire surgir
  // le clavier par-dessus.
  useEffect(() => {
    if (!enEdition) champNom.current?.focus();
  }, [enEdition]);

  useEffect(() => {
    const surTouche = (evenement) => {
      if (evenement.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', surTouche);
    return () => window.removeEventListener('keydown', surTouche);
  }, [onClose]);

  /** Le panneau se referme de l'extérieur en cas de succès ; sinon il explique. */
  async function executer(action) {
    setErreur(null);
    setEnregistrement(true);
    try {
      await action();
    } catch (apiError) {
      setErreur(apiError.details?.[0]?.message ?? apiError.message);
      setEnregistrement(false);
    }
  }

  function soumettre(evenement) {
    evenement.preventDefault();
    executer(() =>
      onSave({ ...(enEdition ? { id: liste.id } : {}), name: name.trim(), color, emoji }),
    );
  }

  const libelle = enEdition ? T.listes.reglages : T.listes.nouvelle;

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-voile" role="presentation">
      <button
        type="button"
        className="absolute inset-0 cursor-default"
        aria-label={SOCLE.commun.fermer}
        onClick={onClose}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label={libelle}
        className="pb-safe relative max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-t-3xl bg-surface-haute px-4 pt-5"
      >
        <h2 className="font-titre text-xl font-medium text-sand-900">{libelle}</h2>

        <form onSubmit={soumettre} className="mt-4 space-y-4 pb-4">
          <div className="flex items-center gap-3">
            <PastilleListe liste={{ color, emoji }} className="size-12" />
            <input
              ref={champNom}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={T.listes.placeholder}
              aria-label={T.listes.nom}
              required
              maxLength={40}
              className="min-h-12 min-w-0 flex-1 rounded-xl bg-surface px-4 ring-1 ring-sand-300 outline-none placeholder:text-sand-400 focus:ring-2 focus:ring-brand-600"
            />
          </div>

          <div>
            <p className="mb-2 text-sm font-medium text-sand-700">{T.listes.couleur}</p>
            <div className="flex flex-wrap gap-2">
              {COULEURS.map((cle) => {
                const teinte = teinteListe({ color: cle });
                return (
                  <button
                    key={cle}
                    type="button"
                    onClick={() => setColor(cle)}
                    aria-pressed={color === cle}
                    aria-label={T.listes.couleurs[cle]}
                    className={[
                      'size-11 rounded-full',
                      teinte.fond,
                      color === cle
                        ? `ring-2 ring-offset-2 ring-offset-surface-haute ${teinte.anneau}`
                        : '',
                    ].join(' ')}
                  />
                );
              })}
            </div>
          </div>

          <div>
            <p className="mb-2 text-sm font-medium text-sand-700">{T.listes.signe}</p>
            <div className="grid grid-cols-7 gap-1.5">
              {[null, ...EMOJIS].map((signe) => (
                <button
                  key={signe ?? 'aucun'}
                  type="button"
                  onClick={() => setEmoji(signe)}
                  aria-pressed={emoji === signe}
                  aria-label={signe ?? T.listes.sansSigne}
                  className={[
                    'grid h-11 place-items-center rounded-xl text-xl',
                    emoji === signe
                      ? 'bg-brand-100 ring-2 ring-brand-600'
                      : 'bg-surface ring-1 ring-sand-200',
                  ].join(' ')}
                >
                  {signe ?? <span className="text-sand-400">–</span>}
                </button>
              ))}
            </div>
          </div>

          {erreur && (
            <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-danger">
              {erreur}
            </p>
          )}

          <div className="flex gap-2">
            <Button variant="secondary" onClick={onClose} className="flex-1">
              {SOCLE.commun.annuler}
            </Button>
            <Button type="submit" loading={enregistrement} className="flex-1">
              {SOCLE.commun.enregistrer}
            </Button>
          </div>

          {enEdition && !confirmation && (
            <Button
              variant="ghost"
              onClick={() => setConfirmation(true)}
              className="w-full text-danger"
            >
              {T.listes.supprimer}
            </Button>
          )}

          {enEdition && confirmation && (
            <div className="rounded-xl bg-red-50 p-3">
              <p className="text-sm text-danger">{T.listes.suppressionSansPerte}</p>
              <div className="mt-3 flex gap-2">
                <Button
                  size="sm"
                  variant="danger"
                  disabled={enregistrement}
                  onClick={() => executer(() => onDelete(liste.id))}
                >
                  {T.listes.supprimer}
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setConfirmation(false)}>
                  {SOCLE.commun.annuler}
                </Button>
              </div>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
