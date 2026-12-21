import { useMemo } from 'react';

import { liensDe } from '../liens.js';
import { CourrielIcon, SiteIcon, TelephoneIcon } from '../NotesIcon.jsx';
import { T } from '../textes.js';

const ICONES = { telephone: TelephoneIcon, courriel: CourrielIcon, site: SiteIcon };

/**
 * Les numéros, courriels et sites de la note, à ouvrir d'un tap.
 *
 * Rien quand il n'y en a pas : la plupart des notes n'en contiennent aucun.
 */
export function Liens({ contenu }) {
  const { kind, title, body, lines } = contenu;
  const liens = useMemo(
    () => liensDe([title, ...(kind === 'list' ? lines.map((l) => l.text) : body.split('\n'))]),
    [kind, title, body, lines],
  );
  if (liens.length === 0) return null;

  return (
    <ul
      aria-label={T.liens.titre}
      // Plafonnée : un carnet d'adresses ne doit pas chasser le texte de l'écran.
      className="mt-3 flex max-h-40 shrink-0 flex-wrap gap-2 overflow-y-auto p-0.5"
    >
      {liens.map(({ type, href, libelle, contexte }) => {
        const Icone = ICONES[type];
        return (
          <li key={href} className="max-w-full">
            <a
              href={href}
              // Un site s'ouvre à côté, sans apprendre d'où l'on vient.
              {...(type === 'site' && { target: '_blank', rel: 'noopener noreferrer' })}
              className="flex min-h-11 items-center gap-2 rounded-2xl bg-surface px-3 py-1.5 ring-1 ring-sand-300 transition-colors hover:bg-brand-50 active:bg-brand-100"
            >
              <Icone className="size-5 shrink-0 text-brand-700" />
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium text-sand-900">{libelle}</span>
                {contexte !== '' && (
                  <span className="block truncate text-xs text-sand-500">{contexte}</span>
                )}
              </span>
            </a>
          </li>
        );
      })}
    </ul>
  );
}
