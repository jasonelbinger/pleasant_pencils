<script lang="ts">
 import {onMount} from 'svelte';
 import {account,findClass} from '#lib/account.svelte.ts';
 import {helpSession,currentHelp} from '#lib/help-service.ts';
 import {emptyHelp,helpKey,changeHelp,waitingEntries,activeEntries,updateHelp,type HelpEntry,type HelpData} from '#lib/helpQueue.ts';
 let data=$state(emptyHelp()),ready=$state(false),busy=$state(false),error=$state(''),notice=$state(''),now=$state(Date.now());
 const cls=$derived(findClass(account.activeClass?.id));
 const waiting=$derived(waitingEntries(data)),helping=$derived(data.entries.filter(e=>e.status==='helping')),resolved=$derived(data.entries.filter(e=>e.status==='resolved').length);
 function refresh(){try{data=currentHelp();ready=true;}catch(e){error=String(e);ready=false;}}
 onMount(()=>{refresh();const tick=setInterval(()=>{now=Date.now();refresh();},3000);window.addEventListener(helpKey,refresh);window.addEventListener('storage',refresh);return()=>{clearInterval(tick);window.removeEventListener(helpKey,refresh);window.removeEventListener('storage',refresh);};});
 async function write(fn:(d:HelpData)=>void,message:string){
   if(!ready||busy)return;busy=true;error='';notice='';const session=helpSession();
   try{const result=await changeHelp(session,d=>{if(session!==helpSession())throw Error('The class changed. Try again.');fn(d);});data=result.data;notice=message;}catch(e){error=String(e);}finally{busy=false;}
 }
 function move(entry:HelpEntry,status:HelpEntry['status']){if(data.session!==helpSession()){refresh();return;}void write(d=>updateHelp(d,entry.id,status),status==='resolved'?'Request completed.':status==='cancelled'?'Request dismissed.':status==='helping'?'Marked as helping.':'Returned to the waiting list.');}
 const age=(at:string)=>{const mins=Math.max(0,Math.floor((now-Date.parse(at))/60000));return mins===0?'Just now':mins+' min ago';};
</script>
<svelte:head><title>Student Help Queue · PackTrack</title></svelte:head>
<div class="page wide">
 <header class="page-head"><div><p class="eyebrow">Classroom tools</p><h1>Student Help Queue</h1><p class="muted">Students request help quietly from the kiosk or their claimed classroom device. You decide when to respond.</p></div></header>
 {#if error}<p class="form-error" role="alert">{error}</p>{/if}
 {#if notice}<p class="notice-bar" role="status">{notice}</p>{/if}
 {#if ready}
 <section class="card"><div class="card-head"><div><h2>{cls?.name??'No active class'}</h2><p class="muted small">{data.enabled?'Accepting help requests':'Help requests paused'}. This queue follows the active class and resets when the class changes.</p></div><label class="switch"><input type="checkbox" role="switch" aria-label="Accept student help requests" checked={data.enabled} disabled={busy} onchange={e=>{const enabled=e.currentTarget.checked;void write(d=>{d.enabled=enabled;},enabled?'Help queue enabled.':'Help requests paused.');}}/><span aria-hidden="true"></span></label></div>
  <div class="actions"><a class="btn" href="/kiosk">Kiosk setup</a><a class="btn" href="/student-link">Student device setup</a><button class="btn" disabled={busy||!activeEntries(data).length} onclick={()=>{if(confirm('Dismiss all active requests in this class?'))void write(d=>{for(const e of activeEntries(d))e.status='cancelled';},'Queue cleared.');}}>Clear queue</button></div>
 </section>
 <div class="summary"><div><span>Waiting</span><strong>{waiting.length}</strong></div><div><span>Being helped</span><strong>{helping.length}</strong></div><div><span>Resolved this class</span><strong>{resolved}</strong></div></div>
 <section class="card"><h2>Waiting for help</h2>
  {#each waiting as e,i (e.id)}<div class="request"><span class="position">{i+1}</span><div class="details"><strong>{e.name}</strong><p>{e.category} · {age(e.at)}</p></div><div class="actions"><button class="btn btn-primary" disabled={busy} onclick={()=>move(e,'helping')}>Start helping</button><button class="btn" disabled={busy} onclick={()=>move(e,'resolved')}>Complete</button><button class="btn btn-quiet" disabled={busy} onclick={()=>move(e,'cancelled')}>Dismiss</button></div></div>{:else}<p class="muted">No students waiting.</p>{/each}
 </section>
 <section class="card"><h2>Being helped</h2>{#each helping as e (e.id)}<div class="request"><div class="details"><strong>{e.name}</strong><p>{e.category}</p></div><div class="actions"><button class="btn btn-primary" disabled={busy} onclick={()=>move(e,'resolved')}>Complete</button><button class="btn" disabled={busy} onclick={()=>move(e,'waiting')}>Back to queue</button><button class="btn btn-quiet" disabled={busy} onclick={()=>move(e,'cancelled')}>Dismiss</button></div></div>{:else}<p class="muted">No requests in progress.</p>{/each}</section>
 <p class="muted small">Only the teacher sees the names and reasons in this queue. A claimed student device sees its own status and can cancel its own request. Requests are temporary and are not included in backups.</p>
 {/if}
</div>
<style>.wide{max-width:1050px;}.summary{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;}.summary>div{background:var(--surface);border:1px solid var(--border);border-radius:10px;padding:16px;display:grid;gap:6px;}.summary span{font-weight:700;color:var(--muted);font-size:13px;}.summary strong{font-size:30px;color:var(--accent);}.request{display:flex;align-items:center;gap:12px;flex-wrap:wrap;padding:12px 0;border-bottom:1px solid var(--border);}.request:last-child{border:0;}.position{display:grid;place-items:center;width:34px;height:34px;border-radius:50%;background:var(--accent-wash);font-weight:800;}.details{flex:1;min-width:140px;}.details p{font-size:13px;color:var(--muted);}.actions{display:flex;gap:8px;flex-wrap:wrap;}</style>
