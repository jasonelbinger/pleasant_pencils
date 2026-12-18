<script lang="ts">
  import { onMount } from 'svelte';
  import { champsFields, remainingTime, timerText, type Board } from '#lib/classroomDisplay.ts';
  let { board, projected = false }: { board: Board; projected?: boolean } = $props();
  let now = $state(Date.now());
  onMount(() => {
    const timer = setInterval(() => now = Date.now(), 250);
    return () => clearInterval(timer);
  });
  const remaining = $derived(remainingTime(board.timer, now));
  const running = $derived(board.timer.deadline !== null && remaining > 0);
  const done = $derived(remaining === 0);
  const progress = $derived(remaining / board.timer.duration * 100);
  const date = $derived(new Date(now).toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric'}));
  const hasChamps = $derived(champsFields.some(([key]) => board.champs[key].trim()));
</script>

<div class="board" class:projected>
  <header class="board-head">
    <div><p class="date">{date}</p><h1>{board.label || 'Classroom'}</h1></div>
    {#if board.noise !== 'Not specified'}
      <div class="noise"><span>Expected voice level</span><strong>{board.noise}</strong></div>
    {/if}
  </header>
  <div class="board-grid">
    <section class="lesson">
      {#if board.objectives.trim()}<div class="tile objective"><h2>Learning objectives</h2><p>{board.objectives}</p></div>{/if}
      {#if board.agenda.trim()}<div class="tile agenda"><h2>Today's agenda</h2><p>{board.agenda}</p></div>{/if}
      {#if !board.objectives.trim() && !board.agenda.trim()}<div class="tile welcome"><h2>Welcome to class</h2><p>Get ready to learn.</p></div>{/if}
    </section>
    <section class="timer-tile" class:done aria-label="Countdown timer">
      <span class="timer-label">{done ? "Time's up!" : running ? 'Time remaining' : remaining === board.timer.duration ? 'Classroom timer' : 'Timer paused'}</span>
      <strong class="digits" role="timer" aria-live="off">{timerText(board.timer,now)}</strong>
      <div class="track" aria-hidden="true"><div style:width={progress+'%'}></div></div>
      {#if done}<p role="status">Time to wrap up.</p>{/if}
    </section>
  </div>
  {#if hasChamps}
    <section class="champs"><h2>CHAMPS expectations</h2>
      <div class="expectations">
        {#each champsFields as [key,label] (key)}
          {#if board.champs[key].trim()}<div class="expectation"><span class="initial">{label[0]}</span><div><h3>{label}</h3><p>{board.champs[key]}</p></div></div>{/if}
        {/each}
      </div>
    </section>
  {/if}
</div>

<style>
  .board{background:#142c28;color:#fff;border-radius:14px;padding:clamp(16px,3vw,36px);display:grid;gap:18px;font-family:var(--sans);min-width:0;container-type:inline-size;}
  .board-head{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;}
  .date{color:#b4d8ca;font-size:clamp(12px,1.3vw,18px);font-weight:700;}
  h1{font-size:clamp(24px,3.2vw,54px);overflow-wrap:anywhere;}
  .noise{background:#e5f0c5;color:#20372b;padding:10px 16px;border-radius:10px;display:grid;gap:2px;}
  .noise span{font-size:12px;font-weight:700;}.noise strong{font-size:clamp(16px,2vw,27px);}
  .board-grid{display:grid;grid-template-columns:minmax(0,1.45fr) minmax(0,1fr);gap:16px;align-items:stretch;}
  .lesson{display:grid;gap:14px;}
  .tile{background:#f7f7ed;color:#19362e;border-radius:12px;padding:clamp(12px,2vw,24px);min-width:0;}
  .tile h2,.champs h2{font-size:clamp(15px,1.6vw,25px);margin-bottom:10px;}
  .tile p{white-space:pre-wrap;overflow-wrap:anywhere;font-size:clamp(15px,1.7vw,29px);line-height:1.4;}
  .timer-tile{background:#25453e;border:1px solid #46665d;border-radius:12px;padding:clamp(12px,2vw,24px);display:flex;flex-direction:column;justify-content:center;gap:14px;min-width:0;}
  .timer-label{font-size:clamp(14px,1.6vw,24px);color:#d1ebdf;font-weight:700;}
  .digits{font-size:clamp(34px,6vw,100px);line-height:1;font-variant-numeric:tabular-nums;letter-spacing:-.06em;white-space:nowrap;}
  .track{height:10px;background:#385b50;border-radius:9px;overflow:hidden;}.track div{background:#a8dfb4;height:100%;border-radius:9px;}
  .done{background:#725019;border-color:#c7a259;}.done .timer-label{color:#fff4c4;}.done .track{background:#937240;}
  .champs{display:grid;gap:8px;}.champs h2{margin:0;color:#e5f2eb;}
  .expectations{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;}
  .expectation{background:#24443b;border:1px solid #46665d;border-radius:10px;padding:12px;display:flex;gap:10px;min-width:0;}
  .initial{background:#d9e9bb;color:#233e32;font-size:clamp(14px,1.6vw,24px);font-weight:800;display:grid;place-items:center;flex:none;width:32px;height:32px;border-radius:7px;}
  .expectation h3{font-size:clamp(13px,1.3vw,21px);margin-bottom:4px;}.expectation p{font-size:clamp(12px,1.3vw,20px);color:#e6f3e9;white-space:pre-wrap;overflow-wrap:anywhere;}
  .projected{border-radius:0;min-height:calc(100dvh - 62px);align-content:start;gap:clamp(18px,3vw,36px);}
  .projected .board-grid{min-height:35vh;}
  .projected .digits{font-size:clamp(44px,10vw,150px);}
  .projected .expectation{padding:clamp(14px,2vw,26px);}
  @container (max-width:600px){.board-grid{grid-template-columns:1fr}.expectations{grid-template-columns:repeat(2,minmax(0,1fr))}.board-grid{min-height:0;}.digits{font-size:clamp(36px,15cqw,70px);}}
  @container (max-width:360px){.expectations{grid-template-columns:1fr}}
</style>
