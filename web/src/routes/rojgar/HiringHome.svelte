<script lang="ts">
  import { myJobs, payLabel, upcomingInterviews, employer, type JobStatus } from "../../lib/rojgar/sample";

  const chip: Record<JobStatus, { label: string; cls: string }> = {
    open: { label: "Open", cls: "badge-success" },
    paused: { label: "Paused", cls: "badge-warning" },
    closed: { label: "Closed", cls: "" },
    draft: { label: "Draft", cls: "" },
  };
  const openCount = myJobs.filter((j) => j.status === "open").length;
  const drafts = myJobs.filter((j) => j.status === "draft").length;
  const newThisWeek = myJobs.reduce((n, j) => n + j.newApplicants, 0) + 10;
</script>

<div class="rj-page" data-testid="hiring-home-page">
  <div class="rj-page-head">
    <div>
      <h1 class="page-title">Namaste, {employer.owner.split(" ")[0]}</h1>
      <p class="page-subtitle">4 new people applied this week. Two interviews are coming up.</p>
    </div>
    <a class="btn btn-primary" href="#/post-job" data-testid="hiring-home-post-job">Post a job</a>
  </div>

  <div class="rj-stats">
    <div class="card stat-card"><div class="stat-label">Open jobs</div><div class="stat-value">{openCount}</div><div class="stat-hint">{drafts} draft</div></div>
    <div class="card stat-card"><div class="stat-label">New applicants this week</div><div class="stat-value">{newThisWeek}</div><div class="stat-hint rj-green">+4 since Monday</div></div>
    <div class="card stat-card"><div class="stat-label">Interviews this week</div><div class="stat-value">5</div><div class="stat-hint">2 waiting for a pick</div></div>
    <div class="card stat-card"><div class="stat-label">Hired this month</div><div class="stat-value">2</div><div class="stat-hint rj-green">Baker's helper filled</div></div>
  </div>

  <div class="rj-grid-2">
    <section class="card" data-testid="hiring-home-jobs">
      <div class="rj-between" style="margin-bottom:var(--space-md)"><h2 class="section-title" style="margin:0">Your jobs</h2><a class="rj-small" href="#/post-job">+ New job</a></div>
      {#each myJobs as j}
        <a class="rj-item rj-link-card" href={j.status === "draft" ? "#/post-job" : `#/applicants/${j.id}`} data-testid="hiring-home-job-{j.id}">
          <div class="rj-logo">{j.title.split(" ").map((w) => w[0]).slice(0, 2).join("")}</div>
          <div class="grow">
            <div class="rj-strong">{j.title}</div>
            <div class="rj-meta"><span>{j.type}</span><span>{payLabel(j)}</span><span>{j.area}</span></div>
          </div>
          <div style="text-align:right"><div class="rj-pay">{j.applicants}</div><div class="rj-tiny rj-muted">{j.status === "draft" ? "not published" : `applicants${j.newApplicants ? ` · ${j.newApplicants} new` : ""}`}</div></div>
          <span class="badge {chip[j.status].cls}">{chip[j.status].label}</span>
        </a>
      {/each}
    </section>

    <aside class="rj-col">
      <section class="card" data-testid="hiring-home-interviews">
        <div class="rj-between" style="margin-bottom:var(--space-md)"><h2 class="section-title" style="margin:0">Upcoming interviews</h2><a class="rj-small" href="#/interviews">See all</a></div>
        {#each upcomingInterviews as i}
          <a class="rj-item nowrap rj-link-card" href="#/candidate/{i.id}">
            <div class="rj-avatar" class:green={i.tone === "green"}>{i.initials}</div>
            <div class="grow"><div class="rj-strong">{i.name}</div><div class="rj-tiny rj-muted">{i.sub}</div></div>
            <div class="rj-small" style="text-align:right">{#if i.when}<div class="rj-strong">{i.when}</div>{/if}<div class="rj-tiny rj-muted">{i.time}</div></div>
          </a>
        {/each}
      </section>
      <a class="card rj-callout green rj-link-card" href="#/find-candidates" data-testid="hiring-home-find-candidates">
        <h3 class="rj-heading" style="margin:0">Find candidates</h3>
        <p class="rj-small" style="margin-top:var(--space-xs)">34 people near you match your open jobs. Search the profile database, free.</p>
      </a>
      <section class="card rj-callout">
        <h3 class="rj-heading" style="margin:0">Tip</h3>
        <p class="rj-small" style="margin-top:var(--space-xs)">Jobs that show the pay and the shift get more applicants. Open a job and ask Rojgar AI Agent who fits best.</p>
      </section>
      <p class="rj-sample-note">Sample data. Real jobs arrive in a later step.</p>
    </aside>
  </div>
</div>
