/* The demo page after demoMem.ts has pointed storage at memory (demo.tsx). A bar at the top says it is made up and leads to
   installing. Budget screens for a person's own entries still open only in the installed app. */
import './start';
import { lazy, Suspense, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './ui/app.css';
import { startTheme } from './theme';
import { framedByOtherSite, showBlocked } from '../shared/frame';
import { makeDemo } from './demoData';
import { startOffline } from '../shared/offline';

const App = lazy(() => import('./ui/App'));

function DemoBar() {
  const [small, setSmall] = useState(false);
  return (
    <div role="note" className="demo-bar" data-demo>
      <span><strong>Demo with made-up entries.</strong>{small ? null : ' Nothing you do here is saved, and it is gone when you close this tab.'}</span>
      <a className="button main" href="./">Install to keep your own budget</a>
      {small ? null : <button type="button" className="plain-button" onClick={() => setSmall(true)} aria-label="Make this note smaller">✕</button>}
    </div>
  );
}

startTheme();
if (framedByOtherSite()) showBlocked('NSBudget');
else {
  /* the app's own files (never the demo's entries), so the status bar is right and installing later is quick */
  void startOffline();
  void makeDemo().then(() => {
    createRoot(document.getElementById('app')!).render(
      <><DemoBar /><Suspense fallback={<div className="opening"><span className="sr">Opening the NSBudget demo…</span><i /><i /><i /><i /></div>}><App /></Suspense></>,
    );
  }, (e: unknown) => {
    document.getElementById('app')!.textContent = 'The demo could not open. ' + String((e as Error)?.message ?? e);
  });
}
