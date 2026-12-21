import { Button } from '../../../components/ui/Button.jsx';
import { ClocheIcon } from '../icones.jsx';
import { T } from '../textes.js';

/** Activer les rappels sur ce téléphone, ou dire pourquoi ce n'est pas possible. */
export function RappelsAppareil({ etat, enCours, erreur, activer, desactiver }) {
  if (etat === null) return null;

  return (
    <section className="mt-8 rounded-2xl bg-surface p-4 ring-1 ring-sand-200">
      <div className="flex items-center gap-3">
        <ClocheIcon className="size-6 shrink-0 text-accent" />
        <div className="min-w-0 flex-1">
          <h2 className="font-medium text-sand-900">{T.rappels.titre}</h2>
          <p className="text-sm text-sand-500">{T.rappels.etats[etat]}</p>
        </div>
        {etat === 'inactif' && (
          <Button size="sm" loading={enCours} onClick={activer} className="shrink-0">
            {T.rappels.activer}
          </Button>
        )}
        {etat === 'actif' && (
          <Button
            size="sm"
            variant="ghost"
            loading={enCours}
            onClick={desactiver}
            className="shrink-0"
          >
            {T.rappels.desactiver}
          </Button>
        )}
      </div>
      {erreur && (
        <p role="alert" className="mt-3 text-sm text-danger">
          {erreur}
        </p>
      )}
    </section>
  );
}
