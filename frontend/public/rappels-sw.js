/*
 * Réception des rappels, en arrière-plan.
 *
 * Importé par le service worker que Workbox génère (voir `vite.config.js`) :
 * l'écrire à part évite de devoir reprendre à la main tout le cache hors ligne.
 * Le serveur envoie un message déjà rédigé, dans la langue de l'instance.
 */

self.addEventListener('push', (event) => {
  const { titre, corps, url, etiquette } = event.data?.json() ?? {};
  // Toujours montrer quelque chose : un message reçu en silence ferait retirer
  // l'autorisation par le téléphone.
  event.waitUntil(
    self.registration.showNotification(titre ?? 'Minka', {
      body: corps,
      icon: '/icon-192.png',
      tag: etiquette,
      // Une tâche qui revient remplace son rappel d'hier, mais sonne quand même.
      renotify: Boolean(etiquette),
      data: { url: url ?? '/' },
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url ?? '/', self.location.origin).href;

  event.waitUntil(
    (async () => {
      const [fenetre] = await self.clients.matchAll({ type: 'window' });
      if (!fenetre) return self.clients.openWindow(url);
      await fenetre.focus();
      return fenetre.navigate(url);
    })(),
  );
});
