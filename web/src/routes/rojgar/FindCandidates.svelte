<script lang="ts">
  import { toastStore } from "../../stores/toast.svelte";
  import { people, savedSearches, folders, jobById } from "../../lib/rojgar/sample";
  import AgentPanel from "../../components/rojgar/AgentPanel.svelte";

  const job = jobById("j1");
  let query = $state("billing, tally");
  let city = $state("Jaipur");
  let groups = $state<{ title: string; opts: { label: string; n: number; on: boolean }[] }[]>([
    { title: "Experience", opts: [{ label: "2 to 4 years", n: 31, on: true }, { label: "0 to 1 year", n: 22, on: false }, { label: "5+ years", n: 14, on: false }] },
    { title: "Job type wanted", opts: [{ label: "Full time", n: 48, on: true }, { label: "Part time", n: 19, on: false }, { label: "Daily wage", n: 7, on: false }] },
    { title: "Expected pay (month)", opts: [{ label: "Under ₹12,000", n: 12, on: false }, { label: "₹12,000 to ₹18,000", n: 39, on: true }, { label: "Over ₹18,000", n: 9, on: false }] },
    { title: "Education", opts: [{ label: "12th pass", n: 18, on: false }, { label: "Graduate", n: 33, on: true }] },
    { title: "Available", opts: [{ label: "Within 2 weeks", n: 26, on: true }, { label: "Any time", n: 46, on: false }] },
  ]);

  const results = people.filter((p) => ["p1", "p3", "p6"].includes(p.id));
  const note = (msg: string) => toastStore.show(`${msg} (sample data, not stored yet).`, "success");
</script>

<div class="rj-page" data-testid="find-candidates-page">
  <div class="rj-page-head">
    <div><h1 class="page-title">Find candidates</h1><p class="page-subtitle">People who let employers find them. Free to search.</p></div>
    <button type="button" class="btn btn-secondary" onclick={() => note("Search saved")} data-testid="find-candidates-save-search">Save this search</button>
  </div>

  <div class="card" style="padding:var(--space-md);margin-bottom:var(--space-lg)">
    <div class="rj-search">
      <input class="input" aria-label="Keywords or skills" bind:value={query} data-testid="find-candidates-input-query" />
      <input class="input" style="max-width:200px" aria-label="City" bind:value={city} data-testid="find-candidates-input-city" />
      <select class="select" style="max-width:280px" aria-label="Match against" data-testid="find-candidates-select-job"><option>Match against: {job.title}</option></select>
      <button type="button" class="btn btn-primary" data-testid="find-candidates-search">Search</button>
    </div>
  </div>

  <div class="rj-grid-3">
    <aside class="card rj-filters" data-testid="find-candidates-filters">
      {#each groups as g, gi}
        <div>
          <div class="rj-filter-title">{g.title}</div>
          {#each g.opts as o, oi}
            <button type="button" class="rj-check" class:on={o.on} aria-pressed={o.on} onclick={() => (groups[gi].opts[oi].on = !o.on)} data-testid="find-candidates-filter-{gi}-{oi}">{o.label}<small>{o.n}</small></button>
          {/each}
        </div>
      {/each}
    </aside>

    <div class="rj-col">
      <p class="rj-small rj-muted">34 people found</p>
      {#each results as p}
        <div class="card rj-job-card" data-testid="find-candidates-card-{p.id}">
          <div class="rj-ring" style="--p:{p.match}%">{p.match}%</div>
          <div class="grow">
            <div class="rj-between"><h3 class="rj-heading" style="margin:0;font-size:var(--text-lg)">{p.name}</h3><span class="rj-tiny rj-muted">{p.active}</span></div>
            <div class="rj-small rj-muted">{p.headline} · {p.years} yrs · {p.area} · wants {p.wants}</div>
            <div style="margin-top:var(--space-sm)">{#each p.skills as s}<span class="rj-skill" class:match={job.skills.includes(s)}>{s}</span>{/each}</div>
            <div class="rj-gap-sm" style="margin-top:var(--space-xs)">
              <a class="btn btn-primary btn-sm" href="#/candidate/{p.id}" data-testid="find-candidates-view-{p.id}">View profile</a>
              <a class="btn btn-secondary btn-sm" href="#/messages" data-testid="find-candidates-message-{p.id}">Message</a>
              <button type="button" class="btn btn-ghost btn-sm" onclick={() => note(`Invite sent to ${p.name}`)} data-testid="find-candidates-invite-{p.id}">Invite to apply</button>
              <button type="button" class="btn btn-ghost btn-sm" onclick={() => note("Saved to folder")} data-testid="find-candidates-folder-{p.id}">Save to folder</button>
            </div>
          </div>
        </div>
      {/each}
      <p class="rj-sample-note">Sample people. The real profile search arrives in a later step.</p>
    </div>

    <div class="rj-agent-wrap rj-col">
      <section class="card">
        <h3 class="rj-heading" style="margin:0 0 var(--space-sm)">Saved searches</h3>
        {#each savedSearches as s}<div class="rj-item rj-small"><div class="grow"><b>{s.name}</b><div class="rj-tiny rj-muted">{s.note}</div></div></div>{/each}
      </section>
      <section class="card">
        <div class="rj-between"><h3 class="rj-heading" style="margin:0">Folders</h3><button type="button" class="btn btn-link btn-sm" data-testid="find-candidates-new-folder">+ New</button></div>
        {#each folders as f}<div class="rj-item rj-small"><b class="grow">{f.name}</b><span class="rj-muted">{f.n}</span></div>{/each}
      </section>
      <AgentPanel
        context={{ page: "find-candidates", viewerType: "employer", jobTitle: job.title, filterCity: city, filterSkills: query }}
        blurb="Finds the best fit among people who let employers find them, and explains why."
      />
    </div>
  </div>
</div>
