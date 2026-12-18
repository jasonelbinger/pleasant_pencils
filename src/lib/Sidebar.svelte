<script lang="ts">
  import { page } from '$app/state';
  import { account } from './account.svelte';
  import HelpButton from './HelpButton.svelte';
  import Icon from './Icon.svelte';
  import SidebarClasses from './SidebarClasses.svelte';
  import StatusWidget from './StatusWidget.svelte';

  /**
   * The status box first, then Home, the classes, what the teacher sets up and
   * the devices that run the door, then History and Settings, each group under
   * its own label. What's happening right
   * now lives on Home.
   */
  let classesOpen = $state(true);

  const path = $derived(page.url.pathname);
  /** Settings' tabs: the teacher's data, the guides, about and privacy. */
  const settingsTab = $derived(['/settings', '/settings/guides', '/about', '/privacy'].includes(path));
</script>

<aside class="sidebar">
  <a class="brand" href="/"><img src="/wolf-lake.webp" alt="Wolf Lake Middle School" width="44" height="44" style="object-fit:contain"/>PackTrack</a>

  {#if account.classes.length}<StatusWidget />{/if}

  <nav class="nav" aria-label="Main">
    <a class="nav-link" class:active={path === '/'} href="/"><Icon name="home" />Home</a>

    <a class="nav-link" class:active={path === '/attendance'} href="/attendance"><Icon name="clipboard-list" />Attendance</a>

    <button class="nav-toggle" aria-expanded={classesOpen} onclick={() => (classesOpen = !classesOpen)}>
      <Icon name="users" />Classes
      <span class="chevron"><Icon name="chevron-down" size={16} /></span>
    </button>
    {#if classesOpen}
      <div class="nav-sub">
        <SidebarClasses />
        <a class="nav-link add" class:active={path === '/classes/new'} href="/classes/new">
          <Icon name="plus" size={15} />New class
        </a>
      </div>
    {/if}

    <p class="nav-label">Setup</p>
    <a class="nav-link" class:active={path === '/teacher-profile'} href="/teacher-profile"><Icon name="user-round" />Teacher Profile</a>
    <a class="nav-link" class:active={path === '/roster'} href="/roster">
      <Icon name="contact" />Roster
    </a>
    <a class="nav-link" class:active={path === '/destinations'} href="/destinations">
      <Icon name="map-pin" />Destinations
    </a>
    <a class="nav-link" class:active={path.startsWith('/schedule')} href="/schedule">
      <Icon name="calendar" />Schedule
    </a>
    <a class="nav-link" class:active={path === '/pass-options'} href="/pass-options">
      <Icon name="clock" />Pass Options
    </a>

    <p class="nav-label">Devices</p>
    <a class="nav-link" class:active={path === '/kiosk'} href="/kiosk">
      <Icon name="kiosk" />Kiosk
    </a>
    <a class="nav-link" class:active={path === '/student-link'} href="/student-link">
      <Icon name="smartphone" />Student devices
    </a>

    <p class="nav-label">Classroom tools</p>
    <a class="nav-link" class:active={path === '/classroom-display'} href="/classroom-display"><Icon name="monitor" />Classroom Display</a>
    <a class="nav-link" class:active={path === '/seating'} href="/seating"><Icon name="users" />Seating Charts</a>
    <a class="nav-link" class:active={path === '/participation'} href="/participation"><Icon name="hand" />Participation &amp; Picker</a>
    <a class="nav-link" class:active={path === '/pencils'} href="/pencils"><Icon name="pencil" />Pencil Station</a>
    <a class="nav-link" class:active={path === '/inventory'} href="/inventory"><Icon name="briefcase" />Classroom Inventory</a>
    <a class="nav-link" class:active={path === '/help-queue'} href="/help-queue"><Icon name="hand" />Student Help Queue</a>
    <a class="nav-link" class:active={path === '/assignments'} href="/assignments"><Icon name="clipboard-list" />Assignment Tracker</a>
    <a class="nav-link" class:active={path === '/behavior'} href="/behavior"><Icon name="clipboard-list" />Behavior Tracker</a>
    <a class="nav-link" class:active={path === '/substitute'} href="/substitute"><Icon name="clipboard-list" />Substitute Teacher</a>
    <a class="nav-link" class:active={path === '/history'} href="/history"><Icon name="history" />History</a>
    <a class="nav-link" class:active={settingsTab} href="/settings"><Icon name="settings" />Settings</a>

  </nav>

  <div class="sidebar-foot">
    <a class="credit" href="https://teacher.dev" target="_blank" rel="noopener noreferrer">
      <img src="/edtechathon-logo.svg" alt="" width="20" height="20" />Based on Happy Hallways
    </a>
    <HelpButton />
  </div>
</aside>
