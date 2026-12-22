import { useCallback, useState } from 'react';

import { useCollection } from '../../lib/useCollection.js';
import { tasksApi } from './api.js';
import { dateLongue } from './echeance.js';
import { T } from './textes.js';
import { reportee, retient } from './vues.js';

const AUCUNE_LISTE = [];

/**
 * État de la liste de tâches.
 *
 * Le cycle commun vient de `useCollection`. Deux partis pris restent propres au
 * module :
 *
 *   — cocher, reporter, ajouter à la volée sont optimistes, ce sont des gestes
 *     rapides et répétés ; le panneau complet attend le serveur, comme dans le
 *     calendrier ;
 *   — cocher une tâche récurrente ne la termine pas, elle se replanifie. Sans
 *     un mot pour l'annoncer, on croirait qu'il ne s'est rien passé.
 *
 * Tout geste d'un doigt peut se reprendre : `geste` dit ce qui vient d'être
 * fait et comment le défaire. Un seul à la fois, le dernier.
 *
 * Les listes voyagent avec les tâches (`extra`) : les deux arrivent d'un même
 * appel, et ne se contredisent donc jamais. Les compteurs que renvoie l'API ne
 * servent pas ici, chaque vue comptant les siens.
 */
export function useTasks() {
  const charger = useCallback(async () => {
    const data = await tasksApi.list();
    // `lists` manque aux réponses gardées hors ligne d'avant les listes.
    return { elements: data.tasks, extra: data.lists ?? AUCUNE_LISTE };
  }, []);

  const {
    elements: tasks,
    extra: lists,
    status,
    error,
    dismissError,
    refresh,
    signalerErreur,
    setElements,
    ajouter,
    modifier,
    retirer,
    retirerPlusieurs,
  } = useCollection(charger);

  const [geste, setGeste] = useState(null); // { message, annuler }

  /** @param {() => Promise} defaire  l'appel qui remet les choses en place */
  const proposerAnnulation = useCallback(
    (message, defaire) =>
      setGeste({
        message,
        annuler: async () => {
          try {
            await defaire();
          } catch (apiError) {
            signalerErreur(apiError.message);
          }
          await refresh({ silent: true });
        },
      }),
    [refresh, signalerErreur],
  );

  const toggleTask = useCallback(
    async (task) => {
      const reponse = await modifier(task, { done: !task.done }, async () => {
        const data = await tasksApi.update(task.id, { done: !task.done });
        return { element: data.task, rescheduled: data.rescheduled };
      });

      if (!reponse || task.done) return;

      if (reponse.rescheduled) {
        // Elle a changé de date, et ses étapes sont à refaire : on rend tout.
        proposerAnnulation(T.revient(task.title, dateLongue(reponse.element.dueOn)), () =>
          tasksApi.update(task.id, {
            dueOn: task.dueOn,
            anchorOn: task.anchorOn ?? null,
            subtasks: task.subtasks ?? [],
          }),
        );
      } else {
        proposerAnnulation(T.faite(task.title), () => tasksApi.update(task.id, { done: false }));
      }
    },
    [modifier, proposerAnnulation],
  );

  const postponeTask = useCallback(
    async (task) => {
      const avant = { dueOn: task.dueOn, anchorOn: task.anchorOn ?? null };
      const apres = {
        dueOn: reportee(task),
        // Remettre les poubelles à demain ne change pas leur jour : la suite se
        // comptera toujours depuis la date d'origine.
        anchorOn: task.recurrence ? (task.anchorOn ?? task.dueOn) : null,
      };

      const reponse = await modifier(task, apres, async () => ({
        element: (await tasksApi.update(task.id, apres)).task,
      }));
      if (reponse) {
        proposerAnnulation(T.reportee(task.title, dateLongue(apres.dueOn)), () =>
          tasksApi.update(task.id, avant),
        );
      }
    },
    [modifier, proposerAnnulation],
  );

  const flagTask = useCallback(
    (task) => {
      const changement = { flagged: !task.flagged };
      return modifier(task, changement, async () => ({
        element: (await tasksApi.update(task.id, changement)).task,
      }));
    },
    [modifier],
  );

  /** Ajout à la volée : la ligne paraît avant la réponse. */
  const addTask = useCallback(
    (task) =>
      ajouter(
        { done: false, dueTime: null, recurrence: null, note: null, completedAt: null, position: null, subtasks: [], ...task },
        async () => ({ element: (await tasksApi.create(task)).task }),
      ),
    [ajouter],
  );

  /** @param {number[]} ids  l'ordre entier de la liste ; vide = par date */
  const reorderTasks = useCallback(
    async (listId, ids) => {
      setElements((precedents) =>
        precedents.map((task) => {
          if ((task.listId ?? null) !== listId) return task;
          const rang = ids.indexOf(task.id);
          return { ...task, position: rang === -1 ? null : rang };
        }),
      );
      try {
        await tasksApi.reorder(listId, ids);
      } catch (apiError) {
        signalerErreur(apiError.message);
        await refresh({ silent: true });
      }
    },
    [refresh, setElements, signalerErreur],
  );

  /**
   * La réponse n'est pas appliquée : en cochant deux étapes coup sur coup, la
   * première à revenir ignore encore la seconde, et la décocherait à l'écran.
   */
  const toggleSubtask = useCallback(
    (task, subtask) => {
      const done = !subtask.done;
      return modifier(
        task,
        { subtasks: task.subtasks.map((s) => (s.id === subtask.id ? { ...s, done } : s)) },
        async () => {
          await tasksApi.toggleSubtask(task.id, subtask.id, done);
        },
      );
    },
    [modifier],
  );

  const saveTask = useCallback(
    async (task) => {
      if (task.id) {
        const { id, ...champs } = task;
        await tasksApi.update(id, champs);
      } else {
        await tasksApi.create(task);
      }
      await refresh({ silent: true });
    },
    [refresh],
  );

  // Le panneau de saisie ne connaît que l'identifiant de la tâche qu'il édite.
  const removeTask = useCallback(
    async (id) => {
      const task = tasks.find((t) => t.id === id);
      if (!task) return;

      const reponse = await retirer(task, async () => {
        await tasksApi.remove(id);
      });
      if (reponse) proposerAnnulation(T.supprimee(task.title), () => tasksApi.restore(id));
    },
    [tasks, retirer, proposerAnnulation],
  );

  /** Vide les tâches faites de la vue, et d'elle seule, pour la personne choisie. */
  const purgeCompleted = useCallback(
    (vue, assigneeId) =>
      retirerPlusieurs(
        (task) =>
          task.done &&
          retient(task, vue) &&
          (assigneeId === null || task.assigneeId === assigneeId),
        async () => {
          await tasksApi.purgeCompleted({
            ...(vue.type === 'liste' ? { listId: vue.id ?? 'none' } : {}),
            ...(assigneeId === null ? {} : { assigneeId }),
          });
        },
      ),
    [retirerPlusieurs],
  );

  const saveList = useCallback(
    async ({ id, ...champs }) => {
      const { list } = id
        ? await tasksApi.updateList(id, champs)
        : await tasksApi.createList(champs);
      await refresh({ silent: true });
      return list;
    },
    [refresh],
  );

  const removeList = useCallback(
    async (id) => {
      await tasksApi.removeList(id);
      await refresh({ silent: true });
    },
    [refresh],
  );

  const moveUnlisted = useCallback(
    async (liste) => {
      const { ids } = await tasksApi.moveUnlisted(liste.id);
      await refresh({ silent: true });
      proposerAnnulation(T.sansListe.rangees(ids.length, liste.name), () =>
        Promise.all(ids.map((id) => tasksApi.update(id, { listId: null }))),
      );
    },
    [refresh, proposerAnnulation],
  );

  const removeUnlisted = useCallback(async () => {
    const { ids } = await tasksApi.removeUnlisted();
    await refresh({ silent: true });
    proposerAnnulation(T.sansListe.supprimees(ids.length), () =>
      Promise.all(ids.map((id) => tasksApi.restore(id))),
    );
  }, [refresh, proposerAnnulation]);

  return {
    tasks,
    lists: lists ?? AUCUNE_LISTE,
    status,
    error,
    dismissError,
    geste,
    oublierGeste: useCallback(() => setGeste(null), []),
    refresh,
    toggleTask,
    toggleSubtask,
    postponeTask,
    flagTask,
    addTask,
    reorderTasks,
    saveTask,
    removeTask,
    purgeCompleted,
    saveList,
    removeList,
    moveUnlisted,
    removeUnlisted,
  };
}
