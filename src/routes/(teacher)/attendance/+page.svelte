<script lang="ts">
  import { account, findClass } from '#lib/account.svelte.ts';
  import AttendanceToday from '#lib/AttendanceToday.svelte';
  import AttendanceOptions from '#lib/AttendanceOptions.svelte';
  import { attendanceToCsv, today } from '#lib/attendance.ts';
  import { download } from '#lib/csv.ts';
  import Icon from '#lib/Icon.svelte';
  let selected = $state('');
  const classId = $derived(selected || account.activeClass?.id || account.classes[0]?.id || '');
  const cls = $derived(findClass(classId));
  const marks = $derived(account.attendance.filter(mark => mark.day === today() && mark.classId === classId));
  function exportToday() {
    download('PackTrack attendance ' + today() + '.csv', attendanceToCsv(marks, id => findClass(id)?.name ?? 'Deleted class'), 'text/csv');
  }
</script>
<svelte:head><title>Attendance · PackTrack</title></svelte:head>
<div class="page">
  <header class="page-head">
    <div><p class="eyebrow">Classroom tools</p><h1>Attendance</h1><p class="muted">Take attendance, correct arrivals and review absences by class. This is your own log, not official school attendance.</p></div>
  </header>
  {#if account.classes.length}
    <section class="card">
      <div class="controls">
        <label class="field">Class<select value={selected} onchange={event => selected = event.currentTarget.value}>
          <option value="">Follow active class</option>
          {#each account.classes as c (c.id)}<option value={c.id}>{c.name}</option>{/each}
        </select></label>
        {#if cls}<div><p class="muted small">Viewing</p><strong>{cls.name}</strong></div>{/if}
      </div>
      {#if cls}
        <div class="controls">
          <a class="btn" href={'/seating?mode=attendance&class=' + encodeURIComponent(cls.id)}><Icon name="users" size={16} />Attendance on seating chart</a>
          <a class="btn" href={'/history?class=' + encodeURIComponent(cls.id) + '#attendance-history-title'}><Icon name="history" size={16} />Attendance history</a>
          <button class="btn" onclick={exportToday} disabled={!marks.length}><Icon name="download" size={16} />Download today's CSV</button>
        </div>
      {/if}
    </section>
    {#if cls && account.attendanceRules}<AttendanceToday {cls} />{/if}
    {#if !account.attendanceRules}<p class="notice-bar">Turn on attendance below to record arrivals and absences from your roster and kiosk.</p>{/if}
  {:else}
    <section class="card"><h2>Add a class to get started</h2><p class="muted">Attendance uses your existing class roster.</p><div><a class="btn btn-primary" href="/classes/new">New class</a></div></section>
  {/if}
  <AttendanceOptions />
</div>
<style>
  .controls {display:flex; align-items:end; gap:12px; flex-wrap:wrap;}
  .field {min-width:180px;}
</style>