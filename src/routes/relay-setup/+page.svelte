<script lang="ts">
  import {onMount} from 'svelte';
  import {relayEndpoint, relayAccess, saveRelayAccess, requestRelay} from '#lib/relay.ts';
  let code=$state('');
  let status=$state('');
  let busy=$state(false);
  onMount(()=>{code=relayAccess();});
  async function save(event:SubmitEvent){
    event.preventDefault();
    if(!relayEndpoint){status='The hosted relay endpoint has not been configured yet.';return;}
    if(code.trim().length<20){status='Enter the private relay access code (at least 20 characters).';return;}
    busy=true;status='Checking the relay. A free service may take a minute to wake up.';
    try{saveRelayAccess(code.trim());const routes=await requestRelay();status='Relay credentials received ('+routes.length+' server entries). You can now return to pairing. Refresh the app before trying.';}
    catch(e){status='Could not obtain relay credentials: '+(e instanceof Error?e.message:String(e));}
    finally{busy=false;}
  }
</script>
<svelte:head><title>Relay setup · PackTrack</title></svelte:head>
<main class="page" style="max-width:680px;margin:32px auto;padding:20px">
  <section class="card stack">
    <h1>Private relay setup</h1>
    <p>Use the same private relay access code on the teacher laptop and the door device. This is not the teacher PIN or the pairing code. No student information goes to this credential service.</p>
    {#if !relayEndpoint}<p class="muted">The administrator must configure the hosted relay first.</p>{/if}
    <form class="stack" onsubmit={save}>
      <label class="field">Relay access code<input type="password" autocomplete="off" bind:value={code}/></label>
      <button class="btn btn-primary" disabled={busy || !relayEndpoint}>Save and test relay</button>
      <button type="button" class="btn" disabled={busy} onclick={()=>{saveRelayAccess('');code='';status='Relay code removed from this browser.';}}>Remove access code</button>
    </form>
    {#if status}<p role="status">{status}</p>{/if}
    <div class="row"><a class="btn" href="/kiosk">Teacher kiosk settings</a><a class="btn" href="/door">Door device</a></div>
  </section>
</main>
