<script lang="ts">
  import { push } from "svelte-spa-router";
  import { toastStore } from "../../stores/toast.svelte";
  import { board as sampleBoard, jobById, myJobs, payLabel, personById, people, stages, type BoardCard, type Stage } from "../../lib/rojgar/sample";
  import AgentPanel from "../../components/rojgar/AgentPanel.svelte";

  let { params = {} }: { params?: { jobId?: string } } = $props();

  // App.svelte keys the Router on the path, so this page remounts when :id changes.
  // svelte-ignore state_referenced_locally
  const job = jobById(params.jobId ?? "j1");
  let cards = $state<BoardCard[]>(sampleBoard.map((c) => ({ ...c })));
  let selected = $state<string[]>([]);
  let strongOnly = $state(true);
  let showHidden = $state(false);
  let rejected = $state<string[]>(["p6"]);

  const suggested = people.filter((p) => ["p3", "p6"].includes(p.id)).map((p, i) => ({ ...p, match: i === 0 ? 90 : 78 }));
  const visible = (stage: Stage) =>
    cards.filter((c) => c.stage === stage && (!strongOnly || personById(c.personId).match >= 70) && !rejected.includes(c.personId));

  function toggleSel(id: string) {
    selected = selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id];
  }
  function bulk(stage: Stage | "rejected") {
    if (selected.length === 0) return;
    if (stage === "rejected") rejected = [...rejected, ...selected];
    else cards = cards.map((c) => (selected.includes(c.personId) ? { ...c, stage } : c));
    toastStore.show(`${selected.length} moved (sample data, not stored yet).`, "success");
    selected = [];
  }
</script>

<div class="rj-page" data-testid="job-applicants-page">
  <div class="rj-page-head">
    <div>
      <a class="rj-crumb" href="#/">← Hiring home</a>
      <div class="rj-gap-sm"><h1 class="page-title">{job.title}</h1><span class="badge badge-success">Open</span></div>
      <p class="page-subtitle">{payLabel(job)} · {job.type} · {job.area} · {job.openings} openings · {job.postedLabel.toLowerCase()}</p>
    </div>
    <div class="rj-gap-sm">
      <a class="btn btn-secondary btn-sm" href="#/post-job" data-testid="job-applicants-edit">Edit</a>
      <button type="button" class="btn btn-secondary btn-sm" data-testid="job-applicants-pause">Pause</button>
      <button type="button" class="btn btn-danger btn-sm" data-testid="job-applicants-close">Close job</button>
    </div>
  </div>

  <div class="rj-gap-sm" style="margin-bottom:var(--space-md)">
    {#each myJobs.filter((j) => j.status !== "draft") as j}
      <button type="button" class="btn btn-sm" class:btn-primary={j.id === job.id} class:btn-secondary={j.id !== job.id} onclick={() => push(`/applicants/${j.id}`)} data-testid="job-applicants-pick-{j.id}">{j.title}</button>
    {/each}
  </div>

  <div class="rj-grid-2" style="grid-template-columns:minmax(0,1fr) 340px">
    <div class="rj-col">
      <div class="card" style="padding:var(--space-md)">
        <div class="rj-between">
          <div class="rj-gap-sm">
            <button type="button" class="badge" class:badge-accent={strongOnly} onclick={() => (strongOnly = !strongOnly)} data-testid="job-applicants-filter-match">Match 70%+{strongOnly ? " ×" : ""}</button>
            <span class="badge">Experience: any</span><span class="badge">City: any</span><span class="badge">Expected pay: any</span><span class="badge">Answered all questions</span>
          </div>
          <div class="rj-gap-sm">
            <span class="rj-small rj-muted">{selected.length} selected</span>
            <button type="button" class="btn btn-secondary btn-sm" onclick={() => bulk("shortlisted")} disabled={selected.length === 0} data-testid="job-applicants-bulk-shortlist">Shortlist</button>
            <button type="button" class="btn btn-danger btn-sm" onclick={() => bulk("rejected")} disabled={selected.length === 0} data-testid="job-applicants-bulk-reject">Reject</button>
            <a class="btn btn-ghost btn-sm" href="#/messages">Message</a>
          </div>
        </div>
      </div>

      <div class="rj-board" data-testid="job-applicants-board">
        {#each stages as s}
          {@const list = visible(s.key)}
          <div class="rj-board-col" data-testid="job-applicants-col-{s.key}">
            <div class="rj-board-head"><span>{s.label}</span><span class="rj-muted">{list.length}</span></div>
            {#each list as c}
              {@const p = personById(c.personId)}
              <div class="rj-mini" class:selected={selected.includes(p.id)} style="cursor:default">
                <div class="rj-between">
                  <label class="checkbox"><input type="checkbox" checked={selected.includes(p.id)} onchange={() => toggleSel(p.id)} aria-label="Select {p.name}" data-testid="job-applicants-select-{p.id}" /><a class="rj-strong" href="#/candidate/{p.id}" data-testid="job-applicants-open-{p.id}">{p.name}</a></label>
                  <span class="rj-green rj-small">{p.match}%</span>
                </div>
                <div class="rj-tiny rj-muted">{p.headline} · {p.years ? `${p.years} yrs` : "Fresher"} · {p.area}</div>
                <div class="rj-gap-sm" style="margin-top:var(--space-xs)">
                  {#if c.isNew}<span class="badge badge-accent">New</span>{/if}
                  {#if c.tag}<span class="badge badge-success">{c.tag}</span>{/if}
                  <span class="rj-tiny rj-muted">{c.when}</span>
                </div>
              </div>
            {:else}
              <p class="rj-tiny rj-muted" style="padding:var(--space-sm)">{s.key === "hired" ? `Mark someone hired from their page. ${job.openings} openings left.` : "Nobody here."}</p>
            {/each}
          </div>
        {/each}
      </div>
      <p class="rj-small rj-muted">Rejected ({rejected.length}) · Withdrawn (0) are hidden. <button type="button" class="btn btn-link" onclick={() => (showHidden = !showHidden)} data-testid="job-applicants-show-hidden">{showHidden ? "Hide them" : "Show them"}</button></p>
      {#if showHidden}<div class="card rj-small" data-testid="job-applicants-hidden-list">{#each rejected as id}<div>{personById(id).name} · rejected</div>{/each}</div>{/if}

      <section class="card" data-testid="job-applicants-suggested">
        <h2 class="section-title" style="margin:0">Suggested candidates</h2>
        <p class="rj-small rj-muted" style="margin-bottom:var(--space-md)">People near you who fit this job and let employers find them.</p>
        {#each suggested as p}
          <div class="rj-item">
            <div class="rj-ring" style="--p:{p.match}%">{p.match}%</div>
            <div class="grow"><a class="rj-strong" href="#/candidate/{p.id}">{p.name}</a><div class="rj-small rj-muted">{p.headline} · {p.years} yrs · {p.area}</div>
              <div style="margin-top:var(--space-xs)">{#each p.skills as s}<span class="rj-skill" class:match={job.skills.includes(s)}>{s}</span>{/each}</div></div>
            <button type="button" class="btn btn-secondary btn-sm" onclick={() => toastStore.show(`Invite sent to ${p.name} (sample data).`, "success")} data-testid="job-applicants-invite-{p.id}">Invite to apply</button>
          </div>
        {/each}
      </section>
      <p class="rj-sample-note">Sample applicants shown for every job. Real applicants arrive in a later step.</p>
    </div>

    <div class="rj-agent-wrap">
      <AgentPanel
        context={{ page: "job-applicants", viewerType: "employer", jobTitle: job.title, jobCategory: job.category, jobType: job.type }}
        blurb="Helps you pick and compare candidates for this job."
      />
    </div>
  </div>
</div>
