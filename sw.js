'use strict';
const CACHE = "ummahsalah-beta-shell-rp284-1";
const SCOPE = "/Ummatisalah-beta/";
const VERSION = "2026.12.27-RP284-BETA.1";
const REQUIRED_CORE = ['./', './index.html', './manifest.json', './version.json', './assets/js/mosque-data-layer.js', './assets/js/notification-receipts.js', './assets/data/masjid-al-iman-2026.json'];
const OPTIONAL_CORE = ['./icon-512.jpg'];
const scope = new URL(self.registration.scope);
const allowed = scope.origin === self.location.origin && scope.pathname === SCOPE && self.location.pathname === SCOPE+'sw.js';
const isBetaCache = name => /^ummahsalah-beta-shell-rp\d+-\d+$/.test(name);
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    if (!allowed) throw new Error('Beta service worker refuses unexpected scope');
    const cache = await caches.open(CACHE);
    await cache.addAll(REQUIRED_CORE.map(url => new Request(new URL(url, scope), {cache:'reload'})));
    const version = await cache.match(new URL('version.json',scope));
    const manifest = await cache.match(new URL('manifest.json',scope));
    const html = await cache.match(new URL('index.html',scope));
    const start = await cache.match(new URL('./',scope));
    if (!version || !manifest || !html || !start ||
        (await version.json()).version !== VERSION ||
        (await manifest.json()).version !== VERSION ||
        !(await html.text()).includes('name="app-version" content="'+VERSION+'"') ||
        !(await start.text()).includes('name="app-version" content="'+VERSION+'"'))
      throw new Error('Mixed beta runtime detected; prior worker stays active');
    await Promise.all(OPTIONAL_CORE.map(url => cache.add(new Request(new URL(url,scope),{cache:'reload'})).catch(()=>{})));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    if (!allowed) throw new Error('Wrong beta scope');
    for (const name of await caches.keys()) if (name !== CACHE && isBetaCache(name)) await caches.delete(name);
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  if (!allowed || event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== scope.origin || !url.pathname.startsWith(SCOPE)) return;
  const shell = event.request.mode === 'navigate' || [...REQUIRED_CORE,...OPTIONAL_CORE].some(p=>new URL(p,scope).pathname===url.pathname);
  if (!shell) return;
  event.respondWith((async () => {
    // Serve a coherent installed version; updates travel via SW installation.
    const cache = await caches.open(CACHE);
    const exact = await cache.match(event.request);
    if (exact) return exact;
    if (event.request.mode === 'navigate' && (url.pathname === SCOPE || url.pathname === SCOPE+'index.html')) {
      const index = await cache.match(new URL('index.html',scope));
      if(index) return index;
    }
    const canonical = [...REQUIRED_CORE,...OPTIONAL_CORE].find(p=>new URL(p,scope).pathname===url.pathname);
    if(canonical) { const result=await cache.match(new URL(canonical,scope)); if(result) return result; }
    // Never use origin-global caches or an unverified network shell.
    return new Response('Beta offline resource unavailable', {status:503});
  })());
});
// Deliberately no push or notificationclick handlers.
