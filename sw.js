const CACHE_PREFIX = 'harusuhak-';
const CACHE = 'harusuhak-v3';
const FILES = [
  './',
  './index.html',
  './styles.css',
  './problem-bank.js',
  './app.js',
  './manifest.json',
  './icon.svg'
];

function offlineFallbackResponse() {
  return new Response('오프라인 상태입니다. 인터넷 연결을 확인한 뒤 다시 시도해 주세요.', {
    status: 503,
    statusText: 'Service Unavailable',
    headers: { 'Content-Type': 'text/plain; charset=utf-8' }
  });
}

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE).then(cache => cache.addAll(FILES))
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys =>
        Promise.all(
          keys
            .filter(k => k.startsWith(CACHE_PREFIX) && k !== CACHE)
            .map(k => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', event => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  // 네비게이션 요청: Network-First + 오프라인 ./index.html 폴백
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request)
        .then(response => {
          if (response && response.ok && response.type === 'basic') {
            const copy = response.clone();
            event.waitUntil(
              caches.open(CACHE).then(cache => cache.put('./index.html', copy))
            );
          }
          return response;
        })
        .catch(() =>
          caches.match(event.request)
            .then(res => res || caches.match('./index.html'))
            .then(res => res || caches.match('./'))
            .then(res => res || offlineFallbackResponse())
        )
    );
    return;
  }

  // 동일 출처 정적 자산: Stale-While-Revalidate + waitUntil 보장
  event.respondWith(
    caches.match(event.request).then(cached => {
      const networkFetch = fetch(event.request)
        .then(response => {
          if (response && response.status === 200 && response.type === 'basic') {
            const copy = response.clone();
            return caches.open(CACHE)
              .then(cache => cache.put(event.request, copy))
              .then(() => response);
          }
          return response;
        })
        .catch(() =>
          cached ||
          caches.match(event.request, { ignoreSearch: true })
            .then(fallback => fallback || offlineFallbackResponse())
        );

      if (cached) {
        event.waitUntil(networkFetch);
        return cached;
      }
      return networkFetch;
    })
  );
});
