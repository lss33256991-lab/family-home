/* 우리집 푸시 알림 처리 (서비스 워커에 포함됨) */
self.addEventListener('push', (event) => {
  let payload = {};
  try { payload = event.data ? event.data.json() : {}; } catch (e) { payload = { data: { title: '우리집', body: event.data && event.data.text() } }; }
  const d = payload.data || payload.notification || {};
  const title = d.title || '우리집';
  event.waitUntil(
    self.registration.showNotification(title, {
      body: d.body || '',
      icon: '/icon-192.png',
      badge: '/icon-192.png',
      tag: d.tag || undefined,
      renotify: !!d.tag,
      data: { link: d.link || '/' },
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const link = (event.notification.data && event.notification.data.link) || '/';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const c of list) {
        if ('focus' in c) { c.navigate ? c.navigate(link).catch(() => {}) : null; return c.focus(); }
      }
      return self.clients.openWindow(link);
    }),
  );
});
