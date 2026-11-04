<script lang="ts">
  import { alerts as sampleAlerts, jobById, payLabel, savedJobIds } from "../../lib/rojgar/sample";

  let tab = $state<"saved" | "alerts">("saved");
  let saved = $state<string[]>([...savedJobIds]);
  let alerts = $state(sampleAlerts.map((a) => ({ ...a })));
  const freqs = ["Daily", "Weekly", "Paused"];
</script>

<div class="rj-page" data-testid="saved-page">
  <div class="rj-page-head"><div><h1 class="page-title">Saved jobs and alerts</h1><p class="page-subtitle">Keep jobs for later. Get an email when a new job fits.</p></div></div>
  <div class="tabs" role="tablist">
    <button type="button" class="tab" class:active={tab === "saved"} role="tab" aria-selected={tab === "saved"} onclick={() => (tab = "saved")} data-testid="saved-tab-saved">Saved jobs <span class="badge">{saved.length}</span></button>
    <button type="button" class="tab" class:active={tab === "alerts"} role="tab" aria-selected={tab === "alerts"} onclick={() => (tab = "alerts")} data-testid="saved-tab-alerts">Job alerts <span class="badge">{alerts.length}</span></button>
  </div>

  {#if tab === "saved"}
    <div class="rj-col" style="max-width:860px">
      {#each saved as id (id)}
        {@const j = jobById(id)}
        <div class="card rj-job-card" data-testid="saved-job-{j.id}">
          <div class="rj-logo" class:green={j.logoTone === "green"}>{j.logo}</div>
          <div class="grow">
            <div class="rj-gap-sm"><h3 class="rj-heading" style="margin:0;font-size:var(--text-lg)">{j.title}</h3>{#if j.type === "Walk-in" && j.walkIn}<span class="badge badge-warning">Walk-in {j.walkIn.date.slice(0, 5)}</span>{/if}</div>
            <div class="rj-small rj-muted">{j.business} · {j.area}</div>
            <div class="rj-meta"><span class="rj-pay">{payLabel(j)}</span><span>{j.type}</span>{#if j.walkIn}<span>Venue: {j.walkIn.venue}</span>{/if}</div>
          </div>
          <div class="rj-gap-sm"><a class="btn btn-primary btn-sm" href="#/job/{j.id}" data-testid="saved-apply-{j.id}">{j.type === "Walk-in" ? "View" : "Apply"}</a><button type="button" class="btn btn-ghost btn-sm" onclick={() => (saved = saved.filter((x) => x !== id))} data-testid="saved-remove-{j.id}">Remove</button></div>
        </div>
      {:else}
        <div class="card empty-state"><p>No saved jobs yet. Tap the bookmark on a job.</p></div>
      {/each}
    </div>
  {:else}
    <div class="rj-col" style="max-width:860px">
      {#each alerts as a, i}
        <div class="card rj-between" data-testid="saved-alert-{i}">
          <div><b>{a.name}</b><div class="rj-small rj-muted">{a.filters}</div></div>
          <div class="rj-gap-sm">
            <select class="select" style="width:auto" aria-label="How often" bind:value={a.freq} data-testid="saved-alert-freq-{i}">{#each freqs as f}<option>{f}</option>{/each}</select>
            <button type="button" class="btn btn-ghost btn-sm" onclick={() => (alerts = alerts.filter((_, n) => n !== i))} data-testid="saved-alert-delete-{i}">Delete</button>
          </div>
        </div>
      {:else}
        <div class="card empty-state"><p>No alerts yet.</p></div>
      {/each}
      <p class="rj-small rj-muted">Make a new alert from Find jobs: search, then press "Create job alert for this search".</p>
    </div>
  {/if}
  <p class="rj-sample-note" style="margin-top:var(--space-md)">Sample data. Saving and alert emails arrive in a later step.</p>
</div>
