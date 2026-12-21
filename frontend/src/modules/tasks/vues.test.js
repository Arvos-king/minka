import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  VUES,
  adresseVue,
  compter,
  contenu,
  lireVue,
  placer,
  reportee,
  retient,
  sectionner,
  valeursInitiales,
} from './vues.js';

const JOUR = '2026-12-21'; // un lundi
const MAISON = { id: 1, name: 'Maison' };
const ECOLE = { id: 2, name: 'École' };
const TOUTES_LES_VUES = [
  ...VUES.map((type) => ({ type })),
  { type: 'liste', id: 3 },
  { type: 'liste', id: null },
];

let suivant = 0;
const tache = (champs = {}) => {
  suivant += 1;
  return {
    id: suivant,
    done: false,
    dueOn: null,
    listId: null,
    flagged: false,
    completedAt: null,
    ...champs,
  };
};

const lire = (recherche) => lireVue(new URLSearchParams(recherche));
const titres = (sections) => sections.map((section) => section.titre);

describe('adresse d’une vue', () => {
  it('fait l’aller-retour', () => {
    for (const vue of TOUTES_LES_VUES) assert.deepEqual(lire(adresseVue(vue)), vue);
  });

  it('ramène à l’accueil ce qu’elle ne comprend pas', () => {
    for (const recherche of ['', '?vue=hier', '?liste=', '?liste=0', '?liste=-1', '?liste=abc']) {
      assert.equal(lire(recherche), null, recherche);
    }
  });
});

describe('retient', () => {
  it('compte le retard dans « Aujourd’hui »', () => {
    const vue = { type: 'aujourdhui' };
    assert.equal(retient(tache({ dueOn: '2026-12-18' }), vue, JOUR), true);
    assert.equal(retient(tache({ dueOn: JOUR }), vue, JOUR), true);
    assert.equal(retient(tache({ dueOn: '2026-12-22' }), vue, JOUR), false);
    assert.equal(retient(tache(), vue, JOUR), false);
  });

  it('garde dans « Aujourd’hui » ce qui a été coché dans la journée', () => {
    const vue = { type: 'aujourdhui' };
    const faite = (completedAt) => tache({ done: true, dueOn: JOUR, completedAt });
    assert.equal(retient(faite('2026-12-21 12:00:00'), vue, JOUR), true);
    assert.equal(retient(faite('2026-12-19 12:00:00'), vue, JOUR), false);
    // À l'instant même, avant la réponse du serveur.
    assert.equal(retient(faite(null), vue, JOUR), true);
  });

  it('distingue une liste des tâches sans liste', () => {
    assert.equal(retient(tache({ listId: 1 }), { type: 'liste', id: 1 }, JOUR), true);
    assert.equal(retient(tache({ listId: 1 }), { type: 'liste', id: null }, JOUR), false);
    assert.equal(retient(tache(), { type: 'liste', id: null }, JOUR), true);
    // Réponse conservée hors ligne d'avant les listes : pas de champ du tout.
    assert.equal(retient({ id: 1, done: false }, { type: 'liste', id: null }, JOUR), true);
  });
});

describe('contenu', () => {
  it('trie par échéance, les sans date à la fin', () => {
    const sansDate = tache();
    const tard = tache({ dueOn: '2027-01-10' });
    const tot = tache({ dueOn: '2026-12-22' });
    const { aFaire } = contenu([sansDate, tard, tot], { type: 'toutes' }, JOUR);
    assert.deepEqual(aFaire, [tot, tard, sansDate]);
  });

  it('suit l’ordre donné à la main, dans sa liste seulement', () => {
    const date = tache({ listId: 1, dueOn: JOUR });
    const second = tache({ listId: 1, position: 1 });
    const premier = tache({ listId: 1, position: 0, dueOn: '2027-01-10' });
    const tasks = [date, second, premier];
    assert.deepEqual(contenu(tasks, { type: 'liste', id: 1 }, JOUR).aFaire, [premier, second, date]);
    assert.deepEqual(contenu(tasks, { type: 'toutes' }, JOUR).aFaire, [date, premier, second]);
  });

  it('range un même jour par heure, celles sans heure ensuite', () => {
    const sans = tache({ dueOn: JOUR });
    const soir = tache({ dueOn: JOUR, dueTime: '18:30' });
    const matin = tache({ dueOn: JOUR, dueTime: '08:00' });
    const demain = tache({ dueOn: '2026-12-22', dueTime: '07:00' });
    assert.deepEqual(contenu([demain, sans, soir, matin], { type: 'toutes' }, JOUR).aFaire, [
      matin,
      soir,
      sans,
      demain,
    ]);
  });

  it('met à la fin la tâche en cours d’envoi', () => {
    const ancienne = tache();
    const envoi = tache({ id: -5 });
    const autreEnvoi = tache({ id: -6 });
    assert.deepEqual(contenu([envoi, autreEnvoi, ancienne], { type: 'toutes' }, JOUR).aFaire, [
      ancienne,
      envoi,
      autreEnvoi,
    ]);
  });

  it('montre d’abord la dernière cochée', () => {
    const avant = tache({ done: true, completedAt: '2026-12-20 08:00:00' });
    const apres = tache({ done: true, completedAt: '2026-12-21 08:00:00' });
    assert.deepEqual(contenu([avant, apres], { type: 'toutes' }, JOUR).faites, [apres, avant]);
  });

  it('ne compte que ce qui reste à faire', () => {
    const tasks = [tache({ flagged: true }), tache({ flagged: true, done: true }), tache()];
    assert.equal(compter(tasks, { type: 'importantes' }, JOUR), 1);
    assert.equal(compter(tasks, { type: 'toutes' }, JOUR), 2);
  });
});

describe('sectionner', () => {
  it('détaille la semaine, puis regroupe par mois', () => {
    const dates = [
      '2026-12-18',
      '2026-12-19',
      JOUR,
      '2026-12-22',
      '2026-12-28',
      '2026-12-29',
      '2027-01-04',
      '2027-01-20',
    ];
    const sections = sectionner(
      dates.map((dueOn) => tache({ dueOn })),
      { type: 'programmees' },
      [],
      { jour: JOUR },
    );

    assert.deepEqual(
      sections.map((s) => [s.titre, s.tasks.length, Boolean(s.jourPrecis)]),
      [
        ['En retard', 2, false],
        ["Aujourd'hui", 1, true],
        ['Demain', 1, true],
        ['Lundi 28 décembre', 1, true],
        ['Décembre', 1, false],
        ['Janvier 2027', 2, false],
      ],
    );
  });

  it('parle anglais', () => {
    const sections = sectionner(
      [tache({ dueOn: '2026-12-28' }), tache({ dueOn: '2027-01-20' })],
      { type: 'programmees' },
      [],
      { jour: JOUR, langue: 'en' },
    );
    assert.deepEqual(titres(sections), ['Monday 28 December', 'January 2027']);
  });

  it('range « Toutes » par liste, en taisant les listes vides', () => {
    const sections = sectionner(
      [tache(), tache({ listId: 2 })],
      { type: 'toutes' },
      [MAISON, ECOLE],
      { jour: JOUR },
    );
    assert.deepEqual(titres(sections), ['École', 'Sans liste']);
  });

  it('ne perd pas les tâches d’une liste disparue', () => {
    const sections = sectionner([tache({ listId: 99 })], { type: 'toutes' }, [MAISON]);
    assert.deepEqual(titres(sections), ['Sans liste']);
  });

  it('se passe de titres tant qu’il n’y a pas de liste', () => {
    assert.deepEqual(titres(sectionner([tache(), tache()], { type: 'toutes' }, [])), [null]);
    assert.deepEqual(sectionner([], { type: 'toutes' }, [MAISON]), []);
  });
});

describe('placer', () => {
  it('déplace vers le haut, vers le bas, et sur place', () => {
    assert.deepEqual(placer([1, 2, 3], 3, 0), [3, 1, 2]);
    assert.deepEqual(placer([1, 2, 3], 1, 2), [2, 3, 1]);
    assert.deepEqual(placer([1, 2, 3], 2, 1), [1, 2, 3]);
  });
});

describe('reportee', () => {
  it('remet à demain ce qui est dû, et repousse d’un jour ce qui ne l’est pas', () => {
    assert.equal(reportee(tache({ dueOn: '2026-12-10' }), JOUR), '2026-12-22');
    assert.equal(reportee(tache({ dueOn: JOUR }), JOUR), '2026-12-22');
    assert.equal(reportee(tache(), JOUR), '2026-12-22');
    assert.equal(reportee(tache({ dueOn: '2026-12-31' }), JOUR), '2027-01-01');
  });
});

describe('valeursInitiales', () => {
  it('fait paraître la nouvelle tâche dans la vue d’où on l’ajoute', () => {
    for (const vue of TOUTES_LES_VUES) {
      assert.equal(retient(tache(valeursInitiales(vue, null, JOUR)), vue, JOUR), true, vue.type);
    }
  });

  it('ne présume rien depuis l’accueil', () => {
    assert.deepEqual(valeursInitiales(null, 4, JOUR), {
      assigneeId: 4,
      dueOn: null,
      listId: null,
      flagged: false,
    });
  });
});
