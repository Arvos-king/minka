/**
 * Les listes à cocher, à deux niveaux.
 *
 * Une liste est un tableau **plat** de lignes `{ id, text, checked, level }` :
 * un sous-élément (`level: 1`) dépend du dernier élément (`level: 0`) qui le
 * précède. Cette dépendance par voisinage évite de tenir deux vérités
 * d'accord, mais elle a un piège, dont presque tout ici se garde : les
 * éléments terminés sont rangés à part à l'écran tout en gardant leur place
 * dans le tableau. Deux lignes voisines à l'écran peuvent donc être séparées
 * par un groupe caché, et une ligne indentée sur place disparaîtrait avec lui.
 * D'où `deplacer`, qui place toujours *après une ligne visible*.
 *
 * Logique pure, sans React. Rien n'est modifié sur place.
 */

/**
 * Identifiant d'une ligne, choisi ici pour qu'elle se coche dès qu'elle est
 * tapée. `crypto.randomUUID` n'existe qu'en HTTPS : l'accès par
 * `http://IP_UNRAID:8070` planterait à la première ligne.
 */
export const identifiantLigne = () =>
  `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;

export const nouvelleLigne = (text = '', level = 0, checked = false) => ({
  id: identifiantLigne(),
  text,
  checked,
  level,
});

const estRemplie = (ligne) => ligne.text.trim() !== '';

// --- Lire --------------------------------------------------------------------

/** Les éléments, chacun suivi de ses sous-éléments : `[[tete, ...enfants], …]`. */
export function groupes(lignes) {
  const resultat = [];
  for (const ligne of lignes) {
    if (ligne.level === 1 && resultat.length > 0) resultat.at(-1).push(ligne);
    else resultat.push([ligne]);
  }
  return resultat;
}

const groupeDe = (lignes, id) => groupes(lignes).find((g) => g.some((l) => l.id === id));

/** La ligne et, si c'est un élément, ses sous-éléments. */
function bloc(lignes, id) {
  const groupe = groupeDe(lignes, id) ?? [];
  return groupe[0]?.id === id ? groupe : groupe.filter((l) => l.id === id);
}

/**
 * Ce qui reste à faire, et ce qui est terminé.
 *
 * Un élément n'est terminé que si lui **et tous ses sous-éléments** sont
 * cochés : une ligne à faire n'est ainsi jamais cachée. Un sous-élément coché
 * seul reste sous son élément, barré — l'en détacher ferait perdre à quoi il
 * se rapporte.
 */
export function repartir(lignes) {
  const ouvertes = [];
  const terminees = [];
  for (const groupe of groupes(lignes)) {
    (groupe.every((l) => l.checked) ? terminees : ouvertes).push(...groupe);
  }
  return { ouvertes, terminees };
}

const NB_LIGNES_APERCU = 6;

/** Ce qu'une carte montre d'une liste : les premières lignes à faire, et le compte du reste. */
export function apercuListe(lignes, maximum = NB_LIGNES_APERCU) {
  const { ouvertes } = repartir(lignes);
  const aFaire = ouvertes.filter((l) => !l.checked);
  return {
    lignes: aFaire.slice(0, maximum),
    autres: Math.max(0, aFaire.length - maximum),
    cochees: lignes.filter((l) => l.checked).length,
  };
}

// --- Cocher ------------------------------------------------------------------

/**
 * Cocher un élément coche ses sous-éléments, et inversement. Décocher un
 * sous-élément décoche son élément, qui n'est plus terminé. Mais cocher le
 * dernier sous-élément ne coche pas l'élément : « Trousse de toilette » peut
 * demander autre chose que ce qu'on a pensé à y noter.
 */
export function cocher(lignes, id, checked) {
  const concernees = new Set(bloc(lignes, id).map((l) => l.id));
  if (!checked) concernees.add(groupeDe(lignes, id)?.[0].id);

  return lignes.map((l) => (concernees.has(l.id) && estRemplie(l) ? { ...l, checked } : l));
}

export const toutDecocher = (lignes) => lignes.map((l) => ({ ...l, checked: false }));

// --- Retirer -----------------------------------------------------------------

/**
 * Retire des lignes. Un sous-élément dont l'élément s'en va devient lui-même
 * un élément : rester au second niveau le rattacherait au groupe du dessus,
 * avec lequel il n'a rien à voir.
 */
function sans(lignes, aRetirer) {
  return groupes(lignes).flatMap((groupe) => {
    const [tete, ...enfants] = groupe;
    const restants = enfants.filter((l) => !aRetirer(l));
    return aRetirer(tete) ? restants.map((l) => ({ ...l, level: 0 })) : [tete, ...restants];
  });
}

export const retirer = (lignes, id) => sans(lignes, (l) => l.id === id);
export const retirerCochees = (lignes) => sans(lignes, (l) => l.checked);

// --- Déplacer ----------------------------------------------------------------

/**
 * Pose une ligne, avec ses sous-éléments, juste après la ligne `apres`
 * (`null` = en tête).
 *
 * Le niveau demandé cède dans deux cas : en tête, il n'y a rien dont dépendre ;
 * et au milieu d'un groupe, un élément s'approprierait les sous-éléments qui
 * suivent — il y entre donc comme sous-élément.
 */
export function deplacer(lignes, id, apres, niveau) {
  const deplacees = bloc(lignes, id);
  if (deplacees.length === 0 || deplacees.some((l) => l.id === apres)) return lignes;

  const reste = lignes.filter((l) => !deplacees.includes(l));
  const position = apres === null ? 0 : reste.findIndex((l) => l.id === apres) + 1;
  const level = apres === null ? 0 : reste[position]?.level === 1 ? 1 : niveau;

  const [tete, ...enfants] = deplacees;
  return [
    ...reste.slice(0, position),
    { ...tete, level },
    ...enfants,
    ...reste.slice(position),
  ];
}

/** La ligne qui précède à l'écran, `null` pour la première. */
function precedente(lignes, id) {
  const { ouvertes } = repartir(lignes);
  return ouvertes[ouvertes.findIndex((l) => l.id === id) - 1] ?? null;
}

/** Fait d'un élément un sous-élément. Sans effet sur la première ligne. */
export function indenter(lignes, id) {
  const avant = precedente(lignes, id);
  return avant ? deplacer(lignes, id, avant.id, 1) : lignes;
}

/** Fait d'un sous-élément un élément ; ceux qui le suivaient deviennent les siens. */
export const desindenter = (lignes, id) =>
  lignes.map((l) => (l.id === id ? { ...l, level: 0 } : l));

export const peutIndenter = (lignes, id) => precedente(lignes, id) !== null;

/**
 * Déplace d'un cran, au clavier : un élément saute par-dessus le groupe
 * voisin, un sous-élément reste dans le sien.
 *
 * @param {-1|1} sens
 */
export function decaler(lignes, id, sens) {
  const { ouvertes } = repartir(lignes);
  const ligne = ouvertes.find((l) => l.id === id);
  if (!ligne) return lignes;

  // Des « pas » de même nature : les groupes entre eux, ou les lignes d'un groupe.
  const pas =
    ligne.level === 0 ? groupes(ouvertes) : groupeDe(ouvertes, id).map((l) => [l]);
  const rang = pas.findIndex((p) => p[0].id === id);
  // Un sous-élément ne passe pas devant son élément, qui occupe le rang 0.
  const plancher = ligne.level;
  const cible = rang + sens;
  if (cible < plancher || cible >= pas.length) return lignes;

  const apres = sens === 1 ? pas[cible] : pas[cible - 1];
  return deplacer(lignes, id, apres?.at(-1).id ?? null, ligne.level);
}

// --- Taper -------------------------------------------------------------------

/** « - », « • », « [ ] », « ☑ »… : la puce ou la case collée avec une ligne. */
const PUCE = /^(?:[-*•–]\s+)?(?:\[( |x|X)?\]\s*|([☐☑☒✓✔])[\uFE0E\uFE0F]?\s*)?/u;

/** Une ligne de texte, comprise comme ligne de liste. */
function analyser(texte) {
  const [retrait] = texte.match(/^\s*/);
  const contenu = texte.slice(retrait.length);
  const [marque, crochets, case_] = contenu.match(PUCE);
  return {
    text: contenu.slice(marque.length).trim(),
    checked: /x/i.test(crochets ?? '') || (case_ !== undefined && case_ !== '☐'),
    enRetrait: retrait.includes('\t') || retrait.length >= 2,
  };
}

/**
 * Le texte d'une ligne vient de recevoir un ou plusieurs retours : « Entrée »,
 * ou un collage de plusieurs lignes.
 *
 * On lit le retour dans la valeur du champ plutôt que la touche : les claviers
 * d'Android n'annoncent pas toujours « Entrée » comme telle.
 *
 * @returns {{ lignes: Array, focus: { id: string, position: number } }}
 */
export function scinder(lignes, id, valeur) {
  const index = lignes.findIndex((l) => l.id === id);
  const ligne = lignes[index];
  const [debut, ...morceaux] = valeur.replace(/\r/g, '').split('\n');

  // Entrée sur une ligne vide : on remonte d'un niveau, et au premier il n'y a
  // rien à faire — une seconde ligne vide n'avancerait à rien.
  if (valeur === '\n') {
    return { lignes: desindenter(lignes, id), focus: { id, position: 0 } };
  }

  // Après un élément qui a des sous-éléments, la nouvelle ligne est l'un
  // d'eux : de premier niveau, elle les lui prendrait.
  const niveau = ligne.level === 1 || lignes[index + 1]?.level === 1 ? 1 : 0;

  const collage = morceaux.length > 1;
  const ajoutees = collage
    ? morceaux
        .map(analyser)
        .filter(({ text }) => text !== '')
        .map((l) => nouvelleLigne(l.text, l.enRetrait ? 1 : niveau, l.checked))
    : [nouvelleLigne(morceaux[0].trimStart(), niveau)];

  // La première ligne d'un collage arrive dans un champ vide avec sa puce.
  const premiere = collage && ligne.text === '' ? analyser(debut) : { text: debut };

  const suivantes = [
    ...lignes.slice(0, index),
    { ...ligne, text: premiere.text, checked: premiere.checked ?? ligne.checked },
    ...ajoutees,
    ...lignes.slice(index + 1),
  ];

  const derniere = ajoutees.at(-1);
  return {
    lignes: suivantes,
    focus: derniere
      ? { id: derniere.id, position: collage ? derniere.text.length : 0 }
      : { id, position: premiere.text.length },
  };
}

/**
 * Effacement en début de ligne : un sous-élément remonte d'un niveau, un
 * élément rejoint la ligne du dessus — ses sous-éléments avec lui.
 *
 * @returns {{ lignes, focus }|null} `null` s'il n'y a rien à faire.
 */
export function fusionner(lignes, id) {
  const ligne = lignes.find((l) => l.id === id);
  if (ligne.level === 1) return { lignes: desindenter(lignes, id), focus: { id, position: 0 } };

  const avant = precedente(lignes, id);
  if (!avant) return null;

  return {
    // Posée d'abord juste sous la ligne du dessus : ses sous-éléments s'y
    // rattachent, et non à un groupe terminé qui les séparerait.
    lignes: deplacer(lignes, id, avant.id, 1)
      .filter((l) => l.id !== id)
      .map((l) => (l.id === avant.id ? { ...l, text: avant.text + ligne.text } : l)),
    focus: { id: avant.id, position: avant.text.length },
  };
}

// --- Texte ↔ liste -----------------------------------------------------------

export function texteEnLignes(texte) {
  const lignes = texte
    .split('\n')
    .map(analyser)
    .filter(({ text }) => text !== '')
    .map((l, rang) => nouvelleLigne(l.text, l.enRetrait && rang > 0 ? 1 : 0, l.checked));

  return lignes.length > 0 ? lignes : [nouvelleLigne()];
}

/** U+FE0E demande le dessin au trait : sans lui, « ☑ » s'affiche en emoji de couleur. */
const CASE_COCHEE = '☑\uFE0E';
const CASE_VIDE = '☐\uFE0E';

/**
 * Des puces, ou des cases s'il y en a de cochées : revenir au texte ne doit pas
 * effacer ce qu'on avait déjà coché, et `texteEnLignes` relit les deux.
 */
export function lignesEnTexte(lignes) {
  const remplies = pourServeur(lignes);
  const avecCases = remplies.some((l) => l.checked);
  return remplies
    .map((l) => {
      const marque = avecCases ? (l.checked ? CASE_COCHEE : CASE_VIDE) : '-';
      return `${l.level === 1 ? '  ' : ''}${marque} ${l.text}`;
    })
    .join('\n');
}

// --- Enregistrer -------------------------------------------------------------

/** Les lignes à envoyer : celles qu'on n'a pas encore remplies restent ici. */
export const pourServeur = (lignes) =>
  sans(lignes, (l) => !estRemplie(l)).map((l) => ({ ...l, text: l.text.trim() }));

/** Mêmes lignes, dans le même ordre — cases mises à part. */
export const memeStructure = (a, b) =>
  a.length === b.length &&
  a.every((l, i) => l.id === b[i].id && l.text === b[i].text && l.level === b[i].level);

const parId = (lignes) => new Map(lignes.map((l) => [l.id, l]));

/** Les cases qui diffèrent de ce que le serveur connaît, à cocher et à décocher. */
export function casesAEnvoyer(lignes, connues) {
  const serveur = parId(connues);
  const changees = lignes.filter(
    (l) => serveur.has(l.id) && serveur.get(l.id).checked !== l.checked,
  );
  return {
    cochees: changees.filter((l) => l.checked).map((l) => l.id),
    decochees: changees.filter((l) => !l.checked).map((l) => l.id),
  };
}

/**
 * Reprend les cases cochées par l'autre, sauf là où j'ai moi-même agi depuis
 * `base` : garder ma version du texte n'est pas défaire ses coches.
 */
export function fusionnerCases(lignes, base, autres) {
  const avant = parId(base);
  const leurs = parId(autres);
  return lignes.map((l) =>
    leurs.has(l.id) && avant.get(l.id)?.checked === l.checked
      ? { ...l, checked: leurs.get(l.id).checked }
      : l,
  );
}
