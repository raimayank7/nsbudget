import { Component, lazy, Suspense, useState, useSyncExternalStore, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import './ui/app.css';
import { offlineState, onOffline, startOffline } from '../shared/offline';
import { Logo } from './Logo';
import { startTheme } from './theme';
import { canInstall, install, isInstalled, onInstall, watchInstall, whichPlace } from './install';

/* Loaded only in the installed app, so a normal browser tab never opens or makes a budget database. */
const App = lazy(() => import('./ui/App'));

const STEPS = {
  ios: ['Open this page in Safari.', 'Tap Share.', 'Tap Add to Home Screen. Keep Open as Web App on if you see it.', 'Tap Add, then open NSBudget from the Home Screen.'],
  android: ['Open this page in Chrome.', 'Tap the menu (three dots).', 'Tap Install app or Add to Home screen, then Install.', 'Open NSBudget from your apps.'],
  desktop: ['Open this page in Chrome or Edge.', 'Click the install icon at the end of the address bar. You can also look for Install in the browser menu.', 'Click Install, then open NSBudget.'],
  inside: ['This page is open inside another app, which may not let you install it.', 'Open it in Safari on iPhone, or in Chrome on Android, then follow the steps there.'],
};

function Gate() {
  const ready = useSyncExternalStore(onInstall, canInstall);
  const offline = useSyncExternalStore(onOffline, offlineState);
  const [done, setDone] = useState(false);
  return (
    <main className="gate">
      <Logo height={72} />
      <h1>Install NSBudget</h1>
      <p>The budget opens only after you install it. Your entries stay on your device. <strong>This is an early version, so use only made-up entries for now.</strong></p>
      {ready ? <button className="main" onClick={() => void install().then(setDone)}>Install</button> : null}
      {done ? <p role="status">Now open NSBudget from your apps.</p> : null}
      <div className="gate-steps">
        <section><h2>How to install</h2><ol>{STEPS[whichPlace()].map((s) => <li key={s}>{s}</li>)}</ol></section>
        <img className="gate-shot" src="./shots/phone-home.webp" alt="" width="390" height="844" />
      </div>
      <p className="soft" role="status">{offline.problem || (offline.ready ? 'App files are ready for offline use.' : 'Saving the app files…')}</p>
      <p className="soft">GitHub hosts this page and can see visitors' IP addresses. It does not receive your entries. <a href="./licences.txt" target="_blank" rel="noreferrer">Open-source licences</a></p>
      <p className="soft legal"><a href="../privacy-policy/" target="_blank" rel="noreferrer">Privacy policy</a> · <a href="../terms-of-use/" target="_blank" rel="noreferrer">Terms of use</a> · <a href="../disclaimer/" target="_blank" rel="noreferrer">Disclaimer</a></p>
      <p className="soft">Designed &amp; Developed by: <a href="https://www.niveshsahayak.in/" target="_blank" rel="noreferrer">Nivesh Sahayak</a></p>
    </main>
  );
}

class Catch extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override render() {
    return this.state.failed ? (
      <main className="lock"><h1>Something went wrong</h1><p>Everything you had saved is still here. Text you had not saved may be lost. Open the app again.</p><button className="main" onClick={() => location.reload()}>Open again</button></main>
    ) : this.props.children;
  }
}

startTheme();
watchInstall();
void startOffline();
createRoot(document.getElementById('app')!).render(
  <Catch>{isInstalled() ? <Suspense fallback={<div className="opening"><span className="sr">Opening NSBudget…</span><i /><i /><i /><i /></div>}><App /></Suspense> : <Gate />}</Catch>,
);
