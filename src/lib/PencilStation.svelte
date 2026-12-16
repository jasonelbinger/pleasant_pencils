<script lang="ts">
  import { onMount } from 'svelte';
  import { account, classStudents, findClass, asksForPins } from '#lib/account.svelte.ts';
  import { displayName } from '#lib/roster.ts';
  import { pencilKey, fresh, read, change, dayOf, monday, rulesFor, available, blocked, counts, liveLoans, defaultBrand, type ClassroomBrand, type Rules } from '#lib/pencils.ts';
  let { teacher = false }: { teacher?: boolean } = $props();
  let data = $state(fresh());
  let ready = $state(false);
  let error = $state('');
  let message = $state('');
  let selected = $state('');
  let selectedClass = $state('');
  let pin = $state('');
  let pending = $state(false);
  let scope = $state('');
  let reportClass = $state('');
  let from = $state(monday());
  let to = $state(dayOf());
  let exceptionId = $state('');
  let exceptionLimit = $state(3);
  let extraSupply = $state(1);
  let clock = $state(new Date());
  let brandDraft = $state({...defaultBrand});
  let brandDirty = $state(false);
  const brand = $derived(data.brand);
  const brandColor = $derived(/^#[0-9a-f]{6}$/i.test(brand.color) ? brand.color : defaultBrand.color);
  $effect(()=>{ if(ready && !brandDirty) brandDraft={...data.brand}; });
  function editBrand<K extends keyof ClassroomBrand>(key:K,value:ClassroomBrand[K]) { brandDirty=true; brandDraft[key]=value; }
  async function saveBrand(event:SubmitEvent) { event.preventDefault(); const next={...$state.snapshot(brandDraft)}; if(await write(d=>{d.brand=next;})){brandDirty=false;message='Classroom profile saved.';} }
  async function uploadLogo(event:Event) {
    const file=(event.currentTarget as HTMLInputElement).files?.[0]; if(!file)return;
    if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>5*1024*1024){error='Choose a PNG, JPEG or WebP image under 5 MB.';return;}
    try { const bitmap=await createImageBitmap(file);const scale=Math.min(1,480/Math.max(bitmap.width,bitmap.height));const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));const ctx=canvas.getContext('2d');if(!ctx){bitmap.close();throw new Error('Could not read logo.');}ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();editBrand('logo',canvas.toDataURL('image/png'));error=''; }catch(e){error='Could not load that image.';}
  }
  const activeId = $derived(account.activeClass?.id ?? '');
  const cls = $derived(findClass(activeId));
  const students = $derived(classStudents(cls).filter(s=>s.status==='current').sort((a,b)=>displayName(a).localeCompare(displayName(b))));
  const chosen = $derived(students.find(s=>s.id===selected));
  const left = $derived(available(data,activeId,clock));
  const rules = $derived(rulesFor(data,activeId));
  const editing = $derived(scope ? rulesFor(data,scope) : data.rules);
  const report = $derived(liveLoans(data).filter(l=>(!reportClass || l.classId===reportClass) && l.day>=from && l.day<=to));
  const summary = $derived(Object.entries(report.reduce<Record<string,{name:string; count:number}>>((out,l)=>{ const item=out[l.studentId] ??= {name:l.name,count:0}; item.count++; return out; },{})).sort((a,b)=>b[1].count-a[1].count));
  function refresh() { try { data=read(); ready=true; error=''; } catch(e) { ready=false; error=String(e); } }
  onMount(()=>{
    refresh();
    const listen=(event:StorageEvent)=>{ if(event.key===pencilKey || event.key===null) refresh(); };
    window.addEventListener('storage',listen); window.addEventListener(pencilKey,refresh);
    const timer=setInterval(()=>{clock=new Date();},1000);
    return ()=>{clearInterval(timer); window.removeEventListener('storage',listen); window.removeEventListener(pencilKey,refresh);};
  });
  $effect(()=>{ if(selectedClass && activeId!==selectedClass) {selected=''; selectedClass=''; pin=''; message='';} });
  function choose(id:string) { error=''; selected=id; selectedClass=activeId; pin=''; message=''; }
  async function write(fn:Parameters<typeof change>[0]) { try {data=await change(fn); return true;} catch(e){error=e instanceof Error?e.message:String(e);return false;} }
  async function borrow(override=false) {
    if(pending || !ready || !chosen || !cls) return;
    const student=chosen, classId=cls.id, className=cls.name, enteredPin=pin;
    pending=true; message=''; error='';
    const success=await write(d=>{
      if(account.activeClass?.id!==classId || !classStudents(findClass(classId)).some(s=>s.id===student.id && s.status==='current')) throw new Error('The class changed. Choose your name again.');
      const r=rulesFor(d,classId);
      if(!override && (r.pins || asksForPins(cls)) && (!student.pin || enteredPin!==student.pin)) throw new Error('Enter your student PIN, or ask your teacher.');
      const reason=blocked(d,classId,student.id);
      const allowance=reason==='You have reached your borrowing allowance.';
      if(reason && !(allowance && (override || r.action==='warn'))) throw new Error(reason);
      d.loans.push({id:crypto.randomUUID(),studentId:student.id,classId,name:displayName(student),className,at:new Date().toISOString(),day:dayOf(),extra:!!reason});
    });
    pending=false;
    if(success){selected='';pin='';message='Take one pencil. Thank you!';}
  }
  function numberValue(event:Event) { const n=Number((event.currentTarget as HTMLInputElement).value); return Number.isInteger(n)&&n>=0&&n<=10000?n:null; }
  async function updateRule<K extends keyof Rules>(key:K,value:Rules[K]) {
    const classId=scope; await write(d=>{if(classId) d.classes[classId]={...d.classes[classId],[key]:value}; else d.rules[key]=value;});
  }
  function setNumber(key:'cap'|'daily'|'weekly'|'monthly',event:Event) { const n=numberValue(event); if(n!==null) void updateRule(key,n); }
  function csv() {
    const quote=(x:unknown)=>{const s=String(x??'');return '"'+(/^[=+@\-\t\r]/.test(s)?"'"+s:s).replace(/"/g,'""')+'"';};
    const rows=[['Date','Class','Student','Time','Exception','Returned'],...report.map(l=>[l.day,l.className,l.name,l.at,l.extra?'Yes':'No',l.returned?'Yes':'No'])];
    download('pencil-history.csv',rows.map(r=>r.map(quote).join(',')).join('\n'),'text/csv');
  }
  async function backupPencils() {
    const saved=await write(d=>{d.lastBackupAt=new Date().toISOString();});
    if(saved) download('packtrack-pencils-'+dayOf()+'.json',JSON.stringify($state.snapshot(data),null,2),'application/json');
  }
  function download(name:string,content:string,type:string){const url=URL.createObjectURL(new Blob([content],{type}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
  async function teacherIssue(id:string) { choose(id); if(confirm('Issue one pencil to '+(chosen?displayName(chosen):'this student')+'?')) await borrow(true); }
</script>

<svelte:head><title>{teacher?'Pencil Station · Teacher':'PackTrack'}</title></svelte:head>

<div class="pencils" class:kiosk={!teacher}>
  <header class="heading branded" style:--school-color={brandColor}><div class="identity">{#if brand.logo}<img class="school-logo" src={brand.logo} alt="School logo"/>{:else}<span class="pencil-mark" aria-hidden="true">✎</span>{/if}<div><p class="eyebrow">PackTrack</p><h1>{teacher?'Pencil Station':'Borrow a pencil'}</h1><p class="school-name">{brand.school}</p>{#if brand.teacher || brand.room || brand.subject}<p>{[brand.teacher,brand.room ? 'Room '+brand.room : '',brand.subject].filter(Boolean).join(' · ')}</p>{/if}<p>{cls?.name ?? 'No active class'}</p></div></div>
    {#if teacher}<a class="btn btn-primary" href="/pencil-station" target="_blank" rel="noopener">Open student window ↗</a>{/if}
  </header>
  {#if error}<p class="alert" role="alert">{error}</p>{/if}
  {#if message}<p class="success" role="status">{message}</p>{/if}
  {#if !ready}<p>Loading pencil records…</p>
  {:else}
    <section class="panel supply"><div><span>Pencils available today</span><strong>{left} / {rules.cap+(data.supply[activeId+'|'+dayOf(clock)]??0)}</strong></div>
      <div class="meter" aria-hidden="true">{#each Array.from({length:Math.min(10,rules.cap)}) as _,i}<span class:used={i>=left}>✎</span>{/each}</div>
    </section>
    {#if !teacher}
      {#if !cls}<p>Wait for your teacher to start a class.</p>
      {:else if !data.enabled || rules.paused}<p>Pencil Station is paused. Please ask your teacher.</p>
      {:else if chosen}
        <section class="panel"><h2>{displayName(chosen)}</h2>
          {#if rules.pins || asksForPins(cls)}<label>Student PIN<input type="password" inputmode="numeric" autocomplete="off" bind:value={pin}/></label>{/if}
          <p>Choose Borrow to check out one pencil.</p>
          <div class="actions"><button class="btn btn-primary" disabled={pending} onclick={()=>borrow()}>Borrow one pencil</button><button class="btn" onclick={()=>{selected='';pin='';error='';}}>Cancel</button></div>
        </section>
      {:else}
        {#if brand.welcome}<h2>{brand.welcome}</h2>{/if}<p>{brand.instructions || defaultBrand.instructions}</p><div class="names">{#each students as s (s.id)}<button onclick={()=>choose(s.id)}>{displayName(s)}</button>{/each}</div>
      {/if}
    {:else}
      <section class="panel"><h2>Backups</h2><p>Keep copies of both your classroom and pencil records in an approved, secure location.</p><p class="muted">Pencil backup: {data.lastBackupAt ? new Date(data.lastBackupAt).toLocaleDateString() : 'Not downloaded yet'}</p><div class="actions"><button class="btn btn-primary" onclick={backupPencils}>Download pencil backup</button><a class="btn" href="/settings">Hall-pass and roster backup</a></div><p class="muted">PackTrack reminds you every seven days. Pencil backup restoration is not implemented yet.</p></section>
      <section class="panel"><h2>Classroom profile</h2>
        <p class="muted">Each teacher sets up their own browser. These settings appear on both Pencil Station screens and stay on this device.</p>
        <form class="profile-form" onsubmit={saveBrand}>
          <div class="fields">
            <label>School name<input maxlength="100" value={brandDraft.school} oninput={e=>editBrand('school',e.currentTarget.value)}/></label>
            <label>Teacher display name<input maxlength="80" placeholder="Ms. Smith" value={brandDraft.teacher} oninput={e=>editBrand('teacher',e.currentTarget.value)}/></label>
            <label>Room number<input maxlength="30" placeholder="827" value={brandDraft.room} oninput={e=>editBrand('room',e.currentTarget.value)}/></label>
            <label>Grade / subject<input maxlength="80" placeholder="7th Grade ELA" value={brandDraft.subject} oninput={e=>editBrand('subject',e.currentTarget.value)}/></label>
          </div>
          <label>Welcome message<input maxlength="120" value={brandDraft.welcome} oninput={e=>editBrand('welcome',e.currentTarget.value)}/></label>
          <label>Borrowing instructions<input maxlength="200" value={brandDraft.instructions} oninput={e=>editBrand('instructions',e.currentTarget.value)}/></label>
          <label>School color<input type="color" value={brandDraft.color} oninput={e=>editBrand('color',e.currentTarget.value)}/></label>
          <label>School logo (PNG, JPEG or WebP)<input type="file" accept="image/png,image/jpeg,image/webp" onchange={uploadLogo}/></label>
          {#if brandDraft.logo}<div class="actions"><img class="school-logo" src={brandDraft.logo} alt="Logo preview"/><button type="button" class="btn" onclick={()=>editBrand('logo','')}>Remove logo</button></div>{/if}
          <p class="muted">Use an approved school image. <a href="https://wolflakems.ocps.net/athletics-home" target="_blank" rel="noopener noreferrer">Wolf Lake athletics logo source</a>. This is an independent classroom tool, not an official district service.</p>
          <div class="actions"><button class="btn btn-primary" type="submit">Save classroom profile</button><button class="btn" type="button" onclick={()=>{brandDraft={...data.brand};brandDirty=false;}}>Discard changes</button></div>
        </form>
      </section>
      <section class="panel"><h2>Borrowing settings</h2>
        <label class="check"><input type="checkbox" checked={data.enabled} onchange={e=>{const enabled=e.currentTarget.checked;void write(d=>{d.enabled=enabled;});}}/> Enable Pencil Station</label>
        <label>Apply to<select bind:value={scope}><option value="">All classes (defaults)</option>{#each account.classes as c}<option value={c.id}>{c.name}</option>{/each}</select></label>
        <div class="fields">
          <label>Pencils per class per day<input type="number" min="0" max="10000" value={editing.cap} onchange={e=>setNumber('cap',e)}/></label>
          <label>Daily student limit<input type="number" min="0" max="10000" value={editing.daily} onchange={e=>setNumber('daily',e)}/></label>
          <label>Weekly student limit<input type="number" min="0" max="10000" value={editing.weekly} onchange={e=>setNumber('weekly',e)}/></label>
          <label>Monthly student limit<input type="number" min="0" max="10000" value={editing.monthly} onchange={e=>setNumber('monthly',e)}/></label>
        </div>
        <p class="muted">Student limit 0 means unlimited. Allowances count across classes. Supply resets each local calendar day for each class.</p>
        <label>When a student reaches their allowance<select value={editing.action} onchange={e=>updateRule('action',e.currentTarget.value==='warn'?'warn':'approval')}><option value="approval">Teacher approval required</option><option value="warn">Allow extra and record exception</option></select></label>
        <label class="check"><input type="checkbox" checked={editing.paused} onchange={e=>updateRule('paused',e.currentTarget.checked)}/> Pause borrowing</label>
        <label class="check"><input type="checkbox" checked={editing.pins} onchange={e=>updateRule('pins',e.currentTarget.checked)}/> Require existing student PINs</label>
        {#if scope}<button class="btn" onclick={()=>write(d=>{delete d.classes[scope];})}>Reset class to defaults</button>{/if}
      </section>
      <section class="panel"><h2>Current class controls</h2>
        <div class="actions"><label>Extra pencils today<input type="number" min="1" max="1000" bind:value={extraSupply}/></label><button class="btn" disabled={!cls || !Number.isInteger(extraSupply) || extraSupply<1 || extraSupply>1000} onclick={()=>write(d=>{const k=activeId+'|'+dayOf();d.supply[k]=(d.supply[k]??0)+extraSupply;})}>Add supply</button></div>
        <p class="muted">Select a student to issue a pencil directly, including allowance exceptions. Supply limits still apply.</p>
        <div class="names">{#each students as s (s.id)}<button disabled={pending} onclick={()=>teacherIssue(s.id)}>{displayName(s)}</button>{/each}</div>
        <h3>Individual weekly exceptions</h3>
        <div class="actions"><select aria-label="Student" bind:value={exceptionId}><option value="">Choose student</option>{#each account.roster as s}<option value={s.id}>{s.firstName} {s.lastName??''}</option>{/each}</select><label>Weekly limit<input type="number" min="0" max="10000" bind:value={exceptionLimit}/></label><button class="btn" disabled={!exceptionId || !Number.isInteger(exceptionLimit) || exceptionLimit<0} onclick={()=>write(d=>{d.exceptions[exceptionId]=exceptionLimit;})}>Save</button><button class="btn" disabled={!exceptionId} onclick={()=>write(d=>{delete d.exceptions[exceptionId];})}>Remove</button></div>
        {#if exceptionId && data.exceptions[exceptionId]!==undefined}<p>Current exception: {data.exceptions[exceptionId]===0?'Unlimited':data.exceptions[exceptionId]+' per week'}</p>{/if}
      </section>
      <section class="panel"><h2>Statistics and history</h2>
        <div class="fields"><label>From<input type="date" bind:value={from}/></label><label>To<input type="date" bind:value={to}/></label><label>Class<select bind:value={reportClass}><option value="">All classes</option>{#each account.classes as c}<option value={c.id}>{c.name}</option>{/each}</select></label></div>
        <div class="metrics"><div><strong>{report.length}</strong>Borrowed</div><div><strong>{summary.length}</strong>Borrowers</div><div><strong>{report.filter(l=>l.extra).length}</strong>Exceptions</div><div><strong>{report.filter(l=>l.returned).length}</strong>Returned</div></div>
        <h3>By class</h3>{#each account.classes as c}<p>{c.name}: {report.filter(l=>l.classId===c.id).length}</p>{/each}
        <h3>By student</h3>{#each summary as [id,s]}<p>{s.name}: {s.count} · {counts(data,id,clock).weekly} this week</p>{/each}
        <div class="actions"><button class="btn" onclick={csv}>Export CSV</button><button class="btn" onclick={backupPencils}>Download pencil backup</button></div>
        <h3>Checkout history</h3>
        {#each [...report].reverse() as loan (loan.id)}
          <div class="history"><span>{loan.name} · {loan.className} · {loan.day}{loan.extra?' · Extra':''}</span><div class="actions"><button class="btn btn-small" onclick={()=>write(d=>{const l=d.loans.find(x=>x.id===loan.id);if(l)l.returned=!l.returned;})}>{loan.returned?'Undo return':'Mark returned'}</button><button class="btn btn-small" onclick={()=>{if(confirm('Void this checkout?'))void write(d=>{const l=d.loans.find(x=>x.id===loan.id);if(l)l.voided=true;});}}>Void</button></div></div>
        {:else}<p class="muted">No borrowing in this date range.</p>{/each}
        <p class="muted">Returning a pencil records its return but does not reset the day's issue count. Pencil backups are separate from hall-pass backups.</p>
      </section>
    {/if}
  {/if}
</div>
<style>
  .branded{border-top:6px solid var(--school-color);border-radius:12px;padding:16px;background:var(--surface, #fff);color:var(--text, #172033);border-bottom:1px solid #a9b9af}.identity{display:flex;align-items:center;gap:14px;min-width:0}.school-logo{width:76px;height:76px;object-fit:contain;border-radius:6px;background:white}.pencil-mark{font-size:42px;color:var(--school-color)}.school-name{font-weight:700;color:var(--school-color)}.profile-form{display:grid;gap:12px}.branded .eyebrow{color:var(--school-color)}
  .pencils{max-width:960px;margin:0 auto;padding:20px;display:grid;gap:18px;color:inherit}
  .kiosk{max-width:760px;padding:clamp(12px,3vw,32px)}
  .heading,.actions,.history,.supply{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
  h1,h2,h3,p{margin:0} h1{font-size:clamp(26px,4vw,38px)} h2{font-size:20px} h3{font-size:16px}
  .panel{border:1px solid #a9b9af;border-radius:14px;padding:18px;display:grid;gap:12px}
  .supply{display:flex;background:#e9f4ec;color:#163f2a}.supply strong{display:block;font-size:32px}
  .meter{display:flex;gap:4px;flex-wrap:wrap;font-size:24px}.used{opacity:.22}
  .names{display:grid;grid-template-columns:repeat(auto-fit,minmax(115px,1fr));gap:8px}
  .names button{background:transparent;color:inherit;border:1px solid #a9b9af;border-radius:10px;padding:14px 8px;font:inherit;font-weight:650;cursor:pointer;min-height:50px}
  .names button:hover,.names button:focus-visible{background:#e9f4ec;color:#163f2a}
  .fields,.metrics{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:12px}
  .metrics div{border:1px solid #a9b9af;border-radius:10px;padding:12px}.metrics strong{display:block;font-size:26px}
  label{display:grid;gap:4px;font-size:14px}input,select{font:inherit;padding:8px;max-width:100%;min-width:0}.check{display:flex;align-items:center;gap:8px}
  .history{border-bottom:1px solid #a9b9af;padding:8px 0}.alert,.success{padding:12px;border-radius:8px;background:#f9e8df;color:#803317}.success{background:#e9f4ec;color:#163f2a}
</style>
