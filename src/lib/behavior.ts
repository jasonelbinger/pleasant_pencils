/** Teacher-local, factual observations. No behavior score or automatic messaging. */
export const behaviorKey='packtrack.behavior.v1';
export const kinds=['positive','concern','neutral'] as const;
export type Kind=typeof kinds[number];
export type Category={id:string;label:string;kind:Kind;archived?:true};
export type Observation={id:string;classId:string;className:string;studentId:string;studentName:string;categoryId:string;categoryLabel:string;kind:Kind;day:string;at:string;note:string;followUp?:{due:string;completedAt?:string};voided?:true};
export type BehaviorData={version:1;categories:Category[];observations:Observation[]};
export const emptyBehavior=():BehaviorData=>({version:1,categories:[
 {id:'participation',label:'Participated in discussion',kind:'positive'},{id:'helpful',label:'Helped a peer',kind:'positive'},{id:'prepared',label:'Arrived prepared',kind:'positive'},{id:'on-task',label:'Stayed on task',kind:'positive'},
 {id:'interruption',label:'Interrupted instruction',kind:'concern'},{id:'off-task',label:'Off-task behavior observed',kind:'concern'},{id:'directions',label:'Did not follow direction',kind:'concern'},{id:'materials',label:'Materials missing',kind:'concern'},
 {id:'conference',label:'Student conference',kind:'neutral'},{id:'observation',label:'Classroom observation',kind:'neutral'}
],observations:[]});
const str=(v:unknown,max:number):v is string=>typeof v==='string'&&v.trim().length>0&&v.length<=max;
export const validDay=(s:unknown):s is string=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
const instant=(s:unknown)=>typeof s==='string'&&Number.isFinite(Date.parse(s));
export function validBehavior(v:unknown):v is BehaviorData{
 if(!v||typeof v!=='object')return false;const d=v as BehaviorData;
 return d.version===1&&Array.isArray(d.categories)&&d.categories.length<=150&&d.categories.every(c=>c&&str(c.id,80)&&str(c.label,100)&&kinds.includes(c.kind)&&(c.archived===undefined||c.archived===true))&&new Set(d.categories.map(c=>c.id)).size===d.categories.length
 &&Array.isArray(d.observations)&&d.observations.length<=20000&&d.observations.every(o=>o&&str(o.id,80)&&str(o.classId,200)&&str(o.className,200)&&str(o.studentId,200)&&str(o.studentName,200)&&str(o.categoryId,80)&&str(o.categoryLabel,100)&&kinds.includes(o.kind)&&validDay(o.day)&&instant(o.at)&&typeof o.note==='string'&&o.note.length<=1500&&(o.voided===undefined||o.voided===true)&&(o.followUp===undefined||!!o.followUp&&validDay(o.followUp.due)&&(o.followUp.completedAt===undefined||instant(o.followUp.completedAt))))&&new Set(d.observations.map(o=>o.id)).size===d.observations.length;
}
export function readBehavior():BehaviorData{
 const raw=localStorage.getItem(behaviorKey);if(!raw)return emptyBehavior();
 const d:unknown=JSON.parse(raw);if(!validBehavior(d))throw Error('Behavior records could not be read. Restore a backup before editing.');return d;
}
export async function changeBehavior(fn:(d:BehaviorData)=>void):Promise<BehaviorData>{
 if(!navigator.locks)throw Error('Use an up-to-date browser on HTTPS or localhost.');
 return navigator.locks.request(behaviorKey,()=>{const d=readBehavior();fn(d);if(!validBehavior(d))throw Error('Invalid observation data.');localStorage.setItem(behaviorKey,JSON.stringify(d));window.dispatchEvent(new Event(behaviorKey));return d;});
}
export function addCategory(d:BehaviorData,id:string,label:string,kind:Kind){
 const name=label.trim();if(!str(id,80)||!str(name,100)||!kinds.includes(kind)||d.categories.some(c=>c.id===id||!c.archived&&c.kind===kind&&c.label.toLowerCase()===name.toLowerCase()))throw Error('Choose a unique category name and type.');
 d.categories.push({id,label:name,kind});
}
export function archiveCategory(d:BehaviorData,id:string){const c=d.categories.find(c=>c.id===id);if(!c)throw Error('Category not found.');c.archived=true;}
export function recordObservation(d:BehaviorData,id:string,cls:{id:string;name:string},student:{id:string;name:string},categoryId:string,day:string,note:string,due?:string){
 const cat=d.categories.find(c=>c.id===categoryId&&!c.archived);
 if(!cat||!str(id,80)||d.observations.some(o=>o.id===id)||!str(cls.id,200)||!str(cls.name,200)||!str(student.id,200)||!str(student.name,200)||!validDay(day)||note.length>1500||due!==undefined&&!validDay(due))throw Error('Choose a student, category and valid date.');
 const o:Observation={id,classId:cls.id,className:cls.name,studentId:student.id,studentName:student.name,categoryId:cat.id,categoryLabel:cat.label,kind:cat.kind,day,at:new Date().toISOString(),note:note.trim(),...(due?{followUp:{due}}:{})};
 d.observations.push(o);return o;
}
function active(d:BehaviorData,id:string){const o=d.observations.find(o=>o.id===id&&!o.voided);if(!o)throw Error('Observation no longer available.');return o;}
export function reviseNote(d:BehaviorData,id:string,note:string){if(note.length>1500)throw Error('Note is too long.');active(d,id).note=note.trim();}
export function setFollowUp(d:BehaviorData,id:string,due:string){if(!validDay(due))throw Error('Choose a valid reminder date.');active(d,id).followUp={due};}
export function finishFollowUp(d:BehaviorData,id:string){const o=active(d,id);if(!o.followUp)throw Error('No parent contact reminder.');if(!o.followUp.completedAt)o.followUp.completedAt=new Date().toISOString();}
export function removeFollowUp(d:BehaviorData,id:string){delete active(d,id).followUp;}
export function voidObservation(d:BehaviorData,id:string){active(d,id).voided=true;}
export function openFollowUps(d:BehaviorData,today?:string){return d.observations.filter(o=>!o.voided&&o.followUp&&!o.followUp.completedAt&&(!today||o.followUp.due<=today)).sort((a,b)=>a.followUp!.due.localeCompare(b.followUp!.due));}
const quote=(s:string)=>'"'+(/^[\s]*[=+@\-]|^[\t\r\n]/.test(s)?"'"+s:s).replace(/"/g,'""')+'"';
export function behaviorCsv(records:Observation[]){
 return [['Date','Recorded at','Class','Student','Type','Category','Observation','Contact reminder due','Contact reminder completed'],...records.filter(o=>!o.voided).map(o=>[o.day,o.at,o.className,o.studentName,o.kind,o.categoryLabel,o.note,o.followUp?.due??'',o.followUp?.completedAt??''])].map(row=>row.map(quote).join(',')).join('\r\n');
}
