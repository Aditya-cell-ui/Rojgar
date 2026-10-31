<script lang="ts">
  import { payLabel, MY_SKILLS, type Job } from "../../lib/rojgar/sample";
  import Icon from "./Icon.svelte";
  import MatchRing from "./MatchRing.svelte";

  let { job, saved = false, onToggleSave }: { job: Job; saved?: boolean; onToggleSave?: (id: string) => void } = $props();
</script>

<a class="card rj-job-card" href="#/job/{job.id}" data-testid="job-card-{job.id}">
  <div class="rj-logo" class:green={job.logoTone === "green"}>{job.logo}</div>
  <div class="grow">
    <div class="rj-between">
      <h3 class="rj-heading" style="margin:0;font-size:var(--text-lg)">{job.title}</h3>
      {#if job.applied}<span class="badge badge-success">Applied</span>{/if}
      {#if job.type === "Walk-in" && job.walkIn}<span class="badge badge-warning">Walk-in {job.walkIn.date.slice(0, 5)}</span>{/if}
    </div>
    <div class="rj-small rj-muted">{job.business} · <span class="rj-stars">★</span> {job.rating} · {job.area}</div>
    <div class="rj-meta">
      <span class="rj-pay">{payLabel(job)}</span>
      <span>{job.type}</span>
      <span>{job.schedule}</span>
    </div>
    <div style="margin-top:var(--space-sm)">
      {#each job.skills as s}
        <span class="rj-skill" class:match={MY_SKILLS.includes(s)}>{s}</span>
      {/each}
    </div>
    <div class="rj-tiny rj-muted">{job.postedLabel} · {job.applicants} applicants</div>
  </div>
  <div class="rj-job-side">
    <MatchRing value={job.match} />
    {#if onToggleSave}
      <button
        type="button"
        class="rj-bookmark"
        class:on={saved}
        aria-label={saved ? "Remove from saved jobs" : "Save job"}
        aria-pressed={saved}
        data-testid="job-card-save-{job.id}"
        onclick={(e) => { e.preventDefault(); e.stopPropagation(); onToggleSave(job.id); }}
      >
        <Icon name="bookmark" size={22} filled={saved} />
      </button>
    {/if}
  </div>
</a>
