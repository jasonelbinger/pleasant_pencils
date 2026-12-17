export const seatingKey='packtrack.seating.v1';
export type Desk={id:string;label:string;x:number;y:number;color:string;group:string;unavailable:boolean;tags:string[]};
export type Rule={id:string;kind:'apart'|'together'|'zone'|'fixed';a:string;b:string;distance:number};
export type Chart={desks:Desk[];assignments:Record<string,string>;rules:Rule[]};
export type SeatingData={version:1;charts:Record<string,Chart>;layouts:Record<string,Desk[]>};
export function emptyData():SeatingData{return {version:1,charts:{},layouts:{}};}
export function validData(d:unknown):d is SeatingData{
 if(!d||typeof d!=='object')return false;
 const v=d as SeatingData;
 const desks=(a:unknown):a is Desk[]=>Array.isArray(a)&&a.length<=100&&a.every(x=>x&&typeof x.id==='string'&&typeof x.label==='string'&&Number.isFinite(x.x)&&x.x>=0&&x.x<=100&&Number.isFinite(x.y)&&x.y>=0&&x.y<=100&&typeof x.color==='string'&&typeof x.group==='string'&&typeof x.unavailable==='boolean'&&Array.isArray(x.tags)&&x.tags.every((t:unknown)=>typeof t==='string'))&&new Set(a.map(x=>x.id)).size===a.length;
 return v.version===1&&!!v.charts&&!!v.layouts&&Object.values(v.layouts).every(desks)&&Object.values(v.charts).every(c=>c&&desks(c.desks)&&c.assignments&&Object.values(c.assignments).every(x=>typeof x==='string')&&Array.isArray(c.rules)&&c.rules.every(r=>r&&['apart','together','zone','fixed'].includes(r.kind)&&typeof r.id==='string'&&typeof r.a==='string'&&typeof r.b==='string'&&Number.isFinite(r.distance)));
}
export function readSeating():SeatingData{const raw=localStorage.getItem(seatingKey);if(!raw)return emptyData();const d:unknown=JSON.parse(raw);if(!validData(d))throw Error('Seating data cannot be read. Restore a backup before changing it.');return d;}
export function saveSeating(d:SeatingData){if(!validData(d))throw Error('Invalid seating chart.');localStorage.setItem(seatingKey,JSON.stringify(d));}
export function preset(kind:string,n:number):Desk[]{
 n=Math.min(100,Math.max(1,n));const cols=Math.ceil(Math.sqrt(n*1.4)),rows=Math.ceil(n/cols);
 return Array.from({length:n},(_,i)=>{
 const row=Math.floor(i/cols),col=i%cols;
 let x=8+84*col/Math.max(1,cols-1),y=12+80*row/Math.max(1,rows-1);
 let group='';if(kind==='pairs') {group='Pair '+(Math.floor(i/2)+1);x=8+84*(Math.floor(col/2)*3+col%2)/Math.max(1,Math.floor((cols-1)/2)*3+(cols-1)%2);}
 if(kind==='groups'){const g=Math.floor(i/4),k=i%4,gc=Math.ceil(Math.sqrt(Math.ceil(n/4))),gr=Math.ceil(Math.ceil(n/4)/gc);x=8+84*((g%gc)*3+k%2)/Math.max(1,(gc-1)*3+1);y=12+80*(Math.floor(g/gc)*3+Math.floor(k/2))/Math.max(1,(gr-1)*3+1);group='Table '+(g+1);}
 if(kind==='u'){const side=Math.ceil(n/3);if(i<side){x=8;y=12+78*i/Math.max(1,side-1);}else if(i<2*side){x=92;y=12+78*(i-side)/Math.max(1,side-1);}else{x=8+84*(i-2*side+1)/Math.max(1,n-2*side+1);y=90;}}
 return {id:'d'+(i+1),label:String(i+1),x,y,color:'#e3ecf8',group,unavailable:false,tags:[...(y<=35?['front']:[]),...(x<=15||x>=85?['aisle']:[])]};
 });
}
export function newChart(n:number):Chart{return {desks:preset('rows',n),assignments:{},rules:[]};}
export function shuffled<T>(items:T[]):T[]{const a=[...items];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
export function violations(chart:Chart, students:string[], assignments=chart.assignments,partial=false):string[]{
 const active=new Set(students),desks=new Map(chart.desks.map(d=>[d.id,d])),positions=new Map<string,Desk>(),errors:string[]=[];
 for(const [id,s] of Object.entries(assignments)){if(!active.has(s))continue;const d=desks.get(id);if(!d||d.unavailable){errors.push('Unavailable or missing desk');continue;}if(positions.has(s))errors.push('Student assigned twice');positions.set(s,d);}
 for(const r of chart.rules){if(!active.has(r.a))continue;const a=positions.get(r.a);if(!a){if(!partial)errors.push('Required student not seated: '+r.a);continue;}
 if(r.kind==='fixed'&&a.id!==r.b)errors.push('Fixed seat rule: '+r.a);
 if(r.kind==='zone'&&!a.tags.includes(r.b))errors.push('Required zone: '+r.a+' / '+r.b);
 if((r.kind==='apart'||r.kind==='together')&&active.has(r.b)){const b=positions.get(r.b);if(!b){if(!partial)errors.push('Required student not seated: '+r.b);continue;}const dist=Math.hypot(a.x-b.x,a.y-b.y);if(r.kind==='apart'&&dist<r.distance)errors.push('Keep apart: '+r.a+' / '+r.b);if(r.kind==='together'&&!(a.group&&a.group===b.group)&&dist>r.distance)errors.push('Keep together: '+r.a+' / '+r.b);}
 }
 if(!partial&&positions.size!==active.size)errors.push('Not all students assigned.');
 return [...new Set(errors)];
}
export function solve(chart:Chart,students:string[],maxNodes=80000):{ok:true;assignments:Record<string,string>}|{ok:false;reason:string}{
 const unique=[...new Set(students)],desks=chart.desks.filter(d=>!d.unavailable);
 if(unique.length>desks.length)return {ok:false,reason:'Not enough available desks.'};
 const active=new Set(unique);
 const relevant=chart.rules.filter(r=>active.has(r.a));
 const options=new Map(unique.map(s=>[s,shuffled(desks.filter(d=>relevant.every(r=>r.a!==s||(r.kind==='fixed'?d.id===r.b:r.kind==='zone'?d.tags.includes(r.b):true))))]));
 if(unique.some(s=>!options.get(s)?.length))return {ok:false,reason:'A required desk or zone has no eligible seat.'};
 const ordered=shuffled(unique).sort((a,b)=>options.get(a)!.length-options.get(b)!.length||relevant.filter(r=>r.a===b||r.b===b).length-relevant.filter(r=>r.a===a||r.b===a).length);
 const result:Record<string,string>={};let nodes=0;
 function visit(i:number):boolean{if(i===ordered.length)return true;if(++nodes>maxNodes)return false;const s=ordered[i];for(const d of options.get(s)!){if(result[d.id])continue;result[d.id]=s;if(!violations(chart,unique,result,true).length&&visit(i+1))return true;delete result[d.id];if(nodes>maxNodes)return false;}return false;}
 return visit(0)?{ok:true,assignments:{...result}}:{ok:false,reason:nodes>maxNodes?'Search limit reached. Try again or review conflicting rules.':'No arrangement satisfies all required rules.'};
}
export function makeGroups(students:string[],rules:Rule[],size:number):string[][]|null{
 const ids=[...new Set(students)],n=Math.ceil(ids.length/Math.max(1,size));if(!n)return [];
 const groups=Array.from({length:n},()=>[] as string[]);const active=new Set(ids);const pair=rules.filter(r=>(r.kind==='apart'||r.kind==='together')&&active.has(r.a)&&active.has(r.b));
 const order=shuffled(ids).sort((a,b)=>pair.filter(r=>r.a===b||r.b===b).length-pair.filter(r=>r.a===a||r.b===a).length);let attempts=0;
 function visit(i:number):boolean{if(i===order.length)return true;if(++attempts>50000)return false;const s=order[i];for(const g of shuffled(groups)){if(g.length>=size)continue;let ok=true;for(const r of pair){const other=r.a===s?r.b:r.b===s?r.a:'';if(!other)continue;const placed=groups.find(x=>x.includes(other));if(placed&&(r.kind==='apart'?placed===g:placed!==g)){ok=false;break;}}if(ok){g.push(s);if(visit(i+1))return true;g.pop();}}return false;}
 return visit(0)?groups.filter(g=>g.length):null;
}
