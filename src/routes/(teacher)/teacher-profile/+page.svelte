<script lang="ts">
  import { onMount } from 'svelte';
  import { pencilKey, fresh, read, change, defaultBrand, type ClassroomBrand } from '#lib/pencils.ts';
  import Icon from '#lib/Icon.svelte';
  let data = $state(fresh());
  let brandDraft = $state({...defaultBrand});
  let brandDirty = $state(false);
  let ready = $state(false);
  let saving = $state(false);
  let error = $state('');
  let message = $state('');
  function refresh() {
    try {
      data = read();
      if (!brandDirty) brandDraft = {...data.brand};
      ready = true;
    } catch (e) { ready = false; error = String(e); }
  }
  onMount(() => {
    refresh();
    const listen = (event: StorageEvent) => { if (event.key === pencilKey || event.key === null) refresh(); };
    window.addEventListener('storage', listen);
    window.addEventListener(pencilKey, refresh);
    return () => {
      window.removeEventListener('storage', listen);
      window.removeEventListener(pencilKey, refresh);
    };
  });
  function editBrand<K extends keyof ClassroomBrand>(key: K, value: ClassroomBrand[K]) {
    brandDirty = true; brandDraft[key] = value; message = '';
  }
  async function saveBrand(event: SubmitEvent) {
    event.preventDefault();
    if (!ready || saving) return;
    saving = true; error = ''; message = '';
    const next = {...$state.snapshot(brandDraft)};
    try {
      data = await change(d => { d.brand = next; });
      brandDirty = false;
      brandDraft = {...data.brand};
      message = 'Classroom profile saved.';
    } catch (e) { error = String(e); }
    finally { saving = false; }
  }
  async function uploadLogo(event:Event) {
    const file=(event.currentTarget as HTMLInputElement).files?.[0]; if(!file)return;
    if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>5*1024*1024){error='Choose a PNG, JPEG or WebP image under 5 MB.';return;}
    try { const bitmap=await createImageBitmap(file);const scale=Math.min(1,480/Math.max(bitmap.width,bitmap.height));const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));const ctx=canvas.getContext('2d');if(!ctx){bitmap.close();throw new Error('Could not read logo.');}ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();editBrand('logo',canvas.toDataURL('image/png'));error=''; }catch(e){error='Could not load that image.';}
  }
</script>
<svelte:head><title>Teacher Profile · PackTrack</title></svelte:head>
<div class="page">
  <header class="page-head">
    <div><p class="eyebrow">Setup</p><h1>Teacher Profile</h1><p class="muted">Make PackTrack your own with your name, school, room and subject.</p></div>
  </header>
  {#if error}<p class="form-error" role="alert">{error}</p>{/if}
  {#if message}<div class="notice-bar" role="status"><Icon name="check" />{message}</div>{/if}
  {#if ready}
    <section class="card preview" style:border-top-color={/^#[0-9a-f]{6}$/i.test(brandDraft.color) ? brandDraft.color : defaultBrand.color}>
      <div class="identity">
        {#if brandDraft.logo}<img class="school-logo" src={brandDraft.logo} alt="School logo preview" />{:else}<Icon name="school" size={42} />{/if}
        <div><p class="eyebrow">Pencil Station preview</p><h2>{brandDraft.school || 'Your school'}</h2><p class="muted">{[brandDraft.teacher, brandDraft.room ? 'Room ' + brandDraft.room : '', brandDraft.subject].filter(Boolean).join(' · ') || 'Your classroom details'}</p></div>
      </div>
    </section>
      <section class="card"><h2>Classroom details</h2>
        <p class="muted">These settings personalize your Pencil Station screens. They are saved in this browser and included in a full backup.</p>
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
          <div class="actions"><button class="btn btn-primary" type="submit" disabled={saving}>Save classroom profile</button><button class="btn" type="button" disabled={saving} onclick={()=>{brandDraft={...data.brand};brandDirty=false;message="";}}>Discard changes</button></div>
        </form>
      </section>

  {:else if !error}<p>Loading classroom profile…</p>{/if}
  <a href="/pencils">Back to Pencil Station</a>
</div>
<style>
  .preview {border-top: 5px solid;}
  .identity,.actions {display:flex; align-items:center; gap:12px; flex-wrap:wrap;}
  .school-logo {width:76px;height:76px;object-fit:contain;background:white;border-radius:6px;}
  .profile-form {display:grid;gap:14px;}
  .fields {display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:14px;}
  label {display:grid;gap:5px;font-weight:600;}
  input {min-width:0;max-width:100%;}
  input[type="color"] {width:70px;}
</style>