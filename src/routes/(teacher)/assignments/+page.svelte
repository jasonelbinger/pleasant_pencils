<script lang="ts">
 import {onMount} from 'svelte';
 import {page} from '$app/state';
 import {account,findClass,classStudents,isAbsent} from '#lib/account.svelte.ts';
 import {displayName} from '#lib/roster.ts';
 import {dayOf} from '#lib/pencils.ts';
 import {download} from '#lib/csv.ts';
 import {readSeating,seatingKey,emptyData} from '#lib/seating.ts';
 import {assignmentKey,emptyAssignments,readAssignments,changeAssignments,createChecklist,addTemplate,addStudents,setMark,markRemaining,totals,checklistCsv,statuses,type AssignmentData,type Checklist,type Status} from '#lib/assignments.ts';
 let data=$state(emptyAssignments()),seating=$state(emptyData()),ready=$state(false),busy=$state(false),error=$state(''),notice=$state('');
 let classId=$state(''),selected=$state(''),title=$state(''),date=$state(dayOf()),saveTemplate=$state(false),template=$state(''),today=$state(dayOf());
 let view=$state<'list'|'seating'>('list'),stamp=$state<Status>('complete'),filter=$state<Status|'all'>('all'),search=$state('');
 const cls=$derived(findClass(classId));
 const classes=$derived([...account.classes.map(c=>({id:c.id,name:c.name})),...new Map(data.checklists.filter(c=>!account.classes.some(x=>x.id===c.classId)).map(c=>[c.classId,{id:c.classId,name:c.className+' (archived class)'}])).values()]);
 const roster=$derived(classStudents(cls).filter(s=>s.status==='current').map(s=>({id:s.id,name:displayName(s)})));
 const checklists=$derived(data.checklists.filter(c=>c.classId===classId).sort((a,b)=>b.date.localeCompare(a.date)));
 const current=$derived(checklists.find(c=>c.id===selected));
 const counts=$derived(current?totals(current):null);
 const chart=$derived(seating.charts[classId]);
 const newStudents=$derived(roster.filter(s=>!current?.marks.some(m=>m.student.id===s.id)));
 const absent=(id:string)=>!!cls&&current?.date===today&&isAbsent(classId,id);
 const isCurrent=(id:string)=>roster.some(s=>s.id===id);
 const markFor=(id:string)=>current?.marks.find(m=>m.student.id===id);
 const rosterName=(id:string)=>roster.find(s=>s.id===id)?.name??markFor(id)?.student.name??'—';
 const label=(s:Status)=>({unmarked:'Not checked',complete:'Complete',partial:'Partial',missing:'Missing',excused:'Excused'}[s]);
 const symbol=(s:Status)=>({unmarked:'—',complete:'✓',partial:'◐',missing:'×',excused:'E'}[s]);
 const visible=$derived((current?.marks??[]).filter(m=>(filter==='all'||m.status===filter)&&m.student.name.toLowerCase().includes(search.toLowerCase())).sort((a,b)=>a.student.name.localeCompare(b.student.name)));
 const seatedIds=$derived(new Set(Object.entries(chart?.assignments??{}).filter(([id,s])=>chart?.desks.some(d=>d.id===id&&!d.unavailable)&&isCurrent(s)).map(([,s])=>s)));
 function refresh(){try{data=readAssignments();ready=true;}catch(e){ready=false;error=String(e);}}
 function refreshSeating(){try{seating=readSeating();}catch{seating=emptyData();}}
 function chooseClass(id:string){classId=id;selected=data.checklists.filter(c=>c.classId===id).sort((a,b)=>b.date.localeCompare(a.date))[0]?.id??'';filter='all';search='';}
 onMount(()=>{
   refresh();refreshSeating();const requested=page.url.searchParams.get('class');chooseClass(requested&&classes.some(c=>c.id===requested)?requested:account.activeClass?.id??classes[0]?.id??'');if(page.url.searchParams.get('view')==='seating')view='seating';
   const listen=(e:StorageEvent)=>{if(e.key===assignmentKey||e.key===null)refresh();if(e.key===seatingKey||e.key===null)refreshSeating();};
   window.addEventListener('storage',listen);window.addEventListener(assignmentKey,refresh);const tick=setInterval(()=>today=dayOf(),30000);
   return()=>{window.removeEventListener('storage',listen);window.removeEventListener(assignmentKey,refresh);clearInterval(tick);};
 });
 async function write(fn:(d:AssignmentData)=>void,message=''){
   if(!ready||busy)return false;busy=true;notice='';error='';
   try{data=await changeAssignments(fn);notice=message;return true;}catch(e){error=e instanceof Error?e.message:String(e);return false;}finally{busy=false;}
 }
 async function create(){
   if(!cls)return;const id=crypto.randomUUID(),name=title,day=date,chosen={id:cls.id,name:cls.name},students=$state.snapshot(roster),remember=saveTemplate;
   if(await write(d=>{createChecklist(d,id,chosen,name,day,students);if(remember)addTemplate(d,name);},'Checklist created.')){selected=id;title='';template='';saveTemplate=false;filter='all';search='';}
 }
 function edit(fn:(c:Checklist)=>void,message=''){
   const id=current?.id;if(!id)return Promise.resolve(false);
   return write(d=>{const c=d.checklists.find(c=>c.id===id);if(!c)throw Error('Checklist no longer exists.');fn(c);},message);
 }
 function mark(id:string,status:Status){void edit(c=>setMark(c,id,status));}
 function allRemaining(){
   if(!current)return;const ids=current.marks.filter(m=>isCurrent(m.student.id)&&!absent(m.student.id)&&m.status==='unmarked').map(m=>m.student.id),status=stamp;
   if(!ids.length)return;if(confirm('Mark '+ids.length+' unchecked current students as '+label(status).toLowerCase()+'? Students marked absent today and existing marks will be left alone.'))void edit(c=>markRemaining(c,ids,status),'Remaining students marked.');
 }
 function remove(){
   const id=current?.id;if(id&&confirm('Delete this checklist and all of its recorded marks?'))void write(d=>{d.checklists=d.checklists.filter(c=>c.id!==id);},'Checklist deleted.').then(ok=>{if(ok)selected=checklists[0]?.id??'';});
 }
 function includeNew(){const students=$state.snapshot(newStudents);void edit(c=>addStudents(c,students),'New students added.');}
</script>
<svelte:head><title>Assignment Tracker · PackTrack</title></svelte:head>
<div class="page wide">
 <header class="page-head"><div><p class="eyebrow">Classroom tools</p><h1>Assignment Tracker</h1><p class="muted">Check work, supplies and other classroom tasks. Track completion without entering grades.</p></div></header>
 {#if error}<p class="form-error" role="alert">{error}</p>{/if}
 {#if notice}<p class="notice-bar" role="status">{notice}</p>{/if}
 {#if ready}
 <section class="card"><div class="fields">
   <label>Class<select value={classId} onchange={e=>chooseClass(e.currentTarget.value)} disabled={busy}><option value="">Select a class</option>{#each classes as c (c.id)}<option value={c.id}>{c.name}</option>{/each}</select></label>
   <label>Saved checklists<select bind:value={selected} onchange={()=>{filter='all';search='';}} disabled={busy}><option value="">Select a checklist</option>{#each checklists as c (c.id)}<option value={c.id}>{c.date} · {c.title}</option>{/each}</select></label>
 </div></section>
 {#if cls}
 <section class="card"><h2>New checklist</h2><div class="fields">
  <label>Reusable template<select value={template} onchange={e=>{template=e.currentTarget.value;if(template)title=template;}}><option value="">Custom checklist</option>{#each data.templates as t}<option value={t}>{t}</option>{/each}</select></label>
  <label>Checklist name<input maxlength="120" placeholder="e.g. Friday reading response" bind:value={title}/></label>
  <label>Date<input type="date" bind:value={date}/></label>
 </div><label class="check"><input type="checkbox" bind:checked={saveTemplate}/> Save name as reusable template</label><div class="actions"><button class="btn btn-primary" disabled={busy||!title.trim()||!date||!roster.length} onclick={create}>Create checklist</button>{#if template}<button class="btn" disabled={busy} onclick={()=>{const t=template;if(confirm('Remove this reusable template? Existing checklists stay saved.'))void write(d=>{d.templates=d.templates.filter(x=>x!==t);},'Template removed.').then(ok=>{if(ok)template='';});}}>Remove template</button>{/if}</div></section>
 {/if}
 {#if current && counts}
 <section class="card"><div class="card-head"><div><h2>{current.title}</h2><p class="muted">{current.className} · {current.date} · {current.marks.length} students</p></div><div class="actions"><button class="btn" onclick={()=>download('checklist-'+current!.date+'.csv',checklistCsv(current!),'text/csv')}>Export CSV</button><button class="btn btn-quiet" disabled={busy} onclick={remove}>Delete</button></div></div>
 <div class="summary">{#each statuses as s}<button class="count" class:chosen={filter===s} data-status={s} onclick={()=>{view='list';filter=filter===s?'all':s;}}><span>{label(s)}</span><strong>{counts[s]}</strong></button>{/each}</div>
 {#if newStudents.length}<p class="muted">{newStudents.length} new roster member(s) are not on this checklist. <button class="btn" disabled={busy} onclick={includeNew}>Add to checklist</button></p>{/if}
 <div class="toolbar"><div class="actions" aria-label="Checklist view"><button class="btn" class:chosen={view==='list'} onclick={()=>view='list'}>List</button><button class="btn" class:chosen={view==='seating'} onclick={()=>view='seating'}>Seating chart</button></div>
 <label>Tap to mark<select bind:value={stamp}>{#each statuses as s}<option value={s}>{label(s)}</option>{/each}</select></label><button class="btn" disabled={busy||stamp==='unmarked'} onclick={allRemaining}>Mark remaining</button></div>
 <p class="muted small">Tap a student to apply the selected status. Choose Not checked to undo. Attendance is separate; today's absent students are not marked by the bulk action.</p>
 {#if view==='seating'}
   {#if chart?.desks.length}<div class="board-scroll"><div class="board"><span class="front">Front of room</span>{#each chart.desks as desk (desk.id)}
     {@const sid=chart.assignments[desk.id]??''}
     {@const m=markFor(sid)}
     <button class="seat" data-status={m?.status??'unmarked'} style:left={desk.x+'%'} style:top={desk.y+'%'} disabled={busy||desk.unavailable||!m||!isCurrent(sid)} onclick={()=>mark(sid,stamp)} aria-label={desk.label+': '+rosterName(sid)+(m?', '+label(m.status):'')}><small>{desk.label}</small><strong>{desk.unavailable?'Empty':rosterName(sid)}</strong>{#if m}<span>{symbol(m.status)} {label(m.status)}{absent(sid)?' · Absent':''}</span>{/if}</button>
    {/each}</div></div>
    <p class="muted small">Unseated and former students are listed below.</p>
    {#each current.marks.filter(m=>!seatedIds.has(m.student.id)) as m (m.student.id)}<div class="student"><span>{m.student.name}{!isCurrent(m.student.id)?' (former student)':''}</span><button class="btn mark" data-status={m.status} disabled={busy} onclick={()=>mark(m.student.id,stamp)}>{symbol(m.status)} {label(m.status)}</button></div>{/each}
   {:else}<p>No seating chart for this class yet. <a href={'/seating?class='+encodeURIComponent(classId)}>Create a seating chart</a>, or use the list.</p>{/if}
 {:else}
   <div class="fields"><label>Filter<select bind:value={filter}><option value="all">All statuses</option>{#each statuses as s}<option value={s}>{label(s)}</option>{/each}</select></label><label>Find student<input bind:value={search} placeholder="Search names"/></label></div>
   {#each visible as m (m.student.id)}<div class="student"><span><strong>{m.student.name}</strong>{#if absent(m.student.id)} <small>Absent today</small>{:else if !isCurrent(m.student.id)} <small>Former student</small>{/if}</span><button class="btn mark" data-status={m.status} disabled={busy} onclick={()=>mark(m.student.id,stamp)} aria-label={m.student.name+': '+label(m.status)+'. Mark '+label(stamp)}>{symbol(m.status)} {label(m.status)}</button><select aria-label={'Status for '+m.student.name} value={m.status} disabled={busy} onchange={e=>mark(m.student.id,e.currentTarget.value as Status)}>{#each statuses as s}<option value={s}>{label(s)}</option>{/each}</select></div>{:else}<p class="muted">No matching students.</p>{/each}
 {/if}
 </section>
 {:else}<p class="muted">Create or select a checklist to begin.</p>{/if}
 <p class="muted small">Checklists stay on this teacher device and are included in PackTrack backups. CSV files contain student names; store them securely.</p>
 {/if}
</div>
<style>
 .wide{max-width:1160px}.fields{display:flex;flex-wrap:wrap;gap:12px;margin:8px 0}.fields label{flex:1;min-width:160px;display:grid;gap:6px}.check{display:flex;gap:8px;align-items:center;margin:10px 0}.actions,.toolbar{display:flex;gap:8px;flex-wrap:wrap;align-items:center}.toolbar{margin:14px 0}.toolbar label{display:flex;gap:7px;align-items:center}.summary{display:grid;grid-template-columns:repeat(auto-fit,minmax(105px,1fr));gap:8px;margin:12px 0}.count{border:1px solid var(--border);border-radius:10px;padding:12px;text-align:left;background:var(--surface);display:grid;gap:6px;color:inherit}.count strong{font-size:26px}.chosen{outline:2px solid var(--accent);outline-offset:1px}.student{display:flex;gap:8px;align-items:center;padding:8px 0;border-bottom:1px solid var(--border);flex-wrap:wrap}.student>span{flex:1;min-width:130px}.student small{color:var(--muted);font-size:12px}.mark{min-width:112px}.board-scroll{overflow:auto;border:1px solid var(--border);border-radius:12px}.board{position:relative;min-width:960px;height:660px;background:#f5f6f3}.front{position:absolute;top:3px;left:50%;transform:translateX(-50%);font-size:12px;color:#424942}.seat{position:absolute;transform:translate(-50%,-50%);width:106px;min-height:50px;border:1px solid #a3b0a6;border-radius:8px;padding:3px;display:grid;gap:1px;line-height:1.15;background:#fff;color:#232923}.seat strong{font-size:12px;overflow-wrap:anywhere}.seat small,.seat span{font-size:10px}.seat:disabled{opacity:.55}.count[data-status="complete"],.mark[data-status="complete"],.seat[data-status="complete"]{background:#dcefe2;color:#165a32}.count[data-status="partial"],.mark[data-status="partial"],.seat[data-status="partial"]{background:#fff1c9;color:#805700}.count[data-status="missing"],.mark[data-status="missing"],.seat[data-status="missing"]{background:#fbe2e0;color:#9a2929}.count[data-status="excused"],.mark[data-status="excused"],.seat[data-status="excused"]{background:#e1e9f6;color:#254d86}
</style>