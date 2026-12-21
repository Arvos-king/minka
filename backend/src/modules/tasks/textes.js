import { textes } from '../../lib/langue.js';

export const TEXTES = {
  fr: {
    introuvable: "Cette tâche n'existe plus.",
    listeIntrouvable: "Cette liste n'existe plus.",
    sousTacheIntrouvable: "Cette sous-tâche n'existe plus.",
    echeanceRequise: 'Une tâche qui se répète a besoin d’une échéance.',

    reglages: {
      aMoitie: (manquante) =>
        `rappels à moitié configurés : ${manquante} manque (voir .env.example).`,
      cleInvalide:
        'PUSH_PRIVATE_KEY doit être une clé de 32 octets en base64 (openssl rand -base64 32).',
      contactInvalide: (brut) =>
        `PUSH_CONTACT doit être une adresse https:// ou mailto: (reçu : "${brut}").`,
    },

    rappels: {
      actifs: '[rappels] actifs, un passage par minute.',
      eteints: '[rappels] éteints : PUSH_PRIVATE_KEY et PUSH_CONTACT sont vides.',
      nonConfigures: 'Les rappels ne sont pas activés sur ce serveur.',
      passage: '[rappels] passage interrompu :',
      echec: (service) => `[rappels] envoi refusé par ${service} :`,
      prevue: (heure) => `Prévue à ${heure}`,
      bienvenue: 'Les rappels sont activés',
      bienvenueCorps: 'Ils arriveront sur cet appareil.',
      essaiRate: "La notification d'essai n'est pas partie. Réessaie dans un instant.",
    },

    schemas: {
      intituleRequis: "L'intitulé est requis.",
      intituleTropLong: "L'intitulé est trop long.",
      rythmeInconnu: 'Rythme de répétition inconnu.',
      noteTropLongue: 'La note est trop longue.',
      tropDeSousTaches: 'Trop de sous-tâches (50 au maximum).',
      nomRequis: 'Le nom de la liste est requis.',
      nomTropLong: 'Le nom de la liste est trop long.',
      couleurInconnue: 'Couleur inconnue.',
      appareilInvalide: 'Cet appareil ne peut pas recevoir de rappels.',
      echeanceDeDepart: 'Une tâche qui se répète a besoin d’une échéance de départ.',
    },
  },

  en: {
    introuvable: 'This task no longer exists.',
    listeIntrouvable: 'This list no longer exists.',
    sousTacheIntrouvable: 'This subtask no longer exists.',
    echeanceRequise: 'A repeating task needs a due date.',

    reglages: {
      aMoitie: (manquante) => `reminders half configured: ${manquante} is missing (see .env.example).`,
      cleInvalide: 'PUSH_PRIVATE_KEY must be a 32-byte key in base64 (openssl rand -base64 32).',
      contactInvalide: (brut) =>
        `PUSH_CONTACT must be an https:// or mailto: address (got "${brut}").`,
    },

    rappels: {
      actifs: '[reminders] on, checked every minute.',
      eteints: '[reminders] off: PUSH_PRIVATE_KEY and PUSH_CONTACT are empty.',
      nonConfigures: 'Reminders are not enabled on this server.',
      passage: '[reminders] check interrupted:',
      echec: (service) => `[reminders] refused by ${service}:`,
      prevue: (heure) => `Due at ${heure}`,
      bienvenue: 'Reminders are on',
      bienvenueCorps: 'They will arrive on this device.',
      essaiRate: 'The test notification could not be sent. Try again in a moment.',
    },

    schemas: {
      intituleRequis: 'The title is required.',
      intituleTropLong: 'The title is too long.',
      rythmeInconnu: 'Unknown repeat interval.',
      noteTropLongue: 'The note is too long.',
      tropDeSousTaches: 'Too many subtasks (50 at most).',
      nomRequis: 'The list name is required.',
      nomTropLong: 'The list name is too long.',
      couleurInconnue: 'Unknown colour.',
      appareilInvalide: 'This device cannot receive reminders.',
      echeanceDeDepart: 'A repeating task needs a starting due date.',
    },
  },
};

export const T = textes(TEXTES);
