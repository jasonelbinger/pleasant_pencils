<script lang="ts">
  import { account, setAttendance } from '#lib/account.svelte.ts';
  import { defaultAttendance } from '#lib/attendance.ts';
  const attendance = $derived(account.attendanceRules);

  /** A minutes box: a whole number, at least `least`; anything else puts the saved value back. */
  function setMinutes(key: 'graceMinutes' | 'absentAfterMinutes', event: Event) {
    const rules = account.attendanceRules;
    if (!rules) return;
    const input = event.currentTarget as HTMLInputElement;
    const value = Number(input.value);
    const least = key === 'absentAfterMinutes' ? 1 : 0;
    if (input.value === '' || !Number.isFinite(value) || value < least) {
      input.value = String(rules[key]);
      return;
    }
    setAttendance({ ...rules, [key]: Math.round(value) });
  }
</script>
  <section class="card" aria-labelledby="attendance-options-title">
    <div class="option-row">
      <div>
        <h2 id="attendance-options-title">Attendance settings</h2>
        <p class="muted small">
          Students tap their name at the kiosk when they arrive. Arriving after the period starts on your schedule is
          tardy; not arriving at all is absent, and absent students are hidden from the kiosk. This is your own log, not
          your school's official attendance.
        </p>
      </div>
      <label class="switch">
        <input
          type="checkbox"
          role="switch"
          aria-label="Take attendance"
          checked={!!attendance}
          onchange={(event) => setAttendance(event.currentTarget.checked ? { ...defaultAttendance } : null)}
        />
        <span aria-hidden="true"></span>
      </label>
    </div>
    {#if attendance}
      <div class="option-row">
        <label class="field">
          Minutes after the period starts before an arrival is tardy
          <input type="number" min="0" style="max-width:120px" value={attendance.graceMinutes} onchange={(event) => setMinutes('graceMinutes', event)} />
        </label>
        <label class="field">
          Minutes after class starts before a student who hasn't arrived is absent
          <input
            type="number"
            min="1"
            style="max-width:120px"
            value={attendance.absentAfterMinutes}
            onchange={(event) => setMinutes('absentAfterMinutes', event)}
          />
        </label>
      </div>
    {/if}
  </section>


<style>
  .option-row {display:flex;align-items:center;justify-content:space-between;gap:24px;flex-wrap:wrap;}
  .option-row + .option-row {padding-top:16px;border-top:1px solid var(--border);}
  .option-row p {max-width:60ch;margin-top:3px;}
</style>