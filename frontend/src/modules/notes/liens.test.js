import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { liensDe } from './liens.js';

const adresses = (...lignes) => liensDe(lignes).map((l) => l.href);

describe('liensDe — téléphones', () => {
  it('reconnaît les écritures courantes', () => {
    assert.deepEqual(adresses('01 99 00 12 34'), ['tel:0199001234']);
    assert.deepEqual(adresses('01.99.00.12.34'), ['tel:0199001234']);
    assert.deepEqual(adresses('0199001234'), ['tel:0199001234']);
    assert.deepEqual(adresses('+33 1 99 00 12 34'), ['tel:+33199001234']);
    assert.deepEqual(adresses('+33 (0)1 99 00 12 34'), ['tel:+33199001234']);
    assert.deepEqual(adresses('07700 900123'), ['tel:07700900123']);
  });

  it('dit à qui est le numéro', () => {
    const [lien] = liensDe(['Nounou : 01 99 00 12 34 (le soir)']);
    assert.equal(lien.libelle, '01 99 00 12 34');
    assert.equal(lien.contexte, 'Nounou : (le soir)');
    assert.equal(liensDe(['- Nounou : 01 99 00 12 34'])[0].contexte, 'Nounou');
  });

  it('ne prend pas pour un numéro les codes, dates et références', () => {
    for (const texte of [
      'Wifi : 1234',
      'Portail 5678#',
      'le 01.12.2026',
      '01-12-2026 08-30',
      'IBAN FR76 3000 6000 0112 3456 7890 189',
      'SIRET 123 456 789 00012',
      'Réf A0199001234',
      '0199001234567890',
    ]) {
      assert.deepEqual(adresses(texte), [], texte);
    }
  });
});

describe('liensDe — sites', () => {
  it('reconnaît les adresses, sans la ponctuation de la phrase', () => {
    assert.deepEqual(adresses('voir https://example.fr/a?b=1.'), ['https://example.fr/a?b=1']);
    assert.deepEqual(adresses('(www.example.fr)'), ['https://www.example.fr/']);
    assert.deepEqual(adresses('https://example.fr/a_(b)'), ['https://example.fr/a_(b)']);
  });

  it('ne lit ni numéro ni courriel dans une adresse', () => {
    assert.deepEqual(adresses('https://example.fr/0199001234/a@b.fr'), [
      'https://example.fr/0199001234/a@b.fr',
    ]);
  });

  it('n’ouvre rien d’autre que du web', () => {
    assert.deepEqual(adresses('javascript:alert(1) file:///etc/passwd'), []);
  });

  it('attend une adresse complète', () => {
    assert.deepEqual(adresses('https://', 'fin de phrase.Début'), []);
  });
});

describe('liensDe', () => {
  it('reconnaît les courriels', () => {
    assert.deepEqual(adresses('Écris à ecole.a@example.fr.'), ['mailto:ecole.a@example.fr']);
  });

  it('ne propose chaque destination qu’une fois', () => {
    assert.deepEqual(adresses('01 99 00 12 34', 'rappeler le 0199001234'), ['tel:0199001234']);
  });
});
