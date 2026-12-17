// "Install app" support. Chromium browsers fire `beforeinstallprompt` when the site is installable; we keep the event
// and show our own button. Safari and Firefox do not fire it (Safari: Share → Add to Dock / Home Screen).
interface InstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let deferred: InstallPromptEvent | null = null;
const listeners = new Set<(available: boolean) => void>();
const notify = () => listeners.forEach((l) => l(deferred !== null));

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault(); // suppress the browser's own mini-infobar; the header button is the single entry point
    deferred = e as InstallPromptEvent;
    notify();
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    notify();
  });
}

export function onInstallAvailable(l: (available: boolean) => void) {
  listeners.add(l);
  l(deferred !== null);
  return () => {
    listeners.delete(l);
  };
}

/** Must be called from a user gesture. Returns the user's choice, or null when no prompt is available. */
export async function promptInstall(): Promise<'accepted' | 'dismissed' | null> {
  const e = deferred;
  if (!e) return null;
  deferred = null; // a prompt event can be used only once
  notify();
  await e.prompt();
  return (await e.userChoice).outcome;
}
