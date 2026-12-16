<script lang="ts">
  import {onMount} from 'svelte';
  import {activeDoorClass,reachesTeacher,kioskPencils,requestPencilView,requestKioskPencil} from './door.svelte';
  import type {PencilRequest} from './pencils';
  let selected=$state('');
  let pin=$state('');
  let pencilNumber=$state<number|null>(null);
  let message=$state('');
  let pending=$state<PencilRequest|null>(null);
  let waiting=$state(false);
  let timer:ReturnType<typeof setTimeout>|undefined;
  const cls=$derived(activeDoorClass());
  const view=$derived(kioskPencils.view?.classId===cls?.id?kioskPencils.view:null);
  const student=$derived(cls?.students.find(s=>s.id===selected));
  onMount(()=>{requestPencilView();const tick=setInterval(requestPencilView,15000);return()=>{clearInterval(tick);clearTimeout(timer);};});
  $effect(()=>{const result=kioskPencils.result;if(!pending||result?.id!==pending.id)return;clearTimeout(timer);waiting=false;pending=null;message=result.message;selected='';pin='';pencilNumber=null;});
  $effect(()=>{if(selected&&!student&&!pending){selected='';pin='';message='';}});
  function send(){
    if(waiting||!reachesTeacher())return;
    if(!pending&&(!cls||!student||!view||pencilNumber===null||!view.freeNumbers?.includes(pencilNumber)||!view.available))return;
    const request=pending??{id:crypto.randomUUID(),classId:cls!.id,studentId:student!.id,pin,pencilNumber:pencilNumber!};
    if(!requestKioskPencil(request)){message='Teacher computer is not connected.';return;}
    pending=request;waiting=true;message='Checking with your teacher’s computer…';
    timer=setTimeout(()=>{waiting=false;message='No reply yet. Retry this same checkout before taking a pencil.';},10000);
  }
</script>
<section class="pencil-box" aria-label="Pencil Station">
  <header><div><h2>✎ Pencil Station</h2><p>Tap your name to borrow a pencil.</p></div>{#if view && reachesTeacher()}<strong>{view.available} available</strong>{/if}</header>
  {#if view?.stats && reachesTeacher()}
    <div class="pencil-stats" aria-label="Class pencil statistics">
      <div><span>Available today</span><strong>{view.available} / {view.stats.supply}</strong></div>
      <div><span>Borrowed today</span><strong>{view.stats.borrowedToday}</strong></div>
      <div><span>Borrowed this week</span><strong>{view.stats.borrowedWeek}</strong></div>
      <div><span>Today's pencils returned</span><strong>{view.stats.returnedToday}</strong></div>
    </div>
    <div class="supply-meter" aria-label="Daily pencil supply remaining"><div style:width={Math.min(100,100*view.available/Math.max(1,view.stats.supply))+'%'}></div></div>
  {/if}
  {#if message}<p role="status" class="notice">{message}</p>{/if}
  {#if pending}
    <p>{waiting?'Waiting for confirmation.':'If the connection returns, retry to check the original transaction.'}</p>
    <button class="btn" disabled={waiting||!reachesTeacher()} onclick={send}>Retry checkout</button>
    <button class="btn" disabled={waiting} onclick={()=>{pending=null;selected='';pin='';message='Ask your teacher to verify the last checkout before taking a pencil.';}}>Ask teacher instead</button>
  {:else if !reachesTeacher() || !view}<p>Waiting for the teacher computer. Ask your teacher if you need a pencil.</p>
  {:else if !view.enabled||view.paused}<p>Pencil borrowing is paused.</p>
  {:else if student}
    <h3>{student.name}</h3>
    {#if view.pins}<label>Student PIN<input type="password" inputmode="numeric" maxlength="8" autocomplete="off" bind:value={pin}/></label>{/if}
    <p>Choose the number printed on your pencil.</p>
    <div class="pencil-names">{#each view.numbers??[] as n}<button class="btn" class:btn-primary={pencilNumber===n} disabled={!view.freeNumbers?.includes(n)} aria-pressed={pencilNumber===n} onclick={()=>pencilNumber=n}>#{n}{view.freeNumbers?.includes(n)?'':' · Out'}</button>{/each}</div>
    <button class="btn btn-primary" disabled={!view.available||pencilNumber===null||!view.freeNumbers?.includes(pencilNumber)} onclick={send}>{pencilNumber===null?'Choose a pencil':'Borrow pencil #'+pencilNumber}</button>
    <button class="btn" onclick={()=>{selected='';pin='';message='';}}>Cancel</button>
  {:else if !view.available}<p>No pencils available. Please see your teacher.</p>
  {:else}
    <div class="pencil-names">{#each cls?.students??[] as s (s.id)}<button class="btn" onclick={()=>{selected=s.id;pin='';pencilNumber=null;message='';}}>{s.name}</button>{/each}</div>
  {/if}
</section>
<style>
  .pencil-box{margin:16px auto;padding:18px;border:1px solid var(--border);border-radius:14px;background:var(--surface);display:grid;gap:12px;width:min(920px,95%)}
  header{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}h2,h3,p{margin:0}header strong{font-size:20px;color:var(--accent)}.pencil-names{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:8px}.pencil-names button{min-height:48px}.notice{padding:10px;border:1px solid var(--border);border-radius:8px}label{display:grid;gap:5px;max-width:220px}
  .pencil-stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px}.pencil-stats>div{border:1px solid var(--border);border-radius:10px;padding:12px;display:grid;gap:4px}.pencil-stats span{font-size:13px;color:var(--muted)}.pencil-stats strong{font-size:26px;font-variant-numeric:tabular-nums}.supply-meter{height:10px;border-radius:10px;background:var(--surface-sunk);overflow:hidden}.supply-meter>div{height:100%;background:var(--accent);border-radius:10px}
</style>
