/**
 * Couleurs et symboles proposés pour une liste de tâches.
 *
 * L'API ne connaît que des noms de teintes : les classes sont ici, écrites en
 * entier — Tailwind ne génère que celles qu'il trouve telles quelles dans le
 * code — et le mode sombre suit sans que personne n'ait à y penser.
 */

const TEINTES = {
  brand: { fond: 'bg-brand-600', signe: 'text-sur-marque', texte: 'text-accent', anneau: 'ring-brand-600' },
  sky: { fond: 'bg-sky-500', signe: 'text-white', texte: 'text-sky-800', anneau: 'ring-sky-500' },
  violet: { fond: 'bg-violet-500', signe: 'text-white', texte: 'text-violet-800', anneau: 'ring-violet-500' },
  peche: { fond: 'bg-peche-500', signe: 'text-white', texte: 'text-peche-800', anneau: 'ring-peche-500' },
  teal: { fond: 'bg-teal-500', signe: 'text-white', texte: 'text-teal-800', anneau: 'ring-teal-500' },
  amber: { fond: 'bg-amber-500', signe: 'text-white', texte: 'text-amber-800', anneau: 'ring-amber-500' },
};

/** Sans liste, ou d'une teinte que cette version ne connaît pas. */
const NEUTRE = { fond: 'bg-sand-400', signe: 'text-fond', texte: 'text-sand-600', anneau: 'ring-sand-400' };

export const COULEURS = Object.keys(TEINTES);

export function teinteListe(liste) {
  return TEINTES[liste?.color] ?? NEUTRE;
}

export const EMOJIS = ['🏠', '🎒', '🌱', '🛠️', '🚗', '🐾', '💊', '📄', '🎁', '🎉', '✈️', '👶', '🍽️'];
