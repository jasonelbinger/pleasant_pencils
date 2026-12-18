<script lang="ts">
  import WelcomeHeader from '#lib/welcome/WelcomeHeader.svelte';
</script>
<svelte:head><title>Credits &amp; licenses · PackTrack</title><meta name="description" content="Open-source credits and licensing information for PackTrack." /></svelte:head>
<WelcomeHeader><a href="/">Open PackTrack</a><a href="/about">About</a></WelcomeHeader>
<main class="page legal">
  <header><h1>Credits &amp; licenses</h1><p class="muted">PackTrack is an independent classroom tool from AccomTrack.</p></header>
  <section class="card">
    <h2>Happy Hallways</h2>
    <p>PackTrack is based on the open-source <a href="https://github.com/teacherdotdev/happy-hallways" target="_blank" rel="noopener noreferrer">Happy Hallways project</a>.</p>
    <p>Copyright 2026 Collins Wyatt, Elliot Roe, and Duncan Johnson. Licensed under the Apache License, Version 2.0.</p>
    <p>Modified for PackTrack, including additional classroom management and teacher tools.</p>
    <p><a href="/LICENSE.txt">Read the original Apache 2.0 license</a> · <a href="/NOTICE.txt">Read attribution notices</a></p>
  </section>
  <section class="card">
    <h2>Other open-source components</h2>
    <p>PackTrack uses third-party libraries, including PeerJS, QR Code Generator, Svelte and Lucide icons. Their licenses and notices are preserved in the build's <a href="/third-party-notices.txt">third-party notices</a>.</p>
    <p>The Nunito Sans font is provided through Google Fonts under the <a href="https://github.com/google/fonts/blob/main/ofl/nunitosans/OFL.txt" target="_blank" rel="noopener noreferrer">SIL Open Font License</a>.</p>
  </section>
  <section class="card"><h2>Independent branding</h2><p>PackTrack is not affiliated with or endorsed by the original authors or any school or district. School logos uploaded by teachers require appropriate permission.</p></section>
</main>
<style>.legal{max-width:760px;margin:0 auto;padding:24px 20px 48px}.card p{line-height:1.6}.card a{text-decoration:underline;text-underline-offset:3px}</style>
