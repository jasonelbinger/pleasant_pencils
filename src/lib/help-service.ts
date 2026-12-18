import {account,findClass,classStudents,asksForPins,isAbsent} from './account.svelte';
import {displayName} from './roster';
import {dayOf} from './pencils';
import {changeHelp,readHelp,forSession,ownHelp,requestHelp,cancelHelp,validAction,emptyHelp,type HelpAction,type KioskHelpRequest,type HelpView,type HelpResult,type OwnHelp} from './helpQueue';
export function helpSession(){
 const active=account.activeClass;
 return active?.id?JSON.stringify([active.id,active.changedAt,dayOf()]):'';
}
export function currentHelp(){return forSession(readHelp(),helpSession());}
export function helpView():HelpView|null{
 try{
  const id=account.activeClass?.id,cls=findClass(id);if(!id||!cls)return null;
  const data=currentHelp();return {classId:id,session:data.session,enabled:data.enabled,pins:asksForPins(cls)};
 }catch{return null;}
}
export function studentHelp(studentId:string):OwnHelp|undefined{
 const cls=findClass(account.activeClass?.id);
 if(!cls||!classStudents(cls).some(s=>s.id===studentId&&s.status==='current')||isAbsent(cls.id,studentId))return;
 try{return ownHelp(currentHelp(),studentId);}catch{return {...ownHelp(emptyHelp(),studentId),session:helpSession()};}
}
export async function submitHelp(action:HelpAction|KioskHelpRequest,claimedStudent?:string):Promise<HelpResult>{
 try{
  if(!validAction(action))throw Error('Invalid help request.');
  const id=action.id,session=action.session;
  const {result}=await changeHelp(session,d=>{
   const cls=findClass(account.activeClass?.id);
   if(!cls||session!==helpSession())throw Error('The class changed. Choose your name again.');
   const kiosk=action as KioskHelpRequest;
   const studentId=claimedStudent??kiosk.studentId;
   const student=classStudents(cls).find(s=>s.id===studentId&&s.status==='current');
   if(!student||isAbsent(cls.id,student.id))throw Error('Choose your name or ask your teacher.');
   if(claimedStudent===undefined&&asksForPins(cls)&&(!student.pin||typeof kiosk.pin!=='string'||kiosk.pin!==student.pin))throw Error('Enter your student PIN or ask your teacher.');
   if(action.action==='cancel'){cancelHelp(d,student.id,action.targetId);return 'Request cancelled.';}
   if(account.passes.some(p=>p.studentId===student.id&&!p.inAt))throw Error('Request help when you are back in class.');
   const entry=requestHelp(d,id,{id:student.id,name:displayName(student)},action.category);
   return entry.status==='waiting'?'Your teacher has your request. Keep working while you wait.':entry.status==='helping'?'Your teacher is helping you.':'That request has already ended.';
  });
  return {id,ok:true,message:result};
 }catch(e){return {id:action?.id??'',ok:false,message:e instanceof Error?e.message:'Ask your teacher directly.'};}
}
