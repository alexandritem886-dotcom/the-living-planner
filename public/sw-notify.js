/* Imported into the generated service worker via workbox.importScripts. */
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  var scope = self.registration.scope;
  var targetUrl = new URL('reminders', scope).href;
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (clientsList) {
      for (var i = 0; i < clientsList.length; i += 1) {
        var client = clientsList[i];
        if (client && 'focus' in client) {
          return client.focus().then(function () {
            if ('navigate' in client) {
              return client.navigate(targetUrl).catch(function () {});
            }
            return undefined;
          });
        }
      }
      if (self.clients.openWindow) return self.clients.openWindow(targetUrl);
      return undefined;
    }),
  );
});
