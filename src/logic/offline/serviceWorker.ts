/// <reference lib="webworker" />
// The service worker, built as sw.js beside the page. It keeps the app's files so that it opens without a connection,
// and takes over as soon as a new version is kept. A page that is already open goes on with the version it started
// with; the next one that opens has the new one.
import type { OfflineFiles } from './files';
import { answer, forgetOlder, keepFiles } from './offlineCache';

declare const self: ServiceWorkerGlobalScope;

// Written in by the build, which is the only place that knows the names of the files.
const FILES: OfflineFiles = JSON.parse('__OFFLINE_FILES__');
const scope = () => self.registration.scope;

self.addEventListener('install', (event) => {
  event.waitUntil(keepFiles(FILES, scope(), caches).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(forgetOlder(FILES, scope(), caches).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (event) => {
  const response = answer(event.request, FILES, scope(), caches, fetch);
  if (response) event.respondWith(response);
});
