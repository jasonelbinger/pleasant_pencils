/** Teacher-only classroom checklists. Statuses are independent from attendance and grades. */
export const assignmentKey='packtrack.assignments.v1';
export const statuses=['unmarked','complete','partial','missing','excused'] as const;
export type Status=typeof statuses[number];
export type Learner={id:string;name:string};
export type Mark={student: Learner;status:Status};
export type Checklist={id:string;classId:string;className:string;title:string;date:string;marks:Mark[]};
export type AssignmentData={version:1;templates:string[];checklists:Checklist[]};
export const emptyAssignments=():AssignmentData=>({version:1,templates:['Assignment completion','Homework','Materials brought to class','Test corrections','Parent signature'],checklists:[]});
const str=(s:unknown,max:number):s is string=>typeof s==='string'&&s.trim().length>0&&s.length<=max;
const date=(s:unknown):s is string=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
const validStudent=(s:unknown):s is Learner=>!!s&&typeof s==='object'&&str((s as Learner).id,200)&&str((s as Learner).name,200);
export function validAssignments(v:unknown):v is AssignmentData{
 if(!v||typeof v!=='object')return false;
 const d=v as AssignmentData;
 return d.version===1&&Array.isArray(d.templates)&&d.templates.length<=100&&d.templates.every(t=>str(t,120))&&new Set(d.templates.map(t=>t.toLowerCase())).size===d.templates.length
 &&Array.isArray(d.checklists)&&d.checklists.length<=3000&&d.checklists.every(c=>c&&str(c.id,80)&&str(c.classId,200)&&str(c.className,200)&&str(c.title,120)&&date(c.date)&&Array.isArray(c.marks)&&c.marks.length<=500&&c.marks.every(m=>m&&validStudent(m.student)&&statuses.includes(m.status))&&new Set(c.marks.map(m=>m.student.id)).size===c.marks.length)
 &&new Set(d.checklists.map(c=>c.id)).size===d.checklists.length;
}
export function readAssignments():AssignmentData{
 const raw=localStorage.getItem(assignmentKey);if(!raw)return emptyAssignments();
 const d:unknown=JSON.parse(raw);if(!validAssignments(d))throw Error('Checklist data could not be read. Restore a backup before editing.');return d;
}
export async function changeAssignments(fn:(d:AssignmentData)=>void):Promise<AssignmentData>{
 if(!navigator.locks)throw Error('Use an up-to-date browser on HTTPS or localhost.');
 return navigator.locks.request(assignmentKey,()=>{const d=readAssignments();fn(d);if(!validAssignments(d))throw Error('Invalid checklist data.');localStorage.setItem(assignmentKey,JSON.stringify(d));window.dispatchEvent(new Event(assignmentKey));return d;});
}
export function addTemplate(d:AssignmentData,title:string){
 const t=title.trim();if(!str(t,120))throw Error('Enter a template name (1–120 characters).');
 if(!d.templates.some(x=>x.toLowerCase()===t.toLowerCase()))d.templates.push(t);
}
export function createChecklist(d:AssignmentData,id:string,cls:{id:string;name:string},title:string,day:string,students:Learner[]){
 const t=title.trim();
 if(!str(id,80)||d.checklists.some(c=>c.id===id)||!str(cls.id,200)||!str(cls.name,200)||!str(t,120)||!date(day))throw Error('Choose a class, date and checklist name.');
 if(!students.length)throw Error('Add students to this class first.');
 const c:Checklist={id,classId:cls.id,className:cls.name,title:t,date:day,marks:[]};
 addStudents(c,students);d.checklists.push(c);return c;
}
export function addStudents(c:Checklist,students:Learner[]){
 for(const student of students){if(!validStudent(student))throw Error('Invalid student.');if(!c.marks.some(m=>m.student.id===student.id))c.marks.push({student:{...student},status:'unmarked'});}
}
export function setMark(c:Checklist,studentId:string,status:Status){
 const m=c.marks.find(m=>m.student.id===studentId);if(!m||!statuses.includes(status))throw Error('Student or status is no longer available.');m.status=status;
}
export function markRemaining(c:Checklist,ids:string[],status:Status){
 if(!statuses.includes(status))throw Error('Invalid status.');
 const eligible=new Set(ids);
 for(const m of c.marks)if(eligible.has(m.student.id)&&m.status==='unmarked')m.status=status;
}
export function totals(c:Checklist){const t={unmarked:0,complete:0,partial:0,missing:0,excused:0};for(const m of c.marks)t[m.status]++;return t;}
const quote=(s:string)=>'"'+(/^[=+@\-\t\r\n]/.test(s)?"'"+s:s).replace(/"/g,'""')+'"';
export function checklistCsv(c:Checklist){
 return [['Class','Checklist','Date','Student','Status'],...c.marks.map(m=>[c.className,c.title,c.date,m.student.name,m.status])].map(r=>r.map(quote).join(',')).join('\r\n');
}
