import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {fileURLToPath} from 'node:url';
const run=promisify(execFile);
const script=fileURLToPath(new URL('../scripts/notify-once.ps1',import.meta.url));
export function windowsAvailable(){return process.platform==='win32';}
export async function showWindowsNotification(body:string){
 if(!windowsAvailable())throw new Error('Windows notifications require DAYNEX to run on Windows.');
 const payload=Buffer.from(JSON.stringify({title:'DAYNEX',body}),'utf8').toString('base64');
 try{
  await run('powershell.exe',['-NoProfile','-NonInteractive','-WindowStyle','Hidden','-File',script,'-Payload',payload],{windowsHide:true,timeout:20000});
 }catch{throw new Error('Windows could not display the notification. Check Windows notification settings and run DAYNEX in your signed-in desktop session.');}
}
