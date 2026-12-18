/** Ephemeral classroom help requests, only for the current class session. */
export const helpKey='packtrack.help-queue.v1';
export const helpCategories=['Classwork question','Directions','Technology','Materials','Other'] as const;
export type HelpCategory=typeof helpCategories[number];
export type HelpEntry={id:string;studentId:string;name:string;category:HelpCategory;at:string;status:'waiting'|'helping'|'resolved'|'cancelled'};
export type HelpData={version:1;enabled:boolean;session:string;entries:HelpEntry[]};
export type HelpAction={id:string;session:string;action:'request';category:HelpCategory}|{id:string;session:string;action:'cancel';targetId:string};
export type KioskHelpRequest=HelpAction&{studentId:string;pin:string};
export type HelpResult={id:string;ok:boolean;message:string};
export type HelpView={classId:string;session:string;enabled:boolean;pins:boolean};
export type OwnHelp={session:string;enabled:boolean;current?:{id:string;category:HelpCategory;status:'waiting'|'helping';position?:number}};
export const emptyHelp=():HelpData=>({version:1,enabled:false,session:'',entries:[]});
const str=(v:unknown,max:number):v is string=>typeof v==='string'&&v.length>0&&v.length<=max;
export function validHelp(value:unknown):value is HelpData{
 if(!value||typeof value!=='object')return false;
 const d=value as HelpData;
 if(d.version!==1||typeof d.enabled!=='boolean'||typeof d.session!=='string'||d.session.length>500||!Array.isArray(d.entries)||d.entries.length>1000)return false;
 if(!d.entries.every(e=>e&&str(e.id,80)&&str(e.studentId,200)&&str(e.name,200)&&helpCategories.includes(e.category)&&typeof e.at==='string'&&Number.isFinite(Date.parse(e.at))&&['waiting','helping','resolved','cancelled'].includes(e.status)))return false;
 return new Set(d.entries.map(e=>e.id)).size===d.entries.length&&new Set(activeEntries(d).map(e=>e.studentId)).size===activeEntries(d).length;
}
export function readHelp():HelpData{
 const raw=localStorage.getItem(helpKey);if(!raw)return emptyHelp();
 const data:unknown=JSON.parse(raw);if(!validHelp(data))throw Error('Help queue could not be read. Ask the teacher.');return data;
}
export function forSession(data:HelpData,session:string):HelpData{
 return data.session===session?data:{version:1,enabled:data.enabled,session,entries:[]};
}
export async function changeHelp<T>(session:string,fn:(d:HelpData)=>T):Promise<{data:HelpData;result:T}>{
 if(!navigator.locks)throw Error('Use a current Chrome or Edge browser on HTTPS or localhost.');
 return navigator.locks.request(helpKey,()=>{
  const data=forSession(readHelp(),session),result=fn(data);
  if(!validHelp(data))throw Error('Invalid help queue.');
  localStorage.setItem(helpKey,JSON.stringify(data));window.dispatchEvent(new Event(helpKey));return {data,result};
 });
}
export const activeEntries=(d:HelpData)=>d.entries.filter(e=>e.status==='waiting'||e.status==='helping');
export const waitingEntries=(d:HelpData)=>d.entries.filter(e=>e.status==='waiting');
export function ownHelp(d:HelpData,studentId:string):OwnHelp{
 const e=activeEntries(d).find(e=>e.studentId===studentId);
 return {session:d.session,enabled:d.enabled,...(e?{current:{id:e.id,category:e.category,status:e.status as 'waiting'|'helping',...(e.status==='waiting'?{position:waitingEntries(d).findIndex(w=>w.id===e.id)+1}:{})}}:{})};
}
export function requestHelp(d:HelpData,id:string,student:{id:string;name:string},category:HelpCategory){
 if(!str(id,80)||!str(student.id,200)||!str(student.name,200)||!helpCategories.includes(category))throw Error('Invalid help request.');
 const prior=d.entries.find(e=>e.id===id);
 if(prior){if(prior.studentId!==student.id)throw Error('Invalid help request.');return prior;}
 const existing=activeEntries(d).find(e=>e.studentId===student.id);if(existing)return existing;
 if(!d.enabled)throw Error('Help requests are paused. Ask your teacher directly.');
 if(d.entries.length>=1000)throw Error('Help queue is full. Ask your teacher directly.');
 const e:HelpEntry={id,studentId:student.id,name:student.name,category,at:new Date().toISOString(),status:'waiting'};
 d.entries.push(e);return e;
}
export function cancelHelp(d:HelpData,studentId:string,targetId:string){
 const e=d.entries.find(e=>e.id===targetId&&e.studentId===studentId);
 if(!e)throw Error('That request is no longer active.');
 if(e.status==='waiting'||e.status==='helping')e.status='cancelled';
}
export function updateHelp(d:HelpData,id:string,status:HelpEntry['status']){
 const e=activeEntries(d).find(e=>e.id===id);if(!e)throw Error('That request is no longer active.');
 e.status=status;
}
export function validAction(value:unknown):value is HelpAction{
 if(!value||typeof value!=='object')return false;
 const a=value as HelpAction;
 return str(a.id,80)&&str(a.session,500)&&(a.action==='request'?helpCategories.includes(a.category):a.action==='cancel'&&str(a.targetId,80));
}
