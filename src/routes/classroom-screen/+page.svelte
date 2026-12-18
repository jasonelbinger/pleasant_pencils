<script lang="ts">
  import { onMount } from 'svelte';
  import { page } from '$app/state';
  import { getBoard, readDisplay, newBoard, displayKey } from '#lib/classroomDisplay.ts';
  import ClassroomBoard from '#lib/ClassroomBoard.svelte';
  import Icon from '#lib/Icon.svelte';
  let board = $state(newBoard());
  let error = $state('');
  let fullscreen = $state(false);
  let canFullscreen = $state(false);
  const id = $derived(page.url.searchParams.get('class') ?? '__general__');
  function refresh() {
    try { board=getBoard(readDisplay(),id);error=''; }
    catch(e) { error='Classroom board could not be loaded. Return to the teacher window.'; }
  }
  onMount(() => {
    refresh();
    canFullscreen = document.fullscreenEnabled;
    const listen = (event: StorageEvent) => { if(event.key===displayKey||event.key===null)refresh(); };
    const changed = () => fullscreen=!!document.fullscreenElement;
    window.addEventListener('storage',listen);
    window.addEventListener(displayKey,refresh);
    document.addEventListener('fullscreenchange',changed);
    return ()=>{window.removeEventListener('storage',listen);window.removeEventListener(displayKey,refresh);document.removeEventListener('fullscreenchange',changed);};
  });
  async function toggleFullscreen(){
    try { if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen(); }
    catch { error='Full screen is unavailable in this browser. Try the browser’s full-screen command.'; }
  }
</script>
<svelte:head><title>Classroom Screen · PackTrack</title></svelte:head>
<div class="screen">
  <div class="screen-bar"><strong>PackTrack</strong>{#if canFullscreen}<button class="screen-button" onclick={toggleFullscreen}><Icon name="maximize" size={16}/>{fullscreen?'Exit full screen':'Full screen'}</button>{/if}</div>
  {#if error}<p class="screen-error" role="alert">{error}</p>{/if}
  <ClassroomBoard {board} projected={true}/>
</div>
<style>
  .screen{min-height:100dvh;background:#142c28;color:#fff;}
  .screen-bar{display:flex;justify-content:space-between;align-items:center;padding:12px 24px;border-bottom:1px solid #46665d;min-height:62px;color:#b4d8ca;}
  .screen-button{display:flex;align-items:center;gap:8px;color:#fff;background:#25453e;border:1px solid #46665d;border-radius:8px;padding:8px 12px;cursor:pointer;}
  .screen-error{padding:10px 24px;background:#725019;color:#fff;}
</style>
