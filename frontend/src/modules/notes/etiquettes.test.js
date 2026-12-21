import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  ajouterEtiquette,
  ecart,
  etiquettesDe,
  fusionnerEtiquettes,
  porte,
  suggestions,
} from './etiquettes.js';

const CONNUES = ['Santé', 'Vacances'];

describe('étiquettes', () => {
  it('se listent une fois chacune, dans l’ordre', () => {
    const notes = [{ labels: ['Vacances', 'École'] }, { labels: ['ecole', 'Santé'] }, { labels: [] }];
    assert.deepEqual(etiquettesDe(notes), ['École', 'Santé', 'Vacances']);
    assert.ok(porte(notes[1], 'École'));
    assert.ok(!porte(notes[2], 'École'));
  });

  it('reprennent l’orthographe déjà en usage', () => {
    assert.deepEqual(ajouterEtiquette([], 'sante', CONNUES), ['Santé']);
    assert.deepEqual(ajouterEtiquette([], '  Santé   Léa ', CONNUES), ['Santé Léa']);
  });

  it('ne se doublent pas, et ne sont jamais vides', () => {
    const deja = ['Santé'];
    assert.equal(ajouterEtiquette(deja, 'SANTE', CONNUES), deja);
    assert.equal(ajouterEtiquette(deja, '  ', CONNUES), deja);
  });

  it('se proposent d’après ce qu’on tape', () => {
    assert.deepEqual(suggestions([], '', CONNUES), CONNUES);
    assert.deepEqual(suggestions(['Santé'], '', CONNUES), ['Vacances']);
    assert.deepEqual(suggestions([], 'vac', CONNUES), ['Vacances']);
  });

  it('n’envoient que leurs différences', () => {
    assert.deepEqual(ecart(['A', 'C'], ['A', 'B']), { add: ['C'], remove: ['B'] });
  });

  it('gardent ce que l’autre a posé entre-temps', () => {
    assert.deepEqual(fusionnerEtiquettes(['A', 'C'], ['A', 'B'], ['A', 'B', 'D']), ['A', 'D', 'C']);
  });
});
