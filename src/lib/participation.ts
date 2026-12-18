/** Private participation history and transparent student-picker weighting. */
export const participationKey='packtrack.participation.v1';
export const pickerScreenKey='packtrack.picker-screen.v1';
export type StudentChoice={id:string;name:string};
export type PickMode='spinner'|'sticks';
export type ParticipationEvent={id:string;classId:string;className:string;studentId:string;studentName:string;day:string;at:string;kind:'called'|'participated'|'reset';voided?:boolean};
export type Preference={classId:string;studentId:string;weight:1|2|3};
export type ParticipationData={version:1;events:ParticipationEvent[];weights:Preference[]};
export type Candidate=StudentChoice&{weight:number};
export type PickerScreen={className:string;mode:PickMode;names:string[];winner:number;rotation:number;endsAt:number;weighted:boolean};
export const emptyParticipation=():ParticipationData=>({version:1,events:[],weights:[]});
export const emptyScreen=():PickerScreen=>({className:'Classroom',mode:'spinner',names:[],winner:-1,rotation:0,endsAt:0,weighted:false});
const text=(v:unknown,max=200):v is string=>typeof v==='string'&&v.length>0&&v.length<=max;
export function validParticipation(value:unknown):value is ParticipationData{
  if(!value||typeof value!=='object')return false;
  const d=value as ParticipationData;
  if(d.version!==1||!Array.isArray(d.events)||!Array.isArray(d.weights))return false;
  if(!d.events.every(e=>e&&text(e.id)&&text(e.classId)&&text(e.className)&&['called','participated','reset'].includes(e.kind)&&
      (e.kind==='reset'?e.studentId===''&&e.studentName==='':text(e.studentId)&&text(e.studentName))&&typeof e.day==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(e.day)&&typeof e.at==='string'&&Number.isFinite(Date.parse(e.at))&&(e.voided===undefined||typeof e.voided==='boolean')))return false;
  return new Set(d.events.map(e=>e.id)).size===d.events.length&&d.weights.every(w=>w&&text(w.classId)&&text(w.studentId)&&[1,2,3].includes(w.weight))&&new Set(d.weights.map(w=>JSON.stringify([w.classId,w.studentId]))).size===d.weights.length;
}
export function readParticipation():ParticipationData{
  const raw=localStorage.getItem(participationKey);
  if(!raw)return emptyParticipation();
  const data:unknown=JSON.parse(raw);
  if(!validParticipation(data))throw Error('Participation records cannot be read. Restore a backup before editing.');
  return data;
}
export async function changeParticipation<T>(fn:(data:ParticipationData)=>T):Promise<{data:ParticipationData;result:T}>{
  if(!navigator.locks)throw Error('Use a current Chrome or Edge browser on HTTPS or localhost.');
  return navigator.locks.request(participationKey,()=>{
    const data=readParticipation(),result=fn(data);
    if(!validParticipation(data))throw Error('Invalid participation records.');
    localStorage.setItem(participationKey,JSON.stringify(data));
    window.dispatchEvent(new Event(participationKey));
    return {data,result};
  });
}
export function liveEvents(d:ParticipationData,classId:string,day?:string){return d.events.filter(e=>!e.voided&&e.classId===classId&&(!day||e.day===day));}
export function count(d:ParticipationData,classId:string,studentId:string,day:string,kind:'called'|'participated'){
  return liveEvents(d,classId,day).filter(e=>e.studentId===studentId&&e.kind===kind).length;
}
export function preference(d:ParticipationData,classId:string,studentId:string){return d.weights.find(w=>w.classId===classId&&w.studentId===studentId)?.weight??1;}
export function setWeight(d:ParticipationData,classId:string,studentId:string,weight:1|2|3){
  d.weights=d.weights.filter(w=>w.classId!==classId||w.studentId!==studentId);
  if(weight!==1)d.weights.push({classId,studentId,weight});
}
export function record(d:ParticipationData,classId:string,className:string,day:string,kind:ParticipationEvent['kind'],student?:StudentChoice){
  if(kind!=='reset'&&!student)throw Error('Select a student.');
  const e:ParticipationEvent={id:crypto.randomUUID(),classId,className,day,at:new Date().toISOString(),kind,studentId:student?.id??'',studentName:student?.name??''};
  d.events.push(e);return e;
}
/** Every prior call since the last reset is excluded in a no-repeat round, even across picker modes. */
export function roundCalled(d:ParticipationData,classId:string,day:string){
  const events=liveEvents(d,classId,day);
  const lastReset=events.map(e=>e.kind).lastIndexOf('reset');
  return new Set(events.slice(lastReset+1).filter(e=>e.kind==='called').map(e=>e.studentId));
}
export function candidates(d:ParticipationData,classId:string,day:string,present:StudentChoice[],options:{noRepeat:boolean;weighted:boolean;boostUnheard:boolean}):Candidate[]{
  const called=roundCalled(d,classId,day);
  return present.filter(s=>!options.noRepeat||!called.has(s.id)).map(s=>({
    ...s,weight:options.weighted?preference(d,classId,s.id)*(options.boostUnheard&&count(d,classId,s.id,day,'participated')===0?2:1):1,
  }));
}
export function weightedPick(pool:Candidate[],random=Math.random):Candidate|undefined{
  if(!pool.length)return;
  let target=random()*pool.reduce((sum,s)=>sum+s.weight,0);
  for(const s of pool){target-=s.weight;if(target<0)return s;}
  return pool[pool.length-1];
}
export function screenRotation(previous:number,index:number,size:number){
  const target=(360-(index+0.5)*360/size)%360;
  const current=((previous%360)+360)%360;
  return previous+4*360+((target-current+360)%360);
}
export function readScreen():PickerScreen{
  try{
    const raw=localStorage.getItem(pickerScreenKey);if(!raw)return emptyScreen();
    const s=JSON.parse(raw) as PickerScreen;
    if(!text(s.className)||!['spinner','sticks'].includes(s.mode)||!Array.isArray(s.names)||!s.names.every(n=>text(n))||!Number.isInteger(s.winner)||s.winner< -1||s.winner>=s.names.length||!Number.isFinite(s.rotation)||!Number.isFinite(s.endsAt)||typeof s.weighted!=='boolean')return emptyScreen();
    return s;
  }catch{return emptyScreen();}
}
export function publishScreen(s:PickerScreen){localStorage.setItem(pickerScreenKey,JSON.stringify(s));window.dispatchEvent(new Event(pickerScreenKey));}
export function participationCsv(events:ParticipationEvent[]){
  const quote=(v:string)=>'"'+(/^[\s]*[=+@\-\t\r]/.test(v)?"'"+v:v).replace(/"/g,'""')+'"';
  const rows=[['Date','Class','Student','Activity','Recorded at'],...events.filter(e=>!e.voided&&e.kind!=='reset').map(e=>[e.day,e.className,e.studentName,e.kind,e.at])];
  return rows.map(r=>r.map(quote).join(',')).join('\n');
}
