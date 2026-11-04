<script lang="ts">
  import { toastStore } from "../../stores/toast.svelte";
  import { employer, ownReviews } from "../../lib/rojgar/sample";
  import Stars from "../../components/rojgar/Stars.svelte";

  let name = $state(employer.business);
  let industry = $state(employer.industry);
  let size = $state(employer.size);
  let city = $state(employer.city);
  let founded = $state(employer.founded);
  let address = $state(employer.address);
  let website = $state(employer.website);
  let about = $state(employer.about);
  let benefits = $state([...employer.benefits]);

  const toggle = (b: string) => (benefits = benefits.includes(b) ? benefits.filter((x) => x !== b) : [...benefits, b]);
</script>

<div class="rj-page" data-testid="business-profile-page">
  <div class="rj-page-head">
    <div><h1 class="page-title">Business profile</h1><p class="page-subtitle">This is your public company page. Job seekers see it on every job you post.</p></div>
    <div class="rj-gap-sm">
      <a class="btn btn-secondary" href="#/company/sharma" data-testid="business-profile-preview">Preview page</a>
      <button type="button" class="btn btn-primary" onclick={() => toastStore.show("Saved (sample data, not stored yet).", "success")} data-testid="business-profile-save">Save</button>
    </div>
  </div>

  <div class="rj-grid-2">
    <div class="rj-col">
      <section class="card">
        <h2 class="section-title">Basics</h2>
        <div class="rj-gap-sm" style="margin-bottom:var(--space-md)"><div class="rj-logo lg">{employer.logo}</div><button type="button" class="btn btn-secondary btn-sm" data-testid="business-profile-upload-logo">Upload logo</button></div>
        <div class="rj-field"><label class="label" for="bp-name">Business name</label><input id="bp-name" class="input" bind:value={name} data-testid="business-profile-input-name" /></div>
        <div class="rj-form-grid">
          <div class="rj-field"><label class="label" for="bp-ind">Industry</label><select id="bp-ind" class="select" bind:value={industry} data-testid="business-profile-select-industry">{#each ["Food & restaurants", "Retail & sales", "Office & admin"] as i}<option>{i}</option>{/each}</select></div>
          <div class="rj-field"><label class="label" for="bp-size">Size</label><select id="bp-size" class="select" bind:value={size} data-testid="business-profile-select-size">{#each ["1 to 10 staff", "11 to 50 staff", "51 to 200 staff"] as s}<option>{s}</option>{/each}</select></div>
          <div class="rj-field"><label class="label" for="bp-city">City</label><input id="bp-city" class="input" bind:value={city} data-testid="business-profile-input-city" /></div>
          <div class="rj-field"><label class="label" for="bp-year">Founded</label><input id="bp-year" class="input" inputmode="numeric" bind:value={founded} data-testid="business-profile-input-founded" /></div>
        </div>
        <div class="rj-field"><label class="label" for="bp-addr">Address</label><input id="bp-addr" class="input" bind:value={address} data-testid="business-profile-input-address" /></div>
        <div class="rj-field"><label class="label" for="bp-web">Website (optional)</label><input id="bp-web" class="input" type="url" inputmode="url" bind:value={website} data-testid="business-profile-input-website" /></div>
      </section>
      <section class="card">
        <h2 class="section-title">About and benefits</h2>
        <div class="rj-field"><label class="label" for="bp-about">About</label><textarea id="bp-about" class="textarea" rows="4" bind:value={about} data-testid="business-profile-input-about"></textarea></div>
        <span class="label">Benefits</span>
        <div class="rj-seg">{#each employer.allBenefits as b}<button type="button" class:on={benefits.includes(b)} onclick={() => toggle(b)} data-testid="business-profile-benefit-{b.toLowerCase().replace(' ', '-')}">{b}</button>{/each}</div>
      </section>
      <section class="card">
        <h2 class="section-title">Photos</h2>
        <div class="rj-gap-sm"><div class="rj-illus" style="width:120px;height:90px;margin:0">Shop</div><div class="rj-illus green" style="width:120px;height:90px;margin:0">Kitchen</div><button type="button" class="btn btn-secondary btn-sm" data-testid="business-profile-add-photo">+ Add photo</button></div>
      </section>
    </div>
    <aside class="rj-col">
      <section class="card">
        <div class="rj-between"><h3 class="rj-heading" style="margin:0">Rating</h3><Stars n={employer.rating} /></div>
        <p class="rj-small rj-muted" style="margin-top:var(--space-sm)">{employer.rating} from {employer.reviewCount} reviews. You cannot edit or hide reviews. You can report one that breaks the rules.</p>
        {#each ownReviews as r}
          <div class="rj-item"><div class="grow rj-small">"{r.text}"<div class="rj-tiny rj-muted">{r.who}</div></div><button type="button" class="btn btn-link btn-sm" data-testid="business-profile-report-review">Report</button></div>
        {/each}
      </section>
      <section class="card"><h3 class="rj-heading" style="margin:0">Public page</h3><p class="rj-small rj-muted" style="margin-top:var(--space-sm)">/companies/sharma-sweets-bakery</p></section>
    </aside>
  </div>
</div>
