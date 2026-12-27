/* Scoped offline cache for the public research demonstration. No API, remote URLs or credentials. */
const CACHE="hlrd-safe-pages-offline-v13";
const prefix="hlrd-safe-pages-offline-";
const assets=["./guide.html","./guide.js","./chart-tools.js","./studio.js","./studio.css","./result-core.js","./notebook-results.js","./reports.html","./reports.js","./planner.html","./planner.js","./planner-core.js","./planner.css","./notebook.html","./notebook.js","./api.html","./api.js","./api-client.js","./","./index.html","./framework.html","./reproducibility.html","./legacy-links.js","./research-data.js","./research-ui.js","./analytics.html","./experiments.html","./lab.html","./live.html","./runner.html","./site.css","./shell.css","./shell.js","./theme.css","./theme.js","./analytics.css","./analytics.js","./analytics-core.js","./overview.js","./site.js","./framework.css","./framework.js","./formulation-repair.css","./workspace.js","./research.css","./study-core.js","./experiments.js","./lab.js","./runner.js","./offline.js","./campaign.json","./mh1-comparison.json","./studies/evidence.json","./studies/sensitivity.csv","./studies/ablation.csv","./studies/demand.csv","./downloads/release.json","./intermodal-yard.webp"];
const scope=self.registration.scope;
const paths=new Set(assets.map(p=>new URL(p,scope).pathname));
self.addEventListener("install",event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(assets)).then(()=>self.skipWaiting())));
self.addEventListener("activate",event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith(prefix)&&key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim())));
self.addEventListener("fetch",event=>{
 const req=event.request,url=new URL(req.url);
 if(req.method!=="GET"||url.origin!==location.origin||!url.href.startsWith(scope)||!paths.has(url.pathname))return;
 const key=new URL(url.pathname,url.origin).href;
 // Keep a coherent versioned snapshot; the next service-worker release refreshes it atomically.
 event.respondWith(caches.open(CACHE).then(async cache=>{
  const cached=await cache.match(key);
  return cached||fetch(req);
 }));
});
