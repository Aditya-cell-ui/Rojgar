<script lang="ts">
  import { toastStore } from "../../stores/toast.svelte";
  import { seeker } from "../../lib/rojgar/sample";
  import Icon from "../../components/rojgar/Icon.svelte";

  let headline = $state(seeker.headline);
  let skills = $state([...seeker.skills]);
  let newSkill = $state("");
  let discoverable = $state(seeker.discoverable);
  let editHead = $state(false);

  const note = (m: string) => toastStore.show(`${m} (sample data, not stored yet).`, "success");
  function addSkill() {
    const s = newSkill.trim();
    if (s && !skills.includes(s)) skills = [...skills, s];
    newSkill = "";
  }
</script>

<div class="rj-page" data-testid="profile-page">
  <div class="rj-page-head">
    <div class="rj-gap-sm" style="gap:var(--space-md)"><div class="rj-avatar lg green">{seeker.initials}</div><div><h1 class="page-title">{seeker.name}</h1><p class="page-subtitle">{seeker.summary}</p></div></div>
    <div class="rj-gap-sm">
      <button type="button" class="btn btn-secondary" onclick={() => window.print()} data-testid="profile-make-pdf">Make a resume PDF</button>
      <button type="button" class="btn btn-primary" onclick={() => note("Saved")} data-testid="profile-save">Save changes</button>
    </div>
  </div>

  <div class="rj-grid-2">
    <div class="rj-col">
      <section class="card" data-testid="profile-strength">
        <div class="rj-between"><h3 class="rj-heading" style="margin:0">Profile strength</h3><b class="rj-green">{seeker.strength}%</b></div>
        <div class="rj-meter" style="margin:var(--space-sm) 0 var(--space-md)" role="progressbar" aria-valuenow={seeker.strength} aria-valuemin="0" aria-valuemax="100"><div style="width:{seeker.strength}%"></div></div>
        <div class="rj-small rj-muted">Add these to reach 100%:</div>
        <div class="rj-gap-sm" style="margin-top:var(--space-sm)">{#each seeker.tips as t}<span class="badge badge-accent">{t}</span>{/each}</div>
      </section>

      <section class="card">
        <div class="rj-between" style="margin-bottom:var(--space-sm)"><h3 class="rj-heading" style="margin:0">Resume</h3><button type="button" class="btn btn-link btn-sm" data-testid="profile-replace-resume">Replace</button></div>
        <div class="rj-between card" style="padding:var(--space-sm) var(--space-md)">
          <span class="rj-gap-sm"><Icon name="file" size={28} /><span><b class="rj-small">{seeker.resume.name}</b><br /><span class="rj-tiny rj-muted">{seeker.resume.when} · {seeker.resume.size}</span></span></span>
          <button type="button" class="btn btn-secondary btn-sm" data-testid="profile-download-resume">Download</button>
        </div>
      </section>

      <section class="card">
        <div class="rj-between" style="margin-bottom:var(--space-sm)"><h3 class="rj-heading" style="margin:0">Headline and key skills</h3><button type="button" class="btn btn-link btn-sm" onclick={() => (editHead = !editHead)} data-testid="profile-edit-headline">{editHead ? "Done" : "Edit"}</button></div>
        {#if editHead}<input class="input" aria-label="Headline" bind:value={headline} data-testid="profile-input-headline" />{:else}<p><b>{headline}</b></p>{/if}
        <div class="rj-skill-input" style="margin-top:var(--space-sm)">
          {#each skills as s}<button type="button" class="rj-skill" onclick={() => (skills = skills.filter((x) => x !== s))} aria-label="Remove {s}" data-testid="profile-skill-{s}">{s} ×</button>{/each}
          <input class="input" style="border:0;flex:1;min-width:140px;padding:2px;background:transparent" placeholder="Add a skill, press Enter" bind:value={newSkill} onkeydown={(e) => { if (e.key === "Enter") { e.preventDefault(); addSkill(); } }} data-testid="profile-input-skill" />
        </div>
      </section>

      <section class="card">
        <div class="rj-between" style="margin-bottom:var(--space-md)"><h3 class="rj-heading" style="margin:0">Employment</h3><button type="button" class="btn btn-link btn-sm" data-testid="profile-add-job">+ Add</button></div>
        <ul class="rj-timeline">{#each seeker.jobs as j}<li><b>{j.title}</b><div class="rj-small rj-muted">{j.where} · {j.when}</div><p class="rj-small" style="margin-top:var(--space-xs)">{j.did}</p></li>{/each}</ul>
      </section>

      <section class="card">
        <div class="rj-between" style="margin-bottom:var(--space-sm)"><h3 class="rj-heading" style="margin:0">Education</h3><button type="button" class="btn btn-link btn-sm" data-testid="profile-add-education">+ Add</button></div>
        {#each seeker.education as e}<div class="rj-item"><div class="grow"><b>{e.course}</b><div class="rj-small rj-muted">{e.where} · {e.year}</div></div></div>{/each}
      </section>

      <section class="card">
        <div class="rj-between" style="margin-bottom:var(--space-sm)"><h3 class="rj-heading" style="margin:0">Career profile</h3><button type="button" class="btn btn-link btn-sm" data-testid="profile-edit-career">Edit</button></div>
        <div class="rj-form-grid rj-small">{#each seeker.career as [k, v]}<div class="rj-field"><span class="rj-muted">{k}</span><b>{v}</b></div>{/each}</div>
      </section>
    </div>

    <aside class="rj-col">
      <section class="card rj-toggle-row">
        <div><h3 class="rj-heading" style="margin:0">Let employers find me</h3><p class="rj-small rj-muted">Businesses can find you in Find candidates.</p></div>
        <label class="switch"><input type="checkbox" bind:checked={discoverable} aria-label="Let employers find me" data-testid="profile-discoverable" /></label>
      </section>
      <section class="card" data-testid="profile-viewed-by">
        <div class="rj-between" style="margin-bottom:var(--space-sm)"><h3 class="rj-heading" style="margin:0">Who viewed your profile</h3><span class="rj-tiny rj-muted">Last 30 days</span></div>
        {#each seeker.viewedBy as v}<div class="rj-item"><div class="rj-logo">{v.logo}</div><div class="grow"><b class="rj-small">{v.name}</b><div class="rj-tiny rj-muted">{v.sub}</div></div><span class="rj-tiny rj-muted">{v.when}</span></div>{/each}
        <p class="rj-tiny rj-muted" style="margin-top:var(--space-sm)">Shows the business only, not the person.</p>
      </section>
    </aside>
  </div>
</div>
