const CACHE_NAME = "tibbiya-v2.1.0";
const OFFLINE_PAGES_CACHE = "tibbiya-offline-pages-v1";
const STATIC_ASSETS = ["/icon.svg", "/manifest.webmanifest"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(STATIC_ASSETS)).catch(() => {}),
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  const keep = new Set([CACHE_NAME, OFFLINE_PAGES_CACHE]);
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => !keep.has(k)).map((k) => caches.delete(k)))),
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (
    url.pathname.startsWith("/api/") ||
    url.pathname.startsWith("/auth/") ||
    url.pathname.startsWith("/admin") ||
    url.pathname.startsWith("/login")
  ) {
    return;
  }

  // مسار القراءة بدون نت: NetworkFirst مع حفظ النسخة والرجوع إليها عند انقطاع الإنترنت
  if (request.mode === "navigate") {
    if (url.pathname === "/student/offline") {
      event.respondWith(
        fetch(request)
          .then((res) => {
            if (res.ok && !res.redirected) {
              const copy = res.clone();
              caches.open(OFFLINE_PAGES_CACHE).then((c) => c.put("/student/offline", copy));
            }
            return res;
          })
          .catch(() => caches.match("/student/offline")),
      );
      return;
    }

    if (url.pathname.startsWith("/student")) {
      event.respondWith(
        fetch(request).catch(async () => {
          const cachedOffline = await caches.match("/student/offline");
          if (cachedOffline) return cachedOffline;
          return Response.error();
        }),
      );
      return;
    }
    return;
  }

  if (url.pathname.startsWith("/_next/data/")) return;

  if (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/images/") ||
    url.pathname === "/icon.svg" ||
    url.pathname === "/manifest.webmanifest"
  ) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request).then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
            }
            return res;
          }),
      ),
    );
  }
});

// استقبال إشعارات الهاتف الفورية حتى عند إغلاق التطبيق تماماً
self.addEventListener("push", (event) => {
  let data = {
    title: "منصة طبية — إشعار جديد",
    body: "افتح المنصة للاطلاع على آخر التحديثات.",
    url: "/dashboard",
    tag: "tibbiya-alert",
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      if (parsed && typeof parsed === "object") {
        data = {
          title: parsed.title || data.title,
          body: parsed.body || data.body,
          url: parsed.url || data.url,
          tag: parsed.tag || data.tag,
        };
      }
    } catch {
      try {
        const text = event.data.text();
        if (text) data.body = text;
      } catch {}
    }
  }

  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      icon: "/icon.svg",
      badge: "/icon.svg",
      dir: "rtl",
      lang: "ar",
      tag: data.tag,
      renotify: true,
      vibrate: [140, 70, 140],
      data: { url: data.url },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl =
    (event.notification.data && event.notification.data.url) || "/dashboard";

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        if (new URL(client.url).origin === self.location.origin) {
          if ("navigate" in client) client.navigate(targetUrl);
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    }),
  );
});
