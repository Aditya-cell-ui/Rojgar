<script lang="ts">
  import { toastStore } from "../../stores/toast.svelte";
  import Modal from "../../components/Modal.svelte";
  import { answers, employerTimeline, jobById, personById } from "../../lib/rojgar/sample";
  import MatchRing from "../../components/rojgar/MatchRing.svelte";
  import Icon from "../../components/rojgar/Icon.svelte";

  let { params = {} }: { params?: { id?: string } } = $props();
  // App.svelte keys the Router on the path, so this page remounts when :id changes.
  // svelte-ignore state_referenced_locally
  const p = personById(params.id ?? "p1");
  const job = jobById("j1");

  let open = $state(false);
  let slots = $state(["Mon 2 Nov · 11:00 am", "Mon 2 Nov · 5:00 pm"]);
  let how = $state("In person");
  let place = $state("Shop, B-14 Malviya Nagar");
  let length = $state("30 minutes");
  let stage = $state(p.id === "p1" ? "Interview" : "Applied");

  function send() {
    open = false;
    toastStore.show(`Times sent to ${p.name} (sample data, not stored yet).`, "success");
  }
  function setStage(s: string) {
    stage = s;
    toastStore.show(`${p.name} marked ${s.toLowerCase()} (sample data).`, "success");
  }
</script>

<div class="rj-page" data-testid="candidate-page">
  <a class="rj-crumb" href="#/applicants/j1">← {job.title} · applicants</a>
  <div class="rj-page-head">
    <div class="rj-gap-sm" style="gap:var(--space-md)">
      <div class="rj-avatar lg" class:green={p.tone === "green"}>{p.initials}</div>
      <div>
        <div class="rj-gap-sm"><h1 class="page-title">{p.name}</h1><span class="badge badge-success" data-testid="candidate-stage">{stage}</span></div>
        <p class="page-subtitle">{p.headline} · {p.years ? `${p.years} years` : "Fresher"} · {p.area}, Jaipur</p>
      </div>
    </div>
    <div class="rj-gap-sm">
      <a class="btn btn-secondary btn-sm" href="#/messages" data-testid="candidate-message">Message</a>
      <button type="button" class="btn btn-secondary btn-sm" onclick={() => toastStore.show("Saved to folder “Counter shortlist” (sample data).", "success")} data-testid="candidate-save-folder">Save to folder</button>
      <button type="button" class="btn btn-secondary btn-sm" onclick={() => setStage("Shortlisted")} data-testid="candidate-shortlist">Shortlist</button>
      <button type="button" class="btn btn-danger btn-sm" onclick={() => setStage("Rejected")} data-testid="candidate-reject">Reject</button>
      <button type="button" class="btn btn-sm" style="background:var(--color-highlight);color:var(--color-highlight-contrast)" onclick={() => setStage("Hired")} data-testid="candidate-hire">Mark hired</button>
    </div>
  </div>

  <div class="rj-grid-2">
    <div class="rj-col">
      <section class="card">
        <div class="rj-gap-sm" style="gap:var(--space-md)">
          <MatchRing value={p.match} />
          <div class="grow"><h3 class="rj-heading" style="margin:0">Skills match for this job</h3><p class="rj-small rj-muted">Has {p.skills.filter((s) => job.skills.includes(s)).length} of the {job.skills.length} skills you asked for.</p></div>
        </div>
        <div style="margin-top:var(--space-md)">{#each p.skills as s}<span class="rj-skill" class:match={job.skills.includes(s)}>{s}</span>{/each}</div>
      </section>

      <section class="card">
        <h3 class="rj-heading" style="margin:0">Cover note</h3>
        <p style="margin-top:var(--space-sm)">I worked 3 years at a mithai shop in Raja Park, at the counter and billing. I live 10 minutes from your shop and can work evenings and festival weeks.</p>
      </section>

      <section class="card" data-testid="candidate-answers">
        <h3 class="rj-heading" style="margin:0">Screening answers</h3>
        {#each answers as a}
          <div class="rj-item rj-small"><div class="grow"><b>{a.q}</b><div class="rj-muted">{a.a}</div></div></div>
        {/each}
      </section>

      <section class="card">
        <h3 class="rj-heading" style="margin:0 0 var(--space-md)">Employment and education</h3>
        <ul class="rj-timeline">
          <li><b>Sales and billing executive</b><div class="rj-small rj-muted">Mithai Ghar, Raja Park · Jun 2023 to now</div></li>
          <li><b>Store helper</b><div class="rj-small rj-muted">Jain Provision Store, Mansarovar · Apr 2022 to May 2023</div></li>
          <li class="g"><b>B.Com</b><div class="rj-small rj-muted">University of Rajasthan · 2022</div></li>
        </ul>
      </section>

      <section class="card">
        <h3 class="rj-heading" style="margin:0">About</h3>
        <p class="rj-small" style="margin-top:var(--space-sm)">Friendly and honest. Comfortable with UPI, card machines and Tally billing. Looking for a steady full-time job near Malviya Nagar.</p>
        <div class="rj-meta"><span>Prefers: <b>Full time, Part time</b></span><span>Available: <b>From 5 Nov</b></span></div>
        <div class="rj-between card" style="margin-top:var(--space-md);padding:var(--space-sm) var(--space-md)">
          <span class="rj-gap-sm"><Icon name="file" size={24} /><span><b class="rj-small">{p.name.replace(" ", "_")}_Resume.pdf</b><br /><span class="rj-tiny rj-muted">182 KB</span></span></span>
          <button type="button" class="btn btn-secondary btn-sm" data-testid="candidate-download-resume">Download</button>
        </div>
      </section>
    </div>

    <aside class="rj-col">
      <section class="card" data-testid="candidate-interview">
        <h3 class="rj-heading" style="margin:0 0 var(--space-sm)">Interview</h3>
        {#if stage === "Interview"}
          <span class="badge badge-success">Confirmed</span>
          <p style="margin-top:var(--space-sm)"><b>Mon 2 Nov, 11:00 am</b></p>
          <p class="rj-small rj-muted">In person · Shop, B-14 Malviya Nagar · 30 min</p>
          <div class="rj-gap-sm" style="margin-top:var(--space-sm)"><button type="button" class="btn btn-secondary btn-sm" onclick={() => (open = true)} data-testid="candidate-reschedule">Reschedule</button><button type="button" class="btn btn-ghost btn-sm" data-testid="candidate-cancel-interview">Cancel</button></div>
        {:else}
          <p class="rj-small rj-muted">No interview yet.</p>
          <button type="button" class="btn btn-primary btn-sm" style="margin-top:var(--space-sm)" onclick={() => (open = true)} data-testid="candidate-schedule">Schedule interview</button>
        {/if}
      </section>
      <section class="card">
        <h3 class="rj-heading" style="margin:0 0 var(--space-md)">Timeline</h3>
        <ul class="rj-timeline">{#each employerTimeline as t}<li class={t.tone}><b>{t.title}</b><div class="rj-tiny rj-muted">{t.sub}</div></li>{/each}</ul>
      </section>
    </aside>
  </div>
</div>

<Modal {open} title="Offer interview times" onClose={() => (open = false)} size="md">
  <p class="rj-small rj-muted" style="margin-bottom:var(--space-md)">Offer up to 3 times. {p.name.split(" ")[0]} picks one and you both get an email.</p>
  {#each slots as s, i}
    <div class="rj-slot" style="cursor:default"><Icon name="cal" size={18} /><input class="input" style="border:0;background:transparent;padding:0" bind:value={slots[i]} aria-label="Time {i + 1}" data-testid="schedule-slot-{i}" /><button type="button" class="btn btn-ghost btn-sm" onclick={() => (slots = slots.filter((_, n) => n !== i))} aria-label="Remove time" data-testid="schedule-slot-remove-{i}">×</button></div>
  {/each}
  {#if slots.length < 3}<button type="button" class="rj-slot" style="border-style:dashed;color:var(--color-muted)" onclick={() => (slots = [...slots, "Tue 3 Nov · 11:00 am"])} data-testid="schedule-add-slot">+ Add a time</button>{/if}
  <span class="label" style="margin-top:var(--space-md)">How</span>
  <div class="rj-seg">{#each ["In person", "Phone", "Video"] as h}<button type="button" class:on={how === h} onclick={() => (how = h)} data-testid="schedule-how-{h.toLowerCase().replace(' ', '-')}">{h}</button>{/each}</div>
  <div class="rj-form-grid">
    <div class="rj-field"><label class="label" for="sch-place">{how === "Video" ? "Link" : how === "Phone" ? "Number to call" : "Place"}</label><input id="sch-place" class="input" bind:value={place} data-testid="schedule-input-place" /></div>
    <div class="rj-field"><label class="label" for="sch-len">Length</label><select id="sch-len" class="select" bind:value={length} data-testid="schedule-select-length">{#each ["15 minutes", "30 minutes", "45 minutes", "1 hour"] as l}<option>{l}</option>{/each}</select></div>
  </div>
  {#snippet footer()}
    <button type="button" class="btn btn-secondary" onclick={() => (open = false)} data-testid="schedule-cancel">Cancel</button>
    <button type="button" class="btn btn-primary" onclick={send} disabled={slots.length === 0} data-testid="schedule-send">Send times</button>
  {/snippet}
</Modal>
