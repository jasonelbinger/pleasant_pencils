<script lang="ts">
 import {onMount} from 'svelte';
 import {activeDoorClass,isPairedDevice,reachesTeacher,kioskHelp,requestHelpView,requestKioskHelp} from './door.svelte';
 import {helpView,submitHelp} from './help-service';
 import {helpKey,helpCategories,type HelpCategory,type HelpView,type KioskHelpRequest,type HelpResult} from './helpQueue';
 let localView=$state<HelpView|null>(null),selected=$state(''),pin=$state(''),category=$state<HelpCategory>('Classwork question'),message=$state('');
 let pending=$state<KioskHelpRequest|null>(null),waiting=$state(false);
 let timer:ReturnType<typeof setTimeout>|undefined;
 const cls=$derived(activeDoorClass()),paired=$derived(isPairedDevice());
 const view=$derived(paired?kioskHelp.view:localView);
 const current=$derived(view?.classId===cls?.id?view:null);
 const student=$derived(cls?.students.find(s=>s.id===selected));
 const connected=$derived(!paired||reachesTeacher());
 function refresh(){if(paired)requestHelpView();else localView=helpView();}
 onMount(()=>{refresh();const tick=setInterval(refresh,3000);window.addEventListener(helpKey,refresh);window.addEventListener('storage',refresh);return()=>{clearInterval(tick);clearTimeout(timer);window.removeEventListener(helpKey,refresh);window.removeEventListener('storage',refresh);};});
 function clear(){clearTimeout(timer);pending=null;waiting=false;selected='';pin='';}
 function result(reply:HelpResult){if(reply.id!==pending?.id)return;clear();message=reply.message;}
 $effect(()=>{const reply=kioskHelp.result;if(paired&&reply&&pending?.id===reply.id)result(reply);});
 $effect(()=>{if(pending&&current?.session!==pending.session){clear();message='The class changed. Choose your name again.';}else if(selected&&!student&&!pending)clear();});
 async function send(){
   if(waiting||!connected||!current||(!pending&&(!student||!current.enabled)))return;
   const req:KioskHelpRequest=pending??{id:crypto.randomUUID(),session:current.session,action:'request',category,studentId:student!.id,pin};
   pending=req;waiting=true;message='Sending your request…';
   if(paired){if(!requestKioskHelp(req)){waiting=false;message='Teacher computer is not connected.';return;}timer=setTimeout(()=>{waiting=false;message='No confirmation yet. Retry this same request.';},10000);}
   else result(await submitHelp(req));
 }
</script>
<section class="help-box" aria-label="Request classroom help">
 <h2>Request help</h2><p>Ask your teacher without interrupting the lesson. If you need urgent help, tell your teacher directly.</p>
 {#if message}<p class="notice" role="status">{message}</p>{/if}
 {#if pending}<button class="btn" disabled={waiting||!connected} onclick={send}>Retry request</button><button class="btn" disabled={waiting} onclick={()=>{clear();message='Check with your teacher if your request was sent.';}}>Done</button>
 {:else if !connected||!current}<p>Waiting for your teacher's computer.</p>
 {:else if !current.enabled}<p>Help requests are paused. Ask your teacher directly.</p>
 {:else if student}
   <h3>{student.name}</h3>
   <label class="field">What do you need help with?<select bind:value={category}>{#each helpCategories as c}<option value={c}>{c}</option>{/each}</select></label>
   {#if current.pins}<label class="field">Student PIN<input type="password" inputmode="numeric" autocomplete="off" maxlength="8" bind:value={pin}/></label>{/if}
   <div class="actions"><button class="btn btn-primary" disabled={current.pins&&!pin} onclick={send}>Send help request</button><button class="btn" onclick={()=>{clear();message='';}}>Cancel</button></div>
 {:else}<p>Tap your name.</p><div class="names">{#each cls?.students??[] as s (s.id)}<button class="btn" onclick={()=>{selected=s.id;category='Classwork question';pin='';message='';}}>{s.name}</button>{/each}</div>{/if}
</section>
<style>.help-box{margin:16px auto;padding:20px;border:1px solid var(--border);border-radius:14px;background:var(--surface);display:grid;gap:12px;width:min(920px,95%);}.field{max-width:350px;}.names{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:8px;}.names button{min-height:48px;}.actions{display:flex;gap:8px;flex-wrap:wrap;}.notice{background:var(--accent-wash);padding:12px;border-radius:8px;}</style>
