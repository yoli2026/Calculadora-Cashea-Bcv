const V='cc-v4.4.1';
const OCR='cc-ocr-7.0.0'; // lector de facturas: se guarda aparte y no se borra al cambiar de versión
const ASSETS=['./','index.html','manifest.webmanifest','icon-192.png','icon-512.png','icon-maskable-512.png','apple-touch-icon.png','favicon.svg'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==V&&k!==OCR).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
// Red primero con 3 s de espera; si no responde o falla, se usa la copia guardada.
// Solo se guardan respuestas correctas (nunca páginas de error).
self.addEventListener('fetch',e=>{
  const r=e.request,u=new URL(r.url);
  if(r.method!=='GET'||u.origin!==location.origin)return; // las APIs de la tasa no se tocan
  if(/\/(ocr-[^\/]+\.js|spa\.traineddata(\.gz)?)$/.test(u.pathname)){ // lector de facturas: pesado y no cambia, primero la copia guardada
    e.respondWith(caches.open(OCR).then(c=>c.match(r).then(m=>m||fetch(r).then(res=>{if(res.ok)c.put(r,res.clone());return res}))));
    return;
  }
  const cached=()=>caches.match(r).then(m=>m||(r.mode==='navigate'?caches.match('index.html'):undefined));
  const net=fetch(r).then(res=>{
    if(res.ok&&res.type==='basic'){const cp=res.clone();caches.open(V).then(c=>c.put(r,cp))}
    return res;
  });
  const timeout=new Promise((_,rej)=>setTimeout(()=>rej(new Error('timeout')),3000));
  e.respondWith(Promise.race([net,timeout]).catch(()=>cached().then(m=>m||net.catch(()=>Response.error()))));
});
