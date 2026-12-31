import {createRoot, type Root} from 'react-dom/client';
import {flushSync} from 'react-dom';
import App from './App.tsx';
import {StandbyLifecycle} from './game/standbyLifecycle';
import './index.css';

const mount = document.getElementById('root')!;
let root: Root | null = null;
let resumeTimer = 0;
const RESTART_KEY = 'aramar-standby-restart';

function mountGame() {
  if (root) return;
  root = createRoot(mount);
  root.render(<App />);
}

function enterStandby() {
  window.clearTimeout(resumeTimer);
  // Unmount runs the existing engine/radio effects' disposers synchronously.
  // No simulation, animation loop, audio, or WebGL context remains active.
  if (root) {
    const current = root;
    root = null;
    flushSync(() => current.unmount());
  }
  const label = document.createElement('div');
  label.className = 'standby-screen';
  label.setAttribute('role', 'status');
  label.textContent = 'Costa de Aramar · Em espera';
  mount.replaceChildren(label);
}

function restartGame() {
  window.clearTimeout(resumeTimer);
  try { sessionStorage.setItem(RESTART_KEY, String(Date.now())); } catch {}
  // Reset module-level GLB/texture caches as well as all transient React
  // state. localStorage and IndexedDB remain intact.
  window.location.reload();
}
const lifecycle = new StandbyLifecycle(enterStandby, restartGame);

function onVisibility() {
  if (document.hidden) {
    lifecycle.background();
  } else if (lifecycle.isStandby) {
    // Allow native resume to arrive first; browser alone has a fallback.
    window.clearTimeout(resumeTimer);
    resumeTimer = window.setTimeout(() => {
      if (!document.hidden && lifecycle.isStandby) lifecycle.foreground(true, true);
    }, 180);
  }
}
document.addEventListener('visibilitychange', onVisibility);
window.addEventListener('pagehide', () => lifecycle.background());
window.addEventListener('pageshow', () => {
  if (lifecycle.isStandby && !document.hidden) lifecycle.foreground(true);
});
window.addEventListener('aramar:native-background', () => lifecycle.background(true));
window.addEventListener('aramar:native-resume', () => {
  // A late native callback after a browser-triggered reload must not reload
  // a newly initialized document a second time.
  let recentlyRestarted = false;
  try { recentlyRestarted = Date.now() - Number(sessionStorage.getItem(RESTART_KEY) || 0) < 2000; } catch {}
  if (recentlyRestarted && !lifecycle.isStandby) return;
  lifecycle.foreground(!document.hidden, true);
});

if (document.hidden) lifecycle.background();
else mountGame();
