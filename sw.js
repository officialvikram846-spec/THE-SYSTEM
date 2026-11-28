
// ============================================
// THE SYSTEM - SERVICE WORKER
// OFFLINE SUPPORT
// ============================================

const CACHE_NAME = "the-system-v1";

const APP_FILES = [
    "./",
    "./index.html",
    "./style.css",
    "./app.js",
    "./manifest.json",
    "./icon-192.png",
    "./icon-512.png"
];

// INSTALL: Save the app files for offline use
self.addEventListener("install", (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME).then((cache) => {
            return cache.addAll(APP_FILES);
        })
    );

    self.skipWaiting();
});

// ACTIVATE: Remove old versions of the app cache
self.addEventListener("activate", (event) => {
    event.waitUntil(
        caches.keys().then((cacheNames) => {
            return Promise.all(
                cacheNames
                    .filter((name) =>
                        name.startsWith("the-system-") &&
                        name !== CACHE_NAME
                    )
                    .map((name) => caches.delete(name))
            );
        })
    );

    self.clients.claim();
});

// FETCH: Load cached files when offline
self.addEventListener("fetch", (event) => {

    if (event.request.method !== "GET") return;

    const requestURL = new URL(event.request.url);

    // Only handle files from this app's own origin
    if (requestURL.origin !== self.location.origin) return;

    // For page navigation, try the network first
    if (event.request.mode === "navigate") {

        event.respondWith(
            fetch(event.request)
                .then((response) => {
                    if (response.ok) {
                        const copy = response.clone();

                        caches.open(CACHE_NAME).then((cache) => {
                            cache.put("./index.html", copy);
                        });
                    }

                    return response;
                })
                .catch(async () => {
                    return (
                        await caches.match("./index.html")
                    ) || Response.error();
                })
        );

        return;
    }

    // For CSS, JavaScript, icons and other assets:
    // Try the cache first, then the network.
    event.respondWith(
        caches.match(event.request).then((cachedResponse) => {
            if (cachedResponse) {
                return cachedResponse;
            }

            return fetch(event.request).then((response) => {
                if (response.ok) {
                    const copy = response.clone();

                    caches.open(CACHE_NAME).then((cache) => {
                        cache.put(event.request, copy);
                    });
                }

                return response;
            });
        })
    );
});
