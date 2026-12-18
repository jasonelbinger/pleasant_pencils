<script lang="ts">
  // Modified for PackTrack in 2026; derived from Happy Hallways (Apache-2.0).

  import SettingsTabs from '#lib/SettingsTabs.svelte';
</script>
<svelte:head><title>Privacy · PackTrack</title><meta name="description" content="How PackTrack handles classroom records and connected devices." /></svelte:head>

<div class="page site-prose">
  <SettingsTabs />
  <header>
    <p class="eyebrow">Privacy</p>
    <h1>Privacy</h1>
    <p class="muted">What we collect, what we don't, and why.</p>
  </header>

  <section class="card">
    <h2>Your class stays on your computer</h2>
    <p>
      PackTrack has no accounts and no sign-in. Your classes, students and passes are stored by your browser on your own
      computer. Optional connected devices receive relevant classroom data. A backup is a file you download yourself; it is not automatically encrypted.
    </p>
    <p>
      Your students' full names are kept on your computer, so you can tell them apart and see the same student across your
      classes. The hall pass kiosk uses shortened names. Some other tools may show the roster names entered by the teacher. Your backup may hold full names and other classroom records, so keep it somewhere only you can open.
    </p>
    <p>
      If you take attendance, PackTrack also keeps when each student arrived, and whether they were tardy or
      absent, in your browser. It's your own log for your class, not your school's official attendance, which stays
      in your school's own system.
    </p>
    <p>
      If you turn on PINs for a class, each student also has a short PIN to type at the kiosk, or to set up their own
      device for passes. PackTrack makes these up, or you can choose them. Never use real student ID
      numbers.
    </p>
  </section>

  <section class="card">
    <h2>The kiosk by your door</h2>
    <p>
      A paired kiosk talks directly to your computer over an encrypted connection. To find each other, the two devices
      are introduced by a small matchmaking server run by teacher.dev. The service helps establish the connection; classroom messages travel over WebRTC.
    </p>
    <p>
      Some school networks block devices from talking directly. Then encrypted connection traffic may be carried by a configured relay service. Google's public connection service helps each device learn its own network address; it sees no class data.
    </p>
    <p>
      Your computer decides who may leave; the kiosk asks it every time. The kiosk keeps a copy of your students' short
      names (and their PINs, if you use them), and, if it loses touch with your computer, the times students signed back
      in until it can hand them over. It never shows anyone's PIN on screen.
    </p>
  </section>

  <section class="card">
    <h2>Students' own devices</h2>
    <p>
      If you turn on student devices, students who have the class code can see, on their own device, whether passes are open and how
      many students are out or waiting at each place. Depending on the classroom settings and whether a device has been set up, it may also show shortened names. Their
      device connects straight to your computer, the same way the kiosk does.
    </p>
    <p>
      A student can set up their own device by typing their first name and PIN once. Their device then keeps
      only a random code that means nothing anywhere else, shows them only their own status, and can sign them out and
      back in, line up or ask you, during their class. Your computer checks everything it does. You can stop any device
      acting as a student at any time.
    </p>
    <p>
      Each class has its own code, shown on your kiosk and your screen, and it works only while that class is on.
      You can turn student devices off at any time, or give a class a new code straight away.
      A device that hasn't been set up with a first name and PIN is never sent anyone's name, only how many are out and
      waiting. A set-up device also gets who's out and who's in line, unless you turn that off for the class. No device
      is ever sent how long anyone else has been out, any PIN, or anything you've set for a
      student.
    </p>
  </section>

  <section class="card" aria-labelledby="where-title">
    <h2 id="where-title">Where your students' information is</h2>
    <p>
      <strong>Stored in your browser.</strong> Classroom records live in your browser; connected devices and backup files can contain copies of relevant data.
    </p>
    <p>
      Students' devices talk only to your computer. A student's device keeps one random code that means nothing anywhere
      else. The configured matchmaking and relay services may process connection metadata.
    </p>
  </section>

  <section class="card">
    <h2>No tracking</h2>
    <p>
      PackTrack uses browser storage for classroom records. The inherited app includes Cloudflare Web Analytics integration when configured. Fonts load from Google Fonts, which receives browser requests. Hosting and connection providers may receive technical request information.
    </p>
    <p>
      Use only your school's approved data handling procedures. This summary is not a certification of compliance with student privacy laws.
    </p>
  </section>
</div>

<style>
  .site-prose {
    max-width: 760px;
  }

  .site-prose header {
    display: grid;
    gap: 6px;
  }

  .card p {
    font-size: 15px;
    line-height: 1.6;
  }

  .card a {
    font-weight: 700;
    text-underline-offset: 4px;
  }
</style>
