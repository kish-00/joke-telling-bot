const CACHE_VERSION = "got-jokes-v8";

const APP_SHELL = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./favicon.svg",
  "./styles/main.css",
  "./src/main.js",
  "./src/api.js",
  "./src/speech.js",
  "./src/settings.js",
  "./src/reactions.js",
  "./src/ui.js",
  "./src/fallbackJokes.js",
  "./assets/dancing-robot.gif",
  "./assets/dancing-robot.webp"
];

function networkFirst(request) {
  return fetch(request)
    .then((response) => {
      if (response && response.status === 200 && response.type === "basic") {
        const copy = response.clone();
        caches.open(CACHE_VERSION).then((cache) => cache.put(request, copy));
      }

      return response;
    })
    .catch(() => caches.match(request));
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_VERSION)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_VERSION)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;

  if (request.method !== "GET") {
    return;
  }

  const url = new URL(request.url);

  if (url.origin !== self.location.origin) {
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(
      networkFirst(request).then(
        (response) => response || caches.match("./index.html")
      )
    );

    return;
  }

  // Assets are network-first so a deploy is visible on the very next load.
  // The cache only answers when the network is unavailable (offline use);
  // serving cache-first here once pinned a stale stylesheet, because the
  // precache fetched it inside the origin's short-lived HTTP cache window.
  event.respondWith(
    networkFirst(request).then(
      (response) =>
        response ||
        new Response("Offline", {
          status: 504,
          statusText: "Offline",
          headers: { "Content-Type": "text/plain" }
        })
    )
  );
});