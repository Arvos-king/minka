import { api } from '../../lib/apiClient.js';

export const tasksApi = {
  list: () => api.get('/tasks/items'),
  create: (task) => api.post('/tasks/items', task),
  update: (id, fields) => api.patch(`/tasks/items/${id}`, fields),
  toggleSubtask: (id, subtaskId, done) =>
    api.patch(`/tasks/items/${id}/subtasks/${subtaskId}`, { done }),
  remove: (id) => api.delete(`/tasks/items/${id}`),
  /** @param {{ listId?: number|'none', assigneeId?: number }} cible */
  purgeCompleted: (cible) => {
    const requete = new URLSearchParams(cible).toString();
    return api.delete(`/tasks/items/completed${requete ? `?${requete}` : ''}`);
  },

  createList: (list) => api.post('/tasks/lists', list),
  updateList: (id, fields) => api.patch(`/tasks/lists/${id}`, fields),
  removeList: (id) => api.delete(`/tasks/lists/${id}`),
};
