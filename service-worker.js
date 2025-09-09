const CACHE_NAME = 'focusflow-cache-v1';
const URLS_TO_CACHE = [
    '/',
    '/index.html',
    '/style.css',
    '/app.js',
    '/manifest.json',
    '/icons/icon-192x192.png',
    '/icons/icon-512x512.png',
    'https://actions.google.com/sounds/v1/alarms/alarm_clock.ogg',
    'https://actions.google.com/sounds/v1/alarms/tick_tock_clock.ogg'
];

// Evento de instalación: se dispara cuando el service worker se instala.
self.addEventListener('install', event => {
    console.log('Service Worker: Instalando...');
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then(cache => {
                console.log('Service Worker: Cacheando archivos estáticos');
                return cache.addAll(URLS_TO_CACHE);
            })
            .then(() => self.skipWaiting()) // Forzar la activación del nuevo SW
    );
});

// Evento de activación: se dispara cuando el service worker se activa.
self.addEventListener('activate', event => {
    console.log('Service Worker: Activando...');
    event.waitUntil(
        caches.keys().then(cacheNames => {
            return Promise.all(
                cacheNames.map(cache => {
                    if (cache !== CACHE_NAME) {
                        console.log('Service Worker: Limpiando caché antigua:', cache);
                        return caches.delete(cache);
                    }
                })
            );
        })
    );
    return self.clients.claim(); // Tomar control inmediato de las páginas
});

// Evento fetch: se dispara para cada solicitud de red.
// Estrategia: Cache First
self.addEventListener('fetch', event => {
    event.respondWith(
        caches.match(event.request)
            .then(response => {
                // Si la respuesta está en la caché, la retornamos
                if (response) {
                    // console.log('Service Worker: Sirviendo desde caché:', event.request.url);
                    return response;
                }

                // Si no, hacemos la solicitud a la red
                // console.log('Service Worker: Solicitando a la red:', event.request.url);
                return fetch(event.request).then(
                    (response) => {
                        // Opcional: si queremos cachear nuevas solicitudes dinámicamente
                        // No es estrictamente 'Cache First', pero es una buena práctica para offline
                        if(!response || response.status !== 200 || response.type !== 'basic') {
                            return response;
                        }
                        
                        const responseToCache = response.clone();
                        caches.open(CACHE_NAME)
                            .then(cache => {
                                cache.put(event.request, responseToCache);
                            });
                        
                        return response;
                    }
                );
            })
    );
});