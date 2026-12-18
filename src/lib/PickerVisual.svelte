<script lang="ts">
  import {onMount} from 'svelte';
  import type {PickerScreen} from '#lib/participation.ts';
  let {screen,projected=false}:{screen:PickerScreen;projected?:boolean}=$props();
  let now=$state(Date.now());
  onMount(()=>{const t=setInterval(()=>now=Date.now(),100);return()=>clearInterval(t);});
  const spinning=$derived(screen.winner>=0&&now<screen.endsAt);
  const winner=$derived(!spinning&&screen.winner>=0?screen.names[screen.winner]:'');
  const colors=['#176a59','#287e93','#6751a0','#b85d26','#3464a0','#8b405e','#416d36','#ad7823'];
  const gradient=$derived(screen.names.length?'conic-gradient('+screen.names.map((_,i)=>colors[i%colors.length]+' '+(i*360/screen.names.length)+'deg '+((i+1)*360/screen.names.length)+'deg').join(',')+')':'#d5e1d8');
</script>
<div class="visual" class:projected>
  {#if screen.weighted}<p class="mode-note">Weighted selection · wheel segments are illustrative, not actual odds.</p>{:else}<p class="mode-note">Equal chance for each eligible student</p>{/if}
  {#if screen.names.length}
    {#if screen.mode==='spinner'}
      <div class="wheel-wrap">
        <div class="pointer" aria-hidden="true"></div>
        <div class="wheel" style:background={gradient} style:transform={'rotate('+screen.rotation+'deg)'} aria-label="Student spinner">
          {#each screen.names as name,i}
            <div class="wheel-name" style:transform={'rotate('+((i+.5)*360/screen.names.length)+'deg) translateY(-36cqw) rotate(90deg)'}>{screen.names.length>40?name.split(' ')[0]:name}</div>
          {/each}
          <div class="hub"></div>
        </div>
      </div>
    {:else}
      <div class="sticks" class:shuffling={spinning} aria-label="Virtual popsicle sticks">
        {#each screen.names as name,i}<div class="stick" class:chosen={!spinning&&screen.winner===i} style:--tilt={(i%3-1)*2+'deg'}>{name}</div>{/each}
      </div>
    {/if}
    <div class="result" role="status">{#if spinning}Selecting…{:else if winner}<span>Selected student</span><strong>{winner}</strong>{:else}Ready to pick{/if}</div>
  {:else}<div class="result empty">No eligible students in this round.</div>{/if}
</div>
<style>
 .visual{display:grid;gap:14px;justify-items:center;min-width:0;padding:12px;background:#f0f4ed;border-radius:12px;color:#19372f;container-type:inline-size;}
 .mode-note{font-size:12px;text-align:center;color:#465d52;}.wheel-wrap{width:min(100%,390px);aspect-ratio:1;position:relative;container-type:inline-size;margin:12px auto 0;}
 .wheel{width:100%;height:100%;border-radius:50%;position:relative;box-shadow:0 0 0 4px #fff,0 0 0 6px #476358;transition:transform 1.8s cubic-bezier(.12,.63,.15,1);overflow:hidden;}
 .wheel-name{position:absolute;top:50%;left:50%;width:29%;height:1.2em;margin-left:-14.5%;margin-top:-.6em;color:#fff;font-size:clamp(8px,2.4cqw,16px);font-weight:800;text-overflow:ellipsis;overflow:hidden;white-space:nowrap;text-align:center;text-shadow:0 1px 2px #183229;}
 .pointer{position:absolute;z-index:2;left:50%;top:-12px;transform:translateX(-50%);width:0;height:0;border-left:12px solid transparent;border-right:12px solid transparent;border-top:25px solid #253b2d;filter:drop-shadow(0 1px 1px white);}
 .hub{position:absolute;left:44%;top:44%;width:12%;height:12%;border:3px solid #fff;background:#203e34;border-radius:50%;}
 .sticks{display:flex;flex-wrap:wrap;justify-content:center;gap:8px;width:100%;}.stick{padding:12px 14px;border-radius:22px;background:#e8c690;border:1px solid #bd9760;color:#4d3420;font-weight:800;transform:rotate(var(--tilt));min-width:100px;text-align:center;overflow-wrap:anywhere;}
 .stick.chosen{background:#246c50;color:white;border-color:#1c4f3b;box-shadow:0 0 0 3px #a2d5ad;}.shuffling .stick{animation:shake .3s ease-in-out infinite alternate;}
 @keyframes shake{to{transform:translateY(-3px) rotate(calc(var(--tilt) + 4deg));}}
 .result{display:grid;justify-items:center;gap:3px;min-height:60px;text-align:center;font-weight:700;}.result span{color:#526b5f;font-size:13px;}.result strong{font-size:clamp(25px,5cqw,47px);overflow-wrap:anywhere;}
 .projected{background:transparent;width:100%;padding:12px;}.projected .wheel-wrap{width:min(72vh,80vw,650px);}.projected .mode-note{font-size:clamp(14px,1.6vw,20px);}.projected .stick{font-size:clamp(17px,2vw,27px);padding:18px;}.projected .result strong{font-size:clamp(38px,5vw,72px);}
 @media(prefers-reduced-motion:reduce){.wheel{transition:none}.shuffling .stick{animation:none}}
</style>
