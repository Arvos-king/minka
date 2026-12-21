import { useCallback, useState } from 'react';

import { useCollection } from '../../lib/useCollection.js';
import { tasksApi } from './api.js';
import { retient } from './vues.js';

const AUCUNE_LISTE = [];

/**
 * État de la liste de tâches.
 *
 * Le cycle commun vient de `useCollection`. Deux partis pris restent propres au
 * module :
 *
 *   — cocher est optimiste, c'est un geste rapide et souvent répété ; créer et
 *     modifier passent par un formulaire et attendent le serveur, comme dans le
 *     calendrier ;
 *   — cocher une tâche récurrente ne la termine pas, elle se replanifie. Sans
 *     un mot pour l'annoncer, on croirait qu'il ne s'est rien passé.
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
    modifier,
    retirer,
    retirerPlusieurs,
  } = useCollection(charger);

  /** Message éphémère annonçant la replanification d'une tâche récurrente. */
  const [replanification, setReplanification] = useState(null);

  const toggleTask = useCallback(
    async (task) => {
      const reponse = await modifier(task, { done: !task.done }, async () => {
        const data = await tasksApi.update(task.id, { done: !task.done });
        return { element: data.task, rescheduled: data.rescheduled };
      });

      if (reponse?.rescheduled) {
        setReplanification({ titre: reponse.element.title, dueOn: reponse.element.dueOn });
        // La tâche repart avec une nouvelle échéance : elle change de rang.
        await refresh({ silent: true });
      }
    },
    [modifier, refresh],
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

      await retirer(task, async () => {
        await tasksApi.remove(id);
      });
    },
    [tasks, retirer],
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

  return {
    tasks,
    lists: lists ?? AUCUNE_LISTE,
    status,
    error,
    dismissError,
    replanification,
    dismissReplanification: useCallback(() => setReplanification(null), []),
    refresh,
    toggleTask,
    toggleSubtask,
    saveTask,
    removeTask,
    purgeCompleted,
    saveList,
    removeList,
  };
}
