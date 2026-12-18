<script lang="ts">
 import {onMount} from 'svelte';
 import {account,currentSchedule,findClass,classStudents} from '#lib/account.svelte.ts';
 import {displayName} from '#lib/roster.ts';
 import {defaultBrand,read as readPencils,dayOf} from '#lib/pencils.ts';
 import {readSeating,emptyData} from '#lib/seating.ts';
 import {readDisplay,emptyDisplay,champsFields} from '#lib/classroomDisplay.ts';
 import {formatRange,sortedPeriods} from '#lib/schedule.ts';
 import Icon from '#lib/Icon.svelte';
 import {emptySubstitute,readSubstitute,saveSubstitute,routineFields,printDesks} from '#lib/substitute.ts';
 let data=$state(emptySubstitute()),saved=$state(emptySubstitute()),ready=$state(false),error=$state(''),notice=$state(''),sourceWarning=$state('');
 let brand=$state({...defaultBrand}),seating=$state(emptyData()),display=$state(emptyDisplay());
 let date=$state(dayOf()),scheduleId=$state(''),selected=$state<string[]>([]),includeNames=$state(false),includeSeating=$state(true),includeRoster=$state(false),includeFeedback=$state(true);
 const schedule=$derived(account.schedules.find(s=>s.id===scheduleId));
 const periods=$derived(schedule?sortedPeriods(schedule).filter(p=>!p.classId||selected.includes(p.classId)):[]);
 const classes=$derived(account.classes.filter(c=>selected.includes(c.id)).sort((a,b)=>{
   const aTime=periods.find(p=>p.classId===a.id)?.start??'99:99',bTime=periods.find(p=>p.classId===b.id)?.start??'99:99';
   return aTime.localeCompare(bTime)||a.name.localeCompare(b.name);
 }));
 const dirty=$derived(JSON.stringify(data)!==JSON.stringify(saved));
 const dateText=$derived(date?new Date(date+'T12:00:00').toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric',year:'numeric'}):'Date not selected');
 function readSources(){
   const problems:string[]=[];
   try{brand=readPencils().brand;}catch{problems.push('Teacher profile could not be loaded.');}
   try{seating=readSeating();}catch{problems.push('Seating charts could not be loaded.');seating=emptyData();}
   try{display=readDisplay();}catch{problems.push('Classroom boards could not be loaded.');display=emptyDisplay();}
   sourceWarning=problems.join(' ');
 }
 onMount(()=>{
   try{data=readSubstitute();saved=structuredClone($state.snapshot(data));ready=true;}catch(e){error=String(e);}
   readSources();scheduleId=currentSchedule()?.id??'';selected=account.classes.map(c=>c.id);
 });
 function save(){
   try{saveSubstitute($state.snapshot(data));saved=structuredClone($state.snapshot(data));notice='Substitute template saved.';error='';}
   catch(e){error=String(e);}
 }
 function toggle(id:string,checked:boolean){selected=checked?[...new Set([...selected,id])]:selected.filter(x=>x!==id);}
 function setPlan(id:string,text:string){data.plans={...data.plans,[id]:text};notice='';}
 function copyBoard(id:string){
   const board=Object.prototype.hasOwnProperty.call(display.boards,id)?display.boards[id]:undefined;
   if(!board)return;
   const lines=[board.objectives.trim()?'Learning objectives:\n'+board.objectives:'',board.agenda.trim()?'Agenda:\n'+board.agenda:'',board.noise!=='Not specified'?'Expected voice level: '+board.noise:'',...champsFields.map(([key,name])=>board.champs[key].trim()?name+': '+board.champs[key]:'')].filter(Boolean);
   if(!lines.length){notice='This classroom board has no lesson content.';return;}
   if(data.plans[id]?.trim()&&!confirm('Replace this class’s current substitute instructions with its classroom board?'))return;
   const text=lines.join('\n\n');
   if(text.length>5000){error='That classroom board is too long to copy into a single plan. Copy the needed parts manually.';return;}
   setPlan(id,text);
 }
 function currentStudents(id:string){return classStudents(findClass(id)).filter(s=>s.status==='current').sort((a,b)=>displayName(a).localeCompare(displayName(b)));}
 function desks(id:string){
   const chart=Object.prototype.hasOwnProperty.call(seating.charts,id)?seating.charts[id]:undefined;
   if(!chart)return [];
   const names=new Map(currentStudents(id).map(s=>[s.id,displayName(s)]));
   return printDesks(chart,names,includeNames);
 }
 function printPacket(){
   if(!date){error='Choose the substitute date before printing.';return;}
   if(!classes.length&&account.classes.length){error='Select at least one class for the packet.';return;}
   error='';window.print();
 }
</script>
<svelte:head><title>Substitute Teacher · PackTrack</title></svelte:head>
<div class="page substitute-page">
 <div class="editor">
  <header class="page-head"><div><p class="eyebrow">Classroom tools</p><h1>Substitute Teacher</h1><p class="muted">Build a reusable sub packet, then print it or save it as a PDF.</p></div><button class="btn btn-primary" disabled={!ready} onclick={printPacket}><Icon name="printer" size={16}/>Print / save PDF</button></header>
  {#if error}<p class="form-error" role="alert">{error}</p>{/if}
  {#if notice}<p class="notice-bar" role="status">{notice}</p>{/if}
  {#if sourceWarning}<p class="notice-bar">{sourceWarning}</p>{/if}
  {#if ready}
    <section class="card"><div class="card-head"><div><h2>Packet setup</h2><p class="muted small">{[brand.teacher,brand.school,brand.room?'Room '+brand.room:'',brand.subject].filter(Boolean).join(' · ')}</p></div><a class="btn" href="/teacher-profile">Edit teacher profile</a></div>
      <div class="fields"><label class="field">Date<input type="date" bind:value={date}/></label><label class="field">Schedule<select bind:value={scheduleId}><option value="">No saved schedule</option>{#each account.schedules as s (s.id)}<option value={s.id}>{s.name}</option>{/each}</select></label></div>
      <div><h3>Classes to include</h3><div class="choices">{#each account.classes as c (c.id)}<label class="check"><input type="checkbox" checked={selected.includes(c.id)} onchange={e=>toggle(c.id,e.currentTarget.checked)}/>{c.name}</label>{:else}<p class="muted">No classes yet. <a href="/roster">Open roster</a>.</p>{/each}</div></div>
      <div class="options"><label class="check"><input type="checkbox" bind:checked={includeSeating}/> Include seating diagrams</label><label class="check"><input type="checkbox" bind:checked={includeFeedback}/> Include a blank substitute feedback page</label><label class="check"><input type="checkbox" checked={includeNames} onchange={e=>{includeNames=e.currentTarget.checked;if(!includeNames)includeRoster=false;}}/> Include student display names in seating assignments (optional)</label>{#if includeNames}<label class="check"><input type="checkbox" bind:checked={includeRoster}/> Include class attendance checklists</label>{/if}</div>
      <p class="muted small">Student names are off by default. If enabled, only display names are included. The packet does not pull in accommodations, seating rules, private notes, PINs, hall pass history or participation weights. Share only with your authorized substitute, and check free-text instructions for private information.</p>
    </section>
    <section class="card"><h2>Reusable classroom instructions</h2><p class="muted small">Fill in the sections you need. Blank sections are left out of the packet.</p>
      {#each routineFields as [key,label,hint] (key)}<label class="field">{label}<textarea maxlength="3000" rows="3" bind:value={data.routines[key]} placeholder={hint}></textarea></label>{/each}
    </section>
    <section class="card"><h2>Lesson plans by class</h2><p class="muted small">Check these saved instructions for the selected date. You can copy a current classroom board and edit it.</p>
      {#each classes as c (c.id)}<div class="plan-editor"><div class="plan-head"><h3>{c.name}</h3>{#if Object.prototype.hasOwnProperty.call(display.boards,c.id)}<button class="btn btn-small" onclick={()=>copyBoard(c.id)}>Copy classroom board</button>{/if}</div><label class="field"><span class="sr-only">Instructions for {c.name}</span><textarea rows="4" maxlength="5000" value={data.plans[c.id]??''} oninput={e=>setPlan(c.id,e.currentTarget.value)} placeholder="Activities, assignments, materials and special instructions"></textarea></label></div>{/each}
    </section>
    <div class="save-bar"><button class="btn btn-primary" onclick={save}>Save reusable template</button><button class="btn" onclick={printPacket}><Icon name="printer" size={16}/>Print / save PDF</button>{#if dirty}<span class="muted small">Unsaved template changes</span>{/if}</div>
    <h2>Packet preview</h2>
  {/if}
 </div>
 {#if ready}
 <article class="packet" aria-label="Substitute packet preview">
  <header class="packet-title"><div><p class="document-label">SUBSTITUTE TEACHER PACKET</p><h1>{brand.teacher||'Classroom teacher'}</h1><p>{[brand.school,brand.room?'Room '+brand.room:'',brand.subject].filter(Boolean).join(' · ')}</p></div><div class="packet-date">{dateText}</div></header>
  <section class="packet-section"><h2>Daily schedule{#if schedule} · {schedule.name}{/if}</h2>
   {#if periods.length}<table><thead><tr><th>Time</th><th>Class</th></tr></thead><tbody>{#each periods as p (p.id)}<tr><td>{formatRange(p)}</td><td>{p.classId?findClass(p.classId)?.name??'Class':'No class scheduled'}</td></tr>{/each}</tbody></table>
   {:else}<p>No saved times selected. Follow the school's schedule.</p>{/if}
   {#each classes.filter(c=>!periods.some(p=>p.classId===c.id)) as c (c.id)}<p>{c.name} — time not listed</p>{/each}
  </section>
  {#each routineFields as [key,label] (key)}{#if data.routines[key].trim()}<section class="packet-section"><h2>{label}</h2><p class="written">{data.routines[key]}</p></section>{/if}{/each}
  <section class="packet-section"><h2>Class lesson plans</h2>{#each classes as c (c.id)}<div class="lesson"><h3>{c.name}</h3>{#if data.plans[c.id]?.trim()}<p class="written">{data.plans[c.id]}</p>{:else}<p class="blank">No lesson instructions added.</p>{/if}</div>{:else}<p>No classes selected.</p>{/each}</section>
  {#if includeSeating||includeNames&&includeRoster}
   {#each classes as c (c.id)}
    <section class="class-sheet">
      <h2>{c.name} — classroom reference</h2>
      {#if includeSeating}
        {@const layout=desks(c.id)}
        {#if layout.length}
          <h3>Seating chart</h3><div class="diagram"><p class="front">Front of classroom</p><div class="room">{#each layout as desk,i (i)}<div class="desk" class:unavailable={desk.unavailable} style:left={Math.max(5,Math.min(95,desk.x))+'%'} style:top={Math.max(5,Math.min(95,desk.y))+'%'}>{desk.label}</div>{/each}</div></div>
          {#if includeNames}<h3>Seat assignments</h3><table><thead><tr><th>Seat</th><th>Student</th></tr></thead><tbody>{#each layout as desk,i (i)}<tr><td>{desk.label}</td><td>{desk.unavailable?'Keep empty':desk.name??'Unassigned'}</td></tr>{/each}</tbody></table>{/if}
        {:else}<p class="blank">No seating chart saved for this class.</p>{/if}
      {/if}
      {#if includeNames&&includeRoster}<h3>Attendance checklist</h3><table><thead><tr><th>Student</th><th>Here</th><th>Absent</th><th>Late</th></tr></thead><tbody>{#each currentStudents(c.id) as s (s.id)}<tr><td>{displayName(s)}</td><td>□</td><td>□</td><td>□</td></tr>{/each}</tbody></table>{/if}
    </section>
   {/each}
  {/if}
  {#if includeFeedback}<section class="feedback class-sheet"><h2>Substitute feedback</h2><p>Please leave a note about completed work, classroom concerns and anything the teacher needs to follow up on.</p>{#each ['Work completed','Classroom notes','Follow-up for the teacher'] as label}<h3>{label}</h3><div class="lines" aria-hidden="true"><div></div><div></div><div></div></div>{/each}<p>Substitute name: ____________________________</p></section>{/if}
 </article>
 {/if}
</div>
<style>
 .substitute-page{max-width:1050px;}.editor{display:grid;gap:16px;}
 .fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;}
 .choices{display:flex;flex-wrap:wrap;gap:14px;margin-top:8px;}.options{display:grid;gap:8px;}
 .plan-editor{display:grid;gap:8px;border-top:1px solid var(--border);padding-top:12px;}.plan-head,.save-bar{display:flex;align-items:center;gap:12px;flex-wrap:wrap;}.plan-head{justify-content:space-between;}textarea{width:100%;resize:vertical;}
 .packet{background:white;color:#151f1b;border:1px solid #ccc;border-radius:8px;padding:clamp(18px,4vw,40px);display:grid;gap:18px;font-family:Arial,sans-serif;font-size:14px;line-height:1.45;}
 .packet-title{display:flex;justify-content:space-between;align-items:start;gap:14px;border-bottom:3px solid #244b3a;padding-bottom:14px;flex-wrap:wrap;}.document-label{font-size:11px;font-weight:700;letter-spacing:.08em;color:#355744;}.packet h1{font-size:28px;}.packet h2{font-size:19px;color:#244b3a;margin-bottom:8px;}.packet h3{font-size:15px;margin:10px 0 6px;}.packet-date{font-weight:700;}.packet-section,.class-sheet{min-width:0;}.packet table{width:100%;border-collapse:collapse;font-size:13px;}.packet th,.packet td{border:1px solid #b7c1ba;padding:6px 8px;text-align:left;}.packet th{background:#edf1ee;font-weight:700;}
 .written{white-space:pre-wrap;overflow-wrap:anywhere;}.lesson{padding:6px 0;}.blank{color:#555;font-style:italic;}.diagram{border:1px solid #9aa99f;padding:8px;margin-bottom:10px;break-inside:avoid;}.front{text-align:center;border-bottom:1px solid #b7c1ba;padding-bottom:5px;font-size:11px;font-weight:700;}.room{position:relative;height:350px;margin:12px 14px;}.desk{position:absolute;transform:translate(-50%,-50%);border:1px solid #294c3a;border-radius:3px;min-width:7%;max-width:18%;text-align:center;padding:3px;font-size:10px;line-height:1.1;overflow-wrap:anywhere;background:#fff;}.unavailable{border-style:dashed;color:#777;}.lines{display:grid;gap:16px;margin-bottom:16px;}.lines div{height:18px;border-bottom:1px solid #aaa;}
 @media(max-width:600px){.fields{grid-template-columns:1fr}.room{height:260px;}}
 @media print{
   @page{size:letter;margin:0.5in;}
   :global(body:has(.substitute-page)){background:white!important;}
   :global(body:has(.substitute-page) .sidebar),:global(body:has(.substitute-page) .corner),:global(body:has(.substitute-page) .checklist-spot),:global(body:has(.substitute-page) .main > .notice-bar){display:none!important;}
   :global(body:has(.substitute-page) .shell),:global(body:has(.substitute-page) .main){display:block!important;margin:0!important;padding:0!important;width:100%!important;max-width:none!important;}
   .editor{display:none!important;}.substitute-page{display:block!important;max-width:none!important;padding:0!important;margin:0!important;}
   .packet{border:0;padding:0;display:block;font-size:11pt;}.packet-title,.packet-section{margin-bottom:16px;}.packet h2{font-size:15pt;break-after:avoid;}.packet h3{break-after:avoid;}.packet th,.packet td{font-size:10pt;padding:4px 6px;}.packet thead{display:table-header-group;}.packet tr{break-inside:avoid;}.class-sheet{break-before:page;}.room{height:3.6in;}.diagram{break-inside:avoid;}.lesson h3{break-after:avoid;}
 }
</style>
