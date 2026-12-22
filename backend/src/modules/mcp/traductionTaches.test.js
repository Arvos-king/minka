import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  dejaAFaire,
  heureLocale,
  nomsInconnus,
  tacheLisible,
  tachePourMinka,
  trouverParNom,
} from './traductionTaches.js';

const contexte = {
  listes: [
    { id: 1, name: 'Maison' },
    { id: 2, name: 'École' },
    { id: 3, name: 'Noël' },
    { id: 4, name: 'noel' },
  ],
  personnes: [
    { id: 7, displayName: 'Alix' },
    { id: 8, displayName: 'Camille' },
  ],
  aujourdhui: '2026-12-22',
  heure: '12:00',
};

const tache = (champs = {}) => ({
  id: 5,
  title: 'Pain',
  done: false,
  dueOn: null,
  dueTime: null,
  anchorOn: null,
  recurrence: null,
  assigneeId: null,
  listId: null,
  flagged: false,
  note: null,
  subtasks: [],
  ...champs,
});

describe('tacheLisible', () => {
  it('dit les noms, le jour et le rythme', () => {
    const lue = tacheLisible(
      tache({
        dueOn: '2026-12-23',
        recurrence: 'weekly',
        assigneeId: 8,
        listId: 2,
        subtasks: [{ id: 1, title: 'a', done: true }],
      }),
      contexte,
    );
    assert.equal(lue.jour, 'mercredi');
    assert.equal(lue.rythme, 'semaine');
    assert.equal(lue.pour, 'Camille');
    assert.equal(lue.liste, 'École');
    assert.equal(lue.enRetard, false);
    assert.deepEqual(lue.sousTaches, [{ titre: 'a', faite: true }]);
  });

  it('voit le retard, à la minute près et jamais sur une tâche faite', () => {
    const retard = (champs) => tacheLisible(tache(champs), contexte).enRetard;
    assert.equal(retard({ dueOn: '2026-12-21' }), true);
    assert.equal(retard({ dueOn: '2026-12-22' }), false);
    assert.equal(retard({ dueOn: '2026-12-22', dueTime: '11:59' }), true);
    assert.equal(retard({ dueOn: '2026-12-22', dueTime: '12:00' }), false);
    assert.equal(retard({ dueOn: '2026-12-21', done: true }), false);
    assert.equal(retard({}), false);
  });
});

describe('les noms', () => {
  it('se retrouvent sans la casse ni les accents', () => {
    assert.equal(trouverParNom(' ecole', contexte.listes, 'name').id, 2);
    assert.equal(trouverParNom('ALIX', contexte.personnes, 'displayName').id, 7);
  });

  it('ne tranchent pas entre deux homonymes', () => {
    assert.equal(trouverParNom('Noël', contexte.listes, 'name'), null);
  });

  it('inconnus sont tous rendus, une fois chacun ; null n’est pas un nom', () => {
    assert.deepEqual(
      nomsInconnus(
        [{ pour: 'Zoé', liste: null }, { pour: 'Zoé' }, { pour: 'Alix', liste: 'Garage' }, {}],
        contexte,
      ),
      { personnes: ['Zoé'], listes: ['Garage'] },
    );
  });
});

describe('tachePourMinka', () => {
  it('ne traduit que les champs fournis, null compris', () => {
    assert.deepEqual(
      tachePourMinka({ titre: 'Lait', pour: 'alix', liste: null, rythme: 'an' }, contexte),
      { title: 'Lait', assigneeId: 7, listId: null, recurrence: 'yearly' },
    );
    assert.deepEqual(tachePourMinka({ importante: false }, contexte), { flagged: false });
  });

  it('reporte une tâche récurrente sans décaler la suite', () => {
    const mardi = tache({ dueOn: '2026-12-22', recurrence: 'weekly' });
    assert.deepEqual(tachePourMinka({ date: '2026-12-23' }, contexte, mardi), {
      dueOn: '2026-12-23',
      anchorOn: '2026-12-22',
    });
    // Déjà reportée une fois : l'origine reste la première.
    assert.equal(
      tachePourMinka({ date: '2026-12-24' }, contexte, {
        ...mardi,
        dueOn: '2026-12-23',
        anchorOn: '2026-12-22',
      }).anchorOn,
      '2026-12-22',
    );
  });

  it('décale la suite à la demande, ou si le rythme change', () => {
    const mardi = tache({ dueOn: '2026-12-22', recurrence: 'weekly' });
    const ancre = (champs) => tachePourMinka(champs, contexte, mardi).anchorOn;
    assert.equal(ancre({ date: '2026-12-23', decalerLaSuite: true }), undefined);
    assert.equal(ancre({ date: '2026-12-23', rythme: 'mois' }), undefined);
    assert.equal(ancre({ date: '2026-12-22' }), undefined);
    assert.equal(tachePourMinka({ date: '2026-12-23' }, contexte, tache()).anchorOn, undefined);
  });

  it('garde la coche des sous-tâches qui restent', () => {
    const valise = tache({
      subtasks: [
        { id: 1, title: 'Chargeur', done: true },
        { id: 2, title: 'Passeport', done: false },
      ],
    });
    assert.deepEqual(
      tachePourMinka(
        { sousTaches: [{ titre: 'chargeur' }, { titre: 'Livre' }, { titre: 'Passeport', faite: true }] },
        contexte,
        valise,
      ).subtasks,
      [{ id: 1, title: 'chargeur' }, { title: 'Livre' }, { id: 2, title: 'Passeport', done: true }],
    );
  });
});

describe('dejaAFaire', () => {
  it('repère un titre déjà à faire, mais pas un déjà fait', () => {
    const taches = [tache(), tache({ title: 'Lait', done: true })];
    assert.deepEqual(dejaAFaire(['pain', 'Lait', 'Œufs'], taches), ['pain']);
  });
});

describe('heureLocale', () => {
  it('écrit deux chiffres partout', () => {
    assert.equal(heureLocale(new Date(2026, 0, 1, 7, 5)), '07:05');
  });
});
