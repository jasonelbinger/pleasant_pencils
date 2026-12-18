<script lang="ts">
  import { onMount } from 'svelte';
  import { account, findClass } from '#lib/account.svelte.ts';
  import ClassroomBoard from '#lib/ClassroomBoard.svelte';
  import Icon from '#lib/Icon.svelte';
  import { champsFields, noiseLevels, displayKey, readDisplay, getBoard, newBoard, updateBoard, newTimer, startTimer, pauseTimer, remainingTime, type Board, type Timer } from '#lib/classroomDisplay.ts';

  const general = '__general__';
  let classId = $state(general);
  let saved = $state(newBoard());
  let draft = $state(newBoard());
  let dirty = $state(false);
  let ready = $state(false);
  let minutes = $state(5);
  let now = $state(Date.now());
  let error = $state('');
  let notice = $state('');
  const label = (id: string) => findClass(id)?.name ?? 'Classroom';
  const preview = $derived({...draft,timer:saved.timer});
  const running = $derived(saved.timer.deadline !== null && remainingTime(saved.timer, now) > 0);
  const screenUrl = $derived('/classroom-screen?class=' + encodeURIComponent(classId));

  function refresh() {
    try {
      saved = getBoard(readDisplay(),classId,label(classId));
      if (!dirty) draft = structuredClone($state.snapshot(saved));
      ready = true;
      error = '';
    } catch (e) { ready = false; error = String(e); }
  }
  function chooseClass(id: string) {
    classId = id;
    dirty = false;
    notice = '';
    refresh();
    minutes = saved.timer.duration / 60_000;
  }
  function changeClass(event: Event) {
    const input = event.currentTarget as HTMLSelectElement;
    if (dirty && !confirm('Discard unsaved changes to this classroom board?')) { input.value = classId; return; }
    chooseClass(input.value);
  }
  onMount(() => {
    chooseClass(account.activeClass?.id ?? account.classes[0]?.id ?? general);
    const tick = setInterval(() => now = Date.now(),250);
    const listen = (event: StorageEvent) => { if (event.key === displayKey || event.key === null) refresh(); };
    window.addEventListener('storage',listen);
    window.addEventListener(displayKey,refresh);
    return () => {clearInterval(tick);window.removeEventListener('storage',listen);window.removeEventListener(displayKey,refresh);};
  });
  function markDirty() { dirty = true; notice = ''; }
  function saveBoard() {
    if (!ready) return false;
    try {
      const content = $state.snapshot(draft);
      saved = updateBoard(classId,label(classId),board=>({...content,timer:board.timer,label:label(classId)}));
      draft = structuredClone($state.snapshot(saved));
      dirty = false;
      notice = 'Board saved. The projector updates automatically.';
      error = '';
      return true;
    } catch(e) { error = String(e); return false; }
  }
  function openProjector() {
    if (saveBoard()) window.open(screenUrl,'_blank','noopener');
  }
  function setTimer(change: (timer: Timer) => Timer) {
    if (!ready) return;
    try {
      saved = updateBoard(classId,label(classId),board=>({...board,timer:change(board.timer)}));
      now = Date.now();
      error = '';
    } catch(e) { error = String(e); }
  }
  function setDuration(value: number) {
    if(!Number.isFinite(value)||value<0.5||value>120||!Number.isInteger(value*2)) { error='Enter 0.5–120 minutes in half-minute increments.'; return; }
    minutes = value;
    setTimer(()=>newTimer(value));
  }
</script>
<svelte:head><title>Classroom Display · PackTrack</title></svelte:head>
<div class="page display-page">
  <header class="page-head">
    <div><p class="eyebrow">Classroom tools</p><h1>Classroom Display</h1><p class="muted">A clean, student-facing board for your projector or interactive display.</p></div>
    <button class="btn btn-primary" onclick={openProjector} disabled={!ready}><Icon name="monitor" size={16} />Save &amp; open projector</button>
  </header>
  {#if error}<p class="form-error" role="alert">{error}</p>{/if}
  {#if ready}
    <div class="topline">
      <label class="field">Class<select value={classId} onchange={changeClass}><option value={general}>General classroom</option>{#each account.classes as c (c.id)}<option value={c.id}>{c.name}</option>{/each}</select></label>
      <div><p class="muted small">Opens in a separate tab on this computer. Drag it to your extended display and choose Full screen.</p><a href={screenUrl} target="_blank" rel="noopener">Open saved board</a></div>
    </div>
    <div class="workspace">
      <div class="editors">
        <section class="card">
          <h2>Countdown timer</h2>
          <div class="presets" aria-label="Timer presets">
            {#each [1,3,5,10,15,20,30] as preset}<button class="btn btn-small" class:btn-primary={saved.timer.duration===preset*60_000} onclick={()=>setDuration(preset)}>{preset} min</button>{/each}
          </div>
          <div class="timer-custom"><label class="field">Custom minutes<input type="number" min="0.5" max="120" step="0.5" bind:value={minutes}/></label><button class="btn" onclick={()=>setDuration(minutes)}>Set timer</button></div>
          <div class="actions">
            {#if running}<button class="btn btn-primary" onclick={()=>setTimer(pauseTimer)}><Icon name="pause" size={16}/>Pause</button>
            {:else}<button class="btn btn-primary" onclick={()=>setTimer(startTimer)}><Icon name="circle-play" size={16}/>{remainingTime(saved.timer,now)>0&&remainingTime(saved.timer,now)<saved.timer.duration?'Resume':'Start'}</button>{/if}
            <button class="btn" onclick={()=>setTimer(t=>newTimer(t.duration/60_000))}>Reset</button>
          </div>
          <p class="muted small">The timer updates both screens immediately, even if you switch tabs. It shows a visual notice when time is up.</p>
        </section>
        <form class="card" onsubmit={event=>{event.preventDefault();saveBoard();}} oninput={markDirty}>
          <h2>Today's lesson</h2>
          <label class="field">Learning objectives<textarea rows="3" maxlength="1200" bind:value={draft.objectives} placeholder="I can identify the central idea and support it with evidence."></textarea></label>
          <label class="field">Agenda<textarea rows="5" maxlength="2000" bind:value={draft.agenda} placeholder={'1. Bell work\n2. Mini lesson\n3. Independent practice'}></textarea></label>
          <label class="field">Expected voice level<select bind:value={draft.noise}>{#each noiseLevels as level}<option value={level}>{level}</option>{/each}</select></label>
          <h2>CHAMPS expectations</h2>
          <p class="muted small">Only completed expectations appear on the projector.</p>
          {#each champsFields as [key,title,hint] (key)}
            <label class="field">{title}<input maxlength="200" bind:value={draft.champs[key]} placeholder={hint}/></label>
          {/each}
          <div class="actions"><button class="btn btn-primary" type="submit">Save board</button><button class="btn" type="button" onclick={()=>{draft=structuredClone($state.snapshot(saved));dirty=false;notice='';}}>Discard changes</button></div>
          {#if dirty}<p class="muted small">Unsaved changes — save to update the projector.</p>{/if}
          {#if notice}<p class="notice-bar" role="status">{notice}</p>{/if}
        </form>
      </div>
      <section class="preview-area" aria-label="Classroom board preview">
        <div class="preview-head"><h2>Live preview</h2><span class="muted small">{dirty?'Unsaved preview':'Saved board'}</span></div>
        <ClassroomBoard board={preview}/>
      </section>
    </div>
  {:else if !error}<p>Loading classroom display…</p>{/if}
</div>
<style>
  .display-page{max-width:1450px;}
  .topline{display:flex;align-items:center;gap:20px;flex-wrap:wrap;}.topline .field{min-width:220px;}
  .workspace{display:grid;grid-template-columns:minmax(300px,390px) minmax(0,1fr);gap:20px;align-items:start;}
  .editors{display:grid;gap:16px;}.preview-area{position:sticky;top:14px;display:grid;gap:10px;min-width:0;}
  .preview-head,.actions,.presets,.timer-custom{display:flex;gap:8px;align-items:center;flex-wrap:wrap;}
  .preview-head{justify-content:space-between;}.timer-custom{align-items:end;}.timer-custom .field{flex:1;min-width:110px;}
  textarea{resize:vertical;min-height:72px;width:100%;}
  @media(max-width:1150px){.workspace{grid-template-columns:1fr}.preview-area{position:static;grid-row:1;}.editors{grid-row:2;}}
</style>
