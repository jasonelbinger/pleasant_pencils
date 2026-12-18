<script lang="ts">
 import {onMount} from 'svelte';
 import {page} from '$app/state';
 import {account,findClass,classStudents,isAbsent} from '#lib/account.svelte.ts';
 import {displayName} from '#lib/roster.ts';
 import {dayOf} from '#lib/pencils.ts';
 import {download} from '#lib/csv.ts';
 import {readSeating,seatingKey,emptyData} from '#lib/seating.ts';
 import {behaviorKey,emptyBehavior,readBehavior,changeBehavior,addCategory,archiveCategory,recordObservation,reviseNote,setFollowUp,finishFollowUp,removeFollowUp,voidObservation,openFollowUps,behaviorCsv,kinds,type BehaviorData,type Kind,type Observation} from '#lib/behavior.ts';
 let data=$state(emptyBehavior()),seating=$state(emptyData()),ready=$state(false),busy=$state(false),error=$state(''),notice=$state('');
 let classId=$state(''),categoryId=$state('participation'),day=$state(dayOf()),today=$state(dayOf()),note=$state(''),due=$state(dayOf()),reminder=$state(false),view=$state<'list'|'seating'>('list'),lastAdded=$state('');
 let newCategory=$state(''),newKind=$state<Kind>('positive'),manage=$state(false);
 let reportClass=$state(''),reportStudent=$state(''),reportKind=$state<Kind|'all'>('all'),from=$state(''),to=$state(''),editing=$state(''),editNote=$state(''),followId=$state(''),followDate=$state(dayOf());
 const cls=$derived(findClass(classId)),students=$derived(classStudents(cls).filter(s=>s.status==='current').map(s=>({id:s.id,name:displayName(s)})).sort((a,b)=>a.name.localeCompare(b.name)));
 const categories=$derived(data.categories.filter(c=>!c.archived));
 const category=$derived(categories.find(c=>c.id===categoryId));
 const chart=$derived(seating.charts[classId]);
 const seated=$derived(new Set(Object.entries(chart?.assignments??{}).filter(([id])=>chart?.desks.some(d=>d.id===id&&!d.unavailable)).map(([,s])=>s)));
 const reports=$derived(data.observations.filter(o=>!o.voided));
 const reportClasses=$derived([...new Map([...account.classes.map(c=>[c.id,c.name] as const),...reports.map(o=>[o.classId,o.className] as const)]).entries()]);
 const reportStudents=$derived([...new Map(reports.filter(o=>!reportClass||o.classId===reportClass).map(o=>[o.studentId,o.studentName] as const)).entries()].sort((a,b)=>a[1].localeCompare(b[1])));
 const filtered=$derived(reports.filter(o=>(!reportClass||o.classId===reportClass)&&(!reportStudent||o.studentId===reportStudent)&&(reportKind==='all'||o.kind===reportKind)&&(!from||o.day>=from)&&(!to||o.day<=to)).sort((a,b)=>b.day.localeCompare(a.day)||b.at.localeCompare(a.at)));
 const followUps=$derived(openFollowUps(data));
 const kindLabel=(k:Kind)=>({positive:'Positive',concern:'Concern',neutral:'Observation'}[k]);
 const className=(id:string)=>reportClasses.find(c=>c[0]===id)?.[1]??'All classes';
 const studentName=(id:string)=>reportStudents.find(s=>s[0]===id)?.[1]??'All students';
 function refresh(){try{data=readBehavior();ready=true;}catch(e){ready=false;error=String(e);}}
 function refreshSeating(){try{seating=readSeating();}catch{seating=emptyData();}}
 onMount(()=>{
   refresh();refreshSeating();const requested=page.url.searchParams.get('class');classId=requested&&findClass(requested)?requested:account.activeClass?.id??account.classes[0]?.id??'';reportClass=classId;if(page.url.searchParams.get('view')==='seating')view='seating';if(page.url.searchParams.get('view')==='reminders'){setTimeout(()=>document.getElementById('contact-reminders')?.scrollIntoView(),0);}
   const listen=(e:StorageEvent)=>{if(e.key===behaviorKey||e.key===null)refresh();if(e.key===seatingKey||e.key===null)refreshSeating();};window.addEventListener('storage',listen);window.addEventListener(behaviorKey,refresh);const tick=setInterval(()=>today=dayOf(),30000);
   return()=>{window.removeEventListener('storage',listen);window.removeEventListener(behaviorKey,refresh);clearInterval(tick);};
 });
 async function write(fn:(d:BehaviorData)=>void,message=''){
   if(!ready||busy)return false;busy=true;error='';notice='';
   try{data=await changeBehavior(fn);notice=message;return true;}catch(e){error=e instanceof Error?e.message:String(e);return false;}finally{busy=false;}
 }
 async function log(id:string){
   const student=students.find(s=>s.id===id);if(!student||!cls||!category)return;
   const obId=crypto.randomUUID(),chosen={id:cls.id,name:cls.name},cat=category.id,when=day,details=note,deadline=reminder?due:undefined;
   if(await write(d=>recordObservation(d,obId,chosen,student,cat,when,details,deadline),'Recorded for '+student.name+'.')){lastAdded=obId;note='';reminder=false;reportClass=classId;reportStudent='';}
 }
 function undo(){const id=lastAdded;if(id)void write(d=>voidObservation(d,id),'Last observation removed from reports.').then(ok=>{if(ok)lastAdded='';});}
 function voidRecord(o:Observation){if(confirm('Remove this mistaken observation from reports and reminders?'))void write(d=>voidObservation(d,o.id),'Observation removed.');}
 function startEdit(o:Observation){editing=o.id;editNote=o.note;}
 async function saveEdit(){const id=editing,details=editNote;if(await write(d=>reviseNote(d,id,details),'Note updated.'))editing='';}
 function startFollow(o:Observation){followId=o.id;followDate=o.followUp?.due??today;}
 async function saveFollow(){const id=followId,deadline=followDate;if(await write(d=>setFollowUp(d,id,deadline),'Parent contact reminder saved.'))followId='';}
 function complete(o:Observation){if(confirm('Mark this reminder done? Only do this after completing the planned follow-up.'))void write(d=>finishFollowUp(d,o.id),'Reminder marked done.');}
 function dismiss(o:Observation){if(confirm('Remove this parent contact reminder? The observation will remain.'))void write(d=>removeFollowUp(d,o.id),'Reminder removed.');}
 async function saveCategory(){const id=crypto.randomUUID(),name=newCategory,kind=newKind;if(await write(d=>addCategory(d,id,name,kind),'Category added.')){newCategory='';categoryId=id;}}
</script>
<svelte:head><title>Behavior Tracker · PackTrack</title></svelte:head>
<div class="page wide">
 <header class="page-head no-print"><div><p class="eyebrow">Classroom tools</p><h1>Behavior Tracker</h1><p class="muted">Record positive moments, concerns and factual observations. Keep records private to the teacher workspace.</p></div></header>
 {#if error}<p class="form-error no-print" role="alert">{error}</p>{/if}
 {#if notice}<p class="notice-bar no-print" role="status">{notice} {#if lastAdded}<button class="btn btn-small" disabled={busy} onclick={undo}>Undo last observation</button>{/if}</p>{/if}
 {#if ready}
 <section class="card no-print"><h2>Quick observation</h2>
 <div class="fields"><label>Class<select bind:value={classId} onchange={()=>{reportClass=classId;reportStudent='';}} disabled={busy}><option value="">Choose class</option>{#each account.classes as c (c.id)}<option value={c.id}>{c.name}</option>{/each}</select></label>
 <label>Category<select bind:value={categoryId} disabled={busy}><option value="">Choose category</option>{#each kinds as k}<optgroup label={kindLabel(k)}>{#each categories.filter(c=>c.kind===k) as c (c.id)}<option value={c.id}>{c.label}</option>{/each}</optgroup>{/each}</select></label><label>Date<input type="date" bind:value={day}/></label></div>
 <label class="note">Optional factual note<textarea rows="2" maxlength="1500" bind:value={note} placeholder="What did you observe? Avoid assumptions, diagnoses or unrelated sensitive details."></textarea></label>
 <div class="actions"><label class="check"><input type="checkbox" bind:checked={reminder}/> Remind me to contact parent or guardian</label>{#if reminder}<label>Due date <input type="date" bind:value={due}/></label>{/if}</div>
 <div class="actions"><button class="btn" class:chosen={view==='list'} onclick={()=>view='list'}>Student list</button><button class="btn" class:chosen={view==='seating'} onclick={()=>view='seating'}>Seating chart</button><button class="btn" onclick={()=>manage=!manage} aria-expanded={manage}>Manage categories</button></div>
 {#if manage}<div class="categories"><div class="fields"><label>New category<input maxlength="100" bind:value={newCategory}/></label><label>Type<select bind:value={newKind}>{#each kinds as k}<option value={k}>{kindLabel(k)}</option>{/each}</select></label><button class="btn" disabled={busy||!newCategory.trim()} onclick={saveCategory}>Add category</button></div>{#each categories as c (c.id)}<div class="line"><span>{c.label} · {kindLabel(c.kind)}</span><button class="btn btn-quiet" disabled={busy} onclick={()=>{if(confirm('Archive this category? Old records will be kept.'))void write(d=>archiveCategory(d,c.id),'Category archived.').then(ok=>{if(ok&&categoryId===c.id)categoryId=categories[0]?.id??'';});}}>Archive</button></div>{/each}</div>{/if}
 <p class="muted small">Select a category, then tap a student to save one observation. The optional note and contact reminder clear after saving; the category stays selected.</p>
 {#if view==='seating'&&chart?.desks.length}<div class="board-scroll"><div class="board"><span class="front">Front of room</span>{#each chart.desks as desk (desk.id)}
 {@const id=chart.assignments[desk.id]??''}{@const student=students.find(s=>s.id===id)}
 <button class="seat" style:left={desk.x+'%'} style:top={desk.y+'%'} disabled={busy||!category||!day||(reminder&&!due)||desk.unavailable||!student} onclick={()=>log(id)} aria-label={desk.label+': '+(student?.name??'Empty desk')}><small>{desk.label}</small><strong>{desk.unavailable?'Empty':student?.name??'—'}</strong>{#if student&&day===today&&isAbsent(classId,id)}<small>Absent today</small>{/if}</button>
 {/each}</div></div><p class="muted small">Unseated students</p>{:else if view==='seating'}<p class="muted">No seating chart yet. <a href={'/seating?class='+encodeURIComponent(classId)}>Set up seating</a> or use the student list below.</p>{/if}
 <div class="names">{#each students.filter(s=>view!=='seating'||!chart?.desks.length||!seated.has(s.id)) as s (s.id)}<button class="btn" data-kind={category?.kind} disabled={busy||!category||!day||(reminder&&!due)} onclick={()=>log(s.id)}>{s.name}{day===today&&isAbsent(classId,s.id)?' (absent today)':''}</button>{/each}</div>
 {#if !students.length}<p class="muted">Choose a class with current students.</p>{/if}
 </section>
 <section class="card no-print" id="contact-reminders"><div class="card-head"><div><h2>Parent contact reminders</h2><p class="muted">Reminders are private and do not send messages automatically.</p></div><strong>{followUps.length} open</strong></div>
 {#each followUps as o (o.id)}<div class="line"><div class="detail"><strong>{o.studentName} · {o.className}</strong><p>{o.categoryLabel} · Due {o.followUp?.due} {o.followUp!.due<=today?'(due now)':''}</p></div><div class="actions"><button class="btn" disabled={busy} onclick={()=>startFollow(o)}>Reschedule</button><button class="btn btn-primary" disabled={busy} onclick={()=>complete(o)}>Mark done</button><button class="btn btn-quiet" disabled={busy} onclick={()=>dismiss(o)}>Dismiss</button></div></div>{:else}<p class="muted">No open parent contact reminders.</p>{/each}
 {#if followId}<div class="fields"><label>Reminder date<input type="date" bind:value={followDate}/></label><button class="btn btn-primary" disabled={busy||!followDate} onclick={saveFollow}>Save reminder</button><button class="btn" onclick={()=>followId=''}>Cancel</button></div>{/if}
 </section>
 <section class="card report"><div class="card-head"><div><h2>Observation history</h2><p class="muted">{className(reportClass)} · {studentName(reportStudent)}{from?' · From '+from:''}{to?' · Through '+to:''}</p></div><div class="actions no-print"><button class="btn" disabled={!filtered.length} onclick={()=>download('behavior-report-'+today+'.csv',behaviorCsv(filtered),'text/csv')}>Export CSV</button><button class="btn" disabled={!filtered.length} onclick={()=>window.print()}>Print report</button></div></div>
 <div class="fields no-print"><label>Class<select bind:value={reportClass} onchange={()=>reportStudent=''}><option value="">All classes</option>{#each reportClasses as c}<option value={c[0]}>{c[1]}</option>{/each}</select></label><label>Student<select bind:value={reportStudent}><option value="">All students</option>{#each reportStudents as s}<option value={s[0]}>{s[1]}</option>{/each}</select></label><label>Type<select bind:value={reportKind}><option value="all">All types</option>{#each kinds as k}<option value={k}>{kindLabel(k)}</option>{/each}</select></label><label>From<input type="date" bind:value={from}/></label><label>Through<input type="date" bind:value={to}/></label></div>
 <div class="summary">{#each kinds as k}<div data-kind={k}><span>{kindLabel(k)}</span><strong>{filtered.filter(o=>o.kind===k).length}</strong></div>{/each}</div>
 {#each filtered as o (o.id)}<div class="record"><div class="detail"><strong>{o.studentName} · {o.className}</strong><p><span class="kind" data-kind={o.kind}>{kindLabel(o.kind)}</span> {o.categoryLabel} · {o.day}</p>{#if o.note}<p class="observed">{o.note}</p>{/if}{#if o.followUp}<p class="muted small">Contact reminder: {o.followUp.completedAt?'Done '+o.followUp.completedAt.slice(0,10):'Due '+o.followUp.due}</p>{/if}</div>
 <div class="actions no-print"><button class="btn" disabled={busy} onclick={()=>startEdit(o)}>Edit note</button>{#if !o.followUp||o.followUp.completedAt}<button class="btn" disabled={busy} onclick={()=>{startFollow(o);document.getElementById('contact-reminders')?.scrollIntoView({behavior:'smooth'});}}>Add reminder</button>{/if}<button class="btn btn-quiet" disabled={busy} onclick={()=>voidRecord(o)}>Remove</button></div>
 {#if editing===o.id}<div class="edit no-print"><label>Observation note<textarea maxlength="1500" rows="3" bind:value={editNote}></textarea></label><div class="actions"><button class="btn btn-primary" disabled={busy} onclick={saveEdit}>Save note</button><button class="btn" onclick={()=>editing=''}>Cancel</button></div></div>{/if}</div>{:else}<p class="muted">No matching observations.</p>{/each}
 </section>
 <p class="muted small no-print">Records are stored in this browser and included in your PackTrack backups. They are not sent to student devices or projected displays. Backups and reports contain student information; keep them secure.</p>
 {/if}
</div>
<style>
 .wide{max-width:1150px}.fields{display:flex;flex-wrap:wrap;gap:12px;margin:10px 0;align-items:end}.fields label{flex:1;min-width:140px;display:grid;gap:6px}.note,.edit label{display:grid;gap:6px;margin:8px 0}.actions{display:flex;align-items:center;flex-wrap:wrap;gap:8px;margin:5px 0}.check{display:flex;gap:6px;align-items:center}.chosen{outline:2px solid var(--accent);outline-offset:1px}.names{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:8px}.names button{min-height:48px}.line,.record{display:flex;flex-wrap:wrap;gap:10px;align-items:center;border-bottom:1px solid var(--border);padding:10px 0}.detail{flex:1;min-width:180px}.detail p{margin:4px 0}.observed{white-space:pre-wrap;overflow-wrap:anywhere}.edit{width:100%}.categories{border:1px solid var(--border);padding:12px;border-radius:10px}.summary{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:14px 0}.summary>div{border:1px solid var(--border);padding:12px;border-radius:8px;display:grid;gap:4px}.summary strong{font-size:26px}.kind{padding:3px 6px;border-radius:5px;font-size:12px;font-weight:bold}[data-kind="positive"]{background:#dcefe2;color:#165a32}[data-kind="concern"]{background:#fbe7d8;color:#864118}[data-kind="neutral"]{background:#e1e9f6;color:#254d86}.board-scroll{overflow:auto;border:1px solid var(--border);border-radius:12px}.board{position:relative;min-width:960px;height:640px;background:#f5f6f3}.front{position:absolute;top:3px;left:50%;transform:translateX(-50%);font-size:12px;color:#424942}.seat{position:absolute;transform:translate(-50%,-50%);width:108px;min-height:52px;border:1px solid #a3b0a6;border-radius:8px;display:grid;gap:2px;background:white;color:#232923;padding:4px;line-height:1.1}.seat strong{font-size:12px;overflow-wrap:anywhere}.seat small{font-size:10px}.seat:disabled{opacity:.5}
 @media print{.no-print,:global(.sidebar),:global(.notice-bar),:global(.toast),:global(.control-drawer){display:none!important}.report{border:none;box-shadow:none}.record{break-inside:avoid}:global(.shell),:global(.main){display:block!important;margin:0!important;padding:0!important}.wide{max-width:none}}
</style>