import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { describe, it } from 'node:test';

import { lireReglages, serviceConnu } from './reglagesPush.js';

const cle = crypto.randomBytes(32).toString('base64');
const contact = 'https://minka.example.fr';

describe('lireReglages', () => {
  it('reste éteint sans aucune variable', () => {
    assert.deepEqual(lireReglages({}), { actif: false });
    assert.deepEqual(lireReglages({ PUSH_PRIVATE_KEY: ' ', PUSH_CONTACT: '' }), { actif: false });
  });

  it('refuse une configuration à moitié remplie, en nommant la variable', () => {
    assert.throws(() => lireReglages({ PUSH_PRIVATE_KEY: cle }), /PUSH_CONTACT/);
    assert.throws(() => lireReglages({ PUSH_CONTACT: contact }), /PUSH_PRIVATE_KEY/);
  });

  it('déduit la clé publique, et accepte une clé telle que la donne openssl', () => {
    const reglages = lireReglages({ PUSH_PRIVATE_KEY: cle, PUSH_CONTACT: contact });
    assert.equal(Buffer.from(reglages.clePublique, 'base64url').length, 65);
    assert.match(reglages.clePrivee, /^[\w-]{43}$/);
    assert.equal(reglages.contact, contact);
  });

  it('refuse une clé de la mauvaise longueur, sans la recopier dans l’erreur', () => {
    const courte = crypto.randomBytes(24).toString('base64');
    assert.throws(
      () => lireReglages({ PUSH_PRIVATE_KEY: courte, PUSH_CONTACT: contact }),
      (erreur) => erreur.message.includes('PUSH_PRIVATE_KEY') && !erreur.message.includes(courte),
    );
  });

  it('refuse un contact qu’Apple rejetterait', () => {
    for (const faux of ['minka', 'http://minka.example.fr', 'https://localhost']) {
      assert.throws(() => lireReglages({ PUSH_PRIVATE_KEY: cle, PUSH_CONTACT: faux }), /PUSH_CONTACT/);
    }
  });
});

describe('serviceConnu', () => {
  it('accepte les services des navigateurs', () => {
    for (const adresse of [
      'https://fcm.googleapis.com/fcm/send/abc',
      'https://web.push.apple.com/abc',
      'https://updates.push.services.mozilla.com/wpush/v2/abc',
      'https://db5p.notify.windows.com/w/?token=abc',
    ]) {
      assert.equal(serviceConnu(adresse), true, adresse);
    }
  });

  it('refuse tout le reste', () => {
    for (const adresse of [
      'http://fcm.googleapis.com/fcm/send/abc',
      'https://fcm.googleapis.com:8443/abc',
      'https://192.168.1.10/abc',
      'https://fcm.googleapis.com.example.fr/abc',
      'https://fauxpush.apple.com/abc',
      'pas une adresse',
    ]) {
      assert.equal(serviceConnu(adresse), false, adresse);
    }
  });
});
