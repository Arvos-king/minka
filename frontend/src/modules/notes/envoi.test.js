import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { texteAEnvoyer } from './envoi.js';

const ligne = (id, text, level = 0, checked = false) => ({ id, text, level, checked });

describe('texteAEnvoyer', () => {
  it('met le titre en tête', () => {
    assert.equal(
      texteAEnvoyer({ kind: 'text', title: ' Codes ', body: 'Wifi : 1234\n', lines: [] }),
      'Codes\n\nWifi : 1234',
    );
  });

  it('se passe de titre comme de contenu', () => {
    const note = { kind: 'text', title: '', body: '', lines: [] };
    assert.equal(texteAEnvoyer({ ...note, body: 'Wifi' }), 'Wifi');
    assert.equal(texteAEnvoyer({ ...note, title: 'Codes' }), 'Codes');
    assert.equal(texteAEnvoyer(note), '');
  });

  it('écrit une liste avec ses deux niveaux, sans les lignes vides', () => {
    assert.equal(
      texteAEnvoyer({
        kind: 'list',
        title: 'Valise',
        body: '',
        lines: [ligne('a', 'Trousse'), ligne('b', 'Savon', 1), ligne('c', '')],
      }),
      'Valise\n\n- Trousse\n  - Savon',
    );
  });
});
