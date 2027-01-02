import './polyfills';
import './start';
import { Download } from 'lucide-react';
import { Component, lazy, Suspense, useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import './ui/app.css';
import { offlineState, onOffline, startOffline } from '../shared/offline';
import { Logo } from './Logo';
import { startTheme } from './theme';
import { canInstall, install, isInstalled, onInstall, tabOnly, runInTab, watchInstall, whichPlace } from './install';
import { framedByOtherSite, showBlocked } from '../shared/frame';
import { note } from './core/problems';

/* Loaded only in the installed app, so a normal browser tab never opens or makes a budget database. */
const App = lazy(() => import('./ui/App'));

const STEPS = {
  ios: ['Open this page in Safari.', 'Tap Share.', 'Tap Add to Home Screen. Keep Open as Web App on if you see it.', 'Tap Add, then open NSBudget from the Home Screen.'],
  android: ['Open this page in a browser that can install apps: Chrome, Edge, Brave, Firefox or Samsung Internet (DuckDuckGo cannot).', 'Tap the menu (three dots).', 'Tap Install app, Add to Home screen or Install and create shortcut (in Firefox: Add app to Home screen), then Install.', 'Open NSBudget from your apps.'],
  desktop: ['Open this page in Chrome, Edge or Brave.', 'Click the install icon at the end of the address bar. You can also look for Install in the browser menu.', 'Click Install, then open NSBudget.'],
  inside: ['This page is open inside another app, which may not let you install it.', 'Open it in Safari on iPhone, or in Chrome, Edge or Brave on Android, then follow the steps there.'],
};

/* When the browser offers its own install window, the Install button is all a person needs (owner 2 Jan 2027) */
const QUICK = {
  phone: ['Tap Install above.', 'Tap Install again in the window your browser shows.', 'Open NSBudget from your apps.'],
  desktop: ['Click Install above.', 'Click Install again in the window your browser shows.', 'Open NSBudget from your apps or the Start menu.'],
};

function Gate() {
  const ready = useSyncExternalStore(onInstall, canInstall);
  const offline = useSyncExternalStore(onOffline, offlineState);
  const [done, setDone] = useState(false);
  return (
    <main className="gate">
      <Logo height={72} animate />
      <div className="gate-top">
        <div className="gate-main">
          <h1>Install NSBudget</h1>
          <p className="gate-lead">Free, with no account. Your entries stay on your device, and NSBudget works without the internet.</p>
          <div className="gate-acts">
            {ready ? <button className="main" onClick={() => void install().then(setDone)}>Install</button> : null}
            <a className="button gate-try" href="./demo.html">Try it first</a>
          </div>
          <p className="soft gate-note">The trial opens in this tab with made-up entries. Nothing you do there is saved.</p>
          {done ? <p role="status">Now open NSBudget from your apps.</p> : null}
          <section className="gate-how"><h2><Download className="hi" aria-hidden="true" />How to install</h2><ol>{(ready ? QUICK[whichPlace() === 'desktop' ? 'desktop' : 'phone'] : STEPS[whichPlace()]).map((s) => <li key={s}>{s}</li>)}</ol></section>
          {!ready && whichPlace() !== 'ios' ? <details className="gate-tab" data-intab>
            <summary style={{ minHeight: '44px', padding: '10px 0', boxSizing: 'border-box', cursor: 'pointer' }}>Cannot install in this browser?</summary>
            <p>Some browsers, such as DuckDuckGo, cannot install apps. NSBudget can run in this browser tab instead. But then clearing this browser's data (in DuckDuckGo, the Fire button) deletes your budget too, so save a backup often.</p>
            <button type="button" onClick={runInTab}>Use NSBudget in this tab</button>
          </details> : null}
          <p className="soft" role="status">{offline.problem || (offline.ready ? 'App files are ready for offline use.' : 'Saving the app files…')}</p>
          <details className="gate-tab gate-privacy">
            <summary style={{ minHeight: '44px', padding: '10px 0', boxSizing: 'border-box', cursor: 'pointer' }}>How privacy works</summary>
            <p>Your entries are kept only on your device. NSBudget never sends them anywhere, and there is no account.</p>
            <p>The app's files come from GitHub, which hosts this website. Like any website host, it sees your device's internet address when the files load. It never receives your entries.</p>
            <p><a href="./licences.txt">Open-source licences</a></p>
          </details>
        </div>
        <img className="gate-shot" src="./shots/phone-home.webp" alt="" width="390" height="844" />
      </div>
      <p className="soft legal"><a href="../privacy-policy/">Privacy policy</a> · <a href="../terms-of-use/">Terms of use</a> · <a href="../disclaimer/">Disclaimer</a></p>
      <p className="soft">Designed &amp; Developed by: <a href="https://www.niveshsahayak.in/" target="_blank" rel="noreferrer">Nivesh Sahayak</a></p>
    </main>
  );
}

class Catch extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  /* React keeps an error caught here from the window's own 'error' event, so it is noted for the problem log here */
  override componentDidCatch(error: unknown) {
    note(error instanceof Error ? error.message : String(error));
  }
  override render() {
    return this.state.failed ? (
      <main className="lock"><h1>Something went wrong</h1><p>Everything you had saved is still here. Text you had not saved may be lost. Open the app again.</p><button className="main" onClick={() => location.reload()}>Open again</button></main>
    ) : this.props.children;
  }
}

/* Running in a tab: a note that stays at the top until closed for this visit */
function TabNote() {
  const [shut, setShut] = useState(() => sessionStorage.getItem('nsbudget-tabnote') === '1');
  if (shut) return null;
  return (
    <div role="note" data-tabnote style={{ background: '#fff4d6', color: '#5a3b00', padding: '8px 12px', fontSize: '14px', lineHeight: 1.4, display: 'flex', gap: '10px', alignItems: 'flex-start' }}>
      <span style={{ flex: 1 }}>NSBudget is running in this browser tab, not installed. Clearing this browser's data (in DuckDuckGo, the Fire button or clearing when it closes) deletes your budget too. Save a backup often (More › Backup), or install it from Chrome, Edge or Brave.</span>
      <button type="button" className="plain-button" style={{ minHeight: '44px', minWidth: '44px' }} onClick={() => { sessionStorage.setItem('nsbudget-tabnote', '1'); setShut(true); }} aria-label="Close this note">✕</button>
    </div>
  );
}

/* The install page, or the app. A browser can move this same tab into the installed app's window without loading the page
   again, so the install page watches for that. The app, once shown, stays. */
function Root() {
  const [app, setApp] = useState(() => isInstalled() || tabOnly());
  useEffect(() => {
    if (app) return;
    const modes = ['standalone', 'window-controls-overlay', 'minimal-ui'].map((m) => matchMedia(`(display-mode: ${m})`));
    const look = (): void => { if (isInstalled()) setApp(true); };
    modes.forEach((m) => m.addEventListener?.('change', look));
    return () => modes.forEach((m) => m.removeEventListener?.('change', look));
  }, [app]);
  return app ? <Suspense fallback={<div className="opening"><span className="sr">Opening NSBudget…</span><i /><i /><i /><i /></div>}>{tabOnly() && !isInstalled() ? <TabNote /> : null}<App /></Suspense> : <Gate />;
}

startTheme();
/* never inside another website's page (clickjacking): nothing of the budget opens there */
if (framedByOtherSite()) showBlocked('NSBudget');
else {
  watchInstall();
  void startOffline();
  createRoot(document.getElementById('app')!).render(
    <Catch><Root /></Catch>,
  );
}
