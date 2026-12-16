// App shell offline: the page and its icons come from the cache, refreshed in the background.
// Google Fonts are cached on first use. Google sign-in and Drive calls always go to the network.
const V='monbook-v63';
const SHELL=['./','./index.html','./boot.js?v=63','./app.js?v=63','./manifest.webmanifest','./icon-180.png','./icon-192.png','./icon-512.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==V).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  const r=e.request,u=new URL(r.url);
  if(r.method!=='GET')return;
  const font=u.hostname==='fonts.googleapis.com'||u.hostname==='fonts.gstatic.com';
  const own=u.origin===location.origin;
  if(!own&&!font)return;
  if(own&&r.mode==='navigate'){
    // only the app page is stored as the app; other pages (raccourci.html) never replace it offline
    if(!/\/(index\.html)?$/.test(u.pathname)){e.respondWith(fetch(r).catch(()=>caches.match(r)));return}
    // network first for the page so updates show up (no-cache: ask GitHub every time, never the 10-minute HTTP cache), cache when offline
    e.respondWith(fetch(r.url,{cache:'no-cache',credentials:'same-origin'}).then(res=>{if(res.ok){const cp=res.clone();caches.open(V).then(c=>c.put('./index.html',cp))}return res}).catch(()=>caches.match('./index.html')));return}
  e.respondWith(caches.match(r).then(hit=>{const net=fetch(r).then(res=>{if(res.ok||res.type==='opaque'){const cp=res.clone();caches.open(V).then(c=>c.put(r,cp))}return res}).catch(()=>hit);return hit||net}));
});
