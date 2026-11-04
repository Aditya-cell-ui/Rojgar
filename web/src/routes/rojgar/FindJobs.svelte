<script lang="ts">
  import { toastStore } from "../../stores/toast.svelte";
  import { browseJobs, savedJobIds, seeker, type Job } from "../../lib/rojgar/sample";
  import JobCard from "../../components/rojgar/JobCard.svelte";
  import AgentPanel from "../../components/rojgar/AgentPanel.svelte";

  let keyword = $state("sales, billing");
  let city = $state("Jaipur");
  let years = $state("3 years experience");
  let tab = $state<"recommended" | "all" | "saved">("recommended");
  let saved = $state<string[]>([...savedJobIds]);
  let types = $state<string[]>(["Full time"]);
  let walkInOnly = $state(false);

  let groups = $state<{ title: string; opts: { label: string; n: number; on: boolean }[] }[]>([
    { title: "Posted", opts: [{ label: "Last 7 days", n: 21, on: true }, { label: "Last 30 days", n: 38, on: false }] },
    { title: "Work mode", opts: [{ label: "On site", n: 33, on: true }, { label: "Hybrid", n: 3, on: false }, { label: "Remote", n: 2, on: false }] },
    { title: "Pay (month)", opts: [{ label: "₹12,000 and up", n: 29, on: true }, { label: "₹18,000 and up", n: 9, on: false }] },
    { title: "Role category", opts: [{ label: "Retail and sales", n: 19, on: true }, { label: "Accounts", n: 6, on: false }, { label: "Delivery", n: 5, on: false }] },
    { title: "Education", opts: [{ label: "Any", n: 38, on: false }, { label: "12th pass", n: 17, on: false }, { label: "Graduate", n: 9, on: false }] },
  ]);
  const typeOpts = [["Full time", 24], ["Part time", 8], ["Daily wage", 3], ["Contract", 2], ["Internship", 1]] as const;

  const shown = $derived.by((): Job[] => {
    let list = [...browseJobs].sort((a, b) => b.match - a.match);
    if (tab === "saved") list = list.filter((j) => saved.includes(j.id));
    if (walkInOnly) list = list.filter((j) => j.type === "Walk-in");
    return list;
  });

  function toggleSave(id: string) {
    saved = saved.includes(id) ? saved.filter((x) => x !== id) : [...saved, id];
  }
  const toggleType = (t: string) => (types = types.includes(t) ? types.filter((x) => x !== t) : [...types, t]);
</script>

<div class="rj-page" data-testid="find-jobs-page">
  <div class="rj-page-head">
    <div><h1 class="page-title">Jobs for you, {seeker.name.split(" ")[0]}</h1><p class="page-subtitle">38 open jobs in Jaipur. Sorted by how well they match your skills.</p></div>
  </div>

  <div class="card" style="padding:var(--space-md);margin-bottom:var(--space-lg)">
    <div class="rj-search">
      <input class="input" aria-label="Keyword, skill or company" bind:value={keyword} data-testid="find-jobs-input-keyword" />
      <input class="input" style="max-width:200px" aria-label="City" bind:value={city} data-testid="find-jobs-input-city" />
      <select class="select" style="max-width:200px" aria-label="Experience" bind:value={years} data-testid="find-jobs-select-experience">{#each ["Fresher", "1 year experience", "2 years experience", "3 years experience", "5+ years experience"] as y}<option>{y}</option>{/each}</select>
      <button type="button" class="btn btn-primary" data-testid="find-jobs-search">Search</button>
    </div>
    <div class="rj-between" style="margin-top:var(--space-sm)">
      <div class="rj-gap-sm"><span class="badge badge-accent">{city}</span>{#each types as t}<span class="badge badge-accent">{t}</span>{/each}<span class="badge badge-accent">₹12,000+</span></div>
      <button type="button" class="btn btn-secondary btn-sm" onclick={() => toastStore.show("Job alert created (sample data, not stored yet).", "success")} data-testid="find-jobs-create-alert">Create job alert for this search</button>
    </div>
  </div>

  <div class="rj-grid-3">
    <aside class="card rj-filters" data-testid="find-jobs-filters">
      <div>
        <div class="rj-filter-title">Job type</div>
        {#each typeOpts as [t, n]}<button type="button" class="rj-check" class:on={types.includes(t)} aria-pressed={types.includes(t)} onclick={() => toggleType(t)} data-testid="find-jobs-type-{t.toLowerCase().replace(' ', '-')}">{t}<small>{n}</small></button>{/each}
        <button type="button" class="rj-check" class:on={walkInOnly} aria-pressed={walkInOnly} onclick={() => (walkInOnly = !walkInOnly)} data-testid="find-jobs-walkin-only">Walk-in only<small>4</small></button>
      </div>
      {#each groups as g, gi}
        <div>
          <div class="rj-filter-title">{g.title}</div>
          {#each g.opts as o, oi}<button type="button" class="rj-check" class:on={o.on} aria-pressed={o.on} onclick={() => (groups[gi].opts[oi].on = !o.on)} data-testid="find-jobs-filter-{gi}-{oi}">{o.label}<small>{o.n}</small></button>{/each}
        </div>
      {/each}
    </aside>

    <div class="rj-col">
      <div class="tabs" style="margin-bottom:0" role="tablist">
        <button type="button" class="tab" class:active={tab === "recommended"} role="tab" aria-selected={tab === "recommended"} onclick={() => (tab = "recommended")} data-testid="find-jobs-tab-recommended">Recommended <span class="badge">12</span></button>
        <button type="button" class="tab" class:active={tab === "all"} role="tab" aria-selected={tab === "all"} onclick={() => (tab = "all")} data-testid="find-jobs-tab-all">All jobs <span class="badge">38</span></button>
        <button type="button" class="tab" class:active={tab === "saved"} role="tab" aria-selected={tab === "saved"} onclick={() => (tab = "saved")} data-testid="find-jobs-tab-saved">Saved <span class="badge">{saved.length}</span></button>
      </div>
      {#each shown as j (j.id)}
        <JobCard job={j} saved={saved.includes(j.id)} onToggleSave={toggleSave} />
      {:else}
        <div class="card empty-state"><p>No jobs here yet. Save a job with the bookmark.</p></div>
      {/each}
      <p class="rj-small rj-muted" style="text-align:center">Showing {shown.length} of 38 · <button type="button" class="btn btn-link btn-sm" data-testid="find-jobs-load-more">Load more</button></p>
      <p class="rj-sample-note">Sample jobs. Real search arrives in a later step.</p>
    </div>

    <div class="rj-agent-wrap">
      <AgentPanel
        context={{ page: "find-jobs", viewerType: "seeker", jobType: types[0] ?? "", filterCity: city, filterSkills: keyword }}
        blurb="Suggests jobs that fit your profile, explains each match, and says what to add to match more."
      />
    </div>
  </div>
</div>
