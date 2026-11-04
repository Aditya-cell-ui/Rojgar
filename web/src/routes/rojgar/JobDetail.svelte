<script lang="ts">
  import { push } from "svelte-spa-router";
  import { toastStore } from "../../stores/toast.svelte";
  import Modal from "../../components/Modal.svelte";
  import { jobById, payLabel, seeker, similarJobs, MY_SKILLS } from "../../lib/rojgar/sample";
  import MatchRing from "../../components/rojgar/MatchRing.svelte";
  import Icon from "../../components/rojgar/Icon.svelte";

  let { params = {} }: { params?: { id?: string } } = $props();
  // App.svelte keys the Router on the path, so this page remounts when :id changes.
  // svelte-ignore state_referenced_locally
  const job = jobById(params.id ?? "j6");
  const have = job.skills.filter((s) => MY_SKILLS.includes(s)).length;

  let applyOpen = $state(false);
  let reportOpen = $state(false);
  let saved = $state(false);
  let note = $state("I have 3 years of counter billing on Tally and live nearby.");
  let answers = $state<string[]>(job.questions.map((q) => (q.kind === "Yes or no" ? "Yes" : q.kind === "Choice" ? "1 week" : "3")));
  let reason = $state("Asks for money to apply");

  function send() {
    applyOpen = false;
    toastStore.show("Application sent (sample data, not stored yet).", "success");
    push("/applications");
  }
  function report() {
    reportOpen = false;
    toastStore.show("Thanks. An admin will look at this job (sample data).", "success");
  }
</script>

<div class="rj-page" data-testid="job-detail-page">
  <a class="rj-crumb" href="#/">← Back to jobs</a>
  <div class="rj-page-head">
    <div class="rj-gap-sm" style="gap:var(--space-md)">
      <div class="rj-logo lg" class:green={job.logoTone === "green"}>{job.logo}</div>
      <div>
        <h1 class="page-title">{job.title}</h1>
        <p class="page-subtitle"><a href="#/company/{job.businessId}" data-testid="job-detail-company-link">{job.business}</a> · <span class="rj-stars">★</span> {job.rating} · {job.area}, {job.city} · {job.postedLabel.toLowerCase()} · {job.applicants} applicants</p>
      </div>
    </div>
    <div class="rj-gap-sm">
      <button type="button" class="btn btn-secondary" aria-pressed={saved} onclick={() => (saved = !saved)} data-testid="job-detail-save"><Icon name="bookmark" size={16} filled={saved} /> {saved ? "Saved" : "Save"}</button>
      <button type="button" class="btn btn-ghost" onclick={() => toastStore.show("Link copied (sample).", "info")} data-testid="job-detail-share">Share</button>
      {#if job.applied}<span class="badge badge-success" data-testid="job-detail-applied">Applied</span>{:else}<button type="button" class="btn btn-primary" onclick={() => (applyOpen = true)} data-testid="job-detail-apply">Apply now</button>{/if}
    </div>
  </div>

  <div class="rj-grid-2">
    <div class="rj-col">
      <section class="card">
        <div class="rj-stats" style="margin:0">
          <div><div class="rj-tiny rj-muted">Pay</div><div class="rj-pay">{payLabel(job)}</div></div>
          <div><div class="rj-tiny rj-muted">Job type</div><b>{job.type}</b></div>
          <div><div class="rj-tiny rj-muted">Schedule</div><b>{job.schedule}</b></div>
          <div><div class="rj-tiny rj-muted">Place</div><b>{job.mode}</b><div class="rj-tiny rj-muted">{job.area}</div></div>
          <div><div class="rj-tiny rj-muted">Experience</div><b>{job.experience ? `${job.experience}+ years` : "Fresher"}</b></div>
          <div><div class="rj-tiny rj-muted">Openings</div><b>{job.openings}</b></div>
          <div><div class="rj-tiny rj-muted">Education</div><b>{job.education}</b></div>
          <div><div class="rj-tiny rj-muted">Role category</div><b>{job.category}</b></div>
        </div>
      </section>

      {#if job.walkIn}
        <section class="card rj-callout" data-testid="job-detail-walkin">
          <h3 class="rj-heading" style="margin:0">Walk-in interview</h3>
          <p style="margin-top:var(--space-xs)"><b>{job.walkIn.date}</b>, {job.walkIn.time}</p>
          <p class="rj-small">Venue: {job.walkIn.venue}</p>
        </section>
      {/if}

      <section class="card">
        <div class="rj-gap-sm" style="gap:var(--space-md)">
          <MatchRing value={job.match} />
          <div class="grow"><h3 class="rj-heading" style="margin:0">{job.match >= 80 ? "Good match for you" : "Partly matches you"}</h3><p class="rj-small rj-muted">You have {have} of {job.skills.length} skills, and {seeker.years} years of experience.</p></div>
        </div>
        <div style="margin-top:var(--space-md)">{#each job.skills as s}<span class="rj-skill" class:match={MY_SKILLS.includes(s)}>{s}</span>{/each}</div>
      </section>

      {#if job.benefits.length}
        <section class="card"><h3 class="rj-heading" style="margin:0">Benefits</h3><div style="margin-top:var(--space-sm)">{#each job.benefits as b}<span class="rj-skill">{b}</span>{/each}</div></section>
      {/if}

      <section class="card"><h3 class="rj-heading" style="margin:0">About the job</h3><p style="margin-top:var(--space-sm)">{job.description}</p></section>
    </div>

    <aside class="rj-col">
      <section class="card">
        <h3 class="rj-heading" style="margin:0">About the business</h3>
        <div class="rj-gap-sm" style="margin-top:var(--space-sm)"><div class="rj-logo" class:green={job.logoTone === "green"}>{job.logo}</div><div><b>{job.business}</b><div class="rj-tiny rj-muted">{job.category} · {job.city}</div></div></div>
        <p class="rj-tiny rj-muted" style="margin-top:var(--space-sm)"><a href="#/company/{job.businessId}">See company page and reviews</a></p>
      </section>
      <section class="card" data-testid="job-detail-similar">
        <h3 class="rj-heading" style="margin:0 0 var(--space-sm)">Similar jobs</h3>
        {#each similarJobs as s}<a class="rj-item rj-link-card" href="#/job/j6"><div class="grow rj-small"><b>{s.title}</b><div class="rj-tiny rj-muted">{s.where}</div></div><span class="rj-green">{s.match}%</span></a>{/each}
      </section>
      <button type="button" class="btn btn-link" onclick={() => (reportOpen = true)} data-testid="job-detail-report"><Icon name="flag" size={16} /> Report this job</button>
    </aside>
  </div>
</div>

<Modal open={applyOpen} title="Apply for {job.title}" onClose={() => (applyOpen = false)} size="md">
  <p class="rj-small rj-muted" style="margin-bottom:var(--space-md)">{job.business} sees your profile, your resume, this note and your answers.</p>
  <div class="rj-field"><label class="label" for="ap-note">Note to the employer (optional)</label><textarea id="ap-note" class="textarea" rows="3" bind:value={note} data-testid="apply-input-note"></textarea></div>
  {#each job.questions as q, i}
    <div class="rj-field">
      <label class="label" for="ap-q{i}">{q.text}{q.required ? " *" : ""}</label>
      {#if q.kind === "Yes or no"}
        <select id="ap-q{i}" class="select" bind:value={answers[i]} data-testid="apply-answer-{i}"><option>Yes</option><option>No</option></select>
      {:else if q.kind === "Choice"}
        <select id="ap-q{i}" class="select" bind:value={answers[i]} data-testid="apply-answer-{i}"><option>Now</option><option>1 week</option><option>1 month</option></select>
      {:else}
        <input id="ap-q{i}" class="input" bind:value={answers[i]} data-testid="apply-answer-{i}" />
      {/if}
    </div>
  {/each}
  <div class="rj-between card" style="padding:var(--space-sm) var(--space-md)">
    <span class="rj-gap-sm"><Icon name="file" size={22} /><span><b class="rj-small">{seeker.resume.name}</b><br /><span class="rj-tiny rj-muted">From your profile</span></span></span>
    <a class="rj-small" href="#/profile" onclick={() => (applyOpen = false)}>Change</a>
  </div>
  {#snippet footer()}
    <button type="button" class="btn btn-secondary" onclick={() => (applyOpen = false)} data-testid="apply-cancel">Cancel</button>
    <button type="button" class="btn btn-primary" onclick={send} data-testid="apply-send">Send application</button>
  {/snippet}
</Modal>

<Modal open={reportOpen} title="Report this job" onClose={() => (reportOpen = false)} size="sm">
  <div class="rj-field"><label class="label" for="rp-reason">What is wrong?</label>
    <select id="rp-reason" class="select" bind:value={reason} data-testid="report-select-reason">{#each ["Asks for money to apply", "Fake or scam job", "Wrong pay or details", "Unfair or abusive", "Other"] as r}<option>{r}</option>{/each}</select>
  </div>
  {#snippet footer()}
    <button type="button" class="btn btn-secondary" onclick={() => (reportOpen = false)} data-testid="report-cancel">Cancel</button>
    <button type="button" class="btn btn-primary" onclick={report} data-testid="report-send">Send report</button>
  {/snippet}
</Modal>
