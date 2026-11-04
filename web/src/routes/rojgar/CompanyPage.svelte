<script lang="ts">
  import { toastStore } from "../../stores/toast.svelte";
  import { company as gupta, employer, myJobs, payLabel } from "../../lib/rojgar/sample";
  import Stars from "../../components/rojgar/Stars.svelte";

  let { params = {} }: { params?: { id?: string } } = $props();

  // App.svelte keys the Router on the path, so this page remounts when :id changes.
  // svelte-ignore state_referenced_locally
  const own = params.id === "sharma";
  const c = own
    ? {
        ...gupta,
        name: employer.business,
        logo: employer.logo,
        meta: `Food & restaurants · ${employer.city} · ${employer.size} · Since ${employer.founded}`,
        rating: employer.rating,
        reviewCount: employer.reviewCount,
        about: employer.about,
        benefits: employer.benefits,
        details: [["Industry", employer.industry], ["Size", employer.size], ["Address", employer.address]] as [string, string][],
        openJobs: myJobs.filter((j) => j.status === "open").map((j) => ({ id: j.id, title: j.title, sub: `${j.type} · ${payLabel(j)}`, match: j.match })),
      }
    : gupta;

  let tab = $state<"about" | "jobs" | "reviews">("about");
  let following = $state(false);
  let stars = $state(4);
  let good = $state("");
  let bad = $state("");

  function post() {
    toastStore.show("Review posted without your name (sample data, not stored yet).", "success");
    good = "";
    bad = "";
  }
</script>

<div class="rj-page" data-testid="company-page">
  <button type="button" class="btn btn-link rj-crumb" onclick={() => history.back()} data-testid="company-back">← Back</button>
  <section class="card" style="padding:0;overflow:hidden">
    <div class="rj-banner"></div>
    <div class="rj-company-head">
      <div class="rj-between" style="align-items:flex-end">
        <div class="rj-gap-sm" style="gap:var(--space-md);align-items:flex-end">
          <div class="rj-logo lg rj-logo-ring" class:green={!own}>{c.logo}</div>
          <div><h1 class="page-title">{c.name}</h1><div class="rj-small rj-muted">{c.meta}</div></div>
        </div>
        <div class="rj-gap-sm">
          <button type="button" class="btn" class:btn-primary={!following} class:btn-secondary={following} aria-pressed={following} onclick={() => (following = !following)} data-testid="company-follow">{following ? "Following" : "Follow"}</button>
          <button type="button" class="btn btn-ghost" data-testid="company-website">Website</button>
        </div>
      </div>
      <div class="rj-gap-sm" style="margin-top:var(--space-md)"><Stars n={c.rating} /> <b>{c.rating}</b> <span class="rj-muted rj-small">from {c.reviewCount} reviews</span></div>
    </div>
  </section>

  <div class="tabs" style="margin-top:var(--space-lg)" role="tablist">
    <button type="button" class="tab" class:active={tab === "about"} role="tab" aria-selected={tab === "about"} onclick={() => (tab = "about")} data-testid="company-tab-about">About</button>
    <button type="button" class="tab" class:active={tab === "jobs"} role="tab" aria-selected={tab === "jobs"} onclick={() => (tab = "jobs")} data-testid="company-tab-jobs">Jobs <span class="badge">{c.openJobs.length}</span></button>
    <button type="button" class="tab" class:active={tab === "reviews"} role="tab" aria-selected={tab === "reviews"} onclick={() => (tab = "reviews")} data-testid="company-tab-reviews">Reviews <span class="badge">{c.reviewCount}</span></button>
  </div>

  <div class="rj-grid-2">
    <div class="rj-col">
      {#if tab === "about"}
        <section class="card"><h3 class="rj-heading" style="margin:0">About</h3><p style="margin-top:var(--space-sm)">{c.about}</p><div style="margin-top:var(--space-md)">{#each c.benefits as b}<span class="rj-skill">{b}</span>{/each}</div></section>
      {/if}
      {#if tab === "about" || tab === "jobs"}
        <section class="card">
          <h3 class="rj-heading" style="margin:0 0 var(--space-sm)">Open jobs</h3>
          {#each c.openJobs as j}<a class="rj-item rj-link-card" href="#/job/{j.id}"><div class="grow"><b>{j.title}</b><div class="rj-tiny rj-muted">{j.sub}</div></div><span class="rj-green">{j.match}%</span></a>{/each}
        </section>
      {/if}
      {#if tab === "about" || tab === "reviews"}
        <section class="card" data-testid="company-reviews">
          <h3 class="rj-heading" style="margin:0 0 var(--space-sm)">Reviews</h3>
          {#each c.reviews as r}
            <div class="rj-item" style="align-items:flex-start"><div class="grow"><Stars n={r.stars} /> <b class="rj-small">{r.title}</b><p class="rj-small" style="margin-top:var(--space-xs)"><b>Good:</b> {r.good} <b>Not so good:</b> {r.bad}</p><div class="rj-tiny rj-muted">{r.who}</div></div></div>
          {/each}
        </section>
        {#if !own}
          <section class="card" data-testid="company-write-review">
            <h3 class="rj-heading" style="margin:0">Write a review</h3>
            <p class="rj-small rj-muted" style="margin:var(--space-xs) 0 var(--space-md)">Only people who applied here can review. Your name is never shown.</p>
            <div class="rj-field"><span class="label">Rating</span><div class="rj-seg">{#each [1, 2, 3, 4, 5] as n}<button type="button" class:on={stars === n} onclick={() => (stars = n)} aria-label="{n} stars" data-testid="company-review-star-{n}">{n} ★</button>{/each}</div></div>
            <div class="rj-form-grid">
              <div class="rj-field"><label class="label" for="rv-good">What was good</label><textarea id="rv-good" class="textarea" rows="3" bind:value={good} data-testid="company-review-good"></textarea></div>
              <div class="rj-field"><label class="label" for="rv-bad">What was not so good</label><textarea id="rv-bad" class="textarea" rows="3" bind:value={bad} data-testid="company-review-bad"></textarea></div>
            </div>
            <button type="button" class="btn btn-primary" onclick={post} data-testid="company-review-post">Post review</button>
          </section>
        {/if}
      {/if}
    </div>
    <aside class="rj-col">
      <section class="card"><h3 class="rj-heading" style="margin:0">Details</h3>{#each c.details as [k, v]}<div class="rj-item rj-small"><span class="grow rj-muted">{k}</span><b>{v}</b></div>{/each}</section>
      <button type="button" class="btn btn-link" data-testid="company-report">Report this company</button>
    </aside>
  </div>
</div>
