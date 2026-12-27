import {useCallback,useEffect,useState} from 'react';
import {Bell,Send,Monitor} from 'lucide-react';
import {api} from './types';
type Status={
 telegramConfigured:boolean;telegramEnabled:boolean;windowsEnabled:boolean;windowsAvailable:boolean;
 worker:{lastTick:string|null;healthy:boolean};
 recent:{channel:string;status:string;attempts:number;title:string;dueAt:string}[];
};
export function NotificationChannels(){
 const [status,setStatus]=useState<Status>();const [message,setMessage]=useState('');const [busy,setBusy]=useState(false);
 const load=useCallback(async()=>{try{setStatus(await api<Status>('/notifications/status'))}catch{setMessage('Could not load notification status. Restart the DAYNEX server.')}},[]);
 useEffect(()=>{void load();const id=setInterval(()=>void load(),15000);return()=>clearInterval(id)},[load]);
 async function test(channel:'telegram'|'windows'){
  setBusy(true);setMessage('');
  try{await api('/notifications/test/'+channel,'POST',{});setMessage(channel==='telegram'?'Telegram test sent.':'Windows test requested successfully.');await load()}
  catch(e){setMessage((e as Error).message)}finally{setBusy(false)}
 }
 return <section className="surface notification-channels"><div className="card-heading"><Bell size={19}/><h2>Notification channels</h2></div>
 {!status?<p className="muted">Loading channel status…</p>:<>
 <p className="muted">Worker {status.worker.healthy&&status.worker.lastTick?'last ran at '+new Date(status.worker.lastTick).toLocaleTimeString():'has not completed a successful check yet'}.</p>
 <div className="channel-row"><Send size={18}/><div><strong>Telegram</strong><small>{!status.telegramEnabled?'Disabled in settings':status.telegramConfigured?'Configured in running server':'Missing in running server. Check apps/server/.env and restart.'}</small></div>
 <button disabled={busy||!status.telegramConfigured||!status.telegramEnabled} onClick={()=>void test('telegram')}>Send test</button></div>
 <div className="channel-row"><Monitor size={18}/><div><strong>Windows</strong><small>{!status.windowsEnabled?'Disabled in settings':status.windowsAvailable?'Automatic on this Windows server':'Available when the server runs on Windows'}</small></div>
 <button disabled={busy||!status.windowsEnabled||!status.windowsAvailable} onClick={()=>void test('windows')}>Show test</button></div>
 {message&&<p className="channel-message" role="status">{message}</p>}
 {!!status.recent.length&&<div className="channel-history"><strong>Recent deliveries</strong>{status.recent.slice(0,6).map((d,i)=><div key={i}><span>{d.title} · {d.channel}</span><small>{d.status}{d.attempts?' · '+d.attempts+' retries':''}</small></div>)}</div>}
 </>}
 </section>
}
