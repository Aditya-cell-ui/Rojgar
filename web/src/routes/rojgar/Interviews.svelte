<script lang="ts">
  import { toastStore } from "../../stores/toast.svelte";
  import { employerInterviews, seekerInterviews } from "../../lib/rojgar/sample";
  import { viewStore } from "../../stores/view.svelte";

  const emp = viewStore.isEmployer;
  let tab = $state<"upcoming" | "waiting" | "done" | "cancelled">("upcoming");
  const rows = emp ? employerInterviews : seekerInterviews;
  const days = $derived.by(() => {
    const shown = rows.filter((r) => (tab === "upcoming" ? true : tab === "waiting" ? r.status === "Waiting for a pick" : false));
    const map = new Map<string, typeof rows>();
    for (const r of shown) map.set(r.day, [...(map.get(r.day) ?? []), r]);
    return [...map.entries()];
  });
  const note = (m: string) => toastStore.show(`${m} (sample data).`, "info");
</script>

<div class="rj-page" data-testid="interviews-page">
  <div class="rj-page-head"><div><h1 class="page-title">Interviews</h1><p class="page-subtitle">{emp ? "As the hiring side, you can reschedule, cancel or mark an interview done." : "You can confirm a time or cancel. Employers can reschedule."}</p></div></div>
  <div class="tabs" role="tablist">
    <button type="button" class="tab" class:active={tab === "upcoming"} role="tab" aria-selected={tab === "upcoming"} onclick={() => (tab = "upcoming")} data-testid="interviews-tab-upcoming">Upcoming <span class="badge">4</span></button>
    <button type="button" class="tab" class:active={tab === "waiting"} role="tab" aria-selected={tab === "waiting"} onclick={() => (tab = "waiting")} data-testid="interviews-tab-waiting">Waiting for a pick <span class="badge">1</span></button>
    <button type="button" class="tab" class:active={tab === "done"} role="tab" aria-selected={tab === "done"} onclick={() => (tab = "done")} data-testid="interviews-tab-done">Done <span class="badge">6</span></button>
    <button type="button" class="tab" class:active={tab === "cancelled"} role="tab" aria-selected={tab === "cancelled"} onclick={() => (tab = "cancelled")} data-testid="interviews-tab-cancelled">Cancelled <span class="badge">1</span></button>
  </div>

  <div style="max-width:900px">
    {#each days as [day, list]}
      <div class="rj-day">{day}</div>
      {#each list as r}
        <section class="card" style="margin-bottom:var(--space-sm)" data-testid="interviews-row-{r.initials}">
          <div class="rj-item" style="padding:0;border:0">
            <div class="rj-time">{r.time}</div>
            <div class="rj-avatar" class:green={r.status === "Confirmed"}>{r.initials}</div>
            <div class="grow"><b>{r.who}</b><div class="rj-small rj-muted">{r.job} · {r.how}</div></div>
            <span class="badge" class:badge-success={r.status === "Confirmed"} class:badge-warning={r.status !== "Confirmed"}>{r.status}</span>
            {#if emp}
              <a class="btn btn-secondary btn-sm" href="#/candidate/{r.personId ?? 'p1'}">Open</a>
              {#if r.status === "Confirmed"}<button type="button" class="btn btn-ghost btn-sm" onclick={() => note("Reschedule opened")} data-testid="interviews-reschedule-{r.initials}">Reschedule</button><button type="button" class="btn btn-ghost btn-sm" onclick={() => note("Marked done")} data-testid="interviews-done-{r.initials}">Mark done</button>{:else}<button type="button" class="btn btn-ghost btn-sm" onclick={() => note("Cancelled")} data-testid="interviews-cancel-{r.initials}">Cancel</button>{/if}
            {:else}
              {#if r.status === "Waiting for a pick"}<a class="btn btn-primary btn-sm" href="#/applications" data-testid="interviews-pick-{r.initials}">Pick a time</a>{:else}<a class="btn btn-secondary btn-sm" href="#/applications">Open</a><button type="button" class="btn btn-ghost btn-sm" onclick={() => note("Cancelled")} data-testid="interviews-cancel-{r.initials}">Cancel</button>{/if}
            {/if}
          </div>
        </section>
      {/each}
    {:else}
      <div class="card empty-state"><p>Nothing here.</p></div>
    {/each}
    <p class="rj-sample-note" style="margin-top:var(--space-md)">Sample data. Real interviews arrive in a later step.</p>
  </div>
</div>
