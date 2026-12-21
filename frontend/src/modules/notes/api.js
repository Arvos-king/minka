import { api } from '../../lib/apiClient.js';

export const notesApi = {
  list: () => api.get('/notes/items'),
  get: (id) => api.get(`/notes/items/${id}`),
  create: (note) => api.post('/notes/items', note),

  /**
   * `expectedVersion` accompagne toute modification du texte : le serveur
   * refuse d'écrire si la note a bougé depuis, plutôt que d'écraser ce que
   * l'autre vient de taper. Omise pour l'épinglage, qui ne touche pas au texte.
   */
  update: (id, fields) => api.patch(`/notes/items/${id}`, fields),

  /** Cocher ne demande pas de version : chacun coche ses lignes sans gêner l'autre. */
  checkLines: (id, lineIds, checked) =>
    api.patch(`/notes/items/${id}/checks`, { lineIds, checked }),

  /** Par différences : l'étiquette que l'autre vient de poser n'est pas effacée. */
  changeLabels: (id, changes) => api.patch(`/notes/items/${id}/labels`, changes),

  /** Met à la corbeille ; `removeForever` efface. */
  remove: (id) => api.delete(`/notes/items/${id}`),

  trash: () => api.get('/notes/trash'),
  restore: (id) => api.post(`/notes/trash/${id}/restore`),
  removeForever: (id) => api.delete(`/notes/trash/${id}`),
  emptyTrash: () => api.delete('/notes/trash'),
};
