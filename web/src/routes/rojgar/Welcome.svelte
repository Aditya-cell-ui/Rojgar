<script lang="ts">
  import { push } from "svelte-spa-router";
  import { viewStore } from "../../stores/view.svelte";
  import { employer, seeker } from "../../lib/rojgar/sample";
  import Icon from "../../components/rojgar/Icon.svelte";

  let kind = $state<"employer" | "seeker">(viewStore.isSeeker ? "seeker" : "employer");

  function done() {
    viewStore.set(kind);
    push("/");
  }
</script>

<div class="rj-welcome" data-testid="welcome-page">
  <h1 class="page-title" style="text-align:center">Welcome to Rojgar. What brings you here?</h1>
  <p class="page-subtitle" style="text-align:center">Pick one. You can't switch later with the same email.</p>

  <div class="rj-choice" role="radiogroup" aria-label="Account type">
    <button type="button" class="rj-choice-card" class:on={kind === "employer"} role="radio" aria-checked={kind === "employer"} onclick={() => (kind = "employer")} data-testid="welcome-choice-employer">
      <div class="rj-illus"><Icon name="building" size={56} /></div>
      <h2 class="section-title">I want to hire</h2>
      <p class="rj-muted">Post jobs for your shop, office or business. See who fits and book interviews.</p>
    </button>
    <button type="button" class="rj-choice-card" class:on={kind === "seeker"} role="radio" aria-checked={kind === "seeker"} onclick={() => (kind = "seeker")} data-testid="welcome-choice-seeker">
      <div class="rj-illus green"><Icon name="user" size={56} /></div>
      <h2 class="section-title">I want a job</h2>
      <p class="rj-muted">Build your profile once. Find work that fits your skills and apply in minutes.</p>
    </button>
  </div>

  <section class="card" style="max-width:620px;margin:0 auto">
    {#if kind === "employer"}
      <h2 class="section-title">Tell us about your business</h2>
      <p class="rj-small rj-muted" style="margin-bottom:var(--space-md)">Job seekers see this on every job you post.</p>
      <div class="rj-field"><label class="label" for="w-biz">Business name</label><input id="w-biz" class="input" value={employer.business} data-testid="welcome-input-business" /></div>
      <div class="rj-form-grid">
        <div class="rj-field"><label class="label" for="w-city">City</label><input id="w-city" class="input" value={employer.city} data-testid="welcome-input-city" /></div>
        <div class="rj-field"><label class="label" for="w-ind">Industry</label><select id="w-ind" class="select" data-testid="welcome-select-industry"><option>{employer.industry}</option><option>Retail & sales</option><option>Office & admin</option></select></div>
      </div>
      <div class="rj-field"><label class="label" for="w-about">About (optional)</label><textarea id="w-about" class="textarea" rows="3" data-testid="welcome-input-about">{employer.about}</textarea></div>
    {:else}
      <h2 class="section-title">Tell us about you</h2>
      <p class="rj-small rj-muted" style="margin-bottom:var(--space-md)">Upload your resume and we fill in what we can. You can edit it all later.</p>
      <div class="rj-field"><span class="label">Resume (PDF)</span><div class="rj-between card" style="padding:var(--space-sm) var(--space-md)"><span class="rj-small"><Icon name="file" size={16} /> {seeker.resume.name}</span><button type="button" class="btn btn-secondary btn-sm" data-testid="welcome-upload-resume">Replace</button></div></div>
      <div class="rj-field"><label class="label" for="w-head">Headline</label><input id="w-head" class="input" value={seeker.headline} data-testid="welcome-input-headline" /></div>
      <div class="rj-form-grid">
        <div class="rj-field"><label class="label" for="w-scity">City</label><input id="w-scity" class="input" value={seeker.city} data-testid="welcome-input-seeker-city" /></div>
        <div class="rj-field"><label class="label" for="w-yrs">Years of experience</label><input id="w-yrs" class="input" inputmode="numeric" value={seeker.years} data-testid="welcome-input-years" /></div>
      </div>
      <div class="rj-field"><span class="label">Skills</span><div class="rj-skill-input">{#each seeker.skills as s}<span class="rj-skill">{s}</span>{/each}</div></div>
    {/if}
    <div class="rj-between" style="margin-top:var(--space-md)">
      <span class="rj-small rj-muted">Step 2 of 2</span>
      <button type="button" class="btn btn-primary" onclick={done} data-testid="welcome-done">{kind === "employer" ? "Go to Hiring home" : "Find jobs"}</button>
    </div>
  </section>
</div>
