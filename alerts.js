self.addEventListener('notificationclick',event=>{
 event.notification.close();
 event.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(tabs=>{
  const page=tabs.find(t=>t.url.startsWith(self.registration.scope));
  return page?.focus();
 }));
});
