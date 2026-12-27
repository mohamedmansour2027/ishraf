// بيخلي التطبيق يفتح على طول ومن غير نت
var CACHE = "ishraf-v2";
var FB = "https://www.gstatic.com/firebasejs/13.5.1/firebase-";
var FILES = ["./", "index.html", "apple-touch-icon.png"];
var EXTRA = [FB + "app-compat.js", FB + "auth-compat.js", FB + "firestore-compat.js"];

self.addEventListener("install", function(e){
  e.waitUntil(caches.open(CACHE).then(function(c){
    return c.addAll(FILES).then(function(){
      return Promise.all(EXTRA.map(function(u){
        return fetch(u, {mode:"no-cors"}).then(function(r){ return c.put(u, r); }).catch(function(){});
      }));
    });
  }).then(function(){ return self.skipWaiting(); }));
});

self.addEventListener("activate", function(e){
  e.waitUntil(caches.keys().then(function(keys){
    return Promise.all(keys.filter(function(k){ return k !== CACHE; }).map(function(k){ return caches.delete(k); }));
  }).then(function(){ return self.clients.claim(); }));
});

self.addEventListener("fetch", function(e){
  var url = e.request.url;
  var ours = url.indexOf(self.location.origin) === 0;
  if (e.request.method !== "GET" || (!ours && url.indexOf(FB) !== 0)) return;
  // صفحة التطبيق بس؛ أي رابط تاني (زي ملف APK) ميتحفظش مكانها
  var path = url.split(/[?#]/)[0], root = self.registration.scope;
  var page = e.request.mode === "navigate" && (path === root || path === root + "index.html");
  if (path.slice(-4) === ".apk") return;
  var saved = function(){ return caches.match(e.request, {ignoreSearch:true}).then(function(r){ return r || (page ? caches.match("index.html") : null); }); };
  // no-cache: نسأل السيرفر كل مرة عشان التحديث يوصل
  var net = fetch(e.request, ours ? {cache:"no-cache"} : undefined).then(function(r){
    if (r.ok || r.type === "opaque"){ var copy = r.clone(); caches.open(CACHE).then(function(c){ c.put(page ? "index.html" : e.request, copy); }); }
    return r;
  });
  e.waitUntil(net.then(function(){}, function(){}));
  // الصفحة بتفتح من المحفوظ على طول، والنت بيحدّث المحفوظ في الخلفية
  // (ولو فيه نسخة أحدث، التطبيق نفسه بيطلب التحديث بعد ثواني)
  if (page){
    e.respondWith(caches.open(CACHE).then(function(c){ return c.match("index.html"); }).then(function(r){ return r || net; }));
    return;
  }
  e.respondWith(net.catch(function(){ return saved().then(function(r){ return r || Response.error(); }); }));
});
