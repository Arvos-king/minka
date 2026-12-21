import { textes } from '../../lib/langue.js';

export const TEXTES = {
  fr: {
    introuvable: "Cette tâche n'existe plus.",
    listeIntrouvable: "Cette liste n'existe plus.",
    sousTacheIntrouvable: "Cette sous-tâche n'existe plus.",
    echeanceRequise: 'Une tâche qui se répète a besoin d’une échéance.',

    schemas: {
      intituleRequis: "L'intitulé est requis.",
      intituleTropLong: "L'intitulé est trop long.",
      rythmeInconnu: 'Rythme de répétition inconnu.',
      noteTropLongue: 'La note est trop longue.',
      tropDeSousTaches: 'Trop de sous-tâches (50 au maximum).',
      nomRequis: 'Le nom de la liste est requis.',
      nomTropLong: 'Le nom de la liste est trop long.',
      couleurInconnue: 'Couleur inconnue.',
      echeanceDeDepart: 'Une tâche qui se répète a besoin d’une échéance de départ.',
    },
  },

  en: {
    introuvable: 'This task no longer exists.',
    listeIntrouvable: 'This list no longer exists.',
    sousTacheIntrouvable: 'This subtask no longer exists.',
    echeanceRequise: 'A repeating task needs a due date.',

    schemas: {
      intituleRequis: 'The title is required.',
      intituleTropLong: 'The title is too long.',
      rythmeInconnu: 'Unknown repeat interval.',
      noteTropLongue: 'The note is too long.',
      tropDeSousTaches: 'Too many subtasks (50 at most).',
      nomRequis: 'The list name is required.',
      nomTropLong: 'The list name is too long.',
      couleurInconnue: 'Unknown colour.',
      echeanceDeDepart: 'A repeating task needs a starting due date.',
    },
  },
};

export const T = textes(TEXTES);
