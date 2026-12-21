import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { chercherNotes } from './recherche.js';

const CODES = { kind: 'text', title: 'Codes', body: 'Wifi : 1234\nPortail de mamie : 5678', lines: [], labels: ['Maison'] };
const COURSE = {
  kind: 'list',
  title: null,
  labels: [],
  body: '',
  lines: [
    { id: 'a', text: 'Œufs', checked: true, level: 0 },
    { id: 'b', text: 'Crème solaire', checked: false, level: 1 },
  ],
};
const NOTES = [CODES, COURSE];
const trouve = (terme) => chercherNotes(NOTES, terme);

describe('chercherNotes', () => {
  it('rend tout quand on ne cherche rien', () => {
    assert.equal(trouve('  ').length, 2);
  });

  it('ignore casse, accents et ligatures', () => {
    assert.deepEqual(trouve('CREME').map((r) => r.note), [COURSE]);
    assert.deepEqual(trouve('oeufs').map((r) => r.note), [COURSE]);
  });

  it('exige tous les mots, même sur des lignes différentes', () => {
    assert.deepEqual(trouve('mamie wifi').map((r) => r.note), [CODES]);
    assert.deepEqual(trouve('mamie solaire'), []);
  });

  it('montre les lignes qui expliquent le résultat', () => {
    assert.deepEqual(trouve('codes mamie')[0].passages, ['Portail de mamie : 5678']);
    assert.deepEqual(trouve('solaire')[0].passages, ['Crème solaire']);
  });

  it('cherche aussi dans les étiquettes', () => {
    assert.deepEqual(trouve('maison'), [{ note: CODES, passages: [] }]);
    assert.deepEqual(trouve('maison wifi')[0].passages, ['Wifi : 1234']);
  });

  it('se tait quand le titre suffit', () => {
    assert.deepEqual(trouve('code')[0].passages, []);
  });
});
