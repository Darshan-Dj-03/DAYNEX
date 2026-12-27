import {db,workspace,dateInZone,shiftDate} from './core.js';
export async function quests(){
 const w=await workspace();const today=dateInZone(new Date(),w.timezone);
 const monday=shiftDate(today,-((new Date(today+'T12:00:00Z').getUTCDay()+6)%7));
 const ledger=await db.xp.findMany({where:{workspaceId:w.id,amount:{gt:0}}});
 const daily=ledger.filter(x=>dateInZone(x.createdAt,w.timezone)===today);
 const weekly=ledger.filter(x=>{const d=dateInZone(x.createdAt,w.timezone);return d>=monday&&d<=today});
 const count=(list:typeof ledger,prefix:string)=>list.filter(x=>x.source.startsWith(prefix)).length;
 const specs=[
 {id:'tasks',title:'Task finisher',description:'Complete 3 tasks today',progress:count(daily,'task:'),target:3,period:today},
 {id:'focus',title:'Focus starter',description:'Complete 1 focus session today',progress:count(daily,'focus:'),target:1,period:today},
 {id:'activities',title:'Day builder',description:'Complete 2 activities today',progress:count(daily,'node:'),target:2,period:today},
 {id:'weekly',title:'Weekly focus',description:'Complete 5 focus sessions this week',progress:count(weekly,'focus:'),target:5,period:monday}
 ];
 const claimed=await db.xp.findMany({where:{workspaceId:w.id,source:{startsWith:'quest:'}}});
 return specs.map(s=>({...s,claimed:claimed.some(x=>x.source==='quest:'+s.id+':'+s.period),reward:10}));
}
