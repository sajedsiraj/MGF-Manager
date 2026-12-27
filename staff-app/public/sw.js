// Shows reminders. The push that arrives is empty, so this asks the server what it's about.
self.addEventListener('install', () => self.skipWaiting()); self.addEventListener('activate', (ev) => ev.waitUntil(self.clients.claim()));
self.addEventListener('push', (ev) => ev.waitUntil((async () => {
  let notes = []; try { const r = await fetch('/api/nudges', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }); if (r.ok) notes = (await r.json()).notes; } catch (e) {}
  if (!notes.length) notes = [{ title: 'My Grill Friend', body: 'Open the app to see what’s new.', url: '/' }];
  await Promise.all(notes.map((n) => self.registration.showNotification(n.title, { body: n.body, icon: '/icons/icon-192.png', badge: '/icons/icon-192.png', data: { url: n.url } })));
})()));
self.addEventListener('notificationclick', (ev) => { ev.notification.close(); ev.waitUntil((async () => { const url = (ev.notification.data || {}).url || '/', open = (await self.clients.matchAll({ type: 'window' }))[0]; if (open) { try { await open.navigate(url); } catch (e) {} return open.focus(); } return self.clients.openWindow(url); })()); });
