/** Signes propres à l'écran des tâches, au trait commun de l'application. */

const base = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.75,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': 'true',
};

/** Une page d'agenda portant le jour du mois. */
export function JourIcon({ jour, ...props }) {
  return (
    <svg {...base} {...props}>
      <rect x="3" y="4" width="18" height="17" rx="3" />
      <path d="M3 8.5h18" />
      <text
        x="12"
        y="18"
        textAnchor="middle"
        fontSize="8.5"
        fontWeight="700"
        fill="currentColor"
        stroke="none"
      >
        {jour}
      </text>
    </svg>
  );
}

export function AgendaIcon(props) {
  return (
    <svg {...base} {...props}>
      <rect x="3" y="5" width="18" height="16" rx="3" />
      <path d="M3 10h18M8 3v4m8-4v4" />
    </svg>
  );
}

export function PlateauIcon(props) {
  return (
    <svg {...base} {...props}>
      <path d="M3 13h5l1.5 3h5L16 13h5" />
      <path d="M5.5 5h13L21 13v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-5Z" />
    </svg>
  );
}

export function DrapeauIcon({ plein = false, ...props }) {
  return (
    <svg {...base} {...props}>
      <path d="M5 21V4" />
      <path d="M5 4c5-3 8 3 14 0v10c-6 3-9-3-14 0" fill={plein ? 'currentColor' : 'none'} />
    </svg>
  );
}

export function ListeIcon(props) {
  return (
    <svg {...base} {...props}>
      <path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01" strokeWidth={2.25} />
    </svg>
  );
}

/** Six points : ce qui se saisit pour être déplacé. */
export function PoigneeIcon(props) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" {...props}>
      <circle cx="9" cy="6" r="1.6" />
      <circle cx="15" cy="6" r="1.6" />
      <circle cx="9" cy="12" r="1.6" />
      <circle cx="15" cy="12" r="1.6" />
      <circle cx="9" cy="18" r="1.6" />
      <circle cx="15" cy="18" r="1.6" />
    </svg>
  );
}

export function ClocheIcon(props) {
  return (
    <svg {...base} {...props}>
      <path d="M6 9a6 6 0 0 1 12 0c0 6 2.5 7.5 2.5 7.5h-17S6 15 6 9Z" />
      <path d="M10 20a2.2 2.2 0 0 0 4 0" />
    </svg>
  );
}

/** Un agenda et une flèche : remettre à plus tard. */
export function ReporterIcon(props) {
  return (
    <svg {...base} {...props}>
      <path d="M21 11V8a3 3 0 0 0-3-3H6a3 3 0 0 0-3 3v10a3 3 0 0 0 3 3h5M3 10h18M8 3v4m8-4v4" />
      <path d="M14 17.5h7m-3-3 3 3-3 3" />
    </svg>
  );
}

export function ChevronGaucheIcon(props) {
  return (
    <svg {...base} {...props}>
      <path d="m15 18-6-6 6-6" />
    </svg>
  );
}
