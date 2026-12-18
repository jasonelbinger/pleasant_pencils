/** Reusable substitute instructions; no student information is collected here. */
export const substituteKey='packtrack.substitute.v1';
export const routineFields=[
  ['overview','Welcome & overview','What the substitute should know before class begins'],
  ['attendance','Attendance & arrival','Where to record attendance and how to handle arrivals'],
  ['routines','Classroom routines','Hall passes, pencil station, classroom expectations'],
  ['technology','Technology & materials','Where materials are located and what devices may be used'],
  ['contacts','School contacts & procedures','Approved office contacts and where to find school procedures'],
  ['dismissal','Dismissal & end of day','Clean-up, dismissal routines and items to leave for you'],
] as const;
export type RoutineKey=typeof routineFields[number][0];
export type SubstituteData={version:1;routines:Record<RoutineKey,string>;plans:Record<string,string>};
export const emptySubstitute=():SubstituteData=>({version:1,routines:{overview:'',attendance:'',routines:'',technology:'',contacts:'',dismissal:''},plans:{}});
export function validSubstitute(value:unknown):value is SubstituteData{
 if(!value||typeof value!=='object')return false;
 const d=value as SubstituteData;
 return d.version===1&&!!d.routines&&routineFields.every(([key])=>typeof d.routines[key]==='string'&&d.routines[key].length<=3000)&&!!d.plans&&typeof d.plans==='object'&&!Array.isArray(d.plans)&&Object.entries(d.plans).every(([key,plan])=>key.length<=200&&typeof plan==='string'&&plan.length<=5000);
}
export function readSubstitute():SubstituteData{
 const raw=localStorage.getItem(substituteKey);if(!raw)return emptySubstitute();
 const data:unknown=JSON.parse(raw);if(!validSubstitute(data))throw Error('Substitute template cannot be read. Restore a backup before editing.');
 return data;
}
export function saveSubstitute(data:SubstituteData){
 if(!validSubstitute(data))throw Error('Invalid substitute template.');
 localStorage.setItem(substituteKey,JSON.stringify(data));
 window.dispatchEvent(new Event(substituteKey));
}
/** Only explicit display names, desk labels and positions leave the seating model.
 * Accommodation tags, student rules, IDs, PINs and other fields are not copied.
 */
export type PrintDesk={label:string;x:number;y:number;unavailable:boolean;name?:string};
export function printDesks(chart:{desks:{id:string;label:string;x:number;y:number;unavailable:boolean}[];assignments:Record<string,string>},names:Map<string,string>,includeNames:boolean):PrintDesk[]{
 return chart.desks.map(d=>({label:d.label,x:d.x,y:d.y,unavailable:d.unavailable,...(includeNames&&!d.unavailable&&names.has(chart.assignments[d.id])?{name:names.get(chart.assignments[d.id])}:{})}));
}
