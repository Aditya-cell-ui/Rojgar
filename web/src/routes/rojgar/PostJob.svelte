<script lang="ts">
  import { push } from "svelte-spa-router";
  import { toastStore } from "../../stores/toast.svelte";
  import { jobs, categories, employer } from "../../lib/rojgar/sample";

  const types = ["Full time", "Part time", "Contract", "Daily wage", "Internship", "Walk-in"];
  const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const seed = jobs[0];

  let title = $state(seed.title);
  let category = $state(seed.category);
  let education = $state("12th pass");
  let description = $state(seed.description);
  let payMin = $state("14,000");
  let payMax = $state("18,000");
  let period = $state<"hour" | "day" | "month">("month");
  let skills = $state([...seed.skills]);
  let newSkill = $state("");
  let experience = $state("1 year");
  let jobType = $state("Full time");
  let shift = $state("Afternoon to night");
  let hours = $state("1:00 pm to 9:30 pm");
  let onDays = $state(["Mon", "Tue", "Thu", "Fri", "Sat", "Sun"]);
  let area = $state("Malviya Nagar, Jaipur");
  let openings = $state("2");
  let mode = $state("On site");
  let benefits = $state([...seed.benefits]);
  let questions = $state(seed.questions.map((q) => ({ ...q })));
  let walkDate = $state("4 Nov 2026");
  let walkTime = $state("10:00 am to 2:00 pm");
  let walkVenue = $state("Tonk Road showroom, near Gopalpura Bypass");

  const isWalkIn = $derived(jobType === "Walk-in");

  function toggle(list: string[], v: string): string[] {
    return list.includes(v) ? list.filter((x) => x !== v) : [...list, v];
  }
  function addSkill() {
    const s = newSkill.trim();
    if (s && !skills.includes(s)) skills = [...skills, s];
    newSkill = "";
  }
  function addQuestion() {
    if (questions.length >= 5) return;
    questions = [...questions, { text: "New question", kind: "Yes or no", required: false }];
  }
  function saveDraft() {
    toastStore.show("Draft saved (sample data, not stored yet).", "info");
    push("/");
  }
  function publish() {
    toastStore.show("Job published (sample data, not stored yet).", "success");
    push("/applicants/j1");
  }
</script>

<div class="rj-page" data-testid="post-job-page">
  <div class="rj-page-head">
    <div>
      <a class="rj-crumb" href="#/">← Hiring home</a>
      <h1 class="page-title">Post a job</h1>
      <p class="page-subtitle">Clear pay and a clear shift bring better applicants.</p>
    </div>
    <div class="rj-gap-sm">
      <button type="button" class="btn btn-secondary" onclick={saveDraft} data-testid="post-job-save-draft">Save draft</button>
      <button type="button" class="btn btn-primary" onclick={publish} data-testid="post-job-publish">Publish job</button>
    </div>
  </div>

  <div class="rj-grid-2">
    <div class="rj-col">
      <section class="card">
        <h2 class="section-title">1. Basics</h2>
        <div class="rj-field"><label class="label" for="pj-title">Job title</label><input id="pj-title" class="input" bind:value={title} data-testid="post-job-input-title" /></div>
        <div class="rj-form-grid">
          <div class="rj-field"><label class="label" for="pj-cat">Role category</label><select id="pj-cat" class="select" bind:value={category} data-testid="post-job-select-category">{#each categories as c}<option>{c}</option>{/each}</select></div>
          <div class="rj-field"><label class="label" for="pj-edu">Education needed</label><select id="pj-edu" class="select" bind:value={education} data-testid="post-job-select-education">{#each ["Any", "12th pass", "Graduate"] as e}<option>{e}</option>{/each}</select></div>
        </div>
        <div class="rj-field"><label class="label" for="pj-desc">Description</label><textarea id="pj-desc" class="textarea" rows="5" bind:value={description} data-testid="post-job-input-description"></textarea><span class="rj-hint">What the person will do every day, and what makes your place good to work at.</span></div>
      </section>

      <section class="card">
        <h2 class="section-title">2. Pay</h2>
        <div class="rj-form-grid">
          <div class="rj-field"><label class="label" for="pj-min">Minimum (₹)</label><input id="pj-min" class="input" inputmode="numeric" bind:value={payMin} data-testid="post-job-input-pay-min" /></div>
          <div class="rj-field"><label class="label" for="pj-max">Maximum (₹)</label><input id="pj-max" class="input" inputmode="numeric" bind:value={payMax} data-testid="post-job-input-pay-max" /></div>
        </div>
        <span class="label">Paid per</span>
        <div class="rj-seg">{#each ["hour", "day", "month"] as p}<button type="button" class:on={period === p} onclick={() => (period = p as typeof period)} data-testid="post-job-period-{p}">{p[0].toUpperCase() + p.slice(1)}</button>{/each}</div>
      </section>

      <section class="card">
        <h2 class="section-title">3. Skills and experience</h2>
        <div class="rj-field">
          <span class="label">Required skills</span>
          <div class="rj-skill-input">
            {#each skills as s}<button type="button" class="rj-skill" onclick={() => (skills = skills.filter((x) => x !== s))} aria-label="Remove {s}" data-testid="post-job-skill-{s}">{s} ×</button>{/each}
            <input class="input" style="border:0;flex:1;min-width:140px;padding:2px;background:transparent" placeholder="Add a skill, press Enter" bind:value={newSkill} onkeydown={(e) => { if (e.key === "Enter") { e.preventDefault(); addSkill(); } }} data-testid="post-job-input-skill" />
          </div>
          <span class="rj-hint">Rojgar matches seekers on these skills.</span>
        </div>
        <div class="rj-field" style="max-width:260px"><label class="label" for="pj-exp">Minimum experience</label><select id="pj-exp" class="select" bind:value={experience} data-testid="post-job-select-experience">{#each ["Fresher", "1 year", "2 years", "3 years", "5+ years"] as e}<option>{e}</option>{/each}</select></div>
      </section>

      <section class="card">
        <h2 class="section-title">4. Job type and schedule</h2>
        <span class="label">Job type</span>
        <div class="rj-seg">{#each types as t}<button type="button" class:on={jobType === t} onclick={() => (jobType = t)} data-testid="post-job-type-{t.toLowerCase().replace(' ', '-')}">{t}</button>{/each}</div>
        <div class="rj-form-grid">
          <div class="rj-field"><label class="label" for="pj-shift">Shift</label><select id="pj-shift" class="select" bind:value={shift} data-testid="post-job-select-shift">{#each ["Morning", "Afternoon to night", "Night", "Flexible"] as s}<option>{s}</option>{/each}</select></div>
          <div class="rj-field"><label class="label" for="pj-hours">Hours</label><input id="pj-hours" class="input" bind:value={hours} data-testid="post-job-input-hours" /></div>
        </div>
        <span class="label">Days</span>
        <div class="rj-seg">{#each days as d}<button type="button" class:on={onDays.includes(d)} onclick={() => (onDays = toggle(onDays, d))} data-testid="post-job-day-{d}">{d}</button>{/each}</div>
      </section>

      <section class="card">
        <h2 class="section-title">5. Place and openings</h2>
        <div class="rj-form-grid">
          <div class="rj-field"><label class="label" for="pj-area">City or area</label><input id="pj-area" class="input" bind:value={area} data-testid="post-job-input-area" /></div>
          <div class="rj-field"><label class="label" for="pj-open">Openings</label><input id="pj-open" class="input" inputmode="numeric" bind:value={openings} data-testid="post-job-input-openings" /></div>
        </div>
        <div class="rj-seg">{#each ["On site", "Remote", "Hybrid"] as m}<button type="button" class:on={mode === m} onclick={() => (mode = m)} data-testid="post-job-mode-{m.toLowerCase().replace(' ', '-')}">{m}</button>{/each}</div>
      </section>

      <section class="card">
        <h2 class="section-title">6. Benefits</h2>
        <div class="rj-seg">{#each employer.allBenefits as b}<button type="button" class:on={benefits.includes(b)} onclick={() => (benefits = toggle(benefits, b))} data-testid="post-job-benefit-{b.toLowerCase().replace(' ', '-')}">{b}</button>{/each}</div>
      </section>

      <section class="card">
        <div class="rj-between" style="margin-bottom:var(--space-sm)"><h2 class="section-title" style="margin:0">7. Screening questions</h2><span class="rj-tiny rj-muted">Up to 5 · seekers answer when they apply</span></div>
        {#each questions as q, i}
          <div class="rj-item">
            <div class="grow">
              <input class="input" bind:value={q.text} aria-label="Question {i + 1}" data-testid="post-job-question-{i}" />
              <div class="rj-gap-sm" style="margin-top:var(--space-xs)">
                <select class="select" style="width:auto" bind:value={q.kind} aria-label="Answer type" data-testid="post-job-question-kind-{i}">{#each ["Yes or no", "Short text", "Choice"] as k}<option>{k}</option>{/each}</select>
                <label class="checkbox"><input type="checkbox" bind:checked={q.required} data-testid="post-job-question-required-{i}" /> Required</label>
              </div>
            </div>
            <button type="button" class="btn btn-ghost btn-sm" onclick={() => (questions = questions.filter((_, n) => n !== i))} data-testid="post-job-question-remove-{i}">Remove</button>
          </div>
        {/each}
        <button type="button" class="btn btn-secondary btn-sm" style="margin-top:var(--space-sm)" onclick={addQuestion} disabled={questions.length >= 5} data-testid="post-job-add-question">+ Add a question</button>
      </section>

      {#if isWalkIn}
        <section class="card" data-testid="post-job-walkin">
          <h2 class="section-title">Walk-in details</h2>
          <div class="rj-form-grid">
            <div class="rj-field"><label class="label" for="pj-wd">Date</label><input id="pj-wd" class="input" bind:value={walkDate} data-testid="post-job-input-walkin-date" /></div>
            <div class="rj-field"><label class="label" for="pj-wt">Time</label><input id="pj-wt" class="input" bind:value={walkTime} data-testid="post-job-input-walkin-time" /></div>
          </div>
          <div class="rj-field"><label class="label" for="pj-wv">Venue</label><input id="pj-wv" class="input" bind:value={walkVenue} data-testid="post-job-input-walkin-venue" /></div>
        </section>
      {:else}
        <p class="rj-hint">Choose "Walk-in" as the job type to add a date, time and venue.</p>
      {/if}
    </div>

    <aside class="card rj-sticky" data-testid="post-job-preview">
      <span class="rj-tiny rj-muted">Preview, as seekers see it</span>
      <div class="rj-job-card" style="margin-top:var(--space-md)">
        <div class="rj-logo">{employer.logo}</div>
        <div class="grow"><h3 class="rj-heading" style="margin:0;font-size:var(--text-lg)">{title || "Job title"}</h3><div class="rj-small rj-muted">{employer.business}</div></div>
      </div>
      <div class="rj-pay" style="margin-top:var(--space-md)">₹{payMin} to ₹{payMax} / {period}</div>
      <div class="rj-meta"><span>{jobType}</span><span>{hours}</span><span>{area.split(",")[0]}</span></div>
      <div style="margin-top:var(--space-sm)">{#each skills as s}<span class="rj-skill">{s}</span>{/each}</div>
      <p class="rj-small rj-muted" style="margin-top:var(--space-sm)">{experience} experience · {openings} openings · {mode}</p>
      {#if isWalkIn}<p class="rj-small" style="margin-top:var(--space-sm)"><span class="badge badge-warning">Walk-in</span> {walkDate}, {walkTime}</p>{/if}
    </aside>
  </div>
</div>
