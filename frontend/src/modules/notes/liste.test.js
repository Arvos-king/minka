import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  apercuListe,
  casesAEnvoyer,
  cocher,
  decaler,
  deplacer,
  desindenter,
  fusionner,
  fusionnerCases,
  indenter,
  lignesEnTexte,
  pourServeur,
  repartir,
  retirer,
  retirerCochees,
  scinder,
  texteEnLignes,
} from './liste.js';

/**
 * Une liste écrite comme on la voit : deux espaces = sous-élément, « x » =
 * cochée. L'identifiant est le texte, ce qui rend les échecs lisibles.
 */
const liste = (dessin) =>
  dessin
    .split('\n')
    .filter((l) => l.trim() !== '')
    .map((l) => {
      const [, retrait, coche, text] = l.match(/^( *)(x )?(.*)$/);
      return { id: text, text, checked: Boolean(coche), level: retrait.length >= 2 ? 1 : 0 };
    });

const dessin = (lignes) =>
  lignes.map((l) => `${l.level ? '  ' : ''}${l.checked ? 'x ' : ''}${l.text}`).join('\n');

const VALISE = 'Vêtements\n  Pulls\n  Bonnets\nTrousse\nPapiers';

describe('repartir', () => {
  it('range à part les éléments entièrement cochés', () => {
    const { ouvertes, terminees } = repartir(liste('A\nx B\n  x b1\nC'));
    assert.equal(dessin(ouvertes), 'A\nC');
    assert.equal(dessin(terminees), 'x B\n  x b1');
  });

  it('ne cache jamais une ligne à faire, même sous un élément coché', () => {
    assert.equal(dessin(repartir(liste('x A\n  a1')).ouvertes), 'x A\n  a1');
  });

  it('garde un sous-élément coché sous son élément', () => {
    assert.equal(dessin(repartir(liste('A\n  x a1\n  a2')).ouvertes), 'A\n  x a1\n  a2');
  });
});

describe('cocher', () => {
  it('coche les sous-éléments avec leur élément', () => {
    assert.equal(
      dessin(cocher(liste(VALISE), 'Vêtements', true)),
      'x Vêtements\n  x Pulls\n  x Bonnets\nTrousse\nPapiers',
    );
  });

  it('ne coche pas l’élément avec son dernier sous-élément', () => {
    assert.equal(dessin(cocher(liste('A\n  a1'), 'a1', true)), 'A\n  x a1');
  });

  it('décoche l’élément avec un sous-élément', () => {
    assert.equal(dessin(cocher(liste('x A\n  x a1\n  x a2'), 'a1', false)), 'A\n  a1\n  x a2');
  });

  it('ignore une ligne vide', () => {
    const vide = [{ id: 'v', text: ' ', checked: false, level: 0 }];
    assert.equal(cocher(vide, 'v', true)[0].checked, false);
  });
});

describe('retirer', () => {
  it('promeut les sous-éléments d’un élément retiré', () => {
    // Laissés au second niveau, ils passeraient sous « Avant ».
    assert.equal(dessin(retirer(liste('Avant\nA\n  a1\n  a2'), 'A')), 'Avant\na1\na2');
  });

  it('retire les lignes cochées à tous les niveaux', () => {
    assert.equal(dessin(retirerCochees(liste('A\n  x a1\n  a2\nx B\n  x b1'))), 'A\n  a2');
  });
});

describe('deplacer', () => {
  it('emporte les sous-éléments', () => {
    assert.equal(
      dessin(deplacer(liste(VALISE), 'Vêtements', 'Papiers', 0)),
      'Trousse\nPapiers\nVêtements\n  Pulls\n  Bonnets',
    );
  });

  it('entre comme sous-élément au milieu d’un groupe', () => {
    assert.equal(
      dessin(deplacer(liste(VALISE), 'Papiers', 'Pulls', 0)),
      'Vêtements\n  Pulls\n  Papiers\n  Bonnets\nTrousse',
    );
  });

  it('ne laisse jamais un sous-élément en tête', () => {
    assert.equal(dessin(deplacer(liste('A\n  a1'), 'a1', null, 1)), 'a1\nA');
  });

  it('refuse de poser une ligne après elle-même ou les siennes', () => {
    const lignes = liste(VALISE);
    assert.equal(deplacer(lignes, 'Vêtements', 'Pulls', 0), lignes);
  });
});

describe('indenter et désindenter', () => {
  it('rattache à la ligne visible, par-dessus un élément terminé', () => {
    // Indentée sur place, « B » passerait sous « Fait » et disparaîtrait avec lui.
    assert.equal(dessin(indenter(liste('A\nx Fait\nB'), 'B')), 'A\n  B\nx Fait');
  });

  it('aplatit à deux niveaux', () => {
    assert.equal(dessin(indenter(liste('A\nB\n  b1'), 'B')), 'A\n  B\n  b1');
  });

  it('laisse la première ligne où elle est', () => {
    assert.equal(dessin(indenter(liste('A\nB'), 'A')), 'A\nB');
  });

  it('confie les suivants à celui qui remonte', () => {
    assert.equal(dessin(desindenter(liste('A\n  a1\n  a2'), 'a1')), 'A\na1\n  a2');
  });
});

describe('decaler', () => {
  it('fait sauter un élément par-dessus un groupe entier', () => {
    assert.equal(
      dessin(decaler(liste(VALISE), 'Trousse', -1)),
      'Trousse\nVêtements\n  Pulls\n  Bonnets\nPapiers',
    );
    assert.equal(
      dessin(decaler(liste(VALISE), 'Vêtements', 1)),
      'Trousse\nVêtements\n  Pulls\n  Bonnets\nPapiers',
    );
  });

  it('garde un sous-élément dans son groupe', () => {
    assert.equal(dessin(decaler(liste('A\n  a1\n  a2'), 'a2', -1)), 'A\n  a2\n  a1');
    assert.equal(dessin(decaler(liste('A\n  a1\nB'), 'a1', -1)), 'A\n  a1\nB');
    assert.equal(dessin(decaler(liste('A\n  a1\nB'), 'a1', 1)), 'A\n  a1\nB');
  });

  it('s’arrête aux deux bouts', () => {
    assert.equal(dessin(decaler(liste('A\nB'), 'A', -1)), 'A\nB');
    assert.equal(dessin(decaler(liste('A\nB'), 'B', 1)), 'A\nB');
  });
});

describe('scinder', () => {
  it('coupe la ligne à l’endroit du curseur', () => {
    const { lignes, focus } = scinder(liste('Painlait\nŒufs'), 'Painlait', 'Pain\nlait');
    assert.equal(dessin(lignes), 'Pain\nlait\nŒufs');
    assert.deepEqual(focus, { id: lignes[1].id, position: 0 });
  });

  it('ouvre une ligne vide du même niveau', () => {
    const { lignes } = scinder(liste('A\n  a1'), 'a1', 'a1\n');
    assert.deepEqual(lignes.map((l) => [l.text, l.level]), [['A', 0], ['a1', 1], ['', 1]]);
  });

  it('ne prend pas ses sous-éléments à un élément', () => {
    const { lignes } = scinder(liste('A\n  a1'), 'A', 'A\n');
    assert.deepEqual(lignes.map((l) => l.level), [0, 1, 1]);
  });

  it('remonte d’un niveau sur une ligne vide', () => {
    const lignes = [...liste('A'), { id: 'v', text: '', checked: false, level: 1 }];
    const resultat = scinder(lignes, 'v', '\n');
    assert.equal(resultat.lignes.length, 2);
    assert.equal(resultat.lignes[1].level, 0);
  });

  it('comprend une liste collée, puces et retraits compris', () => {
    const vide = [{ id: 'v', text: '', checked: false, level: 0 }];
    const { lignes } = scinder(vide, 'v', '- Tente\n  - [x] Sardines\n\n- Duvet\n');
    assert.equal(dessin(lignes), 'Tente\n  x Sardines\nDuvet');
  });
});

describe('fusionner', () => {
  it('remonte d’abord un sous-élément', () => {
    assert.equal(dessin(fusionner(liste('A\n  a1'), 'a1').lignes), 'A\na1');
  });

  it('rejoint la ligne visible du dessus, sous-éléments compris', () => {
    const { lignes, focus } = fusionner(liste('A\nx Fait\nB\n  b1'), 'B');
    assert.deepEqual(lignes.map((l) => [l.text, l.level]), [['AB', 0], ['b1', 1], ['Fait', 0]]);
    assert.deepEqual(focus, { id: 'A', position: 1 });
  });

  it('ne fait rien sur la première ligne', () => {
    assert.equal(fusionner(liste('A\nB'), 'A'), null);
  });
});

describe('texte et liste', () => {
  it('fait l’aller-retour sans rien perdre', () => {
    for (const d of [VALISE, 'A\n  x a1\nx B']) {
      assert.equal(dessin(texteEnLignes(lignesEnTexte(liste(d)))), d);
    }
  });

  it('ne met de cases que s’il y en a de cochées', () => {
    assert.equal(lignesEnTexte(liste('A\n  a1')), '- A\n  - a1');
    assert.equal(lignesEnTexte(liste('A\nx B')), '☐\uFE0E A\n☑\uFE0E B');
  });

  it('laisse intacts les textes qui ressemblent à des puces', () => {
    assert.equal(dessin(texteEnLignes('-5 °C\n*important*\n12 œufs')), '-5 °C\n*important*\n12 œufs');
  });

  it('ouvre une ligne à remplir pour un texte vide', () => {
    assert.deepEqual(texteEnLignes(' \n').map((l) => l.text), ['']);
  });
});

describe('enregistrement', () => {
  it('garde ici les lignes vides', () => {
    const lignes = [...liste('A'), { id: 'v', text: ' ', checked: false, level: 0 }];
    assert.equal(dessin(pourServeur(lignes)), 'A');
  });

  it('n’envoie que les cases qui ont changé', () => {
    assert.deepEqual(casesAEnvoyer(liste('x A\nB\nx C\nx Neuve'), liste('A\nx B\nx C')), {
      cochees: ['A'],
      decochees: ['B'],
    });
  });

  it('garde les cases de l’autre, sauf celles que j’ai touchées', () => {
    const base = liste('A\nB\nC');
    const miennes = cocher(base, 'A', true);
    const leurs = cocher(base, 'B', true);
    assert.equal(dessin(fusionnerCases(miennes, base, leurs)), 'x A\nx B\nC');
  });
});

describe('apercuListe', () => {
  it('montre ce qui reste à faire et compte le reste', () => {
    const apercu = apercuListe(liste('A\n  x a1\n  a2\nB\nC\nx D'), 3);
    assert.equal(dessin(apercu.lignes), 'A\n  a2\nB');
    assert.equal(apercu.autres, 1);
    assert.equal(apercu.cochees, 2);
  });
});
