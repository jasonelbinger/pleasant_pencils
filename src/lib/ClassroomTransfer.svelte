<script lang="ts">
  import { onDestroy } from 'svelte';
  import type { Peer, DataConnection } from 'peerjs';
  import { createPeer } from '#lib/peer.ts';
  import { exportAccount } from '#lib/account.svelte.ts';
  import { read } from '#lib/pencils.ts';
  import { readDisplay } from '#lib/classroomDisplay.ts';
  import { readInventory } from '#lib/inventory.ts';
  import { readParticipation } from '#lib/participation.ts';
  import { readSubstitute } from '#lib/substitute.ts';
  import { readSeating } from '#lib/seating.ts';
  import { restoreFull } from '#lib/packtrackBackup.ts';
  import QrCode from '#lib/QrCode.svelte';
  let code=$state(''), incoming=$state(''), status=$state(''), busy=$state(false), expires=$state(0);
  let peer:Peer|null=null; let connection:DataConnection|null=null; let timer:ReturnType<typeof setTimeout>|undefined; let generation=0;
  const hex=(b:Uint8Array)=>Array.from(b,x=>x.toString(16).padStart(2,'0')).join('');
  function normalized(s:string){const v=s.replace(/[\s-]/g,'').toLowerCase();if(!/^[0-9a-f]{32}$/.test(v))throw Error('Enter the complete transfer code.');return v;}
  async function address(s:string){return 'packtrack-copy-'+hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('address:'+normalized(s)))));}
  async function key(s:string){return crypto.subtle.importKey('raw',new Uint8Array(normalized(s).match(/../g)!.map(x=>parseInt(x,16))),'AES-GCM',false,['encrypt','decrypt']);}
  function stop(){generation++;clearTimeout(timer);connection?.close();peer?.destroy();peer=null;connection=null;code='';busy=false;expires=0;}
  onDestroy(stop);
  function open(p:Peer){return new Promise<void>((resolve,reject)=>{if(p.open){resolve();return;}const timeout=setTimeout(()=>reject(Error('Could not reach pairing service.')),20000);p.once('open',()=>{clearTimeout(timeout);resolve();});p.once('error',()=>{clearTimeout(timeout);reject(Error('Pairing unavailable. Try again or use a backup.'));});});}
  async function seal(secret:string){const iv=crypto.getRandomValues(new Uint8Array(12));const payload=JSON.stringify({app:'packtrack',version:1,hallway:exportAccount(),pencils:read(),seating:readSeating(),display:readDisplay(),inventory:readInventory(),participation:readParticipation(),substitute:readSubstitute()});const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv},await key(secret),new TextEncoder().encode(payload));return {app:'packtrack-encrypted',iv:Array.from(iv),data:Array.from(new Uint8Array(encrypted))};}
  async function restore(value:unknown,secret:string){
    const e=value as {app:string;iv:number[];data:number[]};
    if(e?.app!=='packtrack-encrypted'||!Array.isArray(e.iv)||e.iv.length!==12||!Array.isArray(e.data)||e.data.length>30_000_000)throw Error('Invalid transfer.');
    const raw=await crypto.subtle.decrypt({name:'AES-GCM',iv:new Uint8Array(e.iv)},await key(secret),new Uint8Array(e.data));
    const p=JSON.parse(new TextDecoder().decode(raw));const h=JSON.parse(p.hallway);
    if(p.app!=='packtrack'||p.version!==1||h.app!=='hallway'||!Array.isArray(h.classes)||!p.pencils?.rules||!Array.isArray(p.pencils.loans)||!p.pencils.classes||!p.pencils.exceptions||!p.pencils.supply)throw Error('Invalid classroom copy.');
    if(!confirm('Replace the classroom data in this browser? Back up existing records first. This is a copy, not live synchronization.'))throw Error('Transfer cancelled.');
    restoreFull(JSON.stringify(p),false);
    location.assign('/');
  }
  async function send(){stop();const run=generation;busy=true;status='Starting secure transfer…';const secret=hex(crypto.getRandomValues(new Uint8Array(16)));
    try{const p=await createPeer(await address(secret));if(run!==generation){p.destroy();return;}peer=p;await open(p);if(run!==generation)return;code=secret;expires=Date.now()+300000;status='Open PackTrack on your other computer. Enter the code or scan the QR. Keep this window open.';timer=setTimeout(()=>{stop();status='Transfer expired.';},300000);
    p.on('connection',c=>{if(connection||Date.now()>expires){c.on('open',()=>c.close());return;}connection=c;c.on('close',()=>{if(connection===c)connection=null;});c.on('data',async msg=>{if(msg!=='request'||!c.open||run!==generation)return;if(!confirm('Send a copy of your classroom to the other computer now?')){c.close();return;}try{const encrypted=await seal(secret);if(run!==generation||!c.open)return;c.send(encrypted);code='';status='Copy sent. Close this window after the receiving computer finishes.';clearTimeout(timer);timer=setTimeout(stop,20000);}catch{status='Could not send. Try a backup instead.';stop();}});});
    }catch(e){if(run===generation){stop();status=String(e);}}}
  async function receive(){stop();const run=generation;busy=true;status='Connecting…';try{const secret=normalized(incoming);const p=await createPeer();if(run!==generation){p.destroy();return;}peer=p;await open(p);if(run!==generation)return;const c=p.connect(await address(secret),{reliable:true});connection=c;timer=setTimeout(()=>{stop();status='Connection timed out. Try a backup instead.';},45000);c.on('open',()=>c.send('request'));c.on('data',async msg=>{if(run!==generation)return;clearTimeout(timer);try{await restore(msg,secret);}catch(e){stop();status=e instanceof Error?e.message:String(e);}});c.on('error',()=>{stop();status='Connection failed. Try a backup instead.';});}catch(e){if(run===generation){stop();status=e instanceof Error?e.message:String(e);}}}
  async function saveFile(){try{const secret=hex(crypto.getRandomValues(new Uint8Array(16)));const value=await seal(secret);const url=URL.createObjectURL(new Blob([JSON.stringify(value)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='packtrack-encrypted-backup.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);code=secret;status='Save this recovery code separately from the encrypted file. Without it the file cannot be opened.';}catch(e){status=String(e);}}
  async function loadFile(event:Event){try{const file=(event.currentTarget as HTMLInputElement).files?.[0];if(!file)return;if(file.size>130000000)throw Error('Backup too large.');await restore(JSON.parse(await file.text()),normalized(incoming));}catch(e){status=e instanceof Error?e.message:String(e);}}
  $effect(()=>{const hash=new URLSearchParams(location.hash.slice(1)).get('transfer');if(hash){incoming=hash;history.replaceState(null,'',location.pathname+location.search);}});
</script>
<section class="card">
  <h2>Use another computer</h2>
  <p class="muted">Copy your roster, schedule, hall passes, pencil records, classroom inventory, participation history, substitute templates, seating charts, classroom boards and classroom profile. Both computers must be online for direct transfer. This does not synchronize later changes. Re-pair your kiosk on the new computer.</p>
  <div class="row"><button class="btn btn-primary" disabled={busy} onclick={send}>Send classroom copy</button><button class="btn" onclick={saveFile} disabled={busy}>Download encrypted full backup</button>{#if busy || code}<button class="btn" onclick={()=>{stop();status='Transfer closed.';}}>Close transfer</button>{/if}</div>
  {#if code}<div class="stack"><p><strong>Private recovery / transfer code</strong></p><code style="overflow-wrap:anywhere">{code.match(/.{1,8}/g)?.join('-')}</code>{#if expires}<div style="width:160px"><QrCode text={location.origin+'/settings#transfer='+code} label="Private classroom transfer QR code"/></div>{/if}<p class="muted small">Do not share this code with students. Direct transfer expires in five minutes.</p></div>{/if}
  <label class="field">Enter transfer or backup recovery code<input autocomplete="off" bind:value={incoming} placeholder="32-character code"/></label>
  <div class="row"><button class="btn" disabled={busy || !incoming} onclick={receive}>Receive classroom copy</button><label class="btn">Restore encrypted backup<input class="sr-only" type="file" accept=".json,application/json" onchange={loadFile} disabled={busy || !incoming}/></label></div>
  {#if status}<p role="status">{status}</p>{/if}
</section>
