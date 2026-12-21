import { useCallback, useEffect, useState } from 'react';

import { tasksApi } from './api.js';
import { T } from './textes.js';

/** Le service worker peut ne jamais venir — en développement, par exemple. */
const ATTENTE_SW = 5000;

const versOctets = (cle) =>
  Uint8Array.from(atob(cle.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

function memeCle(tampon, cle) {
  if (!tampon) return false;
  const [a, b] = [new Uint8Array(tampon), versOctets(cle)];
  return a.length === b.length && a.every((octet, i) => octet === b[i]);
}

const estIOS = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  // Un iPad récent se présente comme un Mac ; les Mac, eux, n'ont pas d'écran tactile.
  (navigator.userAgent.includes('Macintosh') && navigator.maxTouchPoints > 1);

function possible() {
  return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
}

async function abonnementEnCours() {
  const sw = await navigator.serviceWorker.getRegistration();
  return (await sw?.pushManager.getSubscription()) ?? null;
}

const pourLeServeur = (abonnement) => {
  const { endpoint, keys } = abonnement.toJSON();
  return { endpoint, keys };
};

/**
 * Les rappels sur cet appareil. Chaque téléphone se règle séparément : c'est le
 * navigateur qui donne l'autorisation, et il ne la donne que pour lui.
 *
 * `etat` :
 *   — null : pas encore su, ou rappels éteints sur le serveur ; rien à montrer ;
 *   — 'installer' : iPhone, où il faut d'abord ajouter Minka à l'écran d'accueil ;
 *   — 'impossible' : navigateur trop ancien, ou adresse sans HTTPS ;
 *   — 'bloque' : refusé, et seuls les réglages du téléphone peuvent y revenir ;
 *   — 'inactif' ou 'actif'.
 */
export function useRappels() {
  const [cle, setCle] = useState(null);
  const [etat, setEtat] = useState(null);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState(null);

  useEffect(() => {
    let vivant = true;

    async function constater() {
      const { publicKey } = await tasksApi.pushKey();
      if (!publicKey) return null;
      if (vivant) setCle(publicKey);

      if (!possible()) return estIOS() && !navigator.standalone ? 'installer' : 'impossible';
      if (Notification.permission === 'denied') return 'bloque';

      const abonnement = await abonnementEnCours();
      if (!abonnement || Notification.permission !== 'granted') return 'inactif';
      // La clé du serveur a changé : cet abonnement-là ne recevrait plus rien.
      if (!memeCle(abonnement.options.applicationServerKey, publicKey)) return 'inactif';

      // On le redit au serveur : une base restaurée, ou un autre compte sur ce
      // téléphone, et l'appareil se croirait inscrit à tort.
      await tasksApi.pushRegister(pourLeServeur(abonnement));
      return 'actif';
    }

    constater()
      // Hors ligne, ou serveur en retard d'une version : rien à montrer.
      .catch(() => null)
      .then((constat) => vivant && setEtat(constat));
    return () => {
      vivant = false;
    };
  }, []);

  /** Une action à la fois, et toute erreur montrée sous le bouton. */
  const agir = useCallback(async (action) => {
    setErreur(null);
    setEnCours(true);
    try {
      setEtat(await action());
    } catch (e) {
      setErreur(e.message);
    } finally {
      setEnCours(false);
    }
  }, []);

  const activer = useCallback(
    () =>
      agir(async () => {
        // En premier : l'iPhone n'accepte la question que dans la foulée du geste.
        const permission = await Notification.requestPermission();
        if (permission !== 'granted') return permission === 'denied' ? 'bloque' : 'inactif';

        const sw = await Promise.race([
          navigator.serviceWorker.ready,
          new Promise((_, rejeter) => {
            setTimeout(() => rejeter(new Error(T.rappels.echec)), ATTENTE_SW);
          }),
        ]);

        // Un abonnement pris avec une autre clé empêcherait d'en prendre un neuf.
        await (await sw.pushManager.getSubscription())?.unsubscribe();
        const abonnement = await sw.pushManager
          .subscribe({ userVisibleOnly: true, applicationServerKey: versOctets(cle) })
          .catch(() => {
            throw new Error(T.rappels.echec);
          });

        try {
          await tasksApi.pushRegister({ ...pourLeServeur(abonnement), welcome: true });
        } catch (e) {
          await abonnement.unsubscribe();
          throw e;
        }
        return 'actif';
      }),
    [agir, cle],
  );

  const desactiver = useCallback(
    () =>
      agir(async () => {
        const abonnement = await abonnementEnCours();
        if (abonnement) {
          // Le téléphone d'abord : même si le serveur ne répond pas, plus rien
          // n'arrivera, et il oubliera l'appareil au premier envoi refusé.
          await abonnement.unsubscribe();
          await tasksApi.pushForget(abonnement.endpoint).catch(() => {});
        }
        return 'inactif';
      }),
    [agir],
  );

  return { etat, enCours, erreur, activer, desactiver };
}
