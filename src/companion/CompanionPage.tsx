/* Connects a computer to this budget and manages the computers it trusts. */
import { MonitorSmartphone } from 'lucide-react';
import { useState, useSyncExternalStore } from 'react';
import type { Access } from '../../shared/protocol';
import { CopyText, QrCode, ReadCode } from '../../shared/qr';
import { showDate } from '../core/money';
import { PlainError } from '../core/model';
import { getPin, tryPin } from '../core/pin';
import { Ask, Busy, Info, Problem, say, Text, useData, useJob } from '../ui/kit';
import { listDevices, type Device } from './devices';
import * as service from './service';

const ACCESS: [Access, string, string][] = [['edit', 'View and edit', 'It can also add and change things.'], ['view', 'View only', 'It cannot change anything.']];
const accessText = (a: Access): string => (a === 'edit' ? 'can view and edit' : 'can only view');
const day = (n: number): string => showDate(new Date(n).toISOString().slice(0, 10));

function Choice({ name, value, set }: { name: string; value: Access; set: (a: Access) => void }) {
  return (
    <fieldset className="plain-set"><legend>What can this computer do?</legend>
      {ACCESS.map(([id, text, help]) => <label className="tick" key={id}><input type="radio" name={name} value={id} checked={value === id} onChange={() => set(id)} /><span>{text}<small>{help}</small></span></label>)}
    </fieldset>
  );
}

function Trusted({ d, connected }: { d: Device; connected: boolean }) {
  const [name, setName] = useState(d.name);
  const job = useJob();
  return (
    <li data-device={d.name}>
      <details><summary><strong>{d.name}</strong><span className="soft">{accessText(d.access)}{connected ? ' · connected now' : ''}</span></summary>
        <p className="soft">Added on {day(d.made)}. Last connected on {day(d.used)}. Trusted until {day(d.expires)}.</p>
        <form className="row end" onSubmit={(e) => {
          e.preventDefault();
          void job.run('Saving…', async () => {
            await service.rename(d.pairId, name.trim());
            say('Name saved.');
          });
        }}><Text label="Name" name="device" maxLength={60} value={name} set={setName} /><button disabled={!!job.busy || !name.trim() || name.trim() === d.name}>Save name</button></form>
        <Choice name={'access-' + d.pairId} value={d.access} set={(a) => void job.run('Saving…', async () => {
          await service.setAccess(a, d.pairId);
          say(`${d.name} ${accessText(a)} now.`);
        })} />
        <Problem text={job.problem} />
        <Ask button="Remove this computer" danger question={`Remove ${d.name}? It will need two codes to connect again. If it is connected now, it deletes its saved copy. If not, choose Clear this PC in the Companion.`} yes="Remove" disabled={!!job.busy} act={() => void job.run('Removing…', () => service.remove(d.pairId))} />
      </details>
    </li>
  );
}

/* A trusted computer needs only one scan, so the PIN is asked for again here. */
function Allow({ device }: { device: Device }) {
  const pin = useData(async () => ({ row: await getPin() }), []);
  const [text, setText] = useState('');
  const job = useJob();
  if (!pin) return null;
  return (
    <form onSubmit={(e) => {
      e.preventDefault();
      void job.run('Checking…', async () => {
        if (pin.row) {
          const r = await tryPin(text);
          setText('');
          if (!r.ok) throw new PlainError(r.wait ? `Wait ${Math.ceil(r.wait / 1000)} seconds, then try again.` : 'That PIN is not right.');
        }
        await service.allow();
      });
    }}>
      <h2>Connect to {device.name}?</h2>
      <p>It {accessText(device.access)} this budget.</p>
      {pin.row ? <Text label="Your PIN" name="pin" type="password" inputMode="numeric" autoComplete="off" required value={text} set={setText} /> : null}
      <Busy text={job.busy} /><Problem text={job.problem} />
      <div className="row"><button className="main" disabled={!!job.busy}>Connect</button><button type="button" onClick={service.stop}>Cancel</button></div>
    </form>
  );
}

export function CompanionPage() {
  const s = useSyncExternalStore(service.onState, service.getState);
  const devices = useData(listDevices, [s.devices]);
  const [access, setAccess] = useState<Access>('edit');
  const { stage } = s;
  const stopButton = <button type="button" onClick={service.stop}>{stage.at === 'on' ? 'Disconnect' : 'Stop'}</button>;
  return (
    <>
      <h1 tabIndex={-1}>Companion</h1>
      {stage.at === 'start' || stage.at === 'on' ? <p className="lead">Use this budget on a computer. The budget always stays on this device.</p> : null}

      <section aria-label="Connection" data-stage={stage.at}>
        {stage.at === 'start' ? <>
          <ol className="steps">
            <li>On your computer, open <strong>pc.niveshsahayak.in</strong>. Both devices must use the same Wi-Fi.</li>
            <li>Choose what the computer can do. This is for a new computer. Trusted computers keep the choice below.</li>
            <li>Scan the code on the computer.</li>
          </ol>
          <Choice name="access" value={access} set={setAccess} />
          <ReadCode scan="Scan the computer's code" paste="Or paste the computer's code" onText={(t) => void service.read(t, access)} problem={stage.problem} />
        </> : null}
        {stage.at === 'working' ? <><Busy text={stage.text} />{stopButton}</> : null}
        {stage.at === 'answer' ? <>
          <h2>Now use this code on the computer</h2>
          <p>Scan it with the computer's camera. No camera? Copy the code and send it <strong>only to yourself</strong>, then paste it on the computer.</p>
          <QrCode text={stage.code} label="Code for the computer to scan" />
          <CopyText text={stage.code} label="Your code" />
          {stopButton}
        </> : null}
        {stage.at === 'ask' ? <Allow key={stage.device.pairId} device={stage.device} /> : null}
        {stage.at === 'check' ? <>
          <h2>Do both screens show this code?</h2>
          <p className="check-code" data-check>{stage.code}</p>
          <p><strong>If the codes are different, choose Stop.</strong> The computer gets nothing from your budget until you confirm on both devices.</p>
          {stage.confirmed ? <p role="status">Now confirm it on the computer.</p> : null}
          <div className="row">{stage.confirmed ? null : <button type="button" className="main" onClick={service.confirm}>The codes match</button>}{stopButton}</div>
        </> : null}
        {stage.at === 'on' ? <>
          <p className="linked" role="status"><span className="badge c5"><MonitorSmartphone size={22} aria-hidden="true" /></span><span><strong>Connected to {s.peer}</strong><small>It {accessText(s.access)} this budget.</small></span></p>
          {s.quiet ? <p className="warn" role="status">The computer is not answering. Waiting for it…</p> : null}
          <p>You can use other NSBudget screens. Keep NSBudget open so the computer stays connected.</p>
          <Choice name="now" value={s.access} set={(a) => void service.setAccess(a)} />
          {stage.trust === 'yes' ? <p>This computer is trusted. Next time, you need only one scan.</p>
            : stage.trust === 'asked' ? <p role="status">Now choose Trust this phone on the computer.</p> : <>
              <p>{stage.trust === 'peer' ? <strong>The computer wants to connect with one scan next time. </strong> : null}Trust only your own computer. It keeps an encrypted temporary copy for up to 7 days after its last connection. Changes not yet saved here stay there longer. Someone who can use its browser may still be able to read them.</p>
              <button type="button" onClick={service.askTrust}>Trust this computer</button></>}
          <div className="row">{stopButton}</div>
        </> : null}
        {s.screen ? <p className="soft" role="status" data-screen>{s.screen}</p> : null}
      </section>

      {stage.at === 'start' || stage.at === 'on' ? <>
        <section aria-labelledby="trusted"><h2 id="trusted">Trusted computers</h2>
          {devices?.length ? <ul className="plain devices">{devices.map((d) => <Trusted key={d.pairId + d.name + d.access} d={d} connected={d.pairId === s.pairId} />)}</ul> : <p className="soft">You have not trusted any computers yet.</p>}
          {devices && devices.length > 1 ? <Ask button="Remove all" danger question="Remove every trusted computer? They will need two codes to connect again. A computer that is not connected now keeps its saved copy until its 7 days end, or until you choose Clear this PC there." yes="Remove all" act={() => void service.removeAll()} /> : null}
        </section>
        <Info>
          <p>The devices connect directly, without a server. Your budget does not go to us or over the internet. WebRTC encrypts what is sent.</p>
          <p>The computer cannot delete anything forever, change settings, or make or restore backups. This device checks every change before saving it.</p>
          <p>If this device stops, the computer can show the temporary copy it already has. With View and edit, changes wait there until you reconnect.</p>
          <p>It may not work on guest, office or hotel Wi-Fi, or with a VPN or some firewalls.</p>
        </Info>
      </> : null}
    </>
  );
}
