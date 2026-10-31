<script lang="ts">
  import { push } from "svelte-spa-router";
  import { toastStore } from "../../stores/toast.svelte";
  import { jobById, myApplications, slotsOffered } from "../../lib/rojgar/sample";

  type Filter = "All" | "Applied" | "Viewed by employer" | "Shortlisted" | "Interview invite" | "Not selected";
  let filter = $state<Filter>("All");
  let pick = $state(0);
  let apps = $state(myApplications.map((a) => ({ ...a })));
  const tabs: Filter[] = ["All", "Applied", "Viewed by employer", "Shortlisted", "Interview invite", "Not selected"];
  const count = (f: Filter) => (f === "All" ? apps.length : apps.filter((a) => a.status === f).length);
  const shown = $derived(filter === "All" ? apps : apps.filter((a) => a.status === filter));
  const tone = (s: string) => (s === "Interview invite" || s === "Shortlisted" ? "badge-success" : s === "Viewed by employer" ? "badge-warning" : s === "Not selected" ? "badge-danger" : "");

  function confirm() {
    toastStore.show(`Interview confirmed for ${slotsOffered[pick]} (sample data).`, "success");
    push("/interviews");
  }
  function withdraw(jobId: string) {
    apps = apps.filter((a) => a.jobId !== jobId);
    toastStore.show("Application withdrawn (sample data).", "info");
  }
</script>

<div class="rj-page" data-testid="applications-page">
  <div class="rj-page-head"><div><h1 class="page-title">My applications</h1><p class="page-subtitle">{apps.length} applications. 1 interview to confirm.</p></div></div>
  <div class="tabs" role="tablist">
    {#each tabs as t}<button type="button" class="tab" class:active={filter === t} role="tab" aria-selected={filter === t} onclick={() => (filter = t)} data-testid="applications-tab-{t.toLowerCase().replaceAll(' ', '-')}">{t} <span class="badge">{count(t)}</span></button>{/each}
  </div>

  <div class="rj-col" style="max-width:860px">
    {#each shown as a (a.jobId)}
      {@const j = jobById(a.jobId)}
      <section class="card" style={a.status === "Interview invite" ? "border-color:var(--color-highlight)" : a.status === "Not selected" ? "opacity:0.8" : ""} data-testid="applications-row-{j.id}">
        <div class="rj-job-card">
          <div class="rj-logo" class:green={j.logoTone === "green"}>{j.logo}</div>
          <div class="grow">
            <div class="rj-between"><h3 class="rj-heading" style="margin:0;font-size:var(--text-lg)">{j.title}</h3><span class="badge {tone(a.status)}">{a.status}</span></div>
            <div class="rj-small rj-muted">{j.business} · {j.area} · {a.when}</div>
            {#if a.status !== "Interview invite" && a.status !== "Not selected"}
              <div class="rj-gap-sm" style="margin-top:var(--space-sm)">
                <a class="btn btn-secondary btn-sm" href="#/job/{j.id}">View job</a>
                <a class="btn btn-ghost btn-sm" href="#/messages">Message</a>
                <button type="button" class="btn btn-ghost btn-sm" onclick={() => withdraw(j.id)} data-testid="applications-withdraw-{j.id}">Withdraw</button>
              </div>
            {/if}
          </div>
        </div>
        {#if a.status === "Interview invite"}
          <div class="card rj-callout" style="margin-top:var(--space-md)" data-testid="applications-slot-picker">
            <b>Priya invited you to an interview. Pick a time.</b>
            <p class="rj-small rj-muted" style="margin:var(--space-xs) 0 var(--space-md)">In person · Shop, B-14 Malviya Nagar · 30 minutes</p>
            {#each slotsOffered as s, i}
              <button type="button" class="rj-slot" class:on={pick === i} aria-pressed={pick === i} onclick={() => (pick = i)} data-testid="applications-slot-{i}">{s}{#if pick === i}<span class="badge badge-success" style="margin-left:auto">Your pick</span>{/if}</button>
            {/each}
            <div class="rj-gap-sm"><button type="button" class="btn btn-primary btn-sm" onclick={confirm} data-testid="applications-confirm-slot">Confirm this time</button><a class="btn btn-secondary btn-sm" href="#/messages" data-testid="applications-other-times">Ask for other times</a></div>
          </div>
        {/if}
      </section>
    {:else}
      <div class="card empty-state"><p>Nothing here.</p></div>
    {/each}
    <p class="rj-sample-note">Sample data. Real applications arrive in a later step.</p>
  </div>
</div>
