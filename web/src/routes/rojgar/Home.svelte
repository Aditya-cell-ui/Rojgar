<!-- "/" shows the start page for the account type: Hiring home, Find jobs or Admin. -->
<script lang="ts">
  import { viewStore } from "../../stores/view.svelte";
  import HiringHome from "./HiringHome.svelte";
  import FindJobs from "./FindJobs.svelte";
  import Admin from "./Admin.svelte";
</script>

{#if viewStore.isSeeker}
  <FindJobs />
{:else if viewStore.isAdmin}
  <Admin />
{:else}
  <HiringHome />
{/if}
