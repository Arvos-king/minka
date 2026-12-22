import { api } from '../../lib/apiClient.js';

export const tasksApi = {
  list: () => api.get('/tasks/items'),
  create: (task) => api.post('/tasks/items', task),
  update: (id, fields) => api.patch(`/tasks/items/${id}`, fields),
  toggleSubtask: (id, subtaskId, done) =>
    api.patch(`/tasks/items/${id}/subtasks/${subtaskId}`, { done }),
  remove: (id) => api.delete(`/tasks/items/${id}`),
  restore: (id) => api.post(`/tasks/items/${id}/restore`),
  /** @param {number[]} ids  vide = revenir au tri par date */
  reorder: (listId, ids) => api.put('/tasks/order', { listId, ids }),
  /** @param {{ listId?: number|'none', assigneeId?: number }} cible */
  purgeCompleted: (cible) => {
    const requete = new URLSearchParams(cible).toString();
    return api.delete(`/tasks/items/completed${requete ? `?${requete}` : ''}`);
  },

  /** Les rappels sur cet appareil. */
  pushKey: () => api.get('/tasks/push'),
  pushRegister: (device) => api.post('/tasks/push', device),
  pushForget: (endpoint) => api.delete('/tasks/push', { body: { endpoint } }),

  createList: (list) => api.post('/tasks/lists', list),
  updateList: (id, fields) => api.patch(`/tasks/lists/${id}`, fields),
  removeList: (id) => api.delete(`/tasks/lists/${id}`),

  /** Toutes les tâches sans liste d'un coup ; rend leurs identifiants. */
  moveUnlisted: (listId) => api.put('/tasks/unlisted', { listId }),
  removeUnlisted: () => api.delete('/tasks/unlisted'),
};
