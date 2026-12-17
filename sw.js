// Service Worker ی سادە بۆ دامەزراندنی ئەپ (هیچ شتێک cache ناکات)
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => {});
