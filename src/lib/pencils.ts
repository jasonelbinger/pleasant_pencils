// Pencil records are separate from hall passes and stay in this browser.
export const pencilKey = 'pleasant-pencils.v1';
export type Rules = { cap: number; daily: number; weekly: number; monthly: number; action: 'approval' | 'warn'; paused: boolean; pins: boolean };
export type Loan = { id: string; studentId: string; classId: string; name: string; className: string; at: string; day: string; extra: boolean; returned?: boolean; voided?: boolean };
export type ClassroomBrand = { school: string; teacher: string; room: string; subject: string; welcome: string; instructions: string; color: string; logo: string };
export const defaultBrand: ClassroomBrand = { school: 'Wolf Lake Middle School', teacher: '', room: '', subject: '', welcome: 'Welcome, Wolfpack!', instructions: 'Tap your name to borrow one pencil.', color: '#1746a2', logo: '/wolf-lake.webp' };
export type PencilData = { lastBackupAt?: string; brand: ClassroomBrand; enabled: boolean; rules: Rules; classes: Record<string, Partial<Rules>>; exceptions: Record<string, number>; supply: Record<string, number>; loans: Loan[] };
export const defaults: Rules = { cap: 10, daily: 1, weekly: 3, monthly: 0, action: 'approval', paused: false, pins: false };
export function fresh(): PencilData { return { brand: {...defaultBrand}, enabled: true, rules: {...defaults}, classes: {}, exceptions: {}, supply: {}, loans: [] }; }
export function read(): PencilData {
  const raw = localStorage.getItem(pencilKey);
  if (!raw) return fresh();
  const data = JSON.parse(raw) as PencilData;
  if (!data || !Array.isArray(data.loans) || !data.rules || !data.classes || !data.exceptions || !data.supply) throw new Error('Pencil records cannot be read. Do not overwrite them.');
  data.brand = {...defaultBrand, ...data.brand};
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
