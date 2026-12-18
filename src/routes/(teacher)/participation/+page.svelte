<script lang="ts">
  import {onMount} from 'svelte';
  import {page} from '$app/state';
  import {account,classStudents,findClass,attendanceMark} from '#lib/account.svelte.ts';
  import {displayName} from '#lib/roster.ts';
  import {dayOf,monday} from '#lib/pencils.ts';
  import {download} from '#lib/csv.ts';
  import Icon from '#lib/Icon.svelte';
  import PickerVisual from '#lib/PickerVisual.svelte';
  import {participationKey,emptyParticipation,readParticipation,changeParticipation,liveEvents,count,preference,setWeight,record,candidates,weightedPick,emptyScreen,screenRotation,publishScreen,participationCsv,type ParticipationData,type PickMode,type StudentChoice,type PickerScreen} from '#lib/participation.ts';
  let data=$state(emptyParticipation()),ready=$state(false),busy=$state(false),error=$state(''),notice=$state('');
  let classId=$state(''),today=$state(dayOf()),now=$state(Date.now()),mode=$state<PickMode>('spinner'),weighted=$state(false),boost=$state(true),noRepeat=$state(true);
  let screen=$state<PickerScreen>(emptyScreen()),selected=$state<StudentChoice|null>(null),marked=$state(false),projectorOpened=$state(false),range=$state('today');
  const cls=$derived(findClass(classId));
  const roster=$derived(classStudents(cls).filter(s=>s.status==='current').sort((a,b)=>displayName(a).localeCompare(displayName(b))));
  const present=$derived(roster.filter(s=>attendanceMark(classId,s.id,today)?.status!=='absent').map(s=>({id:s.id,name:displayName(s)})));
  const options=$derived({noRepeat:mode==='sticks'||noRepeat,weighted:mode==='spinner'&&weighted,boostUnheard:boost});
  const pool=$derived(candidates(data,classId,today,present,options));
  const totalWeight=$derived(pool.reduce((sum,s)=>sum+s.weight,0));
  const spinning=$derived(screen.winner>=0&&now<screen.endsAt);
  const visual=$derived(screen.winner>=0?screen:{...emptyScreen(),className:cls?.name??'Classroom',mode,names:pool.map(s=>s.name),weighted:options.weighted});
  const todayEvents=$derived(liveEvents(data,classId,today));
  const calledTotal=$derived(todayEvents.filter(e=>e.kind==='called').length);
  const participatedTotal=$derived(new Set(todayEvents.filter(e=>e.kind==='participated').map(e=>e.studentId)).size);
  const history=$derived(liveEvents(data,classId).filter(e=>e.kind!=='reset'&&(range==='all'||(range==='today'?e.day===today:e.day>=monday(new Date(now))&&e.day<=today))).reverse());
  function refresh(){try{data=readParticipation();ready=true;}catch(e){ready=false;error=String(e);}}
  onMount(()=>{
    refresh();const requested=page.url.searchParams.get('class');classId=(requested&&findClass(requested)?requested:account.activeClass?.id??account.classes[0]?.id)??'';
    const listen=(e:StorageEvent)=>{if(e.key===participationKey||e.key===null)refresh();};
    window.addEventListener('storage',listen);window.addEventListener(participationKey,refresh);
    const tick=setInterval(()=>{now=Date.now();const day=dayOf();if(today!==day){today=day;clearSelection();}},100);
    return()=>{clearInterval(tick);window.removeEventListener('storage',listen);window.removeEventListener(participationKey,refresh);};
  });
  function show(s:PickerScreen){try{publishScreen($state.snapshot(s));}catch(e){error='The projector could not update: '+String(e);}}
  function clearSelection(){screen=emptyScreen();selected=null;marked=false;notice='';if(projectorOpened)show({...emptyScreen(),className:cls?.name??'Classroom',mode,names:pool.map(s=>s.name),weighted:options.weighted});}
  function pickMode(next:PickMode){mode=next;clearSelection();}
  async function write(fn:(d:ParticipationData)=>void,message:string){
    if(!ready||busy||spinning)return false;busy=true;error='';notice='';
    try{const result=await changeParticipation(fn);data=result.data;notice=message;return true;}catch(e){error=String(e);return false;}finally{busy=false;}
  }
  async function draw(){
    if(!ready||busy||spinning||!cls||!pool.length)return;
    const id=classId,name=cls.name,day=today,choices=$state.snapshot(present),opts=$state.snapshot(options),style=mode;
    busy=true;error='';notice='';
    try{
      const {data:next,result}=await changeParticipation(d=>{
        const eligible=candidates(d,id,day,choices,opts),winner=weightedPick(eligible);
        if(!winner)throw Error('Everyone has been called. Reset the round to start again.');
        record(d,id,name,day,'called',winner);
        return {eligible,winner};
      });
      data=next;selected=result.winner;marked=false;
      const index=result.eligible.findIndex(s=>s.id===result.winner.id);
      screen={className:name,mode:style,names:result.eligible.map(s=>s.name),winner:index,rotation:screenRotation(screen.rotation,index,result.eligible.length),endsAt:Date.now()+1900,weighted:opts.weighted};
      show(screen);projectorOpened=true;now=Date.now();
    }catch(e){error=String(e);}finally{busy=false;}
  }
  function openProjector(){show(visual);projectorOpened=true;window.open('/participation-screen','_blank','noopener');}
  async function mark(student:StudentChoice,fromSelected=false){
    if(!cls)return;const id=classId,name=cls.name,day=today;
    if(!present.some(s=>s.id===student.id)){error='This student is marked absent.';return;}
    if(await write(d=>{record(d,id,name,day,'participated',student);},student.name+' participation recorded.')){
      if(fromSelected||selected?.id===student.id)marked=true;
    }
  }
  async function resetRound(){
    if(!cls)return;const id=classId,name=cls.name,day=today;
    if(await write(d=>{record(d,id,name,day,'reset');},'New round started. Participation history was kept.')){clearSelection();notice='New round started. Participation history was kept.';}
  }
  async function undo(id:string){if(await write(d=>{const e=d.events.find(e=>e.id===id&&!e.voided&&e.classId===classId);if(!e)throw Error('Record no longer available.');e.voided=true;},'Record removed.')){clearSelection();notice='Record removed.';}}
  function changeWeight(id:string,value:string){const weight=Number(value) as 1|2|3;const current=classId;if([1,2,3].includes(weight))void write(d=>setWeight(d,current,id,weight),'Picker weight saved.');}
</script>
<svelte:head><title>Participation · PackTrack</title></svelte:head>
<div class="page wide">
 <header class="page-head"><div><p class="eyebrow">Classroom tools</p><h1>Participation &amp; Student Picker</h1><p class="muted">Give students more opportunities to contribute. Calls and actual contributions are tracked separately.</p></div><button class="btn" disabled={!ready||!cls} onclick={openProjector}><Icon name="monitor" size={16}/>Open projector</button></header>
 {#if error}<p class="form-error" role="alert">{error}</p>{/if}
 {#if notice}<p class="notice-bar" role="status"><Icon name="check"/>{notice}</p>{/if}
 {#if ready}
  <label class="field class-select">Class<select value={classId} disabled={busy||spinning} onchange={e=>{classId=e.currentTarget.value;clearSelection();}}><option value="">Choose class</option>{#each account.classes as c (c.id)}<option value={c.id}>{c.name}</option>{/each}</select></label>
  {#if cls}
   <div class="summary"><div class="metric"><span>Eligible now</span><strong>{pool.length}</strong></div><div class="metric"><span>Available roster</span><strong>{present.length}</strong></div><div class="metric"><span>Calls today</span><strong>{calledTotal}</strong></div><div class="metric"><span>Students participated today</span><strong>{participatedTotal}</strong></div></div>
   <div class="picker-grid">
    <section class="card">
      <h2>Student picker</h2>
      <div class="actions"><button class="btn" class:btn-primary={mode==='spinner'} disabled={busy||spinning} onclick={()=>pickMode('spinner')}>Spinner wheel</button><button class="btn" class:btn-primary={mode==='sticks'} disabled={busy||spinning} onclick={()=>pickMode('sticks')}>Popsicle sticks</button></div>
      {#if mode==='spinner'}
        <label class="check"><input type="checkbox" checked={noRepeat} disabled={busy||spinning} onchange={e=>{noRepeat=e.currentTarget.checked;clearSelection();}}/> Avoid repeats until the round is reset</label>
        <label class="check"><input type="checkbox" checked={weighted} disabled={busy||spinning} onchange={e=>{weighted=e.currentTarget.checked;clearSelection();}}/> Enable weighted spinner (optional)</label>
        {#if weighted}
          <div class="weight-info"><strong>How weighting works</strong><p>Each eligible student starts with weight 1. Set a private weight of 2 or 3 below to give that student more chances. The chance is their weight divided by the sum of eligible weights.</p><label class="check"><input type="checkbox" checked={boost} disabled={busy||spinning} onchange={e=>{boost=e.currentTarget.checked;clearSelection();}}/> Double the weight of students with zero recorded contributions today</label><p class="muted small">The two settings multiply. A weight of 3 with the boost becomes 6. This is not a grade or a measure of ability. The projector labels the draw as weighted but does not show private weights or totals.</p></div>
        {/if}
      {:else}<p class="muted small">Draw a virtual stick. Everyone eligible has equal odds, and picked sticks stay out until you reset the round.</p>{/if}
      <p class="muted small">Students marked absent today are excluded automatically. Unmarked students are included; update <a href="/attendance">Attendance</a> if necessary.</p>
      <div class="actions"><button class="btn btn-primary" disabled={busy||spinning||!pool.length} onclick={draw}>{mode==='spinner'?'Spin the wheel':'Draw a stick'}</button><button class="btn" disabled={busy||spinning} onclick={resetRound}>Reset round</button></div>
      {#if !pool.length&&present.length}<p class="notice-bar">Everyone eligible has been called. Reset the round to continue.</p>{:else if !present.length}<p class="muted">No eligible students currently.</p>{/if}
      {#if selected&&!spinning}<div class="selected"><strong>{selected.name}</strong><button class="btn" disabled={busy||marked} onclick={()=>selected&&mark(selected,true)}>{marked?'Participation recorded':'Mark participated'}</button><button class="btn btn-quiet" disabled={busy} onclick={clearSelection}>Pass / clear selection</button></div><p class="muted small">A call is recorded when selected. Only mark participation if the student actually contributes.</p>{/if}
    </section>
    <section class="card visual-card"><PickerVisual screen={visual}/></section>
   </div>
   <section class="card">
     <div class="card-head"><div><h2>Today's participation</h2><p class="muted small">Private teacher view. Manually record contributions at any time.</p></div><a class="btn" href={'/seating?class='+encodeURIComponent(classId)}>Seating chart</a></div>
     <div class="table-wrap"><table><thead><tr><th>Student</th><th>Calls</th><th>Contributions</th>{#if options.weighted}<th>Teacher weight</th><th>Next draw chance</th>{/if}<th>Action</th></tr></thead><tbody>
       {#each roster as s (s.id)}{@const absent=attendanceMark(classId,s.id,today)?.status==='absent'}{@const candidate=pool.find(p=>p.id===s.id)}
       <tr><td><strong>{displayName(s)}</strong>{#if absent}<span class="badge warn">Absent</span>{/if}</td><td>{count(data,classId,s.id,today,'called')}</td><td>{count(data,classId,s.id,today,'participated')}</td>
       {#if options.weighted}<td><select aria-label={'Weight for '+displayName(s)} value={preference(data,classId,s.id)} disabled={busy||spinning} onchange={e=>changeWeight(s.id,e.currentTarget.value)}><option value="1">1×</option><option value="2">2×</option><option value="3">3×</option></select></td><td>{candidate&&totalWeight?(candidate.weight/totalWeight*100).toFixed(1)+'%':'—'}</td>{/if}
       <td><button class="btn btn-small" disabled={absent||busy||spinning} onclick={()=>mark({id:s.id,name:displayName(s)})}>+ Participation</button></td></tr>{/each}
     </tbody></table></div>
   </section>
   <section class="card"><div class="card-head"><div><h2>Activity history</h2><p class="muted small">Review and correct calls and contributions.</p></div><button class="btn" disabled={!history.length} onclick={()=>download('participation-'+today+'.csv',participationCsv(history),'text/csv')}><Icon name="download" size={16}/>Export CSV</button></div>
   <label class="field class-select">Date range<select bind:value={range}><option value="today">Today</option><option value="week">This week</option><option value="all">All time</option></select></label>
   {#if history.length}<div class="table-wrap"><table><thead><tr><th>Date</th><th>Student</th><th>Activity</th><th>Correction</th></tr></thead><tbody>{#each history as e (e.id)}<tr><td>{e.day}</td><td>{e.studentName}</td><td>{e.kind==='called'?'Called':'Participated'}</td><td><button class="btn btn-small btn-quiet" disabled={busy||spinning} onclick={()=>{if(confirm('Remove this activity record?'))void undo(e.id);}}>Undo</button></td></tr>{/each}</tbody></table></div>{:else}<p class="muted">No activity recorded yet.</p>{/if}
   </section>
  {:else}<section class="card"><h2>Add a class to begin</h2><p><a href="/roster">Open your roster</a> to set up students.</p></section>{/if}
 {:else if !error}<p>Loading participation…</p>{/if}
</div>
<style>
 .wide{max-width:1250px;}
 .class-select{max-width:300px;}.summary{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;}.metric{background:var(--surface);border:1px solid var(--border);border-radius:10px;padding:14px;display:grid;gap:4px;}.metric span{color:var(--muted);font-size:13px;font-weight:700;}.metric strong{font-size:28px;color:var(--accent);}
 .picker-grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:16px;align-items:start;}.visual-card{padding:10px;}
 .actions,.selected{display:flex;align-items:center;gap:8px;flex-wrap:wrap;}.selected{padding:10px;border-radius:8px;background:var(--accent-wash);}.weight-info{padding:12px;background:var(--surface-sunk);border-radius:8px;display:grid;gap:8px;}
 .table-wrap{overflow:auto;}.badge{margin-left:5px;}td select{width:auto;}
 @media(max-width:900px){.picker-grid{grid-template-columns:1fr;}.summary{grid-template-columns:repeat(2,minmax(0,1fr));}}
</style>
