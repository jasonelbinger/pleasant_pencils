// Pencil records are separate from hall passes and stay in this browser.
export const pencilKey = 'pleasant-pencils.v1';
export type Rules = { cap: number; daily: number; weekly: number; monthly: number; action: 'approval' | 'warn'; paused: boolean; pins: boolean };
export type Loan = { id: string; studentId: string; classId: string; name: string; className: string; at: string; day: string; extra: boolean; pencilNumber?: number; returned?: boolean; voided?: boolean };
export type ClassroomBrand = { school: string; teacher: string; room: string; subject: string; welcome: string; instructions: string; color: string; logo: string };
export const defaultBrand: ClassroomBrand = { school: '', teacher: '', room: '', subject: '', welcome: 'Welcome to class!', instructions: 'Tap your name to borrow one pencil.', color: '#1746a2', logo: '/packtrack.svg' };
export function normalizeBrand(brand?: Partial<ClassroomBrand>): ClassroomBrand {
  const next = {...defaultBrand, ...brand};
  if (next.logo === '/wolf-lake.webp') next.logo = '/packtrack.svg';
  return next;
}
export type SupplyReminder = { id: string; studentId: string; name: string; className: string; day: string; reason: string; loanId: string; contacted?: string };
export type PencilData = { inventory?: number[]; reminders?: SupplyReminder[]; lastBackupAt?: string; brand: ClassroomBrand; enabled: boolean; rules: Rules; classes: Record<string, Partial<Rules>>; exceptions: Record<string, number>; supply: Record<string, number>; loans: Loan[] };
export const defaults: Rules = { cap: 10, daily: 1, weekly: 3, monthly: 0, action: 'approval', paused: false, pins: false };
export function fresh(): PencilData { return { inventory: Array.from({length:10},(_,i)=>i+1), reminders: [], brand: {...defaultBrand}, enabled: true, rules: {...defaults}, classes: {}, exceptions: {}, supply: {}, loans: [] }; }
export function read(): PencilData {
  const raw = localStorage.getItem(pencilKey);
  if (!raw) return fresh();
  const data = JSON.parse(raw) as PencilData;
  if (!data || !Array.isArray(data.loans) || !data.rules || !data.classes || !data.exceptions || !data.supply) throw new Error('Pencil records cannot be read. Do not overwrite them.');
  data.reminders ??= [];
  data.brand = normalizeBrand(data.brand);
  return data;
}
export function dayOf(at = new Date()) { return [at.getFullYear(), String(at.getMonth()+1).padStart(2,'0'), String(at.getDate()).padStart(2,'0')].join('-'); }
export function monday(at = new Date()) { const d = new Date(at); d.setDate(d.getDate() - (d.getDay()+6)%7); return dayOf(d); }
export function rulesFor(data: PencilData, classId: string): Rules { return {...data.rules, ...data.classes[classId]}; }
export function liveLoans(data: PencilData) { return data.loans.filter(l => !l.voided); }
export function available(data: PencilData, classId: string, at = new Date()) {
  const day = dayOf(at);
  return Math.max(0, rulesFor(data,classId).cap + (data.supply[classId+'|'+day] ?? 0) - liveLoans(data).filter(l => l.classId === classId && l.day === day).length);
}
export function counts(data: PencilData, studentId: string, at = new Date()) {
  const day = dayOf(at), week = monday(at), month = day.slice(0,7);
  const mine = liveLoans(data).filter(l => l.studentId === studentId && l.day <= day);
  return { daily: mine.filter(l=>l.day===day).length, weekly: mine.filter(l=>l.day>=week).length, monthly: mine.filter(l=>l.day.startsWith(month)).length };
}
export function blocked(data: PencilData, classId: string, studentId: string, at = new Date()) {
  const r = rulesFor(data,classId), c = counts(data,studentId,at);
  const weekly = data.exceptions[studentId] ?? r.weekly;
  if (!data.enabled || r.paused) return 'Pencil borrowing is paused.';
  if (!available(data,classId,at)) return 'No pencils are available. Please see your teacher.';
  if ((r.daily > 0 && c.daily >= r.daily) || (weekly > 0 && c.weekly >= weekly) || (r.monthly > 0 && c.monthly >= r.monthly)) return 'You have reached your borrowing allowance.';
  return '';
}
// A single origin-wide lock prevents two windows issuing the final pencil at once.
// Never pretend a checkout succeeded if persistence failed.
export async function change(fn: (data: PencilData)=>void): Promise<PencilData> {
  if (!navigator.locks) throw new Error('Use a current Chrome or Edge browser on HTTPS or localhost.');
  return navigator.locks.request(pencilKey, () => {
    const data = read(); fn(data);
    localStorage.setItem(pencilKey, JSON.stringify(data));
    window.dispatchEvent(new Event(pencilKey));
    return data;
  });
}

export type PencilView = { numbers?: number[]; freeNumbers?: number[]; classId: string; available: number; enabled: boolean; paused: boolean; pins: boolean; stats?: { supply: number; borrowedToday: number; borrowedWeek: number; returnedToday: number } };
export type PencilRequest = { id: string; classId: string; studentId: string; pin: string; pencilNumber?: number };
export type PencilResult = { id: string; ok: boolean; message: string };
/** One reminder per student per week, at the moment a configured allowance is reached. */
export function recordSupplyReminder(data: PencilData, loan: Loan, at = new Date()) {
  const r=rulesFor(data,loan.classId), c=counts(data,loan.studentId,at), weekly=data.exceptions[loan.studentId]??r.weekly;
  const reasons:string[]=[];
  if(r.daily>0 && c.daily>=r.daily) reasons.push(c.daily+'/'+r.daily+' today');
  if(weekly>0 && c.weekly>=weekly) reasons.push(c.weekly+'/'+weekly+' this week');
  if(r.monthly>0 && c.monthly>=r.monthly) reasons.push(c.monthly+'/'+r.monthly+' this month');
  if(!reasons.length)return;
  const reminders=data.reminders??=[];
  const id=loan.studentId+'|'+monday(at);
  const existing=reminders.find(x=>x.id===id);
  if(existing && !data.loans.some(l=>l.id===existing.loanId && l.voided))return;
  if(existing) reminders.splice(reminders.indexOf(existing),1);
  reminders.push({id,studentId:loan.studentId,name:loan.name,className:loan.className,day:loan.day,reason:reasons.join(', '),loanId:loan.id});
}
export function openSupplyReminders(data:PencilData) {
  return (data.reminders??[]).filter(r=>!r.contacted && data.loans.some(l=>l.id===r.loanId&&!l.voided));
}

/** One shared physical set across all periods. Legacy loans have no assigned number. */
export function pencilNumbers(data:PencilData):number[] {
  return data.inventory ?? Array.from({length:10},(_,i)=>i+1);
}
export function outstandingPencils(data:PencilData) {
  return liveLoans(data).filter(l=>l.pencilNumber!==undefined&&!l.returned);
}
export function freePencilNumbers(data:PencilData):number[] {
  const out=new Set(outstandingPencils(data).map(l=>l.pencilNumber));
  return pencilNumbers(data).filter(n=>!out.has(n));
}
export function setPencilNumbers(data:PencilData, numbers:number[]) {
  if(!numbers.length||numbers.length>200||numbers.some(n=>!Number.isInteger(n)||n<1||n>9999)||new Set(numbers).size!==numbers.length)throw Error('Enter 1–200 unique pencil numbers between 1 and 9999.');
  if(outstandingPencils(data).some(l=>!numbers.includes(l.pencilNumber!)))throw Error('Mark outstanding pencils returned before removing their numbers.');
  data.inventory=[...numbers].sort((a,b)=>a-b);
}
export function returnPencil(data:PencilData,id:string,returned:boolean) {
  const loan=data.loans.find(l=>l.id===id&&!l.voided);
  if(!loan)throw Error('Checkout not found.');
  if(!returned&&loan.pencilNumber!==undefined&&outstandingPencils(data).some(l=>l.id!==id&&l.pencilNumber===loan.pencilNumber))throw Error('That pencil has already been checked out again.');
  if(!returned&&loan.pencilNumber!==undefined&&!pencilNumbers(data).includes(loan.pencilNumber))throw Error('That number is no longer in your inventory.');
  loan.returned=returned;
}
