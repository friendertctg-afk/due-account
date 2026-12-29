/* Due Account service worker v2.8.
   Cache-first with stale-while-revalidate: the app opens instantly from
   cache (and fully offline with the local ledger), while a fresh copy is
   fetched in the background so the next open has the newest version. */
const CACHE='due-account-v46';
const CORE=['./','./index.html','./manifest.json','./icon.svg'];
self.addEventListener('install',e=>{
  e.waitUntil(caches.open(CACHE).then(c=>Promise.all(CORE.map(u=>
    fetch(u,{cache:'reload'}).then(r=>{if(r&&r.ok)return c.put(u,r);}).catch(()=>{})
  ))).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',e=>{
  e.waitUntil(caches.keys().then(ks=>Promise.all(
    ks.filter(k=>k!==CACHE).map(k=>caches.delete(k))
  )).then(()=>clients.claim()));
});
function isCacheable(url){
  if(url.origin===self.location.origin)return true;
  /* Fonts and the Firebase SDK, so the page also renders/syncs offline. */
  return url.hostname==='fonts.googleapis.com'||url.hostname==='fonts.gstatic.com'
    ||(url.hostname==='www.gstatic.com'&&url.pathname.indexOf('/firebasejs/')>-1);
}
self.addEventListener('fetch',e=>{
  const req=e.request;
  if(req.method!=='GET')return;
  let url; try{url=new URL(req.url);}catch(err){return;}
  if(!isCacheable(url))return;
  const isPage=req.mode==='navigate'||url.pathname.endsWith('/')||url.pathname.endsWith('/index.html');
  e.respondWith(caches.open(CACHE).then(cache=>cache.match(isPage?'./index.html':req,{ignoreSearch:isPage}).then(hit=>{
    const network=fetch(req).then(res=>{
      if(res&&(res.ok||res.type==='opaque')){
        cache.put(isPage?'./index.html':req,res.clone()).catch(()=>{});
      }
      return res;
    }).catch(()=>null);
    if(hit){ e.waitUntil(network); return hit; }
    return network.then(res=>res||cache.match('./index.html').then(r=>r||cache.match('./')));
  })));
});
