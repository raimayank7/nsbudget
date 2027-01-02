/* Starts what every NSBudget page needs before the app opens: the problem log and the hooks the shared budget code uses.
   main.tsx (the app) and demo.tsx (the demo with made-up entries) both load it. */
import { hooks } from './core/hooks';
import { startProblemLog } from './core/problems';
import { VERSION } from './version';
import { takeDriveReturn } from './backup/drive';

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
    /* online backup that is on and holds every change is a healthy backup, however long ago it was saved */
    if (st.lastDrive && !(await service.waitingChanges())) {
      const d = await import('./backup/drive');
      if (d.driveOn() && (await d.driveState()).state === 'on') return false;
    }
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
