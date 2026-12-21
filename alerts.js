self.addEventListener('notificationclick',event=>{
 event.notification.close();
 event.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(tabs=>{
  const page=tabs.find(t=>t.url.startsWith(self.registration.scope));
  return page?page.focus():self.clients.openWindow(self.registration.scope);
 }));
});

self.addEventListener('push',event=>{
 event.waitUntil(self.registration.showNotification('TOURNEO',{
  body:'Nouveau message de livraison',tag:'tourneo-message'
 }));
});
