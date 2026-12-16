import { account, classStudents, findClass, asksForPins } from './account.svelte';
import { displayName } from './roster';
import { read, change, available, blocked, rulesFor, dayOf, monday, liveLoans, pencilNumbers, freePencilNumbers, recordSupplyReminder, type PencilView, type PencilRequest, type PencilResult } from './pencils';
export function pencilView(): PencilView | null {
  try {
    const classId=account.activeClass?.id;
    if(!classId)return null;
    const d=read(), r=rulesFor(d,classId);
    const at=new Date(), day=dayOf(at), week=monday(at);
    const loans=liveLoans(d).filter(l=>l.classId===classId && l.day<=day);
    const today=loans.filter(l=>l.day===day);
    return {classId,numbers:pencilNumbers(d),freeNumbers:freePencilNumbers(d),available:Math.min(available(d,classId,at),freePencilNumbers(d).length),enabled:d.enabled,paused:r.paused,pins:r.pins||asksForPins(findClass(classId)),stats:{supply:r.cap+(d.supply[classId+'|'+day]??0),borrowedToday:today.length,borrowedWeek:loans.filter(l=>l.day>=week).length,returnedToday:today.filter(l=>l.returned).length}};
  }catch{return null;}
}
export async function checkoutPencil(req:PencilRequest, override=false):Promise<PencilResult>{
  try{
    if(!req || typeof req.id!=='string'||req.id.length>80||typeof req.studentId!=='string'||typeof req.classId!=='string'||typeof req.pin!=='string'||req.pin.length>8)throw Error('Invalid checkout.');
    await change(d=>{
      const previous=d.loans.find(l=>l.id===req.id);
      if(previous){if(previous.studentId!==req.studentId||previous.classId!==req.classId||previous.pencilNumber!==req.pencilNumber||previous.voided||previous.returned)throw Error('Checkout is no longer valid.');return;}
      const cls=findClass(req.classId);
      const student=classStudents(cls).find(s=>s.id===req.studentId&&s.status==='current');
      if(!cls||!student||account.activeClass?.id!==cls.id)throw Error('The class changed. Choose your name again.');
      const r=rulesFor(d,cls.id);
      if(!override&&(r.pins||asksForPins(cls))&&(!student.pin||req.pin!==student.pin))throw Error('Enter your student PIN or ask your teacher.');
      const reason=blocked(d,cls.id,student.id);
      if(reason && !(reason==='You have reached your borrowing allowance.'&&(override||r.action==='warn')))throw Error(reason);
      if(req.pencilNumber===undefined||!Number.isInteger(req.pencilNumber)||!freePencilNumbers(d).includes(req.pencilNumber))throw Error('Choose an available pencil number.');
      const at=new Date();
      const loan={pencilNumber:req.pencilNumber,id:req.id,studentId:student.id,classId:cls.id,name:displayName(student),className:cls.name,at:at.toISOString(),day:dayOf(at),extra:!!reason};
      d.loans.push(loan);
      recordSupplyReminder(d,loan,at);
    });
    return {id:req.id,ok:true,message:'Take pencil #'+req.pencilNumber+'. Thank you!'};
  }catch(e){return {id:req?.id??'',ok:false,message:e instanceof Error?e.message:'Checkout failed. Ask your teacher.'};}
}
