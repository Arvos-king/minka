import { textes } from '../../lib/langue.js';

export const TEXTES = {
  fr: {
    introuvable: "Cette note n'existe plus.",
    conflit: 'Cette note a été modifiée entre-temps.',
    pasLAuteur: 'Seul son auteur peut rendre une note privée.',
    devenueListe: 'Cette note est maintenant une liste : recharge la page pour la modifier.',

    schemas: {
      titreTropLong: 'Le titre est trop long.',
      noteTropLongue: 'Cette note est trop longue.',
      tropDeLignes: 'Cette liste a trop de lignes : 300 au plus.',
      lignesEnDouble: 'Deux lignes portent le même identifiant.',
      etiquetteTropLongue: 'Une étiquette fait 30 caractères au plus.',
      tropDEtiquettes: 'Trop d’étiquettes : 20 au plus.',
    },
  },

  en: {
    introuvable: 'This note no longer exists.',
    conflit: 'This note was changed in the meantime.',
    pasLAuteur: 'Only its author can make a note private.',
    devenueListe: 'This note is now a list: reload the page to edit it.',

    schemas: {
      titreTropLong: 'The title is too long.',
      noteTropLongue: 'This note is too long.',
      tropDeLignes: 'This list has too many lines: 300 at most.',
      lignesEnDouble: 'Two lines share the same identifier.',
      etiquetteTropLongue: 'A label has 30 characters at most.',
      tropDEtiquettes: 'Too many labels: 20 at most.',
    },
  },
};

export const T = textes(TEXTES);
