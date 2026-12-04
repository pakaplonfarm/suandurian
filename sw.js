// Service Worker — สวนทุเรียน PWA
// อัปเดต version เมื่อต้องการ clear cache
const VERSION = 'v2.2';
const CACHE = 'suandurian-' + VERSION;

// ไฟล์ที่ cache ไว้ใช้ offline
const PRECACHE = [
  '/suandurian/',
  '/suandurian/index.html',
  '/suandurian/manifest.json',
  '/suandurian/icon-192.png',
  '/suandurian/apple-touch-icon.png',
  'https://fonts.googleapis.com/css2?family=Noto+Serif+Thai:wght@600;700&family=Sarabun:wght@300;400;500;600&display=swap',
  'https://www.gstatic.com/firebasejs/10.12.0/firebase-app-compat.js',
  'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore-compat.js',
];

// Install — cache ไฟล์หลัก
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE).then(cache => {
      // cache ทีละไฟล์ ถ้าอันไหน fail ก็ข้ามไป
      return Promise.allSettled(
        PRECACHE.map(url => cache.add(url).catch(() => {}))
      );
    }).then(() => self.skipWaiting())
  );
});

// Activate — ลบ cache เก่า
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys.filter(k => k !== CACHE).map(k => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

function isPage(request) {
  if (request.mode === 'navigate' || request.destination === 'document') return true;
  const u = new URL(request.url);
  return u.origin === self.location.origin &&
    (u.pathname.endsWith('/') || u.pathname.endsWith('/index.html'));
}

self.addEventListener('fetch', event => {
  const req = event.request;
  // ไม่ cache Firebase API calls (ต้องการ real-time)
  if (req.url.includes('firestore.googleapis.com') ||
      req.url.includes('firebase.googleapis.com') ||
      req.method !== 'GET') {
    return;
  }

  // หน้าเว็บ (index.html): โหลดจาก network ก่อนเสมอ → ได้เวอร์ชันใหม่ทันทีที่อัปโหลด
  // ถ้าออฟไลน์ค่อยใช้ของที่ cache ไว้
  if (isPage(req)) {
    event.respondWith(
      fetch(req, { cache: 'no-store' }).then(response => {
        if (response.ok) {
          const clone = response.clone();
          caches.open(CACHE).then(cache => cache.put('/suandurian/index.html', clone));
        }
        return response;
      }).catch(() =>
        caches.match(req).then(c => c || caches.match('/suandurian/index.html'))
      )
    );
    return;
  }

  // ไฟล์อื่น (ฟอนต์, Firebase SDK, ไอคอน): ใช้ cache ก่อน
  event.respondWith(
    caches.match(req).then(cached => {
      if (cached) return cached;
      return fetch(req).then(response => {
        if (response.ok) {
          const clone = response.clone();
          caches.open(CACHE).then(cache => cache.put(req, clone));
        }
        return response;
      });
    })
  );
});
