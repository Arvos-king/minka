import { ChevronRightIcon, PlusIcon } from '../../../components/icons.jsx';
import { aujourdhui } from '../../../lib/dates.js';
import { AgendaIcon, DrapeauIcon, JourIcon, PlateauIcon } from '../icones.jsx';
import { T } from '../textes.js';
import { VUES, compter } from '../vues.js';
import { PastilleListe } from './PastilleListe.jsx';
import { RappelsAppareil } from './RappelsAppareil.jsx';

const TUILES = {
  aujourdhui: { Icone: JourIcon, fond: 'bg-brand-600 text-sur-marque' },
  programmees: { Icone: AgendaIcon, fond: 'bg-peche-500 text-white' },
  toutes: { Icone: PlateauIcon, fond: 'bg-sky-500 text-white' },
  importantes: { Icone: DrapeauIcon, fond: 'bg-amber-500 text-white' },
};

/** L'accueil des tâches : quatre vues d'ensemble, les listes, puis les rappels. */
export function AccueilTaches({ tasks, lists, rappels, onOuvrir, onNouvelleListe }) {
  const jour = aujourdhui();

  // « Sans liste » ne se montre que s'il y a quelque chose dedans, fait ou non.
  const orphelines = tasks.some((task) => (task.listId ?? null) === null);
  const rangees = [...lists, ...(orphelines ? [{ id: null, name: T.listes.aucune }] : [])];

  return (
    <>
      <ul className="grid grid-cols-2 gap-3">
        {VUES.map((type) => {
          const { Icone, fond } = TUILES[type];
          const nombre = compter(tasks, { type }, jour);
          return (
            <li key={type}>
              <button
                type="button"
                onClick={() => onOuvrir({ type })}
                aria-label={T.vues.ouvrir(T.vues[type], nombre)}
                className="w-full rounded-2xl bg-surface p-3 text-left shadow-sm ring-1 ring-sand-200 transition active:bg-sand-50"
              >
                <span className="flex items-center justify-between">
                  <span className={`grid size-10 place-items-center rounded-full ${fond}`}>
                    <Icone
                      className="size-5.5"
                      {...(type === 'aujourdhui' ? { jour: Number(jour.slice(8)) } : {})}
                    />
                  </span>
                  <span className="pr-1 text-3xl font-semibold text-sand-900">{nombre}</span>
                </span>
                <span className="mt-2 block truncate font-medium text-sand-600">{T.vues[type]}</span>
              </button>
            </li>
          );
        })}
      </ul>

      <h2 className="mt-8 mb-2 font-titre text-xl font-medium text-sand-900">{T.listes.titre}</h2>

      <ul className="divide-y divide-sand-200 overflow-hidden rounded-2xl bg-surface ring-1 ring-sand-200">
        {rangees.map((liste) => {
          const cible = { type: 'liste', id: liste.id };
          const nombre = compter(tasks, cible, jour);
          return (
            <li key={liste.id ?? 'aucune'}>
              <button
                type="button"
                onClick={() => onOuvrir(cible)}
                aria-label={T.vues.ouvrir(liste.name, nombre)}
                className="flex min-h-14 w-full items-center gap-3 px-3 text-left active:bg-sand-50"
              >
                <PastilleListe liste={liste} />
                <span className="min-w-0 flex-1 truncate text-sand-900">{liste.name}</span>
                <span className="text-sand-500">{nombre}</span>
                <ChevronRightIcon className="size-4 text-sand-400" />
              </button>
            </li>
          );
        })}

        <li>
          <button
            type="button"
            onClick={onNouvelleListe}
            className="flex min-h-14 w-full items-center gap-3 px-3 text-left font-medium text-accent active:bg-sand-50"
          >
            <span className="grid size-9 place-items-center" aria-hidden="true">
              <PlusIcon className="size-5" />
            </span>
            {T.listes.nouvelle}
          </button>
        </li>
      </ul>

      <RappelsAppareil {...rappels} />
    </>
  );
}
