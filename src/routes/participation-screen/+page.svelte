<script lang="ts">
 import {onMount} from 'svelte';
 import {emptyScreen,readScreen,pickerScreenKey} from '#lib/participation.ts';
 import PickerVisual from '#lib/PickerVisual.svelte';
 import Icon from '#lib/Icon.svelte';
 let screen=$state(emptyScreen()),fullscreen=$state(false),supported=$state(false);
 function refresh(){screen=readScreen();}
 onMount(()=>{
   refresh();supported=document.fullscreenEnabled;
   const listener=(e:StorageEvent)=>{if(e.key===pickerScreenKey||e.key===null)refresh();};
   const changed=()=>fullscreen=!!document.fullscreenElement;
   window.addEventListener('storage',listener);window.addEventListener(pickerScreenKey,refresh);document.addEventListener('fullscreenchange',changed);
   return()=>{window.removeEventListener('storage',listener);window.removeEventListener(pickerScreenKey,refresh);document.removeEventListener('fullscreenchange',changed);};
 });
 async function toggle(){try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch{alert('Use your browser’s full-screen command.');}}
</script>
<svelte:head><title>Student Picker · PackTrack</title></svelte:head>
<div class="projector">
 <header><div><p>PackTrack · Student picker</p><h1>{screen.className}</h1></div>{#if supported}<button class="btn" onclick={toggle}><Icon name="maximize" size={16}/>{fullscreen?'Exit full screen':'Full screen'}</button>{/if}</header>
 <PickerVisual {screen} projected={true}/>
</div>
<style>
 .projector{min-height:100dvh;background:#f0f4ed;color:#19372f;padding:clamp(12px,3vw,32px);display:grid;align-content:start;gap:12px;}
 header{display:flex;align-items:center;justify-content:space-between;gap:12px;}header p{font-weight:700;color:#526b5f;}h1{font-size:clamp(24px,3vw,44px);}
</style>
