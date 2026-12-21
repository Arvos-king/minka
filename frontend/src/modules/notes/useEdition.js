import { useCallback, useEffect, useRef, useState } from 'react';

import { useRefreshOnFocus } from '../../lib/useRefreshOnFocus.js';
import { notesApi } from './api.js';
import { ecart, fusionnerEtiquettes } from './etiquettes.js';
import {
  casesAEnvoyer,
  fusionnerCases,
  memeStructure,
  nouvelleLigne,
  pourServeur,
} from './liste.js';

/** Délai d'inactivité avant enregistrement. Assez court pour rassurer, assez
 *  long pour ne pas envoyer une requête par lettre tapée. */
const DELAI_SAUVEGARDE = 800;
/** Avant de retenter un envoi que le réseau a perdu. */
const DELAI_REPRISE = 5000;

/** Ce que l'éditeur montre d'une note : une liste a toujours une ligne où écrire. */
const enContenu = (note) => ({
  title: note.title ?? '',
  private: note.private ?? false,
  labels: note.labels ?? [],
  kind: note.kind ?? 'text',
  body: note.body ?? '',
  lines: note.lines?.length > 0 ? note.lines : [nouvelleLigne()],
});

/** Le même contenu, tel que le serveur le gardera. */
const enEnvoi = ({ title, kind, body, lines }) => ({
  title: title.trim() === '' ? null : title.trim(),
  kind,
  body: kind === 'list' ? '' : body,
  lines: kind === 'list' ? pourServeur(lines) : [],
});

const memeTexte = (a, b) =>
  a.title === b.title &&
  a.kind === b.kind &&
  a.body === b.body &&
  memeStructure(a.lines, b.lines);

const memesEtiquettes = (a, b) => {
  const { add, remove } = ecart(a, b);
  return add.length + remove.length === 0;
};

const sansContenu = (envoi) =>
  envoi.title === null && envoi.body.trim() === '' && envoi.lines.length === 0;

/**
 * Le contenu d'une note qu'on édite, et son enregistrement.
 *
 * Deux états se font face : ce qu'on voit (`local`), et ce que le serveur est
 * réputé détenir (`serveur`). Enregistrer, c'est envoyer leur différence — le
 * texte d'abord, avec la version qu'on croit modifier, puis les cases, qui
 * n'en demandent pas. Rien d'autre ne retient « ce qui reste à envoyer » : un
 * envoi perdu se rattrape au suivant, sans file d'attente à tenir.
 *
 * Les envois passent un par un. Deux créations parties de front donneraient
 * deux notes, et deux modifications se signaleraient un conflit à elles-mêmes.
 *
 * @param {object} note  une note, ou `{ kind }` pour une note neuve
 * @param {(note: object) => void} onEnregistree
 */
export function useEdition(note, onEnregistree) {
  const [contenu, setContenu] = useState(() => enContenu(note));
  const [id, setId] = useState(note.id ?? null);
  // repos | attente | envoi | enregistre | conflit | erreur
  const [etat, setEtat] = useState('repos');
  const [messageErreur, setMessageErreur] = useState(null);

  const local = useRef(contenu);
  const serveur = useRef(note.id ? note : null);
  const conflit = useRef(false);
  const minuteur = useRef(null);
  const file = useRef(Promise.resolve());
  const monte = useRef(true);
  const occupe = useRef(false); // un envoi en cours, ou prévu

  const remplacer = useCallback((suivant) => {
    local.current = suivant;
    setContenu(suivant);
  }, []);

  /**
   * Le serveur a répondu. `reference` est ce qu'on retient de lui pour la
   * comparaison suivante : la réponse, sauf là où elle porte un geste de
   * l'autre qu'on n'affiche pas encore — le prendre pour connu ferait passer
   * sa coche pour une case que j'aurais décochée.
   */
  const retenir = useCallback(
    (recue, reference = recue) => {
      serveur.current = reference;
      setId(recue.id);
      onEnregistree(recue);
    },
    [onEnregistree],
  );

  /** Envoie tout ce qui diffère. Rend `true` quand il n'y a plus rien à envoyer. */
  const envoyer = useCallback(async () => {
    // Une reprise garde le message d'erreur affiché jusqu'à ce qu'elle réussisse.
    const annoncer = () => setEtat((precedent) => (precedent === 'erreur' ? precedent : 'envoi'));

    try {
      while (!conflit.current) {
        const connue = serveur.current;
        const envoi = enEnvoi(local.current);
        const { private: privee, labels } = local.current;

        // Avant le texte : ce qu'on tape après avoir fermé le cadenas ne doit
        // pas passer, même un instant, sous les yeux de l'autre.
        if (connue !== null && connue.private !== privee) {
          annoncer();
          const { note: recue } = await notesApi.update(connue.id, { private: privee });
          retenir(recue, { ...connue, private: privee });
          continue;
        }

        if (connue !== null && !memesEtiquettes(labels, connue.labels)) {
          annoncer();
          const { note: recue } = await notesApi.changeLabels(
            connue.id,
            ecart(labels, connue.labels),
          );
          retenir(recue, { ...connue, labels });
          continue;
        }

        if (connue === null || !memeTexte(envoi, connue)) {
          // Ouvrir l'éditeur puis se raviser ne doit rien laisser derrière soi.
          if (connue === null && sansContenu(envoi)) return true;

          annoncer();
          try {
            const { note: recue } =
              connue === null
                ? await notesApi.create({ ...envoi, private: privee, labels })
                : await notesApi.update(connue.id, { ...envoi, expectedVersion: connue.version });

            // Les cases des lignes déjà connues ne sont pas parties avec le texte ;
            // une étiquette posée par l'autre, on ne l'a pas encore vue.
            const cases = new Map((connue?.lines ?? []).map((l) => [l.id, l.checked]));
            retenir(recue, {
              ...recue,
              labels: connue?.labels ?? labels,
              lines: envoi.lines.map((l) => ({ ...l, checked: cases.get(l.id) ?? l.checked })),
            });
          } catch (erreur) {
            if (erreur.status !== 409) throw erreur;

            const { note: courante } = await notesApi.get(connue.id);
            // La réponse d'un envoi précédent s'est perdue en route : la note
            // porte déjà mon texte, il n'y a pas de conflit.
            if (memeTexte(envoi, courante)) {
              const cases = new Map(connue.lines.map((l) => [l.id, l.checked]));
              retenir(courante, {
                ...courante,
                labels: connue.labels,
                lines: courante.lines.map((l) => ({ ...l, checked: cases.get(l.id) ?? l.checked })),
              });
            } else {
              conflit.current = true;
              setEtat('conflit');
            }
          }
          continue;
        }

        const { cochees, decochees } = casesAEnvoyer(envoi.lines, connue.lines);
        const checked = cochees.length > 0;
        const ids = checked ? cochees : decochees;
        if (ids.length === 0) return true;

        annoncer();
        const { note: recue } = await notesApi.checkLines(connue.id, ids, checked);
        // La référence garde son texte et sa version : si l'autre a réécrit la
        // note entre-temps, cocher ne doit pas nous le faire croire vu.
        const envoyees = new Set(ids);
        retenir(recue, {
          ...connue,
          lines: connue.lines.map((l) => (envoyees.has(l.id) ? { ...l, checked } : l)),
        });
      }
      return false;
    } catch (erreur) {
      setEtat('erreur');
      setMessageErreur(erreur.details?.[0]?.message ?? erreur.message);
      // Le réseau reviendra ; un refus du serveur, lui, se répéterait à l'identique.
      if (monte.current && (!erreur.status || erreur.status >= 500)) {
        clearTimeout(minuteur.current);
        minuteur.current = setTimeout(() => synchroniser.current(), DELAI_REPRISE);
      }
      return false;
    }
  }, [retenir]);

  /** Envoie maintenant, après l'envoi en cours s'il y en a un. */
  const synchroniser = useRef(null);
  synchroniser.current = () => {
    clearTimeout(minuteur.current);

    file.current = file.current.then(async () => {
      const avant = local.current;
      const complet = await envoyer();
      // On a pu taper pendant l'envoi : c'est alors le suivant qui conclura.
      if (complet && avant === local.current) {
        occupe.current = false;
        setMessageErreur(null);
        setEtat(serveur.current === null ? 'repos' : 'enregistre');
      }
      return complet;
    });
    return file.current;
  };

  // L'éditeur fermé, plus rien ne doit se réveiller : « Fermer sans
  // enregistrer » n'est pas « enregistrer plus tard ».
  useEffect(() => {
    monte.current = true;
    return () => {
      monte.current = false;
      clearTimeout(minuteur.current);
    };
  }, []);

  /**
   * @param {(contenu: object) => object} changement
   * @param {object} [options]
   * @param {boolean} [options.aussitot]  pour une case, une étiquette ou le
   *   cadenas : on touche puis on range le téléphone, il n'y a pas de fin de
   *   frappe à attendre.
   */
  const modifier = useCallback(
    (changement, { aussitot = false } = {}) => {
      remplacer(changement(local.current));
      occupe.current = true;

      // Tant que le conflit n'est pas tranché, on n'insiste pas : ce serait
      // réessayer d'écraser le texte de l'autre à chaque lettre.
      if (conflit.current) return;

      setEtat('attente');
      clearTimeout(minuteur.current);
      minuteur.current = setTimeout(
        () => synchroniser.current(),
        aussitot ? 0 : DELAI_SAUVEGARDE,
      );
    },
    [remplacer],
  );

  /**
   * Relit la note, si rien de ce qu'on a écrit n'attend d'être envoyé.
   *
   * À l'ouverture et au retour sur l'application : on voit ce que l'autre a
   * coché, et on évite de se mettre à écrire sur une version dépassée.
   */
  const actualiser = useCallback(async () => {
    if (serveur.current === null || occupe.current) return;
    const avant = local.current;

    const reponse = await notesApi.get(serveur.current.id).catch(() => null);
    if (!reponse || occupe.current || avant !== local.current) return;

    const { note: courante } = reponse;
    const { cochees, decochees } = casesAEnvoyer(courante.lines, serveur.current.lines);
    const inchangee =
      memeTexte(courante, serveur.current) &&
      courante.private === serveur.current.private &&
      memesEtiquettes(courante.labels, serveur.current.labels) &&
      cochees.length + decochees.length === 0;

    retenir(courante);
    // Rien de neuf : on ne touche à rien, une ligne vide attend peut-être.
    if (!inchangee) remplacer(enContenu(courante));
  }, [remplacer, retenir]);

  useEffect(() => {
    actualiser();
  }, [actualiser]);
  useRefreshOnFocus(actualiser);

  /** Lit la version de l'autre, puis laisse `suite` trancher. */
  async function trancher(suite) {
    try {
      const { note: courante } = await notesApi.get(serveur.current.id);
      suite(courante);
      conflit.current = false;
      await synchroniser.current();
    } catch {
      // Le bandeau du conflit reste en place : on pourra choisir à nouveau.
    }
  }

  return {
    contenu,
    id,
    etat,
    messageErreur,
    modifier,
    enregistrer: useCallback(() => synchroniser.current(), []),

    /** Abandonner ma version et reprendre celle enregistrée. */
    reprendreLAutre: () =>
      trancher((courante) => {
        retenir(courante);
        remplacer(enContenu(courante));
      }),

    /** Garder la mienne : on repart de la version courante, qu'on écrase. */
    garderLaMienne: () =>
      trancher((courante) => {
        const { lines, labels, ...reste } = local.current;
        remplacer({
          ...reste,
          labels: fusionnerEtiquettes(labels, serveur.current.labels, courante.labels),
          lines: fusionnerCases(lines, serveur.current.lines, courante.lines),
        });
        serveur.current = courante;
      }),
  };
}
