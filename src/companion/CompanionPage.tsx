/* Connects a computer to this budget and manages the computers it trusts. */
import { onComputer, setPcMode } from '../ui/PcMode';
import { Laptop, Monitor, MonitorSmartphone, ShieldCheck } from 'lucide-react';
import { useId, useState, useSyncExternalStore, type ReactNode } from 'react';
import type { Access } from '../../shared/protocol';
import { Camera, CopyText, PasteCode, QrCode } from '../../shared/qr';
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
        <Ask button="Remove this computer" danger question={`Remove ${d.name}? To use it again, connect it as a new computer. If it is connected now, it deletes its saved copy. If not, choose Clear this PC in the Companion.`} yes="Remove" disabled={!!job.busy} act={() => void job.run('Removing…', () => service.remove(d.pairId))} />
      </details>
    </li>
  );
}

/* One scan or six digits is enough to connect, so the PIN is asked for again here. */
function Allow({ title, children, go }: { title: string; children: ReactNode; go: () => Promise<void> }) {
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
        await go();
      });
    }}>
      <h2>{title}</h2>
      {children}
      {pin.row ? <Text label="Your PIN" name="pin" type="password" inputMode="numeric" autoComplete="off" required value={text} set={setText} /> : null}
      <Busy text={job.busy} /><Problem text={job.problem} />
      <div className="row"><button className="main" disabled={!!job.busy}>Connect</button><button type="button" onClick={service.stop}>Cancel</button></div>
    </form>
  );
}

function Start({ problem }: { problem: string }) {
  const [camera, setCamera] = useState(false);
  const [digits, setDigits] = useState('');
  const id = useId();
  return <>
    <ol className="steps">
      <li>On your computer, open NSBudget and choose <strong>Use my phone's budget on this computer</strong>, or open <strong>pc.niveshsahayak.in</strong>. Then choose <strong>Connect to my phone</strong>. Both devices must use the same Wi-Fi.</li>
      <li>Scan the code on the computer, or type its six digits.</li>
    </ol>
    {/* a family budget across two phones (owner 7 Dec 2026): the other phone uses the Companion too; the budget stays on this phone */}
    <details className="more family-how" data-family-how><summary>On a family member's phone</summary>
      <ol className="steps">
        <li>On their phone, open <strong>pc.niveshsahayak.in</strong> in Chrome and choose <strong>Connect to my phone</strong>. Both phones must use the same Wi-Fi.</li>
        <li>On this phone, scan the code shown on their phone (the button below), or type its six digits.</li>
        <li>Choose <strong>View only</strong> if they should only look, or <strong>View and edit</strong> to let them add entries. What they add is saved here, on this phone.</li>
      </ol>
      <p className="help">This phone keeps the only budget: it must have NSBudget open while they use it. If it closes, their phone keeps a copy for a while and sends their new entries when the two meet again. Remove their phone here at any time.</p>
    </details>
    {camera ? <Camera onText={(t) => void service.read(t)} /> : null}
    <button type="button" className={camera ? 'wide' : 'main wide'} onClick={() => setCamera(!camera)}>{camera ? 'Stop camera' : "Scan the computer's code"}</button>
    <p className="or" aria-hidden="true">or</p>
    <form className="digits" onSubmit={(e) => {
      e.preventDefault();
      service.useDigits(digits);
    }}>
      <label htmlFor={id}>Type the six digits</label>
      <div className="row"><input id={id} name="digits" inputMode="numeric" autoComplete="off" pattern="[0-9 ]*" maxLength={7} placeholder="000 000" value={digits} onChange={(e) => setDigits(e.target.value.replace(/[^0-9 ]/g, ''))} />
        <button type="submit" disabled={digits.replace(/ /g, '').length !== 6}>Continue</button></div>
    </form>
    <p role="alert" className={problem ? 'warn' : ''}>{problem}</p>
    <details className="more"><summary>Other ways to connect</summary>
      <p>You can copy a code between the devices instead. If the Companion shows a two-code screen, you can also scan its first code above. Two codes do not need the pairing helper.</p>
      <div className="read"><PasteCode label="Paste the computer's code" onText={(t) => void service.read(t)} /></div>
    </details>
  </>;
}

/* Only here can a new computer be given access, whichever way it was found. */
function NewComputer({ how }: { how: service.NewComputer['how'] }) {
  const [access, setAccess] = useState<Access>('edit');
  return (
    <Allow title="Connect to this computer?" go={() => service.connectNew(access)}>
      <p><strong>Only connect to a computer in front of you that you want to use.</strong>{how === 'digits' ? ' Next, you will check that both screens show the same number.' : null}</p>
      <Choice name="access" value={access} set={setAccess} />
    </Allow>
  );
}

export function CompanionPage() {
  const s = useSyncExternalStore(service.onState, service.getState);
  const devices = useData(listDevices, [s.devices]);
  const { stage } = s;
  const stopButton = <button type="button" onClick={service.stop}>{stage.at === 'on' ? 'Disconnect' : 'Stop'}</button>;
  return (
    <>
      <h1 tabIndex={-1}>Companion</h1>
      {stage.at === 'start' || stage.at === 'on' ? <p className="lead">Use this budget on a computer, or on a family member's phone. The budget always stays on this device.</p> : null}
      {onComputer() && stage.at === 'start' ? <div className="notice"><p><strong>Is your budget on your phone?</strong> This computer can show it instead. The budget on this computer stays here, hidden, until you switch back.</p><button type="button" data-pc onClick={() => setPcMode(true)}>Use my phone's budget on this computer</button></div> : null}

      <section aria-label="Connection" data-stage={stage.at}>
        {stage.at === 'start' ? <Start problem={stage.problem} /> : null}
        {stage.at === 'working' ? <><Busy text={stage.text} />{stopButton}</> : null}
        {stage.at === 'answer' ? <>
          <h2><Monitor className="hi" aria-hidden="true" />Now use this code on the computer</h2>
          <p>Scan it with the computer's camera. No camera? Copy the code and send it <strong>only to yourself</strong>, then paste it on the computer.</p>
          <QrCode text={stage.code} label="Code for the computer to scan" />
          <CopyText text={stage.code} label="Your code" />
          {stopButton}
        </> : null}
        {stage.at === 'ask' ? <Allow key={stage.device.pairId} title={`Connect to ${stage.device.name}?`} go={service.allow}><p>It {accessText(stage.device.access)} this budget.</p></Allow> : null}
        {stage.at === 'new' ? <NewComputer how={stage.computer.how} /> : null}
        {stage.at === 'check' ? <>
          <h2><ShieldCheck className="hi" aria-hidden="true" />Do both screens show this number?</h2>
          <p className="check-code" data-check>{stage.code}</p>
          <p><strong>If the numbers are different, choose Stop.</strong> The computer gets nothing from your budget until you choose They match.</p>
          {stage.confirmed ? <p role="status">If the computer asks, confirm it there too.</p> : null}
          <div className="row">{stage.confirmed ? null : <button type="button" className="main" onClick={service.confirm}>They match</button>}{stopButton}</div>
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
        {/Android/.test(navigator.userAgent) ? <details className="soft" data-battery><summary>Keep the connection steady</summary>
          <p>Android may stop your browser to save battery. For a steadier connection: phone Settings › Apps › Chrome (or the browser you use) › Battery › Unrestricted. If the connection still pauses while the screen is off, it comes back by itself when you open NSBudget again.</p></details> : null}
      </section>

      {stage.at === 'start' || stage.at === 'on' ? <>
        <section aria-labelledby="trusted"><h2 id="trusted"><Laptop className="hi" aria-hidden="true" />Trusted computers</h2>
          {devices?.length ? <ul className="plain devices">{devices.map((d) => <Trusted key={d.pairId + d.name + d.access} d={d} connected={d.pairId === s.pairId} />)}</ul> : <p className="soft">You have not trusted any computers yet.</p>}
          {devices && devices.length > 1 ? <Ask button="Remove all" danger question="Remove every trusted computer? To use them again, connect them as new computers. A computer that is not connected now keeps its saved copy until its 7 days end, or until you choose Clear this PC there." yes="Remove all" act={() => void service.removeAll()} /> : null}
        </section>
        <Info>
          <p>The devices connect directly, and WebRTC encrypts what is sent. <strong>Your budget does not go to us or over the internet.</strong></p>
          <p>When you connect a new computer, a small online helper passes connection details between the two devices. These include their addresses on your Wi-Fi and one-time connection codes, but nothing from your budget. Our helper does not save or log them. It runs on Cloudflare, which receives each device's internet address and may keep its own records. Trusted computers and two codes do not use the helper.</p>
          <p>The computer cannot delete anything forever, change settings, or make or restore backups. This device checks every change before saving it.</p>
          <p>If this device stops, the computer can show the temporary copy it already has. With View and edit, changes wait there until you reconnect.</p>
          <p>It may not work on guest, office or hotel Wi-Fi, or with a VPN or some firewalls.</p>
        </Info>
      </> : null}
    </>
  );
}
