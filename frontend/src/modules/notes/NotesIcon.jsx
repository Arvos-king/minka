/** Feuillet écrit : le module des notes. Même trait que les icônes du socle. */
export function NotesIcon(props) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <path d="M5 4.5A1.5 1.5 0 0 1 6.5 3h11A1.5 1.5 0 0 1 19 4.5v15a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 19.5Z" />
      <path d="M8.5 8h7M8.5 12h7M8.5 16h3.5" />
    </svg>
  );
}

/** Punaise : une note qu'on garde en tête de liste. */
export function PinIcon({ rempli = false, ...props }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill={rempli ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <path d="M9 3h6l-1 6 3 3v2H7v-2l3-3-1-6Z" />
      <path d="M12 14v7" fill="none" />
    </svg>
  );
}

const base = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.75,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': 'true',
};

/** Deux cases, dont une cochée : une note en liste. */
export function ListeIcon(props) {
  return (
    <svg {...base} {...props}>
      <path d="m3.5 7 1.75 1.75L8.5 5.5M12.5 7h8M12.5 17h8" />
      <rect x="3.5" y="14.5" width="5" height="5" rx="1.2" />
    </svg>
  );
}

/** Des lignes pleines : une note en texte. */
export function TexteIcon(props) {
  return (
    <svg {...base} {...props}>
      <path d="M4 6.5h16M4 12h16M4 17.5h10" />
    </svg>
  );
}

export function CroixIcon(props) {
  return (
    <svg {...base} {...props}>
      <path d="m7 7 10 10M17 7 7 17" />
    </svg>
  );
}

/** Fermé : visible de son seul auteur. Ouvert : de tout le foyer. */
export function CadenasIcon({ ouvert = false, ...props }) {
  return (
    <svg {...base} {...props}>
      <rect x="5" y="11" width="14" height="9.5" rx="1.75" />
      <path d={ouvert ? 'M8 11V7.5a4 4 0 0 1 7.6-1.75' : 'M8 11V7.5a4 4 0 0 1 8 0V11'} />
    </svg>
  );
}

export function TelephoneIcon(props) {
  return (
    <svg {...base} {...props}>
      <path d="M6 3.5h2.8l1.7 4.3-2.1 1.5a11.5 11.5 0 0 0 6.3 6.3l1.5-2.1 4.3 1.7V18a2.5 2.5 0 0 1-2.5 2.5A14.5 14.5 0 0 1 3.5 6 2.5 2.5 0 0 1 6 3.5Z" />
    </svg>
  );
}

export function CourrielIcon(props) {
  return (
    <svg {...base} {...props}>
      <rect x="3.5" y="5.5" width="17" height="13" rx="1.75" />
      <path d="m4.5 7.5 7.5 6 7.5-6" />
    </svg>
  );
}

/** Ce qui s'ouvre ailleurs : un site. */
export function SiteIcon(props) {
  return (
    <svg {...base} {...props}>
      <path d="M13.5 4.5h6v6M19.5 4.5l-9 9M10 6H6a1.5 1.5 0 0 0-1.5 1.5V18A1.5 1.5 0 0 0 6 19.5h10.5A1.5 1.5 0 0 0 18 18v-4" />
    </svg>
  );
}

/** Une feuille qui part : la note s'envoie vers une autre application. */
export function EnvoyerIcon(props) {
  return (
    <svg {...base} {...props}>
      <path d="M20.5 3.5 10 14M20.5 3.5 14 20.5l-4-6.5-6.5-4Z" />
    </svg>
  );
}

/** Une ligne qu'on pousse sous l'autre, ou qu'on en ressort. */
export function NiveauIcon({ versLaGauche = false, ...props }) {
  return (
    <svg {...base} {...props}>
      <path d="M4 5.5h16M12 12h8M4 18.5h16" />
      <path d={versLaGauche ? 'm7 9.5-2.5 2.5L7 14.5' : 'm4.5 9.5 2.5 2.5-2.5 2.5'} />
    </svg>
  );
}

/**
 * Six points : ce qui se saisit pour être déplacé. Le planning des menus a la
 * sienne ; les modules ne se partagent rien, et six cercles ne méritent pas
 * une place au socle.
 */
export function PoigneeIcon(props) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" {...props}>
      {[6, 12, 18].flatMap((y) =>
        [9, 15].map((x) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.6" />),
      )}
    </svg>
  );
}
