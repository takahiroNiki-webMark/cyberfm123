"use strict";
/* ============================================================
   Service Worker — アプリ本体（シェル）のオフラインキャッシュのみ。
   このアプリはネットワーク通信機能を持たない。写真はローカルの
   File System Access API / <input webkitdirectory> からのみ読み込み、
   一切のサーバーへ送信・問い合わせは行わない。
   ============================================================ */

const CACHE_NAME = "photoframe-shell-v1";

const SHELL_FILES = [
  "./",
  "./index.html",
  "./manifest.json",
  "./js/00-core.js",
  "./js/01.js",
  "./js/02.js",
  "./js/03.js",
  "./js/04.js",
  "./js/05.js",
  "./js/06.js",
  "./js/07.js",
  "./js/08.js",
  "./js/09.js",
  "./js/10.js",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-512-maskable.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(SHELL_FILES))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((names) => Promise.all(
        names.filter((n) => n !== CACHE_NAME).map((n) => caches.delete(n))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  // アプリシェルのみキャッシュファースト。それ以外の通信は発生しない設計。
  event.respondWith(
    caches.match(event.request).then((cached) => cached || fetch(event.request))
  );
});
