(function installUmmahSalahNotificationReceipts(root) {
  'use strict';
  const DB_NAME = 'ummahsalah-beta-notification-receipts-v1';
  const STORE_NAME = 'receipts';
  const RECEIPT_TTL_MS = 14 * 24 * 60 * 60 * 1000;
  const OPEN_TIMEOUT_MS = 1500;
  const CLAIM_TIMEOUT_MS = 2000;
  let databasePromise = null;

  function buildTag(kind, mosqueId, prayerDate, prayer, scheduledAt, timezone) {
    const type = kind === 'iqamah' ? 'iqamah' : 'adhan';
    const epoch = typeof scheduledAt === 'number' ? Math.trunc(scheduledAt) : Date.parse(scheduledAt);
    if (!Number.isFinite(epoch) || !/^\d{4}-\d{2}-\d{2}$/.test(String(prayerDate || ''))) return '';
    const name = String(prayer || '').toLowerCase();
    if (!/^[a-z]{3,10}$/.test(name)) return '';
    const identity = [type, String(mosqueId || ''), prayerDate, name, String(epoch), String(timezone || 'UTC')].join('|');
    let a = 0x811c9dc5, b = 0x9e3779b9;
    for (let i = 0; i < identity.length; i++) {
      const code = identity.charCodeAt(i);
      a = Math.imul(a ^ code, 0x01000193);
      b = Math.imul(b ^ code, 0x85ebca6b);
    }
    const digest = (a >>> 0).toString(36) + (b >>> 0).toString(36);
    return `ummahsalah-v1-${type}-${name}-${epoch}-${digest}`;
  }

  function openDatabase() {
    if (!root.indexedDB || typeof root.indexedDB.open !== 'function') return Promise.resolve(null);
    if (databasePromise) return databasePromise;
    databasePromise = new Promise((resolve) => {
      let settled = false;
      let request;
      const finish = value => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(value);
      };
      const timer = setTimeout(() => finish(null), OPEN_TIMEOUT_MS);
      try {
        request = root.indexedDB.open(DB_NAME, 1);
        request.onupgradeneeded = () => {
          const db = request.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.createObjectStore(STORE_NAME, { keyPath: 'key' });
          }
        };
        request.onsuccess = () => {
          const db = request.result;
          if (settled) { try { db.close(); } catch (e) {} return; }
          db.onversionchange = () => { try { db.close(); } catch (e) {} databasePromise = null; };
          finish(db);
        };
        request.onerror = () => finish(null);
        request.onblocked = () => finish(null);
      } catch (error) { finish(null); }
    }).then(db => {
      if (!db) databasePromise = null;
      return db;
    });
    return databasePromise;
  }

  async function claim() { return null; }

    root.UmmahSalahNotificationReceipts = Object.freeze({ buildTag, claim });
})(typeof self !== 'undefined' ? self : globalThis);
