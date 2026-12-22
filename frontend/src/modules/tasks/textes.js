import { textes } from '../../lib/langue.js';

export const TEXTES = {
  fr: {
    module: { label: 'Tâches', description: 'Ce qu’il reste à faire' },

    revient: (titre, date) => `« ${titre} » revient le ${date}.`,
    faite: (titre) => `« ${titre} » est faite.`,
    supprimee: (titre) => `« ${titre} » est supprimée.`,
    reportee: (titre, date) => `« ${titre} » est reportée au ${date}.`,

    ajout: { details: 'Détails' },

    actions: {
      demain: 'Demain',
      unJour: '+ 1 jour',
      drapeau: 'Drapeau',
      sansDrapeau: 'Retirer',
      supprimer: 'Supprimer',
    },

    rangement: {
      reordonner: 'Réordonner',
      aide: 'Glisse une tâche par ses six points pour la déplacer.',
      deplacer: (titre) => `Déplacer ${titre}`,
      terminer: 'Terminé',
      parDate: 'Trier par date',
    },

    rienAFaire: 'Rien à faire',
    aFaire: (n) => `${n} tâche${n > 1 ? 's' : ''} à faire`,
    rienPourCettePersonne: 'Rien pour cette personne',
    vides: {
      aujourdhui: "Rien de prévu aujourd'hui",
      programmees: 'Aucune tâche datée',
      toutes: 'Tout est fait',
      importantes: 'Aucune tâche importante',
      liste: 'Rien à faire dans cette liste',
    },
    aideAjout: 'Touche le bouton en bas à droite pour ajouter une tâche.',
    faites: (n) => `Faites (${n})`,
    faitesAujourdhui: (n) => `Faites aujourd'hui (${n})`,
    supprimerFaites: (n) => (n > 1 ? `Supprimer les ${n} tâches` : 'Supprimer la tâche'),
    viderFaites: 'Vider les tâches faites',
    ajouter: 'Ajouter une tâche',
    cocher: (titre) => `Cocher ${titre}`,
    decocher: (titre) => `Décocher ${titre}`,

    vues: {
      aujourdhui: "Aujourd'hui",
      programmees: 'Programmées',
      toutes: 'Toutes',
      importantes: 'Importantes',
      ouvrir: (nom, n) => `${nom}, ${n} à faire`,
    },

    sections: { retard: 'En retard' },

    rappels: {
      titre: 'Rappels',
      activer: 'Activer',
      desactiver: 'Désactiver',
      echec: "Les rappels n'ont pas pu être activés sur cet appareil.",
      etats: {
        actif: 'Cet appareil te prévient à l’heure des tâches.',
        inactif: 'Être prévenu ici à l’heure des tâches.',
        bloque:
          'Les notifications de Minka sont bloquées : à autoriser dans les réglages du téléphone.',
        installer:
          'Sur iPhone, ajoute d’abord Minka à l’écran d’accueil : Partager, puis « Sur l’écran d’accueil ».',
        impossible: 'Ce navigateur ne peut pas recevoir de rappels à cette adresse.',
      },
    },

    sousTaches: {
      titre: 'Sous-tâches',
      placeholder: 'Une étape',
      ajouter: 'Ajouter une sous-tâche',
      numero: (n) => `Sous-tâche ${n}`,
      retirer: (n) => `Retirer la sous-tâche ${n}`,
      avancement: (faites, total) => `Sous-tâches : ${faites} sur ${total} faites`,
    },

    listes: {
      titre: 'Mes listes',
      retour: 'Listes',
      aucune: 'Sans liste',
      nouvelle: 'Nouvelle liste',
      modifier: 'Modifier',
      reglages: 'Modifier la liste',
      nom: 'Nom de la liste',
      placeholder: 'Maison, École, Jardin…',
      couleur: 'Couleur',
      couleurs: {
        brand: 'Vieux rose',
        sky: 'Bleu-gris',
        violet: 'Lavande',
        peche: 'Pêche',
        teal: 'Sauge',
        amber: 'Ocre',
      },
      signe: 'Symbole',
      sansSigne: 'Sans symbole',
      supprimer: 'Supprimer la liste',
      suppressionSansPerte:
        'Ses tâches ne seront pas supprimées : elles passeront dans « Sans liste ».',
    },

    sansListe: {
      explication: (n) =>
        n > 1 ? `Où ranger ces ${n} tâches, faites comprises ?` : 'Où ranger cette tâche ?',
      avertissement: (n) =>
        n > 1
          ? `Les ${n} tâches sans liste seront supprimées, faites ou non.`
          : 'La tâche sans liste sera supprimée.',
      rangees: (n, liste) =>
        `${n} tâche${n > 1 ? 's rangées' : ' rangée'} dans « ${liste} ».`,
      supprimees: (n) => `${n} tâche${n > 1 ? 's supprimées' : ' supprimée'}.`,
    },

    feuille: {
      modifier: 'Modifier la tâche',
      nouvelle: 'Nouvelle tâche',
      placeholder: 'Que faut-il faire ?',
      intitule: 'Intitulé',
      aFairePour: 'À faire pour',
      echeancePrecise: 'Échéance précise',
      heure: 'Heure',
      sansHeure: 'Sans heure',
      rappelPrevu: 'Un rappel arrivera à cette heure.',
      rappelAilleurs:
        "Les rappels ne sont pas activés sur cet appareil : cela se règle en bas de l'accueil des tâches.",
      seRepete: 'Se répète',
      explicationRythme:
        "Une fois cochée, la tâche reviendra à l'échéance suivante au lieu d'être terminée.",
      liste: 'Dans la liste',
      importante: 'Importante',
      pourQui: 'Pour qui ?',
      supprimer: 'Supprimer la tâche',
      raccourcis: { sansDate: 'Sans date', aujourdhui: "Aujourd'hui", demain: 'Demain', semaine: '1 sem.' },
    },

    echeance: {
      hier: 'Hier',
      enRetard: (n) => `En retard de ${n} j`,
      aujourdhui: "Aujourd'hui",
      demain: 'Demain',
      dans: (n) => `Dans ${n} j`,
    },

    rythmes: {
      unique: 'Une seule fois',
      daily: 'Chaque jour',
      weekly: 'Chaque semaine',
      monthly: 'Chaque mois',
      quarterly: 'Tous les trois mois',
      biannual: 'Tous les six mois',
      yearly: 'Chaque année',
    },
  },

  en: {
    module: { label: 'Tasks', description: 'What is left to do' },

    revient: (titre, date) => `“${titre}” comes back on ${date}.`,
    faite: (titre) => `“${titre}” is done.`,
    supprimee: (titre) => `“${titre}” is deleted.`,
    reportee: (titre, date) => `“${titre}” is moved to ${date}.`,

    ajout: { details: 'Details' },

    actions: {
      demain: 'Tomorrow',
      unJour: '+1 day',
      drapeau: 'Flag',
      sansDrapeau: 'Unflag',
      supprimer: 'Delete',
    },

    rangement: {
      reordonner: 'Reorder',
      aide: 'Drag a task by its six dots to move it.',
      deplacer: (titre) => `Move ${titre}`,
      terminer: 'Done',
      parDate: 'Sort by date',
    },

    rienAFaire: 'Nothing to do',
    aFaire: (n) => `${n} task${n > 1 ? 's' : ''} to do`,
    rienPourCettePersonne: 'Nothing for this person',
    vides: {
      aujourdhui: 'Nothing due today',
      programmees: 'No tasks with a date',
      toutes: 'All done',
      importantes: 'No important tasks',
      liste: 'Nothing to do in this list',
    },
    aideAjout: 'Tap the button at the bottom right to add a task.',
    faites: (n) => `Done (${n})`,
    faitesAujourdhui: (n) => `Done today (${n})`,
    supprimerFaites: (n) => (n > 1 ? `Delete the ${n} tasks` : 'Delete the task'),
    viderFaites: 'Clear done tasks',
    ajouter: 'Add a task',
    cocher: (titre) => `Check off ${titre}`,
    decocher: (titre) => `Uncheck ${titre}`,

    vues: {
      aujourdhui: 'Today',
      programmees: 'Scheduled',
      toutes: 'All',
      importantes: 'Important',
      ouvrir: (nom, n) => `${nom}, ${n} to do`,
    },

    sections: { retard: 'Overdue' },

    rappels: {
      titre: 'Reminders',
      activer: 'Turn on',
      desactiver: 'Turn off',
      echec: 'Reminders could not be turned on for this device.',
      etats: {
        actif: 'This device tells you when a task is due.',
        inactif: 'Be told here when a task is due.',
        bloque: 'Notifications from Minka are blocked: allow them in the phone settings.',
        installer: 'On iPhone, add Minka to the Home Screen first: Share, then “Add to Home Screen”.',
        impossible: 'This browser cannot receive reminders at this address.',
      },
    },

    sousTaches: {
      titre: 'Subtasks',
      placeholder: 'A step',
      ajouter: 'Add a subtask',
      numero: (n) => `Subtask ${n}`,
      retirer: (n) => `Remove subtask ${n}`,
      avancement: (faites, total) => `Subtasks: ${faites} of ${total} done`,
    },

    listes: {
      titre: 'My lists',
      retour: 'Lists',
      aucune: 'No list',
      nouvelle: 'New list',
      modifier: 'Edit',
      reglages: 'Edit list',
      nom: 'List name',
      placeholder: 'Home, School, Garden…',
      couleur: 'Colour',
      couleurs: {
        brand: 'Dusty rose',
        sky: 'Blue-grey',
        violet: 'Lavender',
        peche: 'Peach',
        teal: 'Sage',
        amber: 'Ochre',
      },
      signe: 'Symbol',
      sansSigne: 'No symbol',
      supprimer: 'Delete list',
      suppressionSansPerte: 'Its tasks will not be deleted: they will move to “No list”.',
    },

    sansListe: {
      explication: (n) =>
        n > 1 ? `Where should these ${n} tasks go, done ones included?` : 'Where should this task go?',
      avertissement: (n) =>
        n > 1
          ? `The ${n} tasks without a list will be deleted, done or not.`
          : 'The task without a list will be deleted.',
      rangees: (n, liste) => `${n} task${n > 1 ? 's' : ''} moved to “${liste}”.`,
      supprimees: (n) => `${n} task${n > 1 ? 's' : ''} deleted.`,
    },

    feuille: {
      modifier: 'Edit task',
      nouvelle: 'New task',
      placeholder: 'What needs doing?',
      intitule: 'Title',
      aFairePour: 'Due',
      echeancePrecise: 'Exact due date',
      heure: 'Time',
      sansHeure: 'No time',
      rappelPrevu: 'A reminder will arrive at this time.',
      rappelAilleurs:
        'Reminders are off on this device: turn them on at the bottom of the tasks home screen.',
      seRepete: 'Repeats',
      explicationRythme:
        'Once checked off, the task comes back at its next due date instead of being finished.',
      liste: 'In the list',
      importante: 'Important',
      pourQui: 'Who for?',
      supprimer: 'Delete task',
      raccourcis: { sansDate: 'No date', aujourdhui: 'Today', demain: 'Tomorrow', semaine: '1 week' },
    },

    echeance: {
      hier: 'Yesterday',
      enRetard: (n) => `${n} days overdue`,
      aujourdhui: 'Today',
      demain: 'Tomorrow',
      dans: (n) => `In ${n} days`,
    },

    rythmes: {
      unique: 'Once',
      daily: 'Every day',
      weekly: 'Every week',
      monthly: 'Every month',
      quarterly: 'Every three months',
      biannual: 'Every six months',
      yearly: 'Every year',
    },
  },
};

export const T = textes(TEXTES);
