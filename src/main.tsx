import './polyfills';
import { Download } from 'lucide-react';
import { Component, lazy, Suspense, useState, useSyncExternalStore, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import './ui/app.css';
import { offlineState, onOffline, startOffline } from '../shared/offline';
import { Logo } from './Logo';
import { startTheme } from './theme';
import { canInstall, install, isInstalled, onInstall, tabOnly, runInTab, watchInstall, whichPlace } from './install';
import { hooks } from './core/hooks';
import { startProblemLog } from './core/problems';
import { VERSION } from './version';
import { takeDriveReturn } from './backup/drive';
import { framedByOtherSite, showBlocked } from '../shared/frame';

startProblemLog(VERSION);
/* coming back from Google's sign-in page (Google Drive backup) */
takeDriveReturn();

/* reading bill photos: NSBudget only */
hooks.ocr = async () => (await import('./import/ocr')).ocr;
hooks.backedUp = async () => { const s = await (await import('./backup/service')).getStatus(); return !!(s.lastFile || s.lastFolder || s.lastDrive); };
/* phones: the weekly card that asks to send a copy out (copies are kept inside the app there, not in a folder) */
hooks.sendOut = {
  due: async () => {
    const [{ onPhone }, inside, service] = await Promise.all([import('./core/place'), import('./backup/inside'), import('./backup/service')]);
    const st = await service.getStatus();
    return onPhone() && inside.sendDue([st.lastFile, st.lastDrive].filter(Boolean).sort().pop() ?? null);
  },
  send: async () => {
    const [inside, service, kit] = await Promise.all([import('./backup/inside'), import('./backup/service'), import('./ui/kit')]);
    const b = await service.makeBackup();
    const r = await kit.giveFile(`NSBudget-${kit.stamp()}.nsbudget`, b.file, 'application/octet-stream');
    if (!r.given) return '';
    await service.noteBackup('lastFile', b.seq);
    inside.noteSentOut();
    return r.text;
  },
  later: (days) => void import('./backup/inside').then((m) => m.snoozeSend(days)),
  drive: async () => { const d = await import('./backup/drive'); return d.driveOn() && (await d.driveState()).state !== 'on'; },
  startDrive: async () => (await import('./backup/drive')).startDrive(),
};

/* Loaded only in the installed app, so a normal browser tab never opens or makes a budget database. */
const App = lazy(() => import('./ui/App'));

const STEPS = {
  ios: ['Open this page in Safari.', 'Tap Share.', 'Tap Add to Home Screen. Keep Open as Web App on if you see it.', 'Tap Add, then open NSBudget from the Home Screen.'],
  android: ['Open this page in a browser that can install apps: Chrome, Edge, Brave, Firefox or Samsung Internet (DuckDuckGo cannot).', 'Tap the menu (three dots).', 'Tap Install app, Add to Home screen or Install and create shortcut (in Firefox: More, then Add app to Home screen), then Install.', 'Open NSBudget from your apps.'],
  desktop: ['Open this page in Chrome, Edge or Brave.', 'Click the install icon at the end of the address bar. You can also look for Install in the browser menu.', 'Click Install, then open NSBudget.'],
  inside: ['This page is open inside another app, which may not let you install it.', 'Open it in Safari on iPhone, or in Chrome, Edge or Brave on Android, then follow the steps there.'],
};

function Gate() {
  const ready = useSyncExternalStore(onInstall, canInstall);
  const offline = useSyncExternalStore(onOffline, offlineState);
  const [done, setDone] = useState(false);
  return (
    <main className="gate">
      <Logo height={72} animate />
      <h1>Install NSBudget</h1>
      <p>The budget opens only after you install it. Your entries stay on your device.</p>
      {ready ? <button className="main" onClick={() => void install().then(setDone)}>Install</button> : null}
      {done ? <p role="status">Now open NSBudget from your apps.</p> : null}
      <div className="gate-steps">
        <section><h2><Download className="hi" aria-hidden="true" />How to install</h2><ol>{STEPS[whichPlace()].map((s) => <li key={s}>{s}</li>)}</ol></section>
        <img className="gate-shot" src="./shots/phone-home.webp" alt="" width="390" height="844" />
      </div>
      {!ready && whichPlace() !== 'ios' ? <details className="gate-tab" data-intab>
        <summary style={{ minHeight: '44px', padding: '10px 0', boxSizing: 'border-box', cursor: 'pointer' }}>Cannot install in this browser?</summary>
        <p>Some browsers, such as DuckDuckGo, cannot install apps. NSBudget can run in this browser tab instead. But then clearing this browser's data (in DuckDuckGo, the Fire button) deletes your budget too, so save a backup often.</p>
        <button type="button" onClick={runInTab}>Use NSBudget in this tab</button>
      </details> : null}
      <p className="soft" role="status">{offline.problem || (offline.ready ? 'App files are ready for offline use.' : 'Saving the app files…')}</p>
      <p className="soft">GitHub hosts this page and can see visitors' IP addresses. It does not receive your entries. <a href="./licences.txt">Open-source licences</a></p>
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

startTheme();
/* never inside another website's page (clickjacking): nothing of the budget opens there */
if (framedByOtherSite()) showBlocked('NSBudget');
else {
  watchInstall();
  void startOffline();
  createRoot(document.getElementById('app')!).render(
    <Catch>{isInstalled() || tabOnly() ? <Suspense fallback={<div className="opening"><span className="sr">Opening NSBudget…</span><i /><i /><i /><i /></div>}>{tabOnly() && !isInstalled() ? <TabNote /> : null}<App /></Suspense> : <Gate />}</Catch>,
  );
}
