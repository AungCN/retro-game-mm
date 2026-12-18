import type { AvailabilityState } from '../../game-runtime/contracts/types';

// ---------- service worker ----------
type UpdateListener = (waiting: ServiceWorker | null) => void;
const updateListeners = new Set<UpdateListener>();
let waitingWorker: ServiceWorker | null = null;

export function onUpdateAvailable(l: UpdateListener) {
  updateListeners.add(l);
  l(waitingWorker);
  return () => {
    updateListeners.delete(l);
  };
}

function setWaiting(w: ServiceWorker | null) {
  waitingWorker = w;
  updateListeners.forEach((l) => l(w));
}

export async function registerServiceWorker(): Promise<void> {
  if (!('serviceWorker' in navigator) || !import.meta.env.PROD) return;
  const reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
  if (reg.waiting && navigator.serviceWorker.controller) setWaiting(reg.waiting);
  reg.addEventListener('updatefound', () => {
    const sw = reg.installing;
    sw?.addEventListener('statechange', () => {
      if (sw.state === 'installed' && navigator.serviceWorker.controller) setWaiting(sw);
    });
  });
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!reloading) {
      reloading = true;
      location.reload();
    }
  });
}

export function applyUpdate() {
  waitingWorker?.postMessage('skip-waiting');
}

// ---------- connectivity ----------
export function onConnectivity(l: (online: boolean) => void) {
  const on = () => l(true);
  const off = () => l(false);
  window.addEventListener('online', on);
  window.addEventListener('offline', off);
  l(navigator.onLine);
  return () => {
    window.removeEventListener('online', on);
    window.removeEventListener('offline', off);
  };
}

// ---------- optional offline packages (PS1 emulator, chess engine) ----------
export interface OfflinePackage {
  id: 'emulator' | 'engine';
  manifestUrl: string;
  pathPrefix: string;
  cachePrefix: string;
}
export const EMULATOR_PACKAGE: OfflinePackage = { id: 'emulator', manifestUrl: '/emulator/precache-manifest.json', pathPrefix: '/emulator/', cachePrefix: 'emulator-' };
export const ENGINE_PACKAGE: OfflinePackage = { id: 'engine', manifestUrl: '/engines/precache-manifest.json', pathPrefix: '/engines/', cachePrefix: 'engine-' };

interface PackageManifest {
  version: string;
  urls: string[];
}

/**
 * A manifest entry must stay inside the package's folder on this origin after URL normalisation: browsers treat
 * `%2e%2e` like `..`, so a plain string check is not enough. Query strings and fragments are not allowed either.
 */
export function isPackageUrl(pkg: OfflinePackage, u: unknown, origin = location.origin): boolean {
  if (typeof u !== 'string' || !u.startsWith(pkg.pathPrefix) || u.length > 512 || /[?#\\]|%2e|%2f|%5c/i.test(u)) return false;
  try {
    const url = new URL(u, origin);
    return url.origin === origin && url.pathname === u && url.pathname.startsWith(pkg.pathPrefix);
  } catch {
    return false;
  }
}

async function fetchManifest(pkg: OfflinePackage): Promise<PackageManifest | null> {
  try {
    const res = await fetch(pkg.manifestUrl, { cache: 'no-cache' });
    if (!res.ok) return null;
    const m = (await res.json()) as PackageManifest;
    if (typeof m.version !== 'string' || !/^[0-9a-f]{16}$/.test(m.version) || !Array.isArray(m.urls)) return null;
    if (!m.urls.every((u) => isPackageUrl(pkg, u))) return null;
    return m;
  } catch {
    return null;
  }
}

export async function packageState(pkg: OfflinePackage): Promise<AvailabilityState> {
  if (!('caches' in window)) return 'UNSUPPORTED';
  const names = (await caches.keys()).filter((k) => k.startsWith(pkg.cachePrefix));
  const manifest = await fetchManifest(pkg);
  if (!manifest) return names.length ? 'OFFLINE_READY' : 'NOT_INSTALLED'; // offline with no manifest: trust what is installed
  const current = `${pkg.cachePrefix}${manifest.version}`;
  if (names.includes(current)) {
    const cache = await caches.open(current);
    const missing = (await Promise.all(manifest.urls.map((u) => cache.match(u)))).some((r) => !r);
    return missing ? 'OFFLINE_UNAVAILABLE' : 'OFFLINE_READY';
  }
  return names.length ? 'UPDATE_AVAILABLE' : 'NOT_INSTALLED';
}

/** Whether the package's files are published on this server at all (e.g. the optional engine was fetched at build time). */
export async function packagePublished(pkg: OfflinePackage): Promise<boolean> {
  return (await fetchManifest(pkg)) !== null || (await packageState(pkg)) === 'OFFLINE_READY';
}

/** Downloads the whole package into a new cache; removes older versions only after the new one is complete. */
export async function installPackage(pkg: OfflinePackage, onProgress: (done: number, total: number) => void): Promise<void> {
  const manifest = await fetchManifest(pkg);
  if (!manifest) throw new Error('This download is not available on this server. Are you online?');
  const name = `${pkg.cachePrefix}${manifest.version}`;
  const cache = await caches.open(name);
  const urls = [...manifest.urls, pkg.manifestUrl];
  try {
    let done = 0;
    for (const u of urls) {
      const res = await fetch(u, { cache: 'reload', credentials: 'same-origin' });
      if (!res.ok) throw new Error(`Download failed: ${u}`);
      await cache.put(u, res);
      onProgress(++done, urls.length);
    }
  } catch (err) {
    await caches.delete(name); // never leave a partial package that could look installed
    throw err;
  }
  for (const k of await caches.keys()) if (k.startsWith(pkg.cachePrefix) && k !== name) await caches.delete(k);
}

export async function removePackage(pkg: OfflinePackage): Promise<void> {
  for (const k of await caches.keys()) if (k.startsWith(pkg.cachePrefix)) await caches.delete(k);
}

// Emulator wrappers (existing call sites).
export const emulatorPackageState = () => packageState(EMULATOR_PACKAGE);
export const installEmulatorPackage = (onProgress: (done: number, total: number) => void) => installPackage(EMULATOR_PACKAGE, onProgress);
export const removeEmulatorPackage = () => removePackage(EMULATOR_PACKAGE);
